import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createGarage,
  createMemoryStore,
  createRace,
  defaultProfile,
  finishSummary,
  stepRace,
} from '../src/domain/index.js';
import { routeCenter } from '../src/domain/stage.js';
import { FLIGHT_LINES } from '../src/domain/flight-lines.js';
import { stageGates } from '../src/domain/course.js';

function courierInputs(race) {
  const { aim } = race;
  const approachingRoof = aim && aim.meters < 470;
  const steerError = approachingRoof ? aim.correction : routeCenter(race.distance + 12) - race.lateral;
  const line = FLIGHT_LINES[race.flightLineIndex];
  const gateInSight = !approachingRoof && line && line.distance - race.distance < 220;
  const chosen = gateInSight ? line[race.flightLineIndex % 5 === 0 ? 'wide' : 'fast'] : null;
  const steer = chosen
    ? 4 * (chosen.lateral - race.lateral) - 0.8 * race.lateralSpeed
    : 3.3 * steerError - race.bank * 0.3;
  const desiredHeight = approachingRoof ? aim.target.altitude : (chosen?.altitude ?? 0.4);
  return {
    steer: Math.max(-1, Math.min(1, steer)),
    pitch: (desiredHeight - race.altitude) * 3.5,
    boost: race.boost > 9 && !approachingRoof,
    drop: Boolean(aim?.ready),
  };
}

test('skilled stock courier earns gold, five delivery bonuses and an upgrade at either render rate', async () => {
  const garage = createGarage(createMemoryStore());
  const race = createRace(await garage.loadProfile());
  const replay = createRace(defaultProfile());
  let gates = 0,
    boostSeconds = 0;
  while (!race.finished && race.elapsed < 240) {
    const controls = courierInputs(race);
    const previousGate = race.lastPrecisionGate;
    stepRace(race, controls, 1 / 30);
    stepRace(replay, controls, 1 / 60);
    stepRace(replay, controls, 1 / 60);
    if (race.lastPrecisionGate !== previousGate) gates++;
    if (race.boosting) boostSeconds += 1 / 30;
  }
  assert.equal(race.elapsed, replay.elapsed);
  assert.deepEqual(race.splits, replay.splits);
  assert.ok(race.elapsed >= 180);
  const precisionGateCount = stageGates().filter((g) => !g.split).length;
  assert.ok(gates >= precisionGateCount * 0.55 && boostSeconds > 18);
  assert.ok(race.flightLines.fast >= 14 && race.flightLines.wide >= 3);
  assert.equal(
    Object.values(race.flightLines).reduce((sum, n) => sum + n, 0),
    FLIGHT_LINES.length,
  );
  assert.deepEqual(race.flightLines, replay.flightLines);
  assert.equal(race.delivered, 5);
  assert.equal(replay.delivered, 5);
  assert.equal(race.penalties, race.flightLines.miss * 1.25, 'no timing gate recoveries');
  const result = finishSummary(race);
  assert.equal(result.medal, 'gold');
  assert.equal(result.reward, 280);
  await garage.settleRace(race);
  await garage.buyPart('longstride');
  const upgraded = createRace(await garage.equipPart('longstride'));
  assert.ok(upgraded.stats.topSpeed > race.stats.topSpeed);
});
