import test from 'node:test';
import assert from 'node:assert/strict';
import { makeStageAudio } from '../src/race/audio.js';

function audioDevice() {
  const sources = [],
    filters = [],
    panners = [],
    contexts = [];
  class Param {
    value = 0;
    setValueAtTime(v) {
      this.value = v;
    }
    exponentialRampToValueAtTime(v) {
      this.value = v;
    }
    setTargetAtTime(v) {
      this.value = v;
    }
  }
  class Node {
    gain = new Param();
    frequency = new Param();
    Q = new Param();
    connect(other) {
      this.output = other;
      return other;
    }
    disconnect() {}
    start() {}
    stop(t) {
      this.stopTime = t;
    }
  }
  class Audio {
    currentTime = 0;
    sampleRate = 8000;
    state = 'running';
    destination = new Node();
    constructor() {
      contexts.push(this);
    }
    createGain() {
      return new Node();
    }
    createStereoPanner() {
      const node = new Node();
      node.pan = new Param();
      panners.push(node);
      return node;
    }
    createOscillator() {
      const n = new Node();
      sources.push(n);
      return n;
    }
    createBufferSource() {
      const n = new Node();
      sources.push(n);
      return n;
    }
    createBiquadFilter() {
      const n = new Node();
      filters.push(n);
      return n;
    }
    createBuffer(ch, size) {
      return { getChannelData: () => new Float32Array(size) };
    }
    async suspend() {
      this.state = 'suspended';
    }
    async resume() {
      this.state = 'running';
    }
    async close() {
      this.state = 'closed';
    }
  }
  return { sources, filters, panners, contexts, Audio };
}
test('boost has one attack, one release and no new sources while held', () => {
  const dev = audioDevice();
  globalThis.window = { AudioContext: dev.Audio };
  const sound = makeStageAudio(true);
  try {
    sound.wake();
    const state = { speed: 205, boosting: false, bank: 0.3 };
    sound.frame(state);
    const roots = dev.sources.length;
    sound.frame({ ...state, boosting: true });
    const afterAttack = dev.sources.length;
    assert.ok(afterAttack > roots, 'boost must have a short attack');
    for (let i = 0; i < 12; i++) sound.frame({ ...state, boosting: true });
    assert.equal(dev.sources.length, afterAttack, 'held boost retriggered attack');
    sound.frame(state);
    assert.ok(dev.sources.length > afterAttack, 'boost must vent audibly on release');
    assert.ok(
      dev.sources.slice(roots).every((n) => n.stopTime > 0),
      'bounded one-shot lifetime',
    );
  } finally {
    sound.dispose();
    delete globalThis.window;
  }
});
test('higher speed opens wind bandwidth; muting, pausing and disposing silence transitions', async () => {
  const dev = audioDevice();
  globalThis.window = { AudioContext: dev.Audio };
  const sound = makeStageAudio(false);
  try {
    sound.wake();
    assert.equal(dev.contexts.length, 0);
    sound.setEnabled(true);
    const ctx = dev.contexts[0],
      state = { speed: 70, boosting: false, bank: 0 };
    sound.frame(state);
    const low = dev.filters.map((f) => f.frequency.value);
    ctx.currentTime = 1;
    sound.frame({ ...state, speed: 320 });
    assert.ok(dev.filters.some((f, i) => f.frequency.value > low[i] + 150));
    sound.pause(true);
    await new Promise((r) => setTimeout(r, 110));
    assert.equal(ctx.state, 'suspended');
    const roots = dev.sources.length;
    sound.frame({ ...state, boosting: true });
    sound.note(800);
    assert.equal(dev.sources.length, roots);
    sound.pause(false);
    sound.wake();
    sound.frame({ ...state, boosting: true });
    assert.equal(dev.sources.length, roots, 'resume replayed an attack');
    sound.setEnabled(false);
    sound.frame(state);
    assert.equal(dev.sources.length, roots);
    sound.dispose();
    sound.wake();
    sound.note(900);
    assert.equal(ctx.state, 'closed');
    assert.equal(dev.contexts.length, 1);
  } finally {
    sound.dispose();
    delete globalThis.window;
  }
});

