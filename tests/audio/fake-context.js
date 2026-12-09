// A fake Web Audio context for the water and sound tests (Plan 4i), a superset of the one inside
// music.test.js: gains, oscillators, noise buffers and their sources, biquad filters, every
// connection recorded. `.value` on a param only changes through a direct assignment; automation
// calls are recorded and move `final`, the way music.test.js explains.
export class FakeParam {
  constructor(value) {
    this._value = value;
    this.final = value;
    this.calls = [];
  }
  get value() {
    return this._value;
  }
  set value(next) {
    this._value = next;
    this.final = next;
  }
  setValueAtTime(value, time) {
    this.calls.push(['set', value, time]);
    this.final = value;
  }
  linearRampToValueAtTime(value, time) {
    this.calls.push(['ramp', value, time]);
    this.final = value;
  }
  exponentialRampToValueAtTime(value, time) {
    this.calls.push(['exp', value, time]);
    this.final = value;
  }
  cancelScheduledValues(time) {
    this.calls.push(['cancel', time]);
  }
}

// Like a browser before the page's first key press or click, resume() leaves the context
// suspended until `allowed` is set.
export class FakeContext {
  static instances = [];
  static allowed = true;
  constructor() {
    this.state = 'suspended';
    this.currentTime = 0;
    this.sampleRate = 48000;
    this.destination = { name: 'speakers' };
    this.gains = [];
    this.oscillators = [];
    this.buffers = [];
    this.bufferSources = [];
    this.filters = [];
    this.resumes = 0;
    FakeContext.instances.push(this);
  }
  createGain() {
    const node = { kind: 'gain', gain: new FakeParam(1), targets: [], connect(target) { node.targets.push(target); node.target = target; }, disconnect() {} };
    this.gains.push(node);
    return node;
  }
  createOscillator() {
    const node = {
      kind: 'oscillator',
      type: 'sine',
      frequency: new FakeParam(440),
      targets: [],
      connect(target) { node.targets.push(target); },
      disconnect() {},
      start(time) { node.startAt = time; },
      stop(time) { node.stopAt = time; },
    };
    this.oscillators.push(node);
    return node;
  }
  createBuffer(channels, length, sampleRate) {
    const data = new Float32Array(length);
    const buffer = { channels, length, sampleRate, data, getChannelData: () => data };
    this.buffers.push(buffer);
    return buffer;
  }
  createBufferSource() {
    const node = {
      kind: 'buffer',
      buffer: null,
      loop: false,
      targets: [],
      connect(target) { node.targets.push(target); },
      disconnect() {},
      start(time) { node.startAt = time; },
      stop(time) { node.stopAt = time; },
    };
    this.bufferSources.push(node);
    return node;
  }
  createBiquadFilter() {
    const node = { kind: 'filter', type: 'lowpass', frequency: new FakeParam(350), Q: new FakeParam(1), targets: [], connect(target) { node.targets.push(target); }, disconnect() {} };
    this.filters.push(node);
    return node;
  }
  resume() {
    this.resumes += 1;
    if (FakeContext.allowed) this.state = 'running';
    return Promise.resolve();
  }
  suspend() {
    this.state = 'suspended';
    return Promise.resolve();
  }
  close() {
    this.state = 'closed';
    return Promise.resolve();
  }
}

// The timer fakes the players take: `timers` collects { fn, ms, cleared }.
export function fakeTimers(timers) {
  return {
    setTimer: (fn, ms) => {
      timers.push({ fn, ms });
      return timers.length;
    },
    clearTimer: (id) => {
      if (id) timers[id - 1].cleared = true;
    },
  };
}
