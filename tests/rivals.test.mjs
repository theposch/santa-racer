import test from 'node:test';
import assert from 'node:assert/strict';
import { createRace, stepRace, finishSummary } from '../src/domain/rally.js';
import { RIVALS, createRivals, stepRivals, standings, rivalInput, wakeStrength } from '../src/domain/rivals.js';
import { hullAttitude } from '../src/domain/tow-geometry.js';

test('rival crews clear every fork without a bypass and finish within a pack of the leader', () => {
  const player = createRace({});
  const rivals = createRivals(player);
  // The player flies a clean but conservative race on the same controller.
  const pilot = { ...RIVALS[2], id: 'pilot', nerve: 0, lane: 0, race: player, burning: false };
  for (let tick = 0; tick < 60 * 320 && !player.finished; tick++) {
    stepRace(player, { ...rivalInput(pilot, player), boost: false }, 1 / 60);
    stepRivals(rivals, player, 1 / 60);
  }
  assert.ok(player.finished);
  for (const rival of rivals) {
    assert.equal(rival.race.flightLines.miss, 0, rival.name + ' bypassed a fork');
    assert.ok(rival.race.distance > player.length - 900, rival.name + ' fell out of the race');
  }
  const order = standings(rivals, player);
  assert.equal(order.total, 4);
  assert.ok(order.position >= 1 && order.position <= 4);
  assert.equal(order.rows.filter((row) => row.player).length, 1);
});

test('a long frame cannot leave a rival holding one rein for seconds', () => {
  const player = createRace({});
  const rivals = createRivals(player);
  for (let frame = 0; frame < 12; frame++) {
    stepRace(player, {}, 2.5);
    stepRivals(rivals, player, 2.5);
  }
  for (const rival of rivals) assert.equal(rival.race.flightLines.miss, 0, rival.name);
});

test('live order follows distance and the podium pays a place bonus', () => {
  const player = createRace({});
  const rivals = createRivals(player);
  assert.equal(standings(rivals, player).position, 4, 'the player starts at the back of the grid');
  player.distance = 5000;
  assert.equal(standings(rivals, player).position, 1);
  player.distance = player.length;
  player.finished = true;
  player.finalPosition = 2;
  player.fieldSize = 4;
  const summary = finishSummary(player);
  assert.equal(summary.placeReward, 50);
  assert.equal(summary.reward, summary.baseReward + summary.deliveryReward + summary.medalReward + 50);
});

test('a powerslide keeps more speed than the air brake, swings the hull and charges nitro', () => {
  const slide = createRace({}),
    brake = createRace({});
  for (const race of [slide, brake]) stepRace(race, {}, 6);
  slide.boost = brake.boost = 20;
  stepRace(slide, { brake: true, steer: 1 }, 1);
  stepRace(brake, { brake: true }, 1);
  assert.ok(slide.drifting && !brake.drifting);
  assert.ok(slide.speed > brake.speed + 25, 'the slide scrubs less speed than a straight brake');
  assert.ok(slide.boost > 27, 'the slide charges the tank');
  assert.ok(hullAttitude(slide).slipYaw < hullAttitude({ ...slide, drift: 0 }).slipYaw, 'nose points into the bend');
  stepRace(slide, {}, 0.2);
  assert.ok(slide.lastDrift.charge > 5 && slide.lastDrift.held > 0.9);
});

test('slipstream needs a close gap on the rival\'s own line and adds airspeed', () => {
  const player = createRace({});
  stepRace(player, {}, 5);
  const ahead = (gap, lateral = 0) => ({
    distance: player.distance + gap,
    lateral: player.lateral + lateral,
    altitude: player.altitude,
  });
  assert.ok(wakeStrength(ahead(20), player) > 0.7);
  assert.equal(wakeStrength(ahead(20, 0.6), player), 0, 'a different lane is clean air');
  assert.equal(wakeStrength(ahead(90), player), 0, 'too far back');
  assert.equal(wakeStrength(ahead(-10), player), 0, 'a rival behind casts no wake');
  const towed = createRace({}),
    alone = createRace({});
  towed.draft = 1;
  for (const race of [towed, alone]) stepRace(race, {}, 6);
  assert.ok(towed.speed > alone.speed + 15);
  assert.ok(towed.boost > alone.boost, "the wake also feeds the nitro tank");
});
