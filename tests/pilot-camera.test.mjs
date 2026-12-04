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

test('a second render of one physics tick cannot advance the chase boom or change the lens', () => {
  const pilot = createPilotCamera();
  pilot.update({ ...state, bank: 0, heading: 0, leadHeading: 0 }, { camera: 'chase', time: 8 }, 844, 390);
  pilot.update({ ...state, boosting: true }, { camera: 'chase', time: 8 + 1 / 60 }, 844, 390);
  const position = pilot.camera.position.clone(),
    orientation = pilot.camera.quaternion.clone(),
    fov = pilot.camera.fov;
  pilot.update({ ...state, boosting: true }, { camera: 'chase', time: 8 + 1 / 60 }, 844, 390);
  assert.ok(pilot.camera.position.distanceTo(position) < 1e-9, 'duplicate sample moved chase boom');
  assert.ok(1 - Math.abs(pilot.camera.quaternion.dot(orientation)) < 1e-12);
  assert.equal(pilot.camera.fov, fov);
});

test('a rein input moves the team without swinging either camera away from the same hull', () => {
  for (const camera of ['cockpit', 'chase']) {
    const view = createPilotCamera();
    const steady = { ...state, heading: 0, bank: 0, leadBank: 0, leadHeading: 0, steer: 0 };
    view.update(steady, { camera, time: 2 }, 844, 390);
    const position = view.camera.position.clone(),
      orientation = view.camera.quaternion.clone();
    const dash = view.localPoint(0, 1.01, -1.04, 844, 390);
    for (const steer of [-1, 1]) {
      const input = { ...steady, steer, leadBank: steer * 0.65, leadHeading: steer * 0.34 };
      view.update(input, { camera, time: 2 + 1 / 60 }, 844, 390);
      assert.ok(view.camera.position.distanceTo(position) < 1e-9);
      assert.ok(1 - Math.abs(view.camera.quaternion.dot(orientation)) < 1e-12);
      const panel = view.localPoint(0, 1.01, -1.04, 844, 390);
      assert.ok(Math.abs(panel.x - dash.x) < 1e-7);
    }
  }
});

test('the leaders cross the cowl ahead of the wheel pair on turn-in and settle after release', async () => {
  const { createRace, stepRace } = await import('../src/domain/rally.js');
  const width = 844,
    height = 390;
  for (const steer of [-1, 1]) {
    const race = createRace(),
      view = createPilotCamera(),
      chase = createPilotCamera();
    stepRace(race, {}, 7.5);
    function paint() {
      view.update(race, { camera: 'cockpit' }, width, height);
      chase.update(race, { camera: 'chase' }, width, height);
      const dash = view.localPoint(0, 1.01, -1.04, width, height);
      const sight = [0, 1, 2, 3].map((i) => {
        const pose = teamPose(race, i);
        const y = pose.y + 1.1 * pose.scale;
        const shoulder = chase.localPoint(pose.x, y, pose.z, width, height);
        assert.ok(
          shoulder.x > 45 && shoulder.x < width - 45 && shoulder.y > 20 && shoulder.y < height - 45,
          'All four animals must remain visible in chase throughout the maneuver',
        );
        return view.localPoint(pose.x, y, pose.z, width, height).x - dash.x;
      });
      return { lead: (sight[2] + sight[3]) * 0.5, wheel: (sight[0] + sight[1]) * 0.5 };
    }
    const initial = paint();
    const startingHeading = race.heading;
    function advance(ticks, rein) {
      let last;
      for (let i = 0; i < ticks; i++) {
        stepRace(race, { steer: rein }, 1 / 60);
        last = paint();
      }
      return last;
    }
    const early = advance(9, steer);
    const advanceLead = (early.lead - initial.lead) * steer;
    const advanceWheel = (early.wheel - initial.wheel) * steer;
    assert.ok(advanceLead > 27, 'leaders should pass across the dash by a visible phone-sized distance');
    assert.ok(advanceLead > advanceWheel + 7, 'the leaders should visibly turn ahead of the wheel pair');
    assert.ok((race.leadHeading - race.heading) * steer > 0.1, 'the hull should still be catching up');
    assert.ok(
      Math.abs(race.heading - startingHeading) < 0.045 && Math.abs(race.bank) < 0.18,
      'the dashboard should still face the entry heading as the leaders move aside',
    );
    advance(17, steer);
    assert.ok(
      (race.heading - startingHeading) * steer > 0.24,
      'the sleigh should follow once its hitch reaches the turn',
    );
    const release = advance(54, 0);
    assert.ok(
      Math.abs(release.lead - initial.lead) < 15,
      'the released team settles towards the cowl center',
    );
  }
});

