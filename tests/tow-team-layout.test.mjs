import assert from 'node:assert/strict';
import test from 'node:test';
import { registerHooks } from 'node:module';
registerHooks({
  resolve(id, context, next) {
    return next(id.startsWith('/vendor/') ? new URL('../public' + id, import.meta.url).href : id, context);
  },
});
const T = await import('/vendor/three.module.js');
const { createTraceLayout } = await import('../src/render/tow-harness-layout.js');
const { spriteFacing } = await import('../src/render/canvas-team.js');

test('each swingletree trails its shoulder towards its actual tow fitting at a fixed draw length', () => {
  const layout = createTraceLayout();
  function turn(x) {
    const team = [
      [-0.8, -5.3],
      [0.8, -5.3],
      [-0.55 + x, -10.0],
      [0.55 + x, -10.0],
    ].map(([x, z]) => {
      const sockets = {};
      for (const [name, dx, dy, dz] of [
        ['traceLeft', -0.288, 1.04, -0.225],
        ['traceRight', 0.288, 1.04, -0.225],
        ['guideLeft', -0.24, 1.24, 0.175],
        ['guideRight', 0.24, 1.24, 0.175],
        ['bitLeft', -0.104, 1.51, -1.04],
        ['bitRight', 0.104, 1.51, -1.04],
      ]) {
        sockets[name] = { point: new T.Vector3(x + dx, dy, z + dz) };
      }
      return { sockets, pose: { tension: 0.8, tensionLeft: 0.62, tensionRight: 0.82 } };
    });
    layout.update(team, { bank: 0.4 });
    const bars = layout.crossbars;
    for (let i = 0; i < 4; i++) {
      const item = team[i],
        bar = bars[i],
        collar = item.sockets.traceLeft.point.clone().lerp(item.sockets.traceRight.point, 0.5);
      const hitch = i < 2 ? layout.rearEyes[i] : layout.junction;
      assert.ok(Math.abs(collar.distanceTo(bar.center) - 1.69) < 1e-5);
      assert.ok(
        bar.center.clone().sub(collar).normalize().dot(hitch.clone().sub(collar).normalize()) > 0.9999,
      );
      assert.ok(Math.abs(bar.left.distanceTo(bar.right) - 0.65) < 1e-5);
    }
    const left = team[0].sockets.traceRight.point,
      right = team[1].sockets.traceLeft.point;
    assert.ok(left.clone().lerp(right, 0.5).distanceTo(layout.junction) < 0.08);
    return bars[2].center.clone();
  }
  const a = turn(2.4),
    b = turn(-2.4);
  assert.ok(a.x > b.x + 2);
});

test('Canvas exposes the flank that actually faces the camera when leaders reverse across the tow', () => {
  const eye = { x: 0, z: 0.16 };
  assert.equal(spriteFacing({ x: 0, z: -10, turn: 0 }, eye).angle, 0);
  for (const sign of [-1, 1]) {
    const p = { x: sign * 0.6, z: -8, turn: -sign * 0.75 };
    assert.equal(spriteFacing(p, eye).flip, sign < 0);
    assert.equal(spriteFacing(p, eye).angle, 48);
    // The same facing seen further around the curve can return to a rear silhouette.
    assert.equal(spriteFacing(p, { x: p.x - sign * 6.6, z: 0 }).angle, 0);
  }
});

test('the wheel pair retains its old bank animation until it reaches the leader’s turn', async () => {
  const { createRace, stepRace } = await import('../src/domain/rally.js');
  const { teamPose } = await import('../src/render/team-pose.js');
  const race = createRace();
  for (let i = 0; i < 150; i++) stepRace(race, {}, 1 / 60);
  for (let i = 0; i < 3; i++) stepRace(race, { steer: 1 }, 1 / 60);
  assert.equal(teamPose(race, 2).gait, 'BankRight');
  assert.notEqual(teamPose(race, 0).gait, 'BankRight');
  for (let i = 0; i < 12; i++) stepRace(race, { steer: 1 }, 1 / 60);
  assert.equal(teamPose(race, 0).gait, 'BankRight');
});
