import test from 'node:test';
import assert from 'node:assert/strict';
import { makeStageAudio } from '../src/race/audio.js';

function audioDevice() {
  const sources = [],
    filters = [],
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
  return { sources, filters, contexts, Audio };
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
