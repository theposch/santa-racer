export const STAGE = {
  id: 'london-midnight-express',
  name: 'London Midnight Run',
  length: 14000,
  medals: { gold: 200, silver: 218, bronze: 235 },
  splits: [
    { name: 'Westminster', distance: 4000 },
    { name: 'St Paul’s', distance: 7600 },
    { name: 'Tower Bridge', distance: 11200 },
  ],
  sections: [
    { start: 0, name: 'Battersea', call: 'Follow the river east' },
    { start: 2150, name: 'Westminster', call: 'Long right past the clock tower' },
    { start: 4650, name: 'South Bank', call: 'Climb over the rooftops' },
    { start: 7700, name: 'City rooftops', call: 'Linked bends ahead' },
    { start: 10200, name: 'Tower Bridge', call: 'Line up between the towers' },
    { start: 12300, name: 'Docklands', call: 'Final delivery and a straight finish' },
  ],
  targets: [
    { name: 'Battersea Wharf', distance: 1350, lateral: -0.32, altitude: 0.36 },
    { name: 'Westminster Terrace', distance: 3750, lateral: -0.45, altitude: 0.4 },
    { name: 'Blackfriars House', distance: 6650, lateral: 0.36, altitude: 0.56 },
    { name: 'City Exchange', distance: 9380, lateral: -0.52, altitude: 0.48 },
    { name: 'Docklands Quay', distance: 13020, lateral: 0.45, altitude: 0.34 },
  ],
};

export function routeCenter(distance) {
  return 0.46 * Math.sin(distance / 690) + 0.18 * Math.sin(distance / 270);
}

// Flying around a fork forfeits its reward. It no longer adds time.
export const BYPASS_PENALTY = 0;

export function stageClock(race) {
  return race.elapsed + (race.penalties ?? 0);
}

export function medalForTime(time) {
  for (const [medal, limit] of Object.entries(STAGE.medals)) if (time <= limit) return medal;
  return 'finish';
}
