import test from 'node:test';
import assert from 'node:assert/strict';
import { createRace, defaultProfile, stepRace } from '../src/domain/index.js';
import { flightX } from '../src/domain/course.js';
import { hullAttitude } from '../src/domain/tow-geometry.js';

const dt = 1 / 60;
function cruise(profile = defaultProfile()) {
  const race = createRace(profile);
  race.speed = 240;
  return race;
}
function fly(race, input, ticks) {
  for (let i = 0; i < ticks; i++) stepRace(race, input, dt);
  return race;
}
const metres = (race, from) => (race.lateral - from) * 34;

test('the sleigh itself moves on the first tick of a rein press and is a metre over within 100 ms', () => {
  const race = cruise();
  fly(race, {}, 30);
  const from = race.lateral;
  fly(race, { steer: 1 }, 1);
  assert.ok(metres(race, from) > 0.004, 'no dead time before the hull responds');
  assert.ok(race.bank > 0, 'the hull starts to roll at once');
  fly(race, { steer: 1 }, 5);
  assert.ok(metres(race, from) > 0.8, 'moved ' + metres(race, from).toFixed(2) + ' m in 100 ms');
  fly(race, { steer: 1 }, 24);
  assert.ok(metres(race, from) > 9 && metres(race, from) < 16, 'half a second carves about a dozen metres');
});

test('a small rein makes a proportionally small move for fine aim at a gate', () => {
  const full = fly(cruise(), { steer: 1 }, 18),
    small = fly(cruise(), { steer: 0.25 }, 18);
  assert.ok(small.lateral > full.lateral * 0.1 && small.lateral < full.lateral * 0.3);
});

test('releasing the rein glides to a stop within a few metres and holds that line', () => {
  const race = fly(cruise(), { steer: 1 }, 30);
  const released = race.lateral;
  fly(race, {}, 45);
  const coast = metres(race, released);
  assert.ok(coast > 1 && coast < 7, 'coasted ' + coast.toFixed(1) + ' m');
  const settled = race.lateral;
  fly(race, {}, 30);
  // Only the gentle outward push of the local bend remains.
  assert.ok(Math.abs(metres(race, settled)) < 3);
  assert.ok(Math.abs(race.bank) < 0.3);
});

test('a full reversal changes direction within a fifth of a second', () => {
  const race = fly(cruise(), { steer: 1 }, 30);
  fly(race, { steer: -1 }, 12);
  assert.ok(race.strafe < 0 && race.lateralSpeed < 0);
  assert.ok(race.bank < 0);
});

test('the lead pair leans into a new rein ahead of the hull without delaying it', () => {
  const race = fly(cruise(), { steer: 1 }, 3);
  assert.ok(race.leadBank > race.bank && race.bank > 0);
  assert.ok(race.tow.front.lateral > race.tow.wheel.lateral && race.tow.wheel.lateral > race.tow.rear.lateral);
  assert.equal(race.tow.rear.lateral, race.lateral);
  assert.ok(race.tow.front.d > race.tow.wheel.d && race.tow.wheel.d > race.distance);
  fly(race, {}, 60);
  assert.ok(Math.abs(race.tow.front.lateral - race.lateral) < 0.03, 'the team settles ahead of the hull');
});

test('sleigh travel follows its heading and total airspeed is conserved in a carve', () => {
  const r = fly(cruise(), { steer: 0.7 }, 20);
  const d = r.distance,
    x = flightX(d, r.lateral);
  const courseSlope = (flightX(d + 1, r.lateral) - flightX(d - 1, r.lateral)) / 2;
  fly(r, { steer: 0.7 }, 1);
  const vx = (flightX(r.distance, r.lateral) - x) * 60,
    forward = (r.distance - d) * 60;
  assert.ok(Math.abs(Math.atan2(vx, forward) - Math.atan(courseSlope) - r.heading) < 0.02);
  assert.ok(Math.abs(Math.hypot(vx, forward) - r.speed / 3.6) < 0.5);
  assert.ok(hullAttitude(r).slipYaw < 0, 'the nose points into a right-hand carve');
});

test('climb and dive respond at once, stop at the ceiling and floor, and barely cost speed', () => {
  const race = fly(cruise(), {}, 30);
  const height = race.altitude,
    speed = race.speed;
  fly(race, { pitch: 1 }, 6);
  assert.ok(race.altitude > height + 0.02 && race.climbRate > 0);
  fly(race, { pitch: 1 }, 54);
  assert.ok(race.speed > speed - 15, 'a one second climb keeps its pace');
  fly(race, { pitch: 1 }, 120);
  assert.equal(race.altitude, 1);
  fly(race, { pitch: -1 }, 240);
  assert.equal(race.altitude, 0.04);
  const floor = race.speed;
  fly(race, { pitch: -1 }, 120);
  assert.ok(Math.abs(race.speed - floor) < 4, 'no free speed from holding dive on the floor');
});

test('the course edge cushions the sleigh instead of stopping it, and one press flies clear', () => {
  const race = fly(cruise(), { steer: 1 }, 240);
  assert.ok(race.lateral > 0.95 && race.lateral <= 1);
  assert.ok(race.speed > 195, 'rubbing the edge costs a little pace, not the race');
  const edge = race.lateral;
  fly(race, { steer: -1 }, 20);
  assert.ok(race.lateral < edge - 0.12);
});

test('launch, nitro and air brake keep their distinct immediate effects', () => {
  const launch = fly(createRace(defaultProfile()), {}, 210);
  assert.ok(launch.speed >= 225);
  const boost = fly(cruise(), { boost: true }, 15);
  assert.ok(boost.speed >= 270);
  const brake = fly(cruise(), { boost: true, brake: true }, 18);
  assert.equal(brake.boosting, false);
  assert.ok(brake.speed <= 200);
  const exit = brake.speed;
  fly(brake, {}, 15);
  assert.ok(brake.speed >= exit + 8);
});

test('upgrades are perceptibly different on the stick', () => {
  const build = (slot, id) => {
    const profile = defaultProfile();
    profile.equipped[slot] = id;
    return cruise(profile);
  };
  const stock = fly(cruise(), { steer: 0.7 }, 12),
    snap = fly(build('harness', 'snapline'), { steer: 0.7 }, 12),
    carve = fly(build('runners', 'carvers'), { steer: 0.7 }, 30),
    plain = fly(cruise(), { steer: 0.7 }, 30);
  assert.ok(snap.lateral > stock.lateral * 1.12, 'snapline answers the rein sooner');
  assert.ok(carve.lateral > plain.lateral * 1.15, 'carvers cut a tighter arc');
  const quick = fly(build('drive', 'quickstart'), {}, 1),
    slow = fly(cruise(), {}, 1);
  quick.speed = slow.speed = 120;
  fly(quick, {}, 60);
  fly(slow, {}, 60);
  assert.ok(quick.speed > slow.speed + 8);
  const short = build('booster', 'flashpair'),
    long = build('booster', 'afterglow');
  short.boost = long.boost = 100;
  fly(short, { boost: true }, 30);
  fly(long, { boost: true }, 30);
  assert.ok(short.speed > long.speed + 25);
  fly(short, { boost: true }, 100);
  fly(long, { boost: true }, 100);
  assert.ok(short.boost < long.boost - 30, 'the long burn is still alight when the short one is nearly spent');
});
