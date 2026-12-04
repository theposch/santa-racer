import test from 'node:test';
import assert from 'node:assert/strict';
import { createRace, defaultProfile, stepRace } from '../src/domain/index.js';

function stock() {
  return createRace(defaultProfile());
}
function fly(race, input, ticks) {
  for (let i = 0; i < ticks; i++) stepRace(race, input, 1 / 60);
  return race;
}

test('full stick initiates a lane change within 200ms, small stick preserves fine aim', () => {
  const full = fly(stock(), { steer: 1 }, 12);
  const small = fly(stock(), { steer: 0.25 }, 12);
  assert.ok(full.bank > 0.86 && full.bank <= 1);
  assert.ok(full.lateral > 0.025 && full.lateral < 0.08);
  assert.ok(small.lateral > full.lateral * 0.1 && small.lateral < full.lateral * 0.3);
});

test('countersteer reverses the bank within four physics ticks; releasing limits coast to two metres', () => {
  const race = fly(stock(), { steer: 1 }, 30);
  const before = race.lateral;
  fly(race, {}, 24);
  assert.ok(race.lateral - before < 0.06);
  assert.ok(Math.abs(race.bank) < 0.005);
  const reverse = fly(stock(), { steer: 1 }, 30);
  fly(reverse, { steer: -1 }, 4);
  assert.ok(reverse.bank < 0);
  // Momentum carries the hull briefly along the previous arc after the team leans back.
  assert.ok(reverse.lateralSpeed > 0);
  fly(reverse, { steer: -1 }, 7);
  assert.ok(reverse.lateralSpeed < 0);
});

test('stock flying launch reaches 225 km/h in 3.5s; brake and boost have distinct immediate effects', () => {
  const launch = fly(stock(), {}, 210);
  assert.ok(launch.speed >= 225);
  const boost = stock();
  boost.speed = 230;
  fly(boost, { boost: true }, 15);
  assert.ok(boost.speed >= 266);
  const brake = stock();
  brake.speed = 240;
  fly(brake, { boost: true, brake: true }, 18);
  assert.equal(brake.braking, true);
  assert.equal(brake.boosting, false);
  assert.ok(brake.speed <= 196);
  const exitSpeed = brake.speed;
  fly(brake, {}, 15);
  assert.ok(brake.speed >= exitSpeed + 10);
  assert.equal(brake.braking, false);
});

test('holding dive at the altitude floor cannot generate perpetual downhill acceleration', () => {
  const down = stock(),
    neutral = stock();
  down.altitude = neutral.altitude = 0.04;
  down.speed = neutral.speed = 235;
  fly(down, { pitch: -1 }, 240);
  fly(neutral, {}, 240);
  assert.ok(Math.abs(neutral.speed - down.speed) < 1.0);
});

test('stock, steering, engine and booster upgrades remain perceptibly different with the new tuning', () => {
  function build(slot, id) {
    const p = defaultProfile();
    p.equipped[slot] = id;
    return createRace(p);
  }
  const baseLaunch = fly(stock(), {}, 60);
  const quick = fly(build('drive', 'quickstart'), {}, 60);
  assert.ok(quick.speed > baseLaunch.speed + 10);

  const lane = fly(stock(), { steer: 0.7 }, 12);
  const snap = fly(build('harness', 'snapline'), { steer: 0.7 }, 12);
  const carve = fly(build('runners', 'carvers'), { steer: 0.7 }, 12);
  assert.ok(carve.lateral > lane.lateral * 1.2);
  assert.ok(snap.bank > lane.bank);
  assert.ok(carve.bank < snap.bank);

  const long = build('booster', 'afterglow'),
    short = build('booster', 'flashpair');
  long.speed = short.speed = 240;
  long.boost = short.boost = 100;
  fly(short, { boost: true }, 30);
  fly(long, { boost: true }, 30);
  assert.ok(short.speed > long.speed + 25);
  fly(short, { boost: true }, 100);
  fly(long, { boost: true }, 100);
  assert.equal(short.boost, 0);
  assert.ok(long.boost > 40);
});
