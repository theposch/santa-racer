import { PARTS, SLOTS, PAINTS, FINISHES, buildKey, getBuildRecord } from './catalog.js';
import { finishSummary } from './rally.js';

export function defaultProfile() {
  const equipped = Object.fromEntries(SLOTS.map((slot) => [slot, 'stock-' + slot]));
  return {
    version: 1,
    candies: 0,
    owned: Object.values(equipped),
    equipped,
    paint: PAINTS[0].color,
    finishes: { trim: 'brass', upholstery: 'oxblood', decal: 'none', underglow: 'none', nitro: 'ice' },
    settings: { muted: false, camera: 'chase', reducedMotion: false },
    bestTime: null,
    bestSplits: [],
    bestBuild: null,
    buildBests: [],
    stockBestTime: null,
    runs: 0,
    settlements: [],
    lastResult: null,
  };
}

export function normalizeProfile(saved) {
  const fresh = defaultProfile();
  if (!saved || typeof saved !== 'object') return fresh;
  const profile = { ...fresh, ...saved };
  const known = new Set(PARTS.map((p) => p.id));
  const savedOwned = Array.isArray(saved.owned) ? saved.owned : [];
  profile.owned = [...new Set([...fresh.owned, ...savedOwned.filter((id) => known.has(id))])];
  profile.equipped = { ...fresh.equipped };
  for (const slot of SLOTS) {
    const id = saved.equipped?.[slot];
    if (profile.owned.includes(id) && PARTS.some((p) => p.id === id && p.slot === slot))
      profile.equipped[slot] = id;
  }
  profile.settings = { ...fresh.settings, ...saved.settings };
  profile.candies = Math.max(0, Number.isSafeInteger(saved.candies) ? saved.candies : 0);
  profile.bestTime = Number.isFinite(saved.bestTime) && saved.bestTime > 0 ? saved.bestTime : null;
  profile.runs = Math.max(0, Number.isSafeInteger(saved.runs) ? saved.runs : 0);
  profile.buildBests = Array.isArray(saved.buildBests) ? saved.buildBests : [];
  profile.stockBestTime =
    Number.isFinite(saved.stockBestTime) && saved.stockBestTime > 0 ? saved.stockBestTime : null;
  profile.bestSplits = Array.isArray(saved.bestSplits) ? saved.bestSplits : [];
  profile.settlements = Array.isArray(saved.settlements) ? saved.settlements : [];
  profile.paint = PAINTS.some((p) => p.color === saved.paint) ? saved.paint : fresh.paint;
  profile.finishes = { ...fresh.finishes };
  for (const [slot, options] of Object.entries(FINISHES)) {
    const value = saved.finishes?.[slot];
    if (options.some((option) => option.id === value)) profile.finishes[slot] = value;
  }
  profile.version = fresh.version;
  return profile;
}

function findPart(id) {
  const item = PARTS.find((p) => p.id === id);
  if (!item) throw new Error('Unknown part.');
  return item;
}

export function createGarage(store) {
  const change = (fn) =>
    store.update((raw) => {
      const profile = normalizeProfile(raw);
      fn(profile);
      return profile;
    });
  return {
    loadProfile: async () => normalizeProfile(await store.read()),
    buyPart: (id) =>
      change((profile) => {
        const part = findPart(id);
        if (profile.owned.includes(id)) return;
        if (profile.candies < part.price) throw new Error('Earn more candy canes to unlock this part.');
        profile.candies -= part.price;
        profile.owned.push(id);
      }),
    equipPart: (id) =>
      change((profile) => {
        const part = findPart(id);
        if (!profile.owned.includes(id)) throw new Error('Purchase this part before equipping it.');
        profile.equipped[part.slot] = id;
      }),
    setPaint: (color) =>
      change((profile) => {
        if (!PAINTS.some((p) => p.color === color)) throw new Error('Choose a workshop lacquer.');
        profile.paint = color;
      }),
    setFinish: (slot, id) =>
      change((profile) => {
        if (!Object.hasOwn(FINISHES, slot) || !FINISHES[slot].some((choice) => choice.id === id)) {
          throw new Error('Choose an available finish.');
        }
        profile.finishes[slot] = id;
      }),
    saveSettings: (patch) =>
      change((profile) => {
        profile.settings = { ...profile.settings, ...patch };
      }),
    settleRace: (race) =>
      change((profile) => {
        const result = finishSummary(race);
        if (profile.settlements.includes(result.id)) return;
        profile.settlements.push(result.id);
        profile.runs++;
        profile.candies += result.reward;
        profile.lastResult = result;
        const previous = getBuildRecord(profile, result.build);
        if (!previous) {
          profile.buildBests.push({
            buildKey: buildKey(result.build),
            build: result.build,
            time: result.time,
            splits: result.splits,
          });
        } else if (result.time < previous.time) {
          previous.time = result.time;
          previous.splits = result.splits;
        }
        if (SLOTS.every((slot) => result.build[slot] === 'stock-' + slot)) {
          profile.stockBestTime = Math.min(profile.stockBestTime ?? Infinity, result.time);
        }
        if (profile.bestTime === null || result.time < profile.bestTime) {
          profile.bestTime = result.time;
          profile.bestSplits = result.splits;
          profile.bestBuild = result.build;
        }
      }),
  };
}
