import test from 'node:test';
import assert from 'node:assert/strict';
import { createRace, defaultProfile, stepRace } from '../src/domain/index.js';

import { flightX, flightY } from '../src/domain/course.js';

function run(race, input, ticks) {
  for (let i = 0; i < ticks; i++) stepRace(race, input, 1 / 60);
  return race;
}
function cruise() {
  const race = createRace(defaultProfile());
  race.speed = 235;
  return race;
}

test('the first rein input turns the leader immediately and the hull follows the leaders arc', () => {
  const r = run(cruise(), { steer: 0.75 }, 1);
  assert.equal(r.steer, 0.75);
  assert.ok(r.leadBank > 0 && r.bank === 0);
  assert.ok(r.leadHeading > 0 && Math.abs(r.heading) < 0.001);
  run(r, { steer: 0.75 }, 12);
  const entryHeading = r.heading;
  run(r, { steer: 0.75 }, 12);
  assert.ok(entryHeading > 0 && r.heading > entryHeading * 1.8, 'holding bank should develop a deeper turn');
  assert.ok(r.towLoad > 0 && r.towLoad <= 1);
});

test('sleigh travel follows its heading; arcing takes more distance than the straight line', () => {
  const r = cruise();
  run(r, { steer: 0.7 }, 20);
  const d = r.distance,
    x = flightX(d, r.lateral);
  const courseSlope = (flightX(d + 1, r.lateral) - flightX(d - 1, r.lateral)) / 2;
  run(r, { steer: 0.7 }, 1);
  const vx = (flightX(r.distance, r.lateral) - x) * 60,
    forward = (r.distance - d) * 60;
  assert.ok(Math.abs(Math.atan2(vx, forward) - Math.atan(courseSlope) - r.heading) < 0.01);
  assert.ok(Math.abs(Math.hypot(vx, forward) - r.speed / 3.6) < 0.25);
});

test('an air-braked carve has more heading change per forward metre and pulls a tighter arc', () => {
  const open = run(cruise(), { steer: 0.65 }, 24);
  const brake = run(cruise(), { steer: 0.65, brake: true }, 24);
  assert.ok(brake.heading / brake.distance > (open.heading / open.distance) * 1.3);
  assert.ok(brake.speed < open.speed);
});

test('a short pulse initiates a turn and neutral assistance catches it without restoring the old lane', () => {
  const r = run(cruise(), { steer: 0.35 }, 6);
  const before = r.lateral;
  run(r, {}, 30);
  assert.ok(r.lateral > before);
  assert.ok(r.lateral - before < 0.09);
  assert.ok(Math.abs(r.heading) < 0.008);
  assert.ok(Math.abs(r.leadHeading) < 0.004);
});

test('a dive deposits airspeed then a pull-up trades speed for altitude', () => {
  const r = cruise();
  r.altitude = 0.7;
  run(r, { pitch: -1 }, 24);
  const bottomSpeed = r.speed,
    low = r.altitude;
  assert.ok(r.climbRate < -4);
  assert.ok(bottomSpeed > 250);
  run(r, { pitch: 1 }, 30);
  assert.ok(r.altitude > low && r.climbRate > 4);
  assert.ok(r.speed < bottomSpeed - 10);
});

test('the parcel carries the sleigh heading through release, including the outward line in a bank', () => {
  const r = cruise();
  r.distance = r.targets[0].distance - 250;
  const straight = structuredClone(r);
  run(r, { steer: 0.7 }, 20);
  run(straight, {}, 20);
  const lateralSeparation = r.aim.impactX - straight.aim.impactX;
  assert.ok(lateralSeparation > (r.lateral - straight.lateral) * 34 + 8);
});

test('at the edge of the corridor the team eases onto the tangent and countersteer releases the edge', () => {
  const r = cruise();
  run(r, { steer: 1 }, 240);
  assert.ok(r.lateral > 0.95);
  assert.ok(Math.abs(r.heading) < 0.09, 'hull should not face into scenery while travelling along its edge');
  const before = r.lateral;
  run(r, { steer: -1 }, 25);
  assert.ok(r.lateral < before - 0.08);
});
