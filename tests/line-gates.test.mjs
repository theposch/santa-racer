import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initializeLineGates, tickLineGates } from '../src/domain/line-gates.js';
import { createRace, stepRace } from '../src/domain/rally.js';
import { stageGates } from '../src/domain/course.js';
import { routeCenter } from '../src/domain/stage.js';

const guides = stageGates()
  .filter((gate) => !gate.split)
  .sort((a, b) => a.d - b.d);
const first = guides[0].d;

function crossing(distance, lateral, altitude, before = lateral) {
  const race = { distance: distance + 1, elapsed: 8, boost: 32, lateral, altitude };
  initializeLineGates(race);
  tickLineGates(race, distance - 1, before, altitude);
  return race;
}

test('crossing the center of a guide adds boost once, at the interpolated position', () => {
  const center = routeCenter(first);
  const race = crossing(first, center + 0.32, 0.4, center - 0.32);
  assert.deepEqual(race.lastPrecisionGate, { distance: first, time: 8, charge: 16 });
  assert.equal(race.boost, 48);
  tickLineGates(race, first - 1, center, 0.4);
  assert.equal(race.boost, 48);
});

test('wide lines, high passes and timing gates offer no precision recharge', () => {
  for (const race of [
    crossing(first, routeCenter(first) + 0.25, 0.4),
    crossing(first, routeCenter(first), 0.8),
    crossing(4000, routeCenter(4000), 0.4),
  ]) {
    assert.equal(race.boost, 32);
    assert.equal(race.lastPrecisionGate, null);
  }
});

test('normal race simulation awards only the remaining tank capacity', () => {
  const race = createRace();
  race.distance = first - 0.03;
  race.lateral = routeCenter(first);
  race.altitude = 0.4;
  race.boost = 98;
  stepRace(race, {}, 1 / 60);
  assert.equal(race.boost, 100);
  assert.equal(race.lastPrecisionGate.distance, first);
  assert.ok(race.lastPrecisionGate.charge > 1 && race.lastPrecisionGate.charge <= 2);
});
