import assert from 'node:assert/strict';
import test from 'node:test';
import { viewMotion, guideLights, snowVolume, updateSnow } from '../src/render/speed-cues.js';

const base = {
  speed: 80,
  distance: 400,
  lateral: 0,
  lateralSpeed: 0,
  bank: 0,
  pitch: 0,
  altitude: 0.42,
  elapsed: 10,
};
test('the chase camera sits on the centreline and takes a wider view as speed builds', () => {
  const stopped = viewMotion(base, false, true);
  const fast = viewMotion({ ...base, speed: 260 }, false, true);
  const boost = viewMotion({ ...base, speed: 320, boosting: true }, false, true);
  assert.equal(Math.abs(stopped.eyeSide), 0);
  assert.ok(fast.fov > stopped.fov + 6);
  assert.ok(boost.fov > fast.fov + 3);
});
test('steering yaws the sled into lateral travel, reveals its bank and lifts its nose in a climb', () => {
  const right = viewMotion({ ...base, bank: 0.75, lateralSpeed: 0.6, pitch: 0.55 }, false, true);
  const left = viewMotion({ ...base, bank: -0.75, lateralSpeed: -0.6, pitch: -0.55 }, false, true);
  assert.ok(right.slipYaw < 0 && left.slipYaw > 0);
  assert.ok(right.roll < 0 && left.roll > 0);
  assert.ok(right.pitch > 0 && left.pitch < 0);
  assert.ok(right.eyeSide < 0 && left.eyeSide > 0);
});
test('reduced motion keeps a stable horizon and fixed focal length across boost', () => {
  const slow = viewMotion(base, true, false),
    boost = viewMotion({ ...base, speed: 340, boosting: true, bank: 0.8 }, true, false);
  assert.equal(slow.fov, boost.fov);
  assert.equal(boost.cameraRoll, 0);
  assert.equal(boost.eyeSide, 0);
});
test('near-field snow advances through space with travelled metres and stops when paused', () => {
  const particles = snowVolume(20);
  const a = new Float32Array(particles.length * 2),
    b = new Float32Array(a.length);
  updateSnow(a, particles, 10, 240, false);
  updateSnow(b, particles, 10, 240, false);
  assert.deepEqual(a, b);
  updateSnow(b, particles, 11, 240, false);
  assert.ok(Math.abs(a[2] - b[2]) > 0.9);
});
test('guides give frequent spatial references on either side of the racing line', () => {
  const tags = guideLights();
  assert.ok(tags.length > 320 && tags.length < 1300);
  assert.ok(tags.every((t) => Number.isFinite(t.x + t.y + t.d) && t.y > 0));
  assert.ok(tags.some((t) => t.side === -1) && tags.some((t) => t.side === 1));
});

test('the hull keeps its physical heading while the lead team starts a reversal', () => {
  const turn = viewMotion(
    { ...base, heading: 0.22, leadHeading: -0.28, bank: 0.49, leadBank: -0.55, lateralSpeed: 0 },
    false,
    true,
  );
  assert.equal(turn.slipYaw, -0.22);
  assert.ok(turn.towAngle < -0.4);
  assert.ok(turn.lookYaw > turn.slipYaw);
});
test('actual climb velocity pitches the model even with the stick released', () => {
  const up = viewMotion({ ...base, pitch: 0, climbRate: 6.8, speed: 228 }, true, false);
  assert.ok(up.pitch > 0.06);
  assert.equal(up.cameraRoll, 0);
});
test('sprint exit adds a short lens kick on both cameras while reduced motion holds focal length', () => {
  const crossing = { ...base, lineSurgeUntil: base.elapsed + 1.5 };
  for (const first of [true, false]) {
    assert.ok(viewMotion(crossing, first, true).fov > viewMotion(base, first, true).fov + 2);
    assert.equal(viewMotion(crossing, first, false).fov, viewMotion(base, first, false).fov);
    assert.equal(
      viewMotion({ ...crossing, elapsed: base.elapsed + 2 }, first, true).fov,
      viewMotion(base, first, true).fov,
    );
  }
});
