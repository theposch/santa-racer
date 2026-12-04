import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { createInputs } from '../src/race/input.js';

class Element extends EventTarget {
  constructor(action) {
    super();
    this.dataset = { hold: action };
    this.style = { setProperty() {} };
    this.classList = { add() {}, remove() {}, toggle() {} };
    this.pointers = new Set();
  }
  setPointerCapture(id) {
    this.pointers.add(id);
  }
  getBoundingClientRect() {
    return { left: 0, top: 0, width: 96, height: 96 };
  }
}
function send(element, type, props = {}) {
  const event = Object.assign(new Event(type, { cancelable: true }), props);
  element.dispatchEvent(event);
}
let input, pad, boost, brake, drop;
beforeEach(() => {
  globalThis.window = new EventTarget();
  pad = new Element();
  boost = new Element('boost');
  brake = new Element('brake');
  drop = new Element('drop');
  const root = {
    querySelector: () => pad,
    querySelectorAll: (s) => (s === '[data-hold]' ? [boost, brake, drop] : []),
  };
  input = createInputs(root, { enabled: () => true, pause() {}, changeCamera() {}, wakeAudio() {} });
});
test('short taps survive multiple render samples until one physics step accepts them', () => {
  send(window, 'keydown', { code: 'ArrowRight' });
  send(window, 'keyup', { code: 'ArrowRight' });
  send(boost, 'pointerdown', { pointerId: 2 });
  send(boost, 'pointerup', { pointerId: 2 });
  send(boost, 'lostpointercapture', { pointerId: 2 });
  send(brake, 'pointerdown', { pointerId: 3 });
  send(brake, 'pointerup', { pointerId: 3 });
  send(brake, 'lostpointercapture', { pointerId: 3 });
  for (let i = 0; i < 2; i++) {
    const sample = input.read();
    assert.equal(sample.steer, 1);
    assert.equal(sample.boost, true);
    assert.equal(sample.brake, true);
  }
  input.acknowledge();
  assert.equal(input.read().steer, 0);
  assert.equal(input.read().boost, false);
  assert.equal(input.read().brake, false);
});
test('pressing the opposite direction reverses steering immediately even with earlier key held', () => {
  send(window, 'keydown', { code: 'KeyA' });
  input.acknowledge();
  send(window, 'keydown', { code: 'ArrowRight' });
  assert.equal(input.read().steer, 1);
  send(window, 'keyup', { code: 'ArrowRight' });
  assert.equal(input.read().steer, -1);
});
test('neutral touch jitter, diagonal steering and direction reversal stay independent', () => {
  send(pad, 'pointerdown', { pointerId: 1, clientX: 49, clientY: 47 });
  assert.equal(input.read().steer, 0);
  send(pad, 'pointermove', { pointerId: 1, clientX: 77, clientY: 19 });
  assert.equal(input.read().steer, 1);
  assert.equal(input.read().pitch, 1);
  input.acknowledge();
  send(pad, 'pointermove', { pointerId: 1, clientX: 18, clientY: 48 });
  assert.equal(input.read().steer, -1);
  assert.equal(input.read().pitch, 0);
  send(pad, 'pointercancel', { pointerId: 1 });
  assert.equal(input.read().steer, 0);
});
test('releasing or canceling a second finger never cancels the steering thumb or another held button', () => {
  send(pad, 'pointerdown', { pointerId: 1, clientX: 78, clientY: 48 });
  send(boost, 'pointerdown', { pointerId: 2 });
  send(boost, 'pointerdown', { pointerId: 3 });
  send(boost, 'pointerup', { pointerId: 3 });
  send(boost, 'lostpointercapture', { pointerId: 3 });
  input.acknowledge();
  assert.equal(input.read().boost, true);
  assert.equal(input.read().steer, 1);
  send(boost, 'pointercancel', { pointerId: 2 });
  assert.equal(input.read().boost, false);
  send(drop, 'pointerdown', { pointerId: 4 });
  send(drop, 'pointercancel', { pointerId: 4 });
  assert.equal(input.read().drop, false);
  input.reset();
  assert.deepEqual(input.read(), { steer: 0, pitch: 0, boost: false, brake: false, drop: false });
});
