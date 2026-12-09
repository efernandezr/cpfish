import { createPlayer } from './player.js';
import { themeEvents, loopBeats, midiToHz } from './sea-theme.js';

// The song (Plan 2b, on the player shell since Plan 4i): plays a theme (src/audio/sea-theme.js)
// on a loop with the Web Audio API. A short timer every audio.lookaheadMs schedules the notes that
// begin within the next audio.scheduleAheadSec on the audio clock, so the beat stays steady when
// a frame is late; a note whose start has already passed is skipped, never played late. The loop's
// first note waits audio.startDelaySec after the context is made. Muting halts the timer (nothing
// to spin on) and unmuting restarts it from where it left off; the master gain, the ducking and the
// gesture waiting are the shell's (src/audio/player.js).
export function songSource(theme, bpm) {
  return ({ context, master, audio, setTimer, clearTimer }) => {
    const events = themeEvents(theme);
    const beatSec = 60 / (bpm ?? audio.bpm);
    const loopSec = loopBeats(theme) * beatSec;
    let timer = null;
    let cursor = 0;
    let loopStart = context.currentTime + audio.startDelaySec;

    // One looped white-noise buffer per context, shared by every bell hit.
    let noise = null;
    function noiseBuffer() {
      if (noise) return noise;
      const length = Math.floor(context.sampleRate);
      noise = context.createBuffer(1, length, context.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
      return noise;
    }

    function playNote(event, time) {
      const voice = theme.voices[event.voice];
      const length = event.beats * beatSec;
      if (voice.wave === 'noise') {
        playNoise(voice, length, time);
        return;
      }
      const hz = midiToHz(event.midi);
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      oscillator.type = voice.wave;
      oscillator.frequency.setValueAtTime(hz, time);
      if (voice.glide) oscillator.frequency.linearRampToValueAtTime(hz * voice.glide, time + length);
      envelope.gain.setValueAtTime(0, time);
      envelope.gain.linearRampToValueAtTime(voice.gain, time + voice.attack);
      envelope.gain.setValueAtTime(voice.gain, time + Math.max(voice.attack, length - voice.release));
      envelope.gain.linearRampToValueAtTime(0, time + length);
      oscillator.connect(envelope);
      envelope.connect(master);
      oscillator.onended = () => {
        oscillator.disconnect();
        envelope.disconnect();
      };
      oscillator.start(time);
      oscillator.stop(time + length);
    }

    function playNoise(voice, length, time) {
      const hit = context.createBufferSource();
      const filter = context.createBiquadFilter();
      const envelope = context.createGain();
      hit.buffer = noiseBuffer();
      hit.loop = true;
      filter.type = 'highpass';
      filter.frequency.value = voice.highpassHz;
      envelope.gain.setValueAtTime(0, time);
      envelope.gain.linearRampToValueAtTime(voice.gain, time + voice.attack);
      envelope.gain.setValueAtTime(voice.gain, time + Math.max(voice.attack, length - voice.release));
      envelope.gain.linearRampToValueAtTime(0, time + length);
      hit.connect(filter);
      filter.connect(envelope);
      envelope.connect(master);
      hit.onended = () => {
        hit.disconnect();
        filter.disconnect();
        envelope.disconnect();
      };
      hit.start(time);
      hit.stop(time + length);
    }

    function schedule() {
      const now = context.currentTime;
      const horizon = now + audio.scheduleAheadSec;
      for (;;) {
        const event = events[cursor];
        const time = loopStart + event.beat * beatSec;
        if (time >= horizon) return;
        if (time >= now) playNote(event, time);
        cursor += 1;
        if (cursor === events.length) {
          cursor = 0;
          loopStart += loopSec;
        }
      }
    }

    function halt() {
      clearTimer(timer);
      timer = null;
    }

    return {
      // Starts the lookahead scheduler if it is not already running: on the first start, and again
      // on unmute after halt() stopped it. cursor and loopStart are left untouched, so playback
      // picks up where it paused rather than restarting the loop.
      run() {
        if (timer) return;
        schedule();
        timer = setTimer(schedule, audio.lookaheadMs);
      },
      halt,
      dispose: halt,
    };
  };
}

export function createMusic(theme, audio, options = {}, bpm) {
  return createPlayer(audio, songSource(theme, bpm), options);
}