test('flight-line cues fire once per clean exit or contact and avoid stale events after a pause', () => {
  const dev = audioDevice();
  globalThis.window = { AudioContext: dev.Audio };
  const sound = makeStageAudio(true);
  try {
    sound.wake();
    const ctx = dev.contexts[0];
    const state = {
      elapsed: 1,
      speed: 220,
      boosting: false,
      bank: 0,
      steer: 0,
      leadBank: 0,
      leadHeading: 0,
      heading: 0,
      climbRate: 0,
      towLoad: 0.26,
      stats: { topSpeed: 247 },
    };
    const line = (id, result) => ({ id, result, time: ctx.currentTime, name: 'Pylon' });
    const send = (event) => {
      ctx.currentTime += 0.06;
      sound.frame({ ...state, lastFlightLine: event });
    };
    send(null);
    const continuous = dev.sources.length,
      exit = line('bridge', 'fast');
    send(exit);
    const clean = dev.sources.length;
    assert.ok(clean > continuous);
    send({ ...exit });
    assert.equal(dev.sources.length, clean);
    send(line('terrace', 'wide'));
    send(line('arches', 'miss'));
    assert.equal(dev.sources.length, clean);
    const graze = line('docks', 'graze');
    send(graze);
    const hit = dev.sources.length;
    assert.ok(hit > clean);
    send(graze);
    assert.equal(dev.sources.length, hit);
    sound.pause(true);
    const missed = line('hidden', 'fast');
    send(missed);
    sound.pause(false);
    send(missed);
    assert.equal(dev.sources.length, hit);
  } finally {
    sound.dispose();
    delete globalThis.window;
  }
});
test('loaded reins produce one release, and diving broadens the wind without turning', () => {
  const dev = audioDevice();
  globalThis.window = { AudioContext: dev.Audio };
  const sound = makeStageAudio(true);
  try {
    sound.wake();
    const ctx = dev.contexts[0];
    const level = {
      elapsed: 2,
      speed: 220,
      bank: 0,
      steer: 0,
      leadBank: 0,
      leadHeading: 0,
      heading: 0,
      towLoad: 0.26,
      climbRate: 0,
      stats: { topSpeed: 247 },
    };
    const frame = (state) => {
      ctx.currentTime += 0.1;
      sound.frame({ ...level, ...state });
    };
    frame({});
    const low = dev.filters.map((f) => f.frequency.value);
    frame({ climbRate: -17 });
    assert.ok(dev.filters.some((f, i) => f.frequency.value > low[i] + 150));
    frame({ steer: 1, leadBank: 0.7, leadHeading: 0.36, towLoad: 0.8 });
    const loaded = dev.sources.length;
    frame({ steer: 1, leadBank: 0.8, leadHeading: 0.38, towLoad: 0.85 });
    assert.equal(dev.sources.length, loaded);
    frame({ steer: 0, towLoad: 0.53 });
    assert.ok(dev.sources.length > loaded, 'release should settle the trace');
    const released = dev.sources.length;
    frame({});
    assert.equal(dev.sources.length, released);
    sound.pause(true);
    sound.pause(false);
    frame({ steer: -1, towLoad: 0.89 });
    assert.equal(dev.sources.length, released, 'resuming a held rein must not retrigger it');
  } finally {
    sound.dispose();
    delete globalThis.window;
  }
});

test('harness pans toward the loaded rein and pulses with the lead animal while bounding', () => {
  const dev = audioDevice();
  globalThis.window = { AudioContext: dev.Audio };
  const sound = makeStageAudio(true);
  try {
    sound.wake();
    const ctx = dev.contexts[0],
      pan = dev.panners[0];
    const harness = dev.filters.find((filter) => filter.output.output === pan).output;
    const run = (state) => {
      ctx.currentTime += 0.1;
      sound.frame({ elapsed: 3, speed: 220, bank: 0, distance: 1000, towLoad: 0.6, ...state });
    };
    run({ steer: -0.8, leadBank: -0.5 });
    assert.ok(pan.pan.value < -0.3);
    run({ steer: 0.8, leadBank: 0.5 });
    assert.ok(pan.pan.value > 0.3);
    // After 2 seconds the lead animal gathers at this distance. At 5 seconds
    // it glides with the same tow load and keeps only the baseline harness rustle.
    run({ elapsed: 2, distance: (8 - 2 * 0.55 - 0.29) / 0.0078 });
    const gather = harness.gain.value;
    run({ elapsed: 5, distance: (11 - 5 * 0.55 - 0.29) / 0.0078 });
    assert.ok(gather > harness.gain.value * 1.5);
    assert.equal(pan.pan.value, 0);
  } finally {
    sound.dispose();
    delete globalThis.window;
  }
});
