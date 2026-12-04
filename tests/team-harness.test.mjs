import assert from 'node:assert/strict';
import test from 'node:test';
import { registerHooks } from 'node:module';
import { readFile } from 'node:fs/promises';
import { driverReinEndpoint } from '../src/render/driver-pose.js';
import { createRace, stepRace } from '../src/domain/rally.js';
import { courseAttitude } from '../src/domain/tow-geometry.js';

registerHooks({
  resolve(id, ctx, next) {
    return next(id.startsWith('/vendor/') ? new URL('../public' + id, import.meta.url).href : id, ctx);
  },
});
const T = await import('/vendor/three.module.js');
const { buildTeam } = await import('../src/render/team.js');

test('moving grips and animated skinned harness sockets coincide with leather rope endpoints', async () => {
  const glb = await readFile(new URL('../public/models/reindeer.glb', import.meta.url));
  const uri = URL.createObjectURL(new Blob([glb]));
  // Use the production GLTF loader, animation mixer and meshes. This test reads
  // deformed geometry on the CPU, so no pixel decoding or GPU is required.
  globalThis.self = globalThis;
  globalThis.ProgressEvent = class extends Event {
    constructor(type, init) {
      super(type);
      Object.assign(this, init);
    }
  };
  globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
  T.DefaultLoadingManager.setURLModifier((url) => (url === '/models/reindeer.glb' ? uri : url));
  const team = buildTeam();
  try {
    await team.ready;
    const deer = team.group.getObjectByName('Reindeer 1');
    const meshes = [];
    deer.traverse((node) => {
      if (node.isSkinnedMesh) meshes.push(node);
    });
    const skeleton = meshes[0].skeleton;
    const withers = deer.getObjectByName('Withers');
    const restToBone = skeleton.boneInverses[skeleton.bones.indexOf(withers)];
    const nearForeleg = deer.getObjectByName('Lforearm');
    assert.ok(nearForeleg, 'original foreleg available');
    const ribbons = team.group.getObjectByName('Load-bearing harness leather').geometry.attributes.position;
    function sectionCenter(first) {
      const p = new T.Vector3();
      for (let n = 0; n < 4; n++) p.add(new T.Vector3().fromBufferAttribute(ribbons, first + n));
      return p.multiplyScalar(0.25);
    }
    function assertSeam(expected) {
      // Check cross sections rather than names or a duplicated index for a particular ribbon.
      let nearest = Infinity;
      for (let i = 0; i < ribbons.count; i += 4)
        nearest = Math.min(nearest, expected.distanceTo(sectionCenter(i)));
      assert.ok(nearest < 0.00001, `seam distance ${nearest}m`);
    }
    const poses = [];
    for (const [turn, climbRate, boosting, braking] of [
      [0.8, -16, false, false],
      [-0.85, 16, false, false],
      [0.9, 0, true, false],
      [0.2, 0, false, true],
    ]) {
      const state = {
        elapsed: 3.2,
        distance: 220,
        speed: 240,
        leadHeading: turn * 0.36,
        heading: turn * 0.02,
        steer: turn,
        leadBank: turn,
        bank: turn * 0.2,
        towLoad: 0.7,
        climbRate,
        boosting,
        braking,
      };
      // Check the independently filtered driver pose is honoured even when it differs from sleigh bank.
      const hands = { bank: turn, brakePressure: braking ? 0.43 : 0.1 };
      for (let n = 0; n < 25; n++) team.update(state, 1 / 60, hands);
      poses.push(nearForeleg.quaternion.clone());
      assertSeam(
        new T.Vector3(-0.288, 1.041, -0.225).applyMatrix4(restToBone).applyMatrix4(withers.matrixWorld),
      );
      for (const side of [-1, 1]) assertSeam(driverReinEndpoint(hands, side, new T.Vector3()));
    }
    for (let i = 1; i < poses.length; i++)
      assert.ok(poses[i - 1].angleTo(poses[i]) > 0.035, 'legs change between maneuvers');
    // Measure the transformed production animal, with its actual scale, rather
    // than trusting the formation helper to report the correct world frame.
    const { createPilotCamera } = await import('../src/render/pilot-camera.js');
    const pilot = createPilotCamera(),
      race = createRace();
    pilot.hull.add(team.group);
    for (let n = 0; n < 130; n++) stepRace(race, {}, 1 / 60);
    for (let n = 0; n < 48; n++) {
      stepRace(race, { steer: n < 15 ? 1 : n < 32 ? -1 : 0, pitch: n < 19 ? 0.35 : -0.42 }, 1 / 60);
      pilot.update(race, { camera: 'cockpit', time: race.elapsed }, 844, 390);
      team.update(race, 1 / 60);
      for (const [offset, rank] of [
        [0, race.tow.wheel],
        [2, race.tow.front],
      ]) {
        const midpoint = new T.Vector3();
        for (let j = 0; j < 2; j++) {
          const object = team.group.getObjectByName('Reindeer ' + (offset + j + 1));
          midpoint.add(object.localToWorld(new T.Vector3(0, 1.1, 0)));
          const q = object.getWorldQuaternion(new T.Quaternion());
          const forward = new T.Vector3(0, 0, -1).applyQuaternion(q);
          const heading = rank.heading - courseAttitude(rank.d, rank.lateral).courseYaw;
          assert.ok(
            Math.abs(Math.atan2(forward.x, -forward.z) - heading) < 0.018,
            'animal faces its own traced heading',
          );
        }
        midpoint.multiplyScalar(0.5);
        assert.ok(
          midpoint.distanceTo(new T.Vector3(rank.x, rank.y, -rank.d)) < 0.075,
          'torsos stay on tracked rank through countersteer',
        );
      }
    }
  } finally {
    team.dispose();
    URL.revokeObjectURL(uri);
    T.DefaultLoadingManager.setURLModifier(undefined);
    delete globalThis.createImageBitmap;
    delete globalThis.self;
    delete globalThis.ProgressEvent;
  }
});
