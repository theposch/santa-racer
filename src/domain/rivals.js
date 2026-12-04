import { createRace, stepRace } from './rally.js';
import { resetTowPath } from './tow-path.js';
import { FLIGHT_LINES } from './flight-lines.js';
import { routeCenter, stageClock } from './stage.js';
import { flightX, flightY } from './course.js';

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const stock = { drive: 'stock-drive', runners: 'stock-runners', booster: 'stock-booster', harness: 'stock-harness', gear: 'stock-gear' };

// Three folklore crews share the player's flight model, gates and nitro rules.
// `pace` scales their top speed, `nerve` is how often they commit to a sprint line.
export const RIVALS = [
  {
    id: 'frost',
    name: 'Jack Frost',
    paint: '#8ecedc',
    finishes: { trim: 'silver', upholstery: 'pine', decal: 'pinstripe', underglow: 'ice', nitro: 'ice' },
    equipped: { ...stock, drive: 'longstride', runners: 'streamlines' },
    pace: 1.0,
    nerve: 0.8,
    lane: -0.42,
    grid: { distance: 30, lateral: 0.05 },
  },
  {
    id: 'krampus',
    name: 'Krampus',
    paint: '#1b1d24',
    finishes: { trim: 'black', upholstery: 'oxblood', decal: 'rally', underglow: 'ember', nitro: 'ember' },
    equipped: { ...stock, drive: 'quickstart', booster: 'flashpair' },
    pace: 0.975,
    nerve: 0.55,
    lane: 0.44,
    grid: { distance: 18, lateral: 0.5 },
  },
  {
    id: 'befana',
    name: 'La Befana',
    paint: '#5a2d82',
    finishes: { trim: 'brass', upholstery: 'saddle', decal: 'northstar', underglow: 'violet', nitro: 'violet' },
    equipped: { ...stock, runners: 'carvers', harness: 'snapline' },
    pace: 0.95,
    nerve: 0.3,
    lane: 0.0,
    grid: { distance: 16, lateral: -0.5 },
  },
];

// A stable hash decides each crew's line at every fork, so a rematch is fair.
function commits(rival, line) {
  let h = 2166136261;
  for (const c of rival.id + line.id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0) % 1000) / 1000 < rival.nerve;
}

export function createRivals(player, roster = RIVALS) {
  return roster.map((spec) => {
    const race = createRace({ equipped: spec.equipped });
    race.distance = spec.grid.distance;
    race.lateral = spec.grid.lateral;
    resetTowPath(race);
    race.boost = 40;
    return { ...spec, race, baseTop: race.stats.topSpeed, burning: false, finishTime: null };
  });
}

export function rivalInput(rival, player, others = []) {
  const r = rival.race,
    speed = r.speed / 3.6;
  const look = r.distance + 30 + speed * 0.45;
  let lateral = 0.82 * routeCenter(look) + 0.22 * rival.lane,
    altitude = 0.4;
  const line = FLIGHT_LINES[r.flightLineIndex];
  const ahead = line ? line.distance - r.distance : Infinity;
  if (line && ahead < 300 && ahead > -12) {
    const opening = commits(rival, line) ? line.fast : line.wide;
    const blend = clamp(1.25 - ahead / 240, 0, 1);
    lateral += (opening.lateral - lateral) * blend;
    altitude += (opening.altitude - altitude) * blend;
  } else {
    // Fan out behind another sleigh instead of flying through its lanterns.
    for (const other of others) {
      if (other === r) continue;
      const gap = other.distance - r.distance;
      if (gap > 0 && gap < 26 && Math.abs(other.lateral - r.lateral) < 0.2)
        lateral += other.lateral > r.lateral ? -0.24 : 0.24;
    }
  }
  // Proportional rein on the hull's own position, damped by its sideways speed.
  const error = (clamp(lateral, -0.86, 0.86) - r.lateral) * 34;
  const steer = clamp(0.085 * error - 0.012 * (r.strafe ?? 0), -1, 1);
  const pitch = clamp(7 * (altitude - r.altitude) - 0.5 * (r.lift ?? 0), -1, 1);
  const behind = player.distance - r.distance;
  if (rival.burning) rival.burning = r.boost > 3;
  else rival.burning = r.boost > (behind > 15 ? 45 : 85) && Math.abs(steer) < 0.4 && behind > -260;
  return { steer, pitch, boost: rival.burning && Math.abs(steer) < 0.7, brake: false, drop: false };
}

// 0..1: strongest a few lengths behind a rival and directly on its line.
export function wakeStrength(r, player) {
  const gap = r.distance - player.distance;
  if (!(gap > 5 && gap < 60) || r.finished) return 0;
  const dx = Math.abs(flightX(r.distance, r.lateral) - flightX(r.distance, player.lateral));
  const dy = Math.abs(flightY(r.distance, r.altitude) - flightY(r.distance, player.altitude));
  return clamp(1.15 - gap / 60, 0, 1) * clamp(1 - dx / 6.5, 0, 1) * clamp(1.4 - dy / 5, 0, 1);
}

export function stepRivals(rivals, player, seconds) {
  if (!(seconds > 0)) return;
  const field = [player, ...rivals.map((rival) => rival.race)];
  let wake = 0;
  for (const rival of rivals) {
    const r = rival.race;
    if (!r.finished) {
      // Keep the pack in touch: trailing crews find a tailwind, leaders ease.
      const band = clamp((player.distance - r.distance) / 520, -0.085, 0.1);
      r.stats.topSpeed = rival.baseTop * (rival.pace + band);
      // Re-read the reins at least thirty times a second, even after a long frame.
      for (let left = seconds; left > 1e-9 && !r.finished; left -= 1 / 30)
        stepRace(r, rivalInput(rival, player, field), Math.min(left, 1 / 30));
      if (r.finished) rival.finishTime = stageClock(r);
    }
    wake = Math.max(wake, wakeStrength(r, player));
  }
  const previous = player.draft ?? 0;
  player.draft = previous + (wake - previous) * (1 - Math.exp(-seconds * (wake > previous ? 3 : 5)));
  if (player.draft < 0.002) player.draft = 0;
}

// Live order is by distance flown. Finished crews hold their place by official time.
export function standings(rivals, player) {
  const playerClock = stageClock(player);
  const rows = [
    { id: 'player', name: 'You', player: true, distance: player.distance, finished: player.finished, time: playerClock },
    ...rivals.map((rival) => ({
      id: rival.id,
      name: rival.name,
      paint: rival.paint,
      distance: rival.race.distance,
      finished: rival.race.finished,
      time: rival.finishTime ?? projectedTime(rival.race),
    })),
  ];
  if (player.finished) rows.sort((a, b) => a.time - b.time);
  else rows.sort((a, b) => Number(b.finished) - Number(a.finished) || b.distance - a.distance);
  const index = rows.findIndex((row) => row.player);
  const me = rows[index];
  const pace = Math.max(30, player.speed / 3.6);
  for (const row of rows)
    row.gap = player.finished ? row.time - me.time : (me.distance - row.distance) / pace;
  return { position: index + 1, total: rows.length, rows };
}

function projectedTime(race) {
  if (race.finished) return stageClock(race);
  return stageClock(race) + (race.length - race.distance) / Math.max(30, race.speed / 3.6);
}
