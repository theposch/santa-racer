import test from 'node:test';
import assert from 'node:assert/strict';
import { TEAM_LAYOUT, teamPose, traceSag } from '../src/render/team-pose.js';

const stock = {
  elapsed: 6,
  distance: 370,
  speed: 228,
  heading: 0,
  leadHeading: 0,
  leadBank: 0,
  bank: 0,
  steer: 0,
  towLoad: 0.58,
  pitch: 0,
};
test('leaders cut into an initiated turn before the wheels and before the neutral hull', () => {
  const turning = { ...stock, steer: 1, leadHeading: 0.3, leadBank: 0.7 };
  const leader = teamPose(turning, 2),
    wheel = teamPose(turning, 0);
  assert.ok(leader.x - TEAM_LAYOUT[2].x > wheel.x - TEAM_LAYOUT[0].x + 0.35);
  assert.ok(wheel.x > TEAM_LAYOUT[0].x);
  assert.ok(leader.turn < wheel.turn && wheel.turn < 0);
  assert.ok(leader.headYaw < 0);
});

test('turn signals mirror around the hitch and do not add hull heading twice', () => {
  const a = teamPose({ ...stock, steer: 1, leadBank: 0.6, leadHeading: 0.32, heading: 0.22 }, 2);
  const b = teamPose({ ...stock, steer: -1, leadBank: -0.6, leadHeading: -0.32, heading: -0.22 }, 3);
  assert.ok(Math.abs(a.x + b.x) < 0.035);
  assert.ok(Math.abs(a.turn + b.turn) < 0.002);
  const absolute = teamPose({ ...stock, heading: 0.48, leadHeading: 0.48 }, 2);
  assert.equal(absolute.x, TEAM_LAYOUT[2].x);
});

test('a pair stays abreast and the centreline draw lengths stay constant through a hard bank', () => {
  const center = (s, idx) => {
    const a = teamPose(s, idx),
      b = teamPose(s, idx + 1);
    return [(a.x + b.x) / 2, (a.z + b.z) / 2];
  };
  for (const turn of [-1, 0, 1]) {
    const s = { ...stock, leadBank: turn, steer: turn, leadHeading: turn * 0.48 };
    const lead = center(s, 2),
      wheel = center(s, 0);
    assert.ok(Math.abs(Math.hypot(lead[0] - wheel[0], lead[1] - wheel[1]) - 2.95) < 0.015);
    const l = teamPose(s, 0),
      r = teamPose(s, 1);
    assert.ok(Math.abs(Math.hypot(l.x - r.x, l.z - r.z) - 1.6) < 0.02);
  }
});

test('the steering rein on the inside loads first, braking loosens hauling traces and boost removes slack', () => {
  const right = teamPose({ ...stock, steer: 1, leadBank: 0.6 }, 2);
  assert.ok(right.tensionRight > right.tensionLeft);
  assert.ok(traceSag(0.95, 2.3) < traceSag(0.25, 2.3));
  assert.ok(traceSag(0.3, 6) > traceSag(0.3, 1.5));
  const brake = teamPose({ ...stock, braking: true, towLoad: 0.2 }, 0),
    boost = teamPose({ ...stock, boosting: true, towLoad: 0.94 }, 0);
  assert.equal(brake.gait, 'Brake');
  assert.equal(boost.gait, 'Boost');
  assert.ok(boost.tension > brake.tension);
});

test('absolute phase survives camera switches, clip transitions and different draw rates', () => {
  const p = teamPose(stock, 0),
    tmp = {};
  assert.strictEqual(teamPose(stock, 0, tmp), tmp);
  assert.equal(p.phase, tmp.phase);
  const transition = teamPose({ ...stock, boosting: true }, 0);
  assert.equal(p.phase, transition.phase);
  assert.notEqual(p.phase, teamPose(stock, 1).phase);
  assert.ok(p.phase >= 0 && p.phase < 1 && p.cadence > 0);
  assert.equal(teamPose({}, 0).gait, 'Idle');
});

test('a dive tucks the hooves continuously and the pull-up engages a driving stride at every phase', () => {
  for (const t of [2, 4.9, 7.6, 12, 17.2])
    for (let i = 0; i < TEAM_LAYOUT.length; i++) {
      const shared = { ...stock, elapsed: t, leadBank: 0.63, steer: 0.63 };
      const dive = teamPose({ ...shared, climbRate: -15 }, i);
      const climb = teamPose({ ...shared, climbRate: 15 }, i);
      assert.equal(dive.gait, 'Glide');
      assert.equal(climb.gait, 'Stride');
      assert.ok(climb.pitch > dive.pitch + 0.1 && climb.y > dive.y + 0.23);
      assert.equal(teamPose({ ...shared, climbRate: -15, boosting: true }, i).gait, 'Boost');
    }
});

test('comfort settings and control gestures preserve real gait articulation', () => {
  const input = { ...stock, elapsed: 6.3, climbRate: 16, steer: 0.35 };
  const live = teamPose(input, 2),
    reduced = teamPose({ ...input, motion: false, reducedMotion: true }, 2);
  assert.deepEqual(live, reduced);
  const later = teamPose({ ...input, elapsed: 6.4, distance: 376, motion: false }, 2);
  assert.notEqual(later.phase, live.phase);
  assert.notEqual(later.pitch, live.pitch);
});

test('the centred driver can see a lead flank between the wheel pair on a straight', () => {
  const eyeZ = 0.16;
  const wheel = teamPose(stock, 1),
    lead = teamPose(stock, 3);
  // Rear-view half-width at a winter-coated stifle is 0.25m. Leave both
  // flanks at least a few horizontal pixels of clear separation at phone scale.
  const nearInner = (wheel.x - 0.25 * wheel.scale) / (eyeZ - wheel.z);
  const farOuter = (lead.x + 0.25 * lead.scale) / (eyeZ - lead.z);
  assert.ok(nearInner > farOuter + 0.006);
});
