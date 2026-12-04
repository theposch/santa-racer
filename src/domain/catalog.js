export const SLOTS = ['drive', 'runners', 'booster', 'harness', 'gear'];

const baseStats = {
  topSpeed: 247,
  acceleration: 48,
  turn: 1,
  turnDrag: 1,
  boostSeconds: 2.5,
  boostSpeed: 100,
  response: 13,
  windResistance: 1,
  releaseDelay: 0.2,
  glide: 1,
};

function part(id, slot, name, price, description, comparison, modifiers) {
  return { id, slot, name, price, description, comparison, modifiers };
}

export const PARTS = [
  part(
    'stock-drive',
    'drive',
    'Stock drive',
    0,
    'A dependable pull from the starting line.',
    '247 km/h top speed',
    {},
  ),
  part(
    'quickstart',
    'drive',
    'Quickstart',
    120,
    'A low-inertia flywheel for quicker launches and corner exits.',
    'Acceleration +28%',
    { acceleration: 1.28 },
  ),
  part(
    'longstride',
    'drive',
    'Longstride',
    260,
    'A high-geared drive for the long Thames straights.',
    'Top speed +10% · Acceleration −10%',
    { topSpeed: 1.1, acceleration: 0.9 },
  ),
  part(
    'stock-runners',
    'runners',
    'Ash runners',
    0,
    'Hand-bent ash and steel edges.',
    'Balanced handling',
    {},
  ),
  part(
    'carvers',
    'runners',
    'Carvers',
    120,
    'Swept runners bite earlier on tight roof turns.',
    'Turn response +25%',
    { turn: 1.25 },
  ),
  part(
    'streamlines',
    'runners',
    'Streamlines',
    240,
    'Tapered blades carry speed through a bank.',
    'Corner drag −40%',
    { turnDrag: 0.6 },
  ),
  part(
    'stock-booster',
    'booster',
    'Aurora spark',
    0,
    'A short surge through the traces.',
    '2.5 s full charge',
    {},
  ),
  part(
    'flashpair',
    'booster',
    'Flashpair',
    220,
    'Twin jets turn a short opening into a fast exit.',
    'Boost thrust +45% · Burn 2.0 s',
    { boostSpeed: 1.45, boostSeconds: 0.8 },
  ),
  part(
    'afterglow',
    'booster',
    'Afterglow',
    320,
    'Shrouded nozzles sustain thrust on the river.',
    'Burn 4.0 s · Boost thrust −12%',
    { boostSeconds: 1.6, boostSpeed: 0.88 },
  ),
  part(
    'stock-harness',
    'harness',
    'Leather traces',
    0,
    'Traditional stitched leather harness.',
    'Standard response',
    {},
  ),
  part(
    'snapline',
    'harness',
    'Snapline',
    160,
    'A close-fitting harness responds to small corrections.',
    'Steering response +40%',
    { response: 1.4 },
  ),
  part(
    'steadyline',
    'harness',
    'Steadyline',
    240,
    'Weighted trace fittings stabilize gusty approaches.',
    'Crosswind drift −40%',
    { windResistance: 1.667 },
  ),
  part(
    'stock-gear',
    'gear',
    'Ribbon rack',
    0,
    'A simple gravity-fed parcel chute.',
    '0.20 s release delay',
    {},
  ),
  part(
    'quickrack',
    'gear',
    'Quickrack',
    180,
    'A sprung latch clears the chute in one motion.',
    'Release delay 0.08 s',
    { releaseDelay: 0.4 },
  ),
  part(
    'glidewrap',
    'gear',
    'Glidewrap',
    300,
    'Finned wrapping carries parcels farther forward.',
    'Parcel range +35%',
    { glide: 1.35 },
  ),
];

export const PAINTS = [
  { name: 'Cranberry', color: '#a72832' },
  { name: 'Midnight', color: '#202934' },
  { name: 'Evergreen', color: '#1e5d51' },
  { name: 'Glacier', color: '#8ecedc' },
  { name: 'Champagne', color: '#c8a45f' },
  { name: 'Arctic pearl', color: '#e7e9e3' },
  { name: 'Candy apple', color: '#e0102a' },
  { name: 'Electric blue', color: '#1554e8' },
  { name: 'Toxic lime', color: '#7fd61c' },
  { name: 'Sunset orange', color: '#f26a12' },
  { name: 'Hot magenta', color: '#d4127e' },
  { name: 'Royal violet', color: '#5a2d82' },
];

// One neon palette lights the underglow tubes, light trails and nitro flames.
export const NEON = {
  ice: '#58d0ff',
  ember: '#ff6a1f',
  violet: '#b060ff',
  lime: '#86ff3d',
  rose: '#ff3f9e',
  gold: '#ffc02e',
};

export const FINISHES = {
  trim: [
    { id: 'brass', name: 'Polished brass' },
    { id: 'silver', name: 'Silver' },
    { id: 'black', name: 'Black chrome' },
  ],
  upholstery: [
    { id: 'oxblood', name: 'Oxblood' },
    { id: 'saddle', name: 'Saddle' },
    { id: 'pine', name: 'Pine' },
  ],
  decal: [
    { id: 'none', name: 'Clean' },
    { id: 'northstar', name: 'Northstar' },
    { id: 'pinstripe', name: 'Pinstripe' },
    { id: 'rally', name: 'Rally' },
  ],
  underglow: [
    { id: 'none', name: 'Off' },
    { id: 'ice', name: 'Ice blue' },
    { id: 'ember', name: 'Ember' },
    { id: 'violet', name: 'Ultraviolet' },
    { id: 'lime', name: 'Lime' },
    { id: 'rose', name: 'Hot rose' },
    { id: 'gold', name: 'Gold' },
  ],
  nitro: [
    { id: 'ice', name: 'Ice blue' },
    { id: 'ember', name: 'Ember' },
    { id: 'violet', name: 'Ultraviolet' },
    { id: 'lime', name: 'Lime' },
    { id: 'rose', name: 'Hot rose' },
  ],
};

export function resolveStats(profile) {
  const stats = { ...baseStats };
  for (const slot of SLOTS) {
    const id = profile?.equipped?.[slot];
    const equipped = PARTS.find((item) => item.slot === slot && item.id === id);
    for (const [stat, factor] of Object.entries(equipped?.modifiers ?? {})) stats[stat] *= factor;
  }
  return stats;
}

export function buildKey(equipped) {
  return SLOTS.map((slot) => equipped?.[slot] ?? 'stock-' + slot).join('|');
}

export function getBuildRecord(profile, equipped = profile?.equipped) {
  const key = buildKey(equipped);
  return profile?.buildBests?.find((record) => record.buildKey === key) ?? null;
}
