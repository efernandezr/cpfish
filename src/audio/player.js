// The player shell (Plan 4i, from Plan 2b's music player): one AudioContext, one master gain and
// the rules every sound source shares. Nothing is created before start(). The source (the song in
// music.js, the water in water.js) is built once per context by makeSource({ context, master,
// audio, setTimer, clearTimer }) and answers { run(), halt(), dispose() }: run() starts or resumes
// whatever it schedules, halt() stops that while the context is suspended, dispose() lets go when
// the context closes.
//
// Every note runs through the master gain: audio.masterGain, audio.duckGain while a team video
// plays (or any level asked of duck), 0 when muted (and the context suspended), always eased over
// audio.fadeSec. While muted the source is halted, so nothing spins; unmuting runs it again from
// where it left off.
//
// Browsers refuse sound before the page's first key press or click. start() asks anyway; if the
// context stays suspended, the next keydown or pointerdown anywhere on gestureTarget asks again,
// and the listeners go once the sound runs. Without Web Audio the player simply stays silent.
export function createPlayer(
  audio,
  makeSource,
  {
    // Looked up at the first start, not here, so the page's own AudioContext is the one used.
    AudioContextClass,
    gestureTarget = globalThis.window,
    setTimer = (fn, ms) => setInterval(fn, ms),
    clearTimer = (id) => clearInterval(id),
  } = {},
) {
  let context = null;
  let master = null;
  let source = null;
  let wanted = false;
  let muted = false;
  let ducked = false;
  let duckLevel = audio.duckGain;
  let listening = false;

  const level = () => (muted ? 0 : ducked ? duckLevel : audio.masterGain);

  function rampTo(value) {
    const now = context.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(value, now + audio.fadeSec);
  }

  function ensureContext() {
    if (context) return true;
    const Context = AudioContextClass ?? globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!Context) return false;
    try {
      context = new Context();
    } catch {
      // Some browsers throw instead of returning undefined (for example past a hardware
      // limit on concurrent contexts). The player stays silent either way.
      context = null;
      return false;
    }
    master = context.createGain();
    master.gain.value = 0;
    master.connect(context.destination);
    source = makeSource({ context, master, audio, setTimer, clearTimer });
    return true;
  }

  function onGesture() {
    wake();
  }

  function listen() {
    if (listening || !gestureTarget) return;
    listening = true;
    gestureTarget.addEventListener('keydown', onGesture, true);
    gestureTarget.addEventListener('pointerdown', onGesture, true);
  }

  function stopListening() {
    if (!listening) return;
    listening = false;
    gestureTarget.removeEventListener('keydown', onGesture, true);
    gestureTarget.removeEventListener('pointerdown', onGesture, true);
  }

  // Asks the browser to run the sound, unless it is muted or not started yet.
  function wake() {
    if (!wanted || muted || !ensureContext()) return;
    source.run();
    rampTo(level());
    // context.resume() is idempotent, so it is always asked for, even when state already
    // reads 'running': a browser that updates state after suspend() rather than before it
    // would otherwise leave the context actually suspended while everything reports running.
    if (context.state !== 'running') listen();
    Promise.resolve(context.resume()).then(
      () => {
        if (context?.state === 'running') stopListening();
      },
      () => {},
    );
  }

  return {
    // The first call creates the audio context and the source (or waits for a gesture).
    start() {
      wanted = true;
      wake();
    },
    setMuted(next) {
      muted = next;
      if (!muted) {
        wake();
        return;
      }
      if (!context) return;
      master.gain.cancelScheduledValues(context.currentTime);
      // A direct assignment, not setValueAtTime: scheduling 0 right before an immediate suspend
      // never reaches the audio thread, so a real AudioParam would stay at its last rendered
      // value instead of actually going silent. Assigning .value works synchronously regardless.
      master.gain.value = 0;
      // Nothing to schedule while muted; source.run() in wake() takes over again on unmute.
      source.halt();
      context.suspend();
    },
    // While a team video plays the sound drops to a whisper (duckGain); the intro video asks for
    // silence (audio.introGain, Plan 4g). unduck brings it back to masterGain.
    duck(gain = audio.duckGain) {
      ducked = true;
      duckLevel = gain;
      if (context && !muted) rampTo(level());
    },
    unduck() {
      ducked = false;
      if (context && !muted) rampTo(level());
    },
    // For tests and the browser check: what the player is doing now.
    status: () => ({ started: wanted, muted, ducked, state: context?.state ?? 'none' }),
    dispose() {
      wanted = false;
      source?.dispose();
      source = null;
      stopListening();
      context?.close();
      context = null;
    },
  };
}
