import test from 'node:test';
import assert from 'node:assert/strict';
import { driverReinEndpoint, updateDriverControls } from '../src/render/driver-pose.js';

const grip = (state, side) => driverReinEndpoint(state, side, {});
test('inside hand takes up the rein, outside hand gives; a straight brake pulls both', () => {
  const neutral = grip({}, 1);
  assert.ok(Math.abs(neutral.z + 0.441) < 1e-8);
  assert.ok(Math.abs(neutral.y - 1.12) < 1e-8);
  const right = grip({ bank: 1 }, 1),
    left = grip({ bank: 1 }, -1);
  assert.ok(right.z > neutral.z + 0.085 && right.z < neutral.z + 0.18);
  assert.ok(left.z < neutral.z - 0.022 && left.z > neutral.z - 0.09);
  assert.equal(right.z, grip({ bank: -1 }, -1).z);
  assert.equal(right.y, grip({ bank: -1 }, -1).y);
  const checked = grip({ bank: -1, brakePressure: 1 }, 1);
  assert.ok(checked.z > neutral.z + 0.05);
  assert.equal(grip({ braking: true }, 1).z, grip({ braking: true }, -1).z);
});

test('air brake hand pressure engages and releases over time, independently of display rate', () => {
  function frame(rate) {
    const controls = { bank: 0, brakePressure: 0 };
    for (let i = 0; i < rate / 6; i++)
      updateDriverControls({ leadBank: 0.6, braking: true }, 1 / rate, controls);
    return controls;
  }
  const a = frame(30),
    b = frame(60);
  assert.equal(a.bank, 0.6);
  assert.ok(a.brakePressure > 0.8 && a.brakePressure < 1);
  assert.ok(Math.abs(a.brakePressure - b.brakePressure) < 1e-10);
  updateDriverControls({ bank: 0, braking: false }, 1 / 60, a);
  assert.ok(a.brakePressure > 0 && a.brakePressure < b.brakePressure);
});

test('both flight camera models keep the articulated finger grip coincident with the moving leather', async () => {
  const { registerHooks } = await import('node:module');
  registerHooks({
    resolve(spec, ctx, next) {
      return next(
        spec.startsWith('/vendor/') ? new URL('../public' + spec, import.meta.url).href : spec,
        ctx,
      );
    },
  });
  const { buildSleigh } = await import('../src/render/sleigh.js');
  const { updateDriverPose } = await import('../src/render/sleigh-driver.js');
  for (const cockpit of [true, false]) {
    const model = buildSleigh({}, { cockpit, animatedDriver: true });
    for (const controls of [{ bank: 1 }, { bank: -0.4, brakePressure: 0.7 }, {}]) {
      updateDriverPose(model, controls);
      model.updateMatrixWorld(true);
      for (const side of [-1, 1]) {
        const label = side < 0 ? 'Left' : 'Right';
        const expected = grip(controls, side);
        const m = model.getObjectByName(label + ' rein grip').matrixWorld.elements;
        assert.ok(Math.hypot(m[12] - expected.x, m[13] - expected.y, m[14] - expected.z) < 1e-8);
        const shoulder = model.getObjectByName(label + ' shoulder').matrixWorld.elements;
        assert.deepEqual(shoulder.slice(12, 15), [side * 0.25, 1.35, 0.065]);
      }
    }
  }
  const staticModel = buildSleigh({}, { cockpit: true, batch: false });
  assert.equal(staticModel.getObjectByName('Left shoulder'), undefined);
  assert.ok(staticModel.getObjectByName('Leather-bound rein grip'));
});
