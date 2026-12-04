import test from 'node:test';
import assert from 'node:assert/strict';
import { stageClock } from '../src/domain/stage.js';
import {
  createGarage,
  createMemoryStore,
  createRace,
  stepRace,
  resolveStats,
  defaultProfile,
  normalizeProfile,
  PARTS,
  SLOTS,
} from '../src/domain/index.js';

test('all five slots have stock and two distinct upgrades', () => {
  assert.equal(SLOTS.length, 5);
  for (const slot of SLOTS) assert.equal(PARTS.filter((p) => p.slot === slot).length, 3);
});
test('insufficient funds and unowned equipment preserve balance and equipped part', async () => {
  const repo = createGarage(createMemoryStore());
  await assert.rejects(repo.buyPart('quickstart'));
  await assert.rejects(repo.equipPart('quickstart'));
  const profile = await repo.loadProfile();
  assert.equal(profile.candies, 0);
  assert.equal(profile.equipped.drive, 'stock-drive');
});
test('competing purchases are serialized, repeat purchases are free, loadout affects race', async () => {
  const profile = defaultProfile();
  profile.candies = 120;
  const store = createMemoryStore(profile);
  const garage = createGarage(store);
  const results = await Promise.allSettled([garage.buyPart('quickstart'), garage.buyPart('carvers')]);
  assert.deepEqual(
    results.map((x) => x.status),
    ['fulfilled', 'rejected'],
  );
  assert.equal((await garage.buyPart('quickstart')).candies, 0);
  const updated = await garage.equipPart('quickstart');
  assert.ok(resolveStats(updated).acceleration > resolveStats(defaultProfile()).acceleration);
  assert.equal((await createGarage(store).loadProfile()).equipped.drive, 'quickstart');
});
test('settling a result twice awards it once and stores comparative splits', async () => {
  const garage = createGarage(createMemoryStore());
  const race = createRace(defaultProfile());
  while (!race.finished) stepRace(race, {}, 1 / 20);
  await Promise.all([garage.settleRace(race), garage.settleRace(race)]);
  const profile = await garage.loadProfile();
  assert.ok(profile.candies >= 120);
  assert.equal(profile.runs, 1);
  assert.ok(race.penalties > 0);
  assert.equal(profile.bestTime, stageClock(race));
  assert.equal(profile.bestSplits.length, race.splits.length);
});
test('legacy profiles preserve earnings and paint; unknown upgrades resolve to stock', () => {
  const profile = normalizeProfile({
    candies: 135,
    paint: '#a72832',
    equipped: { drive: 'old' },
    settings: { muted: true },
  });
  assert.equal(profile.candies, 135);
  assert.equal(profile.equipped.drive, 'stock-drive');
  assert.equal(profile.settings.muted, true);
  assert.equal(profile.paint, '#a72832');
});
test('cosmetic finishes survive storage without changing performance or charging the player', async () => {
  const store = createMemoryStore();
  const garage = createGarage(store);
  const before = await garage.loadProfile();
  assert.deepEqual(before.finishes, {
    trim: 'brass',
    upholstery: 'oxblood',
    decal: 'none',
    underglow: 'none',
    nitro: 'ice',
  });
  await garage.setFinish('trim', 'silver');
  await garage.setFinish('decal', 'northstar');
  await assert.rejects(garage.setFinish('decal', 'unlisted'));
  const after = await createGarage(store).loadProfile();
  assert.equal(after.finishes.trim, 'silver');
  assert.equal(after.finishes.decal, 'northstar');
  assert.deepEqual(resolveStats(after), resolveStats(before));
  assert.equal(after.candies, 0);
});

test('stock and tuned personal bests survive independently when a different build sets a faster time', async () => {
  const garage = createGarage(createMemoryStore());
  const stock = createRace(defaultProfile());
  while (!stock.finished) stepRace(stock, {}, 1 / 20);
  await garage.settleRace(stock);
  await garage.buyPart('quickstart');
  const tuned = createRace(await garage.equipPart('quickstart'));
  while (!tuned.finished) stepRace(tuned, {}, 1 / 20);
  const profile = await garage.settleRace(tuned);
  assert.equal(profile.stockBestTime, stageClock(stock));
  assert.equal(profile.bestTime, stageClock(tuned));
  assert.equal(profile.buildBests.length, 2);
});

test('returning to an earlier build compares splits to that build’s record', async () => {
  const garage = createGarage(createMemoryStore());
  const stock = createRace(defaultProfile());
  while (!stock.finished) stepRace(stock, {}, 1 / 20);
  await garage.settleRace(stock);
  await garage.buyPart('quickstart');
  const tuned = createRace(await garage.equipPart('quickstart'));
  while (!tuned.finished) stepRace(tuned, {}, 1 / 20);
  await garage.settleRace(tuned);
  const restored = await garage.equipPart('stock-drive');
  const again = createRace(restored);
  assert.deepEqual(again.referenceSplits, stock.splits);
  assert.notDeepEqual(again.referenceSplits, tuned.splits);
  assert.equal(again.referenceTime, stageClock(stock));
});
