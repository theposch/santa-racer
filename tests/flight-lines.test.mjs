import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FLIGHT_LINES, initializeFlightLines, tickFlightLines } from '../src/domain/flight-lines.js';
import { flightX, flightY, stageGates } from '../src/domain/course.js';
import { stageClock, routeCenter } from '../src/domain/stage.js';
import { createRace, stepRace, finishSummary } from '../src/domain/rally.js';

const leg = FLIGHT_LINES[0];
function run(lateral, altitude) {
  const state = {
    lateral,
    altitude,
    distance: leg.distance - 6,
    speed: 240,
    boost: 30,
    elapsed: 5,
    penalties: 0,
    stats: { topSpeed: 247, boostSpeed: 100 },
    cleanSector: true,
  };
  initializeFlightLines(state);
  tickFlightLines(state, leg.distance - 8, lateral, altitude);
  assert.equal(state.lastFlightLine, null, 'nothing is scored before the gate plane');
  state.distance = leg.distance + 0.1;
  tickFlightLines(state, leg.distance - 0.1, lateral, altitude);
  return state;
}

test('the amber aperture rewards the sleigh once and carries speed into the exit', () => {
  const state = run(leg.fast.lateral, leg.fast.altitude);
  assert.equal(state.lastFlightLine.result, 'fast');
  assert.equal(state.flightLines.fast, 1);
  assert.ok(state.speed > 265 && state.boost > 40);
  assert.ok(state.lineSurgeUntil > state.elapsed + 1);
  tickFlightLines(state, leg.distance - 0.01, state.lateral, state.altitude);
  assert.equal(state.flightLines.fast, 1);
});

test('a wide pass tops up nitro, and flying around a fork costs nothing but its reward', () => {
  const wide = run(leg.wide.lateral, leg.wide.altitude);
  assert.equal(wide.lastFlightLine.result, 'wide');
  assert.equal(wide.speed, 240);
  assert.ok(wide.boost > 30);
  const above = run(leg.fast.lateral, 1);
  assert.equal(above.lastFlightLine.result, 'miss');
  assert.equal(above.speed, 240);
  assert.equal(above.boost, 30);
  assert.equal(stageClock(above), 5, 'no time penalty');
});

test('brushing a pylon scrubs a little speed without stopping or moving the pilot', () => {
  const edge = leg.fast.lateral + leg.fast.halfWidth / 34;
  const state = run(edge, leg.fast.altitude);
  assert.equal(state.lastFlightLine.result, 'graze');
  assert.ok(state.speed < 240 && state.speed > 215);
  assert.equal(state.lastFlightLine.postX, leg.fast.x + leg.fast.halfWidth);
  assert.equal(state.distance, leg.distance + 0.1);
  assert.equal(state.lateral, edge);
});

test('threading every wide opening is clean and faster than ignoring the forks', () => {
  function fly(wide) {
    const race = createRace();
    while (!race.finished && race.elapsed < 250) {
      const line = FLIGHT_LINES[race.flightLineIndex];
      const visible = line && line.distance - race.distance < 360;
      const target = visible ? line.wide.lateral : routeCenter(race.distance + 12);
      const steer = (target - race.lateral) * 3.3;
      const pitch = ((visible ? line.wide.altitude : 0.42) - race.altitude) * 3.6;
      stepRace(race, wide ? { steer, pitch } : {}, 1 / 60);
    }
    return finishSummary(race);
  }
  const idle = fly(false),
    clean = fly(true);
  assert.equal(idle.linePenalty, 0);
  assert.ok(idle.time < 240);
  assert.equal(clean.flightLines.wide, FLIGHT_LINES.length);
  assert.ok(clean.medal === 'silver' || clean.medal === 'gold', clean.medal + ' ' + clean.time);
});

test('opening geometry stays within the flyable corridor and keeps guide rings away from choice points', () => {
  assert.ok(FLIGHT_LINES.length >= 12);
  for (const line of FLIGHT_LINES) {
    assert.ok(Math.abs(line.fast.x - line.wide.x) > line.fast.halfWidth + line.wide.halfWidth + 1);
    for (const arch of [line.fast, line.wide]) {
      assert.equal(arch.x, flightX(line.distance, arch.lateral));
      assert.equal(arch.y, flightY(line.distance, arch.altitude) + 1.1);
      assert.ok(arch.x - arch.halfWidth >= flightX(line.distance, -1));
      assert.ok(arch.x + arch.halfWidth <= flightX(line.distance, 1));
    }
    assert.ok(!stageGates().some((gate) => Math.abs(gate.d - line.distance) < 105));
  }
});