async function assertTeamInView(width, height, steering, brake) {
  const { createRace, stepRace } = await import('../src/domain/rally.js');
  const { Vector3, Euler } = await import('/vendor/three.module.js');
  for (const camera of ['cockpit', 'chase']) {
    const pilot = createPilotCamera(),
      race = createRace(),
      point = new Vector3(),
      rotation = new Euler();
    stepRace(race, {}, 7.5);
    pilot.update(race, { camera }, width, height);
    for (let n = 0; n < 85; n++) {
      stepRace(race, { steer: n < 33 ? -steering : n < 55 ? steering : 0, brake: brake && n < 55 }, 1 / 60);
      pilot.update(race, { camera }, width, height);
      for (let id = 0; id < 4; id++) {
        const deer = teamPose(race, id);
        rotation.set(deer.pitch, deer.turn, deer.roll, 'YXZ');
        for (const [y, z] of [
          [1.18, 0],
          [1.57, -0.73],
        ]) {
          point.set(0, y * deer.scale, z * deer.scale).applyEuler(rotation);
          const p = pilot.localPoint(deer.x + point.x, deer.y + point.y, deer.z + point.z, width, height);
          assert.ok(
            p.x > 12 && p.x < width - 12 && p.y > 5 && p.y < height - 10,
            camera +
              ' loses animal ' +
              id +
              ' on frame ' +
              n +
              ' at ' +
              p.x.toFixed(1) +
              ', ' +
              p.y.toFixed(1),
          );
        }
      }
      if (camera === 'cockpit') {
        const dash = pilot.localPoint(0, 1.01, -1.04, width, height);
        assert.ok(dash.x > 50 && dash.x < width - 50 && dash.y > height * 0.4 && dash.y < height - 5);
      }
    }
  }
}

test('all four heads and shoulders stay in view through a tight braking reversal', () =>
  assertTeamInView(640, 360, 1, true));
test('portrait preserves lateral coverage during normal and full-brake reversals', async () => {
  await assertTeamInView(390, 844, 0.65, false);
  await assertTeamInView(390, 844, 1, true);
});
test('rotating a phone mid-turn preserves the eye, gaze, and projected size of the dashboard', () => {
  const pilot = createPilotCamera();
  for (const camera of ['cockpit', 'chase']) {
    pilot.update(state, { camera, time: 2 }, 844, 390);
    const eye = pilot.camera.position.clone(),
      gaze = pilot.camera.quaternion.clone(),
      fov = pilot.camera.fov;
    const landscape = pilot.localPoint(0, 1.01, -1.04, 844, 390);
    pilot.update(state, { camera, time: 2 }, 390, 844);
    const portrait = pilot.localPoint(0, 1.01, -1.04, 390, 844);
    assert.ok(Math.abs(portrait.x - 195 - (landscape.x - 422)) < 1e-6);
    assert.ok(Math.abs(portrait.y - 422 - (landscape.y - 195)) < 1e-6);
    assert.ok(eye.distanceTo(pilot.camera.position) < 1e-9);
    assert.ok(1 - Math.abs(gaze.dot(pilot.camera.quaternion)) < 1e-12);
    assert.ok(portrait.x > 0 && portrait.x < 390 && portrait.y > 0 && portrait.y < 844);
    pilot.update(state, { camera, time: 2 }, 844, 390);
    assert.ok(Math.abs(pilot.camera.fov - fov) < 1e-9);
  }
});
