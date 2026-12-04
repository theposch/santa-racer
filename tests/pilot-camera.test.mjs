import assert from 'node:assert/strict';
import test from 'node:test';
import { registerHooks } from 'node:module';

registerHooks({
  resolve(id, ctx, next) {
    return next(id.startsWith('/vendor/') ? new URL('../public' + id, import.meta.url).href : id, ctx);
  },
});

const { createPilotCamera } = await import('../src/render/pilot-camera.js');
const { teamPose } = await import('../src/render/team-pose.js');
const state = {
  speed: 229,
  distance: 532,
  elapsed: 8.1,
  lateral: 0.13,
  altitude: 0.48,
  heading: 0.21,
  leadHeading: 0.39,
  bank: 0.67,
  leadBank: 0.9,
  pitch: 0.56,
  climbRate: 6.3,
  lateralSpeed: 0.46,
};

test('first-person eye remains at the driver seat throughout a climbing turn', () => {
  for (const motion of [true, false]) {
    const pilot = createPilotCamera();
    pilot.update(state, { camera: 'cockpit', motion }, 844, 390);
    const eye = pilot.hull.worldToLocal(pilot.camera.position.clone());
    assert.ok(Math.abs(eye.x) < 1e-8);
    assert.ok(Math.abs(eye.y - 1.49) < 1e-8);
    assert.ok(Math.abs(eye.z - 0.16) < 1e-8);
  }
});
test('both cameras see the lead pair crossing the hull centreline when the reins reverse', () => {
  for (const mode of ['cockpit', 'chase']) {
    const pilot = createPilotCamera();
    const project = (leadHeading) => {
      const race = {
        ...state,
        leadHeading,
        leadBank: Math.sign(leadHeading) * 0.9,
        steer: Math.sign(leadHeading),
      };
      pilot.update(race, { camera: mode }, 844, 390);
      const a = teamPose(race, 2);
      return pilot.localPoint(a.x, a.y + 1.2, a.z, 844, 390);
    };
    const before = project(0.39),
      after = project(-0.39);
    assert.ok(after.x < before.x - 30);
    assert.ok(Number.isFinite(before.y + after.y));
  }
});
test('rasterized course posts and the hull share a camera projection during full lock', () => {
  const view = createPilotCamera();
  const stateAtLock = { ...state, heading: 0.59, leadHeading: 0.64, bank: 0.96 };
  const w = 844,
    h = 390;
  const { roll } = view.update(stateAtLock, { camera: 'cockpit' }, w, h);
  const p = view.hull.position.clone().set(4, 2, -38).applyMatrix4(view.hull.matrixWorld);
  const [x, y] = view.courseProjector(w, h)(p.x, p.y, -p.z);
  const screenX = w * 0.5 + Math.cos(roll) * (x - w * 0.5) - Math.sin(roll) * (y - h * 0.5);
  const screenY = h * 0.5 + Math.sin(roll) * (x - w * 0.5) + Math.cos(roll) * (y - h * 0.5);
  const expected = view.localPoint(4, 2, -38, w, h);
  assert.ok(Math.abs(expected.x - screenX) < 1e-7 && Math.abs(expected.y - screenY) < 1e-7);
});
test('the chase camera keeps all four shoulders clear of the driver during a steep dive', () => {
  const dive = {
    ...state,
    distance: 310,
    elapsed: 4.2,
    speed: 230,
    leadBank: 0.32,
    bank: 0.18,
    altitude: 0.49,
    pitch: -0.5,
    climbRate: -15,
    heading: 0.08,
    leadHeading: 0.13,
    lateral: 0,
    lateralSpeed: 0,
    towLoad: 0.7,
  };
  for (const motion of [false, true]) {
    const view = createPilotCamera();
    view.update(dive, { camera: 'chase', motion }, 640, 340);
    const cap = view.localPoint(0, 1.87, 0.23, 640, 340);
    for (let i = 0; i < 4; i++) {
      const animal = teamPose(dive, i);
      const shoulder = view.localPoint(animal.x, animal.y + 1.21 * animal.scale, animal.z, 640, 340);
      assert.ok(
        shoulder.y < cap.y - 3,
        'shoulder ' + i + ' needs clearance, currently ' + (cap.y - shoulder.y).toFixed(2) + ' px',
      );
      assert.ok(shoulder.y > 25 && shoulder.x > 60 && shoulder.x < 580);
    }
  }
});
