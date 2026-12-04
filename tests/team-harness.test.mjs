import assert from 'node:assert/strict';
import test from 'node:test';
import { registerHooks } from 'node:module';
import { readFile } from 'node:fs/promises';
import { driverReinEndpoint } from '../src/render/driver-pose.js';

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
  } finally {
    team.dispose();
    URL.revokeObjectURL(uri);
    T.DefaultLoadingManager.setURLModifier(undefined);
    delete globalThis.createImageBitmap;
    delete globalThis.self;
    delete globalThis.ProgressEvent;
  }
});
