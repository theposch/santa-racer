import test from 'node:test';
import assert from 'node:assert/strict';
import { createRace, stepRace } from '../src/domain/rally.js';
import { flightX, flightY } from '../src/domain/course.js';
import { STAGE, routeCenter } from '../src/domain/stage.js';
import { projectedTow, rankCenter } from '../src/domain/tow-geometry.js';

const dt = 1 / 60;
const signedOffset = (point) => point.x - flightX(point.d, 0);

test('the leaders physically start the turn before the wheels, then before the runners', () => {
  const race = createRace();
  race.speed = 240;
  const firstMove = {};
  let largestLead;
  for (let tick = 1; tick <= 24; tick++) {
    stepRace(race, { steer: 1 }, dt);
    const tow = projectedTow(race);
    for (const rank of ['front', 'wheel', 'rear']) {
      if (firstMove[rank] == null && signedOffset(tow[rank]) > 0.25) firstMove[rank] = tick;
    }
    if (firstMove.rear == null) largestLead = rankCenter(race, true).x;
  }
  assert.ok(firstMove.front <= 3, JSON.stringify(firstMove));
  assert.ok(firstMove.wheel - firstMove.front >= 3, JSON.stringify(firstMove));
  assert.ok(firstMove.rear - firstMove.wheel >= 3, JSON.stringify(firstMove));
  assert.ok(largestLead > 1.65, 'visible leader excursion before runner movement: ' + largestLead);
});

test('wheel and runner centers follow the actual leader flight path through an S bend and a descent', () => {
  const race = createRace();
  race.speed = 240;
  const trail = [];
  let checks = 0,
    countersteering = false;
  for (let i = 0; i < 90; i++) {
    stepRace(race, { steer: i < 24 ? 1 : i < 52 ? -1 : 0.45, pitch: i < 30 ? -0.48 : 0.56 }, dt);
    const tow = projectedTow(race);
    trail.push({ ...tow.front });
    for (const rank of ['wheel', 'rear']) {
      const p = tow[rank],
        end = trail.findIndex((a) => a.d >= p.d);
      if (end < 1) continue;
      const a = trail[end - 1],
        b = trail[end],
        f = (p.d - a.d) / (b.d - a.d);
      const separation = Math.hypot(p.x - a.x - f * (b.x - a.x), p.y - a.y - f * (b.y - a.y));
      assert.ok(separation < 0.035, rank + ' missed the flown trail by ' + separation + ' m');
      checks++;
    }
    if (race.tow?.front.heading < -0.15 && race.tow.rear.heading > 0.17) countersteering = true;
  }
  assert.ok(checks > 130);
  assert.ok(countersteering, 'leaders should be in the opposite turn while the hull is still exiting');
});

test('a checkpoint reset rebuilds the complete trail at the recovered lane before the next turn', () => {
  const race = createRace();
  const split = STAGE.splits[0].distance;
  race.distance = split - 0.05;
  race.lateral = 1;
  race.altitude = 1;
  stepRace(race, { steer: 1, pitch: 1 }, dt);
  assert.ok(race.lastRecovery > 0 && race.splits.length === 1);
  const tow = projectedTow(race);
  assert.equal(race.leadBank, 0);
  assert.equal(race.leadHeading, 0);
  for (const rank of [tow.front, tow.wheel, tow.rear]) {
    assert.ok(Math.abs(rank.x - flightX(rank.d, routeCenter(split))) < 0.01);
    assert.ok(Math.abs(rank.y - flightY(rank.d, 0.4) - 1.1) < 0.01);
  }
  // Stage seeking uses the same recovery without borrowing an old trail.
  race.distance = split + 200;
  race.lateral = 0.66;
  race.altitude = 0.62;
  stepRace(race, {}, dt);
  assert.ok(Math.abs(race.tow.front.x - flightX(race.tow.front.d, 0.66)) < 0.12);
  assert.equal(race.splits.length, 1);
});

test('full-lock airbrake reversals round a continuous S rather than folding the traces across the hull', () => {
  const race = createRace();
  for (let i = 0; i < 450; i++) stepRace(race, {}, dt);
  let fiveTicks = [];
  for (let i = 0; i < 85; i++) {
    stepRace(race, { steer: i < 33 ? -1 : i < 55 ? 1 : 0, brake: true }, dt);
    fiveTicks.push(race.heading);
    if (fiveTicks.length > 5) {
      const delta = Math.abs(race.heading - fiveTicks.shift());
      assert.ok(delta < 0.46, 'five-tick yaw jump of ' + Math.round((delta * 180) / Math.PI) + ' degrees');
    }
  }
});
