import test from 'node:test';
import assert from 'node:assert/strict';
import { createRace, stepRace, finishSummary, defaultProfile, STAGE } from '../src/domain/index.js';

function fly(frameRate, control = () => ({})) {
  const race = createRace(defaultProfile());
  for (let frame = 0; frame < 360 * frameRate && !race.finished; frame++) {
    stepRace(race, control(race), 1 / frameRate);
  }
  assert.ok(race.finished);
  return race;
}

test('stock rally completes in 3–4 minutes with identical results at 30 and 60 Hz', () => {
  // Use the same input timeline on both renderers. Checking a distance trigger
  // once per rendered frame would deliver a genuinely different boost command.
  const inputs = (r) => {
    const tick = Math.round(r.elapsed * 60);
    return { boost: tick >= 3600 && tick < 3720 };
  };
  const slow = fly(30, inputs);
  const fast = fly(60, inputs);
  assert.equal(slow.elapsed, fast.elapsed);
  assert.deepEqual(slow.splits, fast.splits);
  assert.ok(fast.elapsed >= 180 && fast.elapsed <= 240, String(fast.elapsed));
  assert.equal(fast.splits.length, STAGE.splits.length);
  assert.equal(fast.progress, 1);
});

test('parcel prediction, aim and arrival agree; pressing and holding drops once', () => {
  const race = createRace(defaultProfile());
  const target = race.targets[0];
  race.distance = target.distance - 130;
  race.speed = 230;
  race.lateral = target.lateral;
  race.altitude = target.altitude;
  for (let i = 0; i < 160; i++) {
    stepRace(race, {}, 1 / 60);
    if (race.aim.ready) break;
  }
  assert.equal(race.aim.ready, true);
  const prediction = race.aim.impactDistance;
  stepRace(race, { drop: true }, 1 / 60);
  assert.ok(Math.abs(race.lastDrop.impactDistance - prediction) < 3);
  for (let i = 0; i < 300; i++) stepRace(race, { drop: true }, 1 / 60);
  assert.equal(target.status, 'hit');
  assert.equal(race.delivered, 1);
  assert.equal(race.dropped, 1);
});

test('a release between simulation ticks is registered and a missed parcel earns no delivery currency', () => {
  const race = createRace(defaultProfile());
  race.distance = race.targets[0].distance - 160;
  race.lateral = -1;
  stepRace(race, { drop: true }, 1 / 120);
  stepRace(race, { drop: false }, 1 / 120);
  assert.equal(race.dropped, 1);
  assert.equal(race.lastDrop.hit, false);
});

test('spent boost stays empty while boost is held and regenerates after release', () => {
  const race = createRace(defaultProfile());
  for (let i = 0; i < 400; i++) stepRace(race, { boost: true }, 1 / 60);
  assert.equal(race.boost, 0);
  assert.equal(race.boosting, false);
  stepRace(race, {}, 1 / 60);
  assert.ok(race.boost > 0);
});

test('finalizing a partial stage is disallowed; finish reward is itemized', () => {
  assert.throws(() => finishSummary(createRace(defaultProfile())));
  const race = fly(60);
  const result = finishSummary(race);
  assert.equal(result.reward, result.baseReward + result.medalReward + result.deliveryReward);
  assert.ok(result.baseReward >= 120);
  assert.equal(result.deliveryReward, 0);
});

test('all five parcels can reach their roofs under normal steering and pitching controls', () => {
  const race = fly(60, (race) => {
    const aim = race.aim;
    if (!aim) return {};
    const dz = aim.target.altitude - race.tow.front.altitude;
    const dx = aim.target.lateral - race.tow.front.lateral;
    return {
      pitch: Math.max(-1, Math.min(1, dz * 4)),
      steer: Math.max(-1, Math.min(1, dx * 4)),
      drop: aim.ready,
    };
  });
  assert.equal(race.delivered, 5);
  assert.equal(finishSummary(race).deliveryReward, 100);
});

test('a missed timing gate causes exactly one two-second recovery and next gate remains valid', () => {
  const race = createRace(defaultProfile());
  race.distance = STAGE.splits[0].distance - 0.1;
  race.lateral = 1;
  race.speed = 320;
  stepRace(race, {}, 1 / 60);
  assert.equal(race.splits.length, 1);
  assert.equal(race.penalties, 2);
  stepRace(race, {}, 0.1);
  assert.equal(race.splits.length, 1);
  assert.equal(race.penalties, 2);
});
