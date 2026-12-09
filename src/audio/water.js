import { createPlayer } from './player.js';

// The Relaxing Water (Plan 4i spec 3.2, the Tank flavour), generated with the Web Audio API on the
// player shell (src/audio/player.js), no file. Three layers into the shell's master gain, every
// number from audio.water:
// - the rumble: a looped brown-noise buffer through a lowpass, a slow sine LFO swinging the
//   cutoff and the level, the swell;
// - the spray: a looped white-noise buffer through a bandpass, breathing with a second LFO;
// - the bubbles: every bubbleEveryMs, with probability bubbleChance, one short sine sliding up.
// The noise, the filters and the LFOs are built once per context and keep running under it (a
// suspended context holds them still); muting halts only the bubble timer, unmuting starts it
// again. `random` is Math.random unless a test passes its own.
function fillNoise(data, brown) {
  let last = 0;
  for (let i = 0; i < data.length; i += 1) {
    const white = Math.random() * 2 - 1;
    if (brown) {
      // A leaky integrator: brown noise, scaled back up to about the white noise's level.
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.5;
    } else {
      data[i] = white;
    }
  }
}

export function waterSource(random = Math.random) {
  return ({ context, master, audio, setTimer, clearTimer }) => {
    const water = audio.water;
    const noise = (brown) => {
      const buffer = context.createBuffer(1, Math.round(context.sampleRate * water.noiseSec), context.sampleRate);
      fillNoise(buffer.getChannelData(0), brown);
      const node = context.createBufferSource();
      node.buffer = buffer;
      node.loop = true;
      return node;
    };
    const at = context.currentTime;

    const rumble = noise(true);
    const low = context.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = water.cutoffHz;
    low.Q.value = water.cutoffQ;
    const rumbleGain = context.createGain();
    rumbleGain.gain.value = water.rumbleGain;
    rumble.connect(low);
    low.connect(rumbleGain);
    rumbleGain.connect(master);

    const spray = noise(false);
    const band = context.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = water.sprayHz;
    band.Q.value = water.sprayQ;
    const sprayGain = context.createGain();
    sprayGain.gain.value = water.sprayGain;
    spray.connect(band);
    band.connect(sprayGain);
    sprayGain.connect(master);

    const swell = context.createOscillator();
    swell.type = 'sine';
    swell.frequency.value = water.swellHz;
    const swellToCutoff = context.createGain();
    swellToCutoff.gain.value = water.swingHz;
    const swellToRumble = context.createGain();
    swellToRumble.gain.value = water.rumbleGain * water.rumbleSwing;
    swell.connect(swellToCutoff);
    swellToCutoff.connect(low.frequency);
    swell.connect(swellToRumble);
    swellToRumble.connect(rumbleGain.gain);

    const breath = context.createOscillator();
    breath.type = 'sine';
    breath.frequency.value = water.swellHz * water.sprayRate;
    const breathToSpray = context.createGain();
    breathToSpray.gain.value = water.sprayGain * water.spraySwing;
    breath.connect(breathToSpray);
    breathToSpray.connect(sprayGain.gain);

    for (const node of [rumble, spray, swell, breath]) node.start(at);

    function bubble() {
      if (context.state !== 'running') return;
      if (random() > water.bubbleChance) return;
      const time = context.currentTime;
      const hz = water.bubbleHzMin + random() * (water.bubbleHzMax - water.bubbleHzMin);
      const length = water.bubbleSecMin + random() * (water.bubbleSecMax - water.bubbleSecMin);
      const peak = water.bubbleGainMin + random() * (water.bubbleGainMax - water.bubbleGainMin);
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(hz, time);
      oscillator.frequency.exponentialRampToValueAtTime(hz * water.bubbleGlide, time + length);
      envelope.gain.setValueAtTime(0, time);
      envelope.gain.linearRampToValueAtTime(peak, time + water.bubbleAttackSec);
      envelope.gain.exponentialRampToValueAtTime(0.0001, time + length);
      oscillator.connect(envelope);
      envelope.connect(master);
      oscillator.onended = () => {
        oscillator.disconnect();
        envelope.disconnect();
      };
      oscillator.start(time);
      oscillator.stop(time + length + 0.01);
    }

    let timer = null;
    function halt() {
      clearTimer(timer);
      timer = null;
    }

    return {
      run() {
        if (timer) return;
        timer = setTimer(bubble, water.bubbleEveryMs);
      },
      halt,
      dispose() {
        halt();
        for (const node of [rumble, spray, swell, breath]) node.stop(context.currentTime);
      },
    };
  };
}

export function createWater(audio, options = {}) {
  const { random, ...rest } = options;
  return createPlayer(audio, waterSource(random), rest);
}
