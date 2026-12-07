import { TEAM_LAYOUT } from './team-layout.js';
import { courseAttitude } from './tow-geometry.js';

export const FLIGHT_POST_RADIUS = 0.32;

// Cross sections in metres from the GLB's chest pivot. Hooves, shoulders and
// high velvet tines travel on different sides of a banked animal's centreline.
const silhouette = [
  { halfWidth: 0.25, lift: -1.04, forward: 0.34 },
  { halfWidth: 0.23, lift: -1.28, forward: -0.53 },
  { halfWidth: 0.32, lift: 0, forward: 0.12 },
  { halfWidth: 0.61, lift: 1.35, forward: 0.4, crown: true },
  { halfWidth: 0.23, lift: 0.93, forward: 1.1, crown: true },
];

function sections(rank, pitch, leader, steer) {
  const yaw = rank.heading - courseAttitude(rank.d, rank.lateral).courseYaw;
  const bank = -0.53 * rank.bank;
  const cy = Math.cos(yaw),
    sy = Math.sin(yaw),
    cb = Math.cos(bank),
    sb = Math.sin(bank);
  const cp = Math.cos(pitch),
    sp = Math.sin(pitch);
  const result = [];
  const first = leader ? 2 : 0;
  for (let index = first; index < first + 2; index++) {
    const { x: pairOffset, scale } = TEAM_LAYOUT[index];
    for (const section of silhouette) {
      // The head follows the rein independently of the older torso bank. At full
      // lock the outswept crown travels about 20 cm sideways and 16 cm aft.
      const headBank = section.crown ? steer : 0;
      const lift = section.lift - 0.09 * Math.abs(headBank);
      const forward = section.forward - 0.16 * Math.abs(headBank);
      const edge = (sign) => {
        const span = pairOffset + (sign * section.halfWidth + 0.22 * headBank) * scale;
        const lateral = cb * span - sb * lift * scale;
        const height = sb * span + cb * lift * scale;
        const ahead = cp * forward * scale - sp * height;
        return {
          x: rank.x + cy * lateral + sy * ahead,
          d: rank.d - sy * lateral + cy * ahead,
          y: rank.y + cp * height + sp * forward * scale,
        };
      };
      result.push([edge(-1), edge(1)]);
    }
  }
  return result;
}

// Restrict the sweep to the finite upright before measuring its distance in
// plan view. This catches a hoof touching the cylinder just before its midplane.
function hitsEdge(a, b, postX, lineD, low, high) {
  const dy = b.y - a.y;
  let from = 0,
    to = 1;
  if (Math.abs(dy) > 1e-8) {
    const u = (low - a.y) / dy,
      v = (high - a.y) / dy;
    from = Math.max(0, Math.min(u, v));
    to = Math.min(1, Math.max(u, v));
    if (from > to) return false;
  } else if (a.y < low || a.y > high) return false;
  const dx = b.x - a.x,
    dd = b.d - a.d;
  const t = Math.max(
    from,
    Math.min(to, ((postX - a.x) * dx + (lineD - a.d) * dd) / (dx * dx + dd * dd || 1)),
  );
  return Math.hypot(a.x + t * dx - postX, a.d + t * dd - lineD) <= FLIGHT_POST_RADIUS;
}

function patchContains(a, b, c, postX, lineD, low, high) {
  const ax = b.x - a.x,
    az = b.d - a.d,
    bx = c.x - a.x,
    bz = c.d - a.d;
  const determinant = ax * bz - az * bx;
  if (Math.abs(determinant) < 1e-8) return false;
  const x = postX - a.x,
    z = lineD - a.d;
  const u = (x * bz - z * bx) / determinant,
    v = (ax * z - az * x) / determinant;
  if (u < 0 || v < 0 || u + v > 1) return false;
  const y = a.y + u * (b.y - a.y) + v * (c.y - a.y);
  return y >= low && y <= high;
}

function clipsSweep(before, after, postX, lineD, aperture) {
  const low = aperture.y - aperture.halfHeight,
    high = aperture.y + aperture.halfHeight;
  for (let i = 0; i < before.length; i++) {
    const [a, b] = before[i],
      [c, d] = after[i];
    if (
      hitsEdge(a, b, postX, lineD, low, high) ||
      hitsEdge(c, d, postX, lineD, low, high) ||
      hitsEdge(a, c, postX, lineD, low, high) ||
      hitsEdge(b, d, postX, lineD, low, high) ||
      patchContains(a, b, c, postX, lineD, low, high) ||
      patchContains(b, c, d, postX, lineD, low, high)
    )
      return true;
  }
  return false;
}

export function sweptPostContact(race, line) {
  for (const name of ['front', 'wheel']) {
    const rank = race.tow[name],
      previous = race.previousTow[name];
    if (previous.d > line.distance + 3.1 || rank.d < line.distance - 3.1) continue;
    const pitch = Math.atan2(rank.y - previous.y, Math.hypot(rank.x - previous.x, rank.d - previous.d));
    const leader = name === 'front';
    const current = sections(rank, pitch, leader, race.steer);
    const before = race.postSections?.[name] ?? sections(previous, pitch, leader, race.steer);
    (race.postSections ??= {})[name] = current;
    for (const aperture of [line.fast, line.wide]) {
      for (const sign of [-1, 1]) {
        const postX = aperture.x + sign * aperture.halfWidth;
        if (Math.abs(rank.x - postX) > 5.4) continue;
        if (clipsSweep(before, current, postX, line.distance, aperture)) return postX;
      }
    }
  }
  return null;
}
