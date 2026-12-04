import { flightX, flightY } from './course.js';

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

// Two articulated draw lengths start ahead of the runner tips. All local
// coordinates are metres, with the sleigh looking down its negative Z axis.
export function rankCenter(state, leader, out = {}) {
  if (state.tow) return localRank(state, leader, out);
  const bank = state.bank ?? 0,
    leadBank = state.leadBank ?? bank;
  const leadYaw = clamp((state.leadHeading ?? 0) - (state.heading ?? 0) + 0.093 * leadBank, -0.52, 0.52);
  const wheelYaw = 0.38 * leadYaw + 0.035 * (leadBank - bank);
  out.rankYaw = leader ? leadYaw : wheelYaw;
  out.x = 2.75 * Math.sin(wheelYaw) + (leader ? 2.95 * Math.sin(leadYaw) : 0);
  out.z = -1.1 - 2.75 * Math.cos(wheelYaw) - (leader ? 2.95 * Math.cos(leadYaw) : 0);
  out.lift = clamp((state.climbRate ?? 0) * 0.043, -0.3, 0.32);
  out.y = out.lift * (leader ? 1.14 : 0.55);
  return out;
}

export function hullAttitude(state) {
  const bank = state.bank ?? 0,
    drift = state.drift ?? 0;
  const metresPerSecond = Math.max(24, (state.speed ?? 0) / 3.6);
  const velocityHeading = Math.atan2((state.lateralSpeed ?? bank * 0.82) * 34, metresPerSecond);
  const heading = state.heading ?? velocityHeading;
  const climbAngle = Number.isFinite(state.climbRate)
    ? Math.atan2(state.climbRate, metresPerSecond)
    : (state.pitch ?? 0) * 0.15;
  const pitch =
    clamp(climbAngle * 0.84 + (state.pitch ?? 0) * 0.035, -0.32, 0.32) +
    (state.boosting ? 0.016 : 0) -
    (state.braking ? 0.032 : 0);
  // The hull rolls onto its inside runner like an aircraft in a coordinated turn.
  // In a powerslide the tail steps out and the nose points into the bend.
  return {
    slipYaw: -heading - drift * 0.24,
    towAngle: clamp((state.leadHeading ?? heading) - heading, -0.65, 0.65),
    pitch,
    roll: -bank * 0.55 - drift * 0.1,
  };
}

export function courseAttitude(distance, lateral) {
  const left = flightX(distance - 10, lateral),
    right = flightX(distance + 10, lateral),
    middle = flightX(distance, lateral);
  return {
    x: middle,
    courseYaw: -Math.atan((right - left) / 20),
    curveRoll: clamp((right - 2 * middle + left) * 0.4, -0.15, 0.15),
  };
}

// Convert a flown world point back into the visible hull frame. Applying the
// renderer’s YXZ rotation then places this rank on the very same gate sample.
function localRank(state, leader, out) {
  const point = leader ? state.tow.front : state.tow.wheel;
  const track = courseAttitude(state.distance, state.lateral);
  const hull = hullAttitude(state);
  const yaw = track.courseYaw + hull.slipYaw,
    roll = hull.roll - track.curveRoll;
  out.hullPitch = hull.pitch;
  out.hullRoll = roll;
  const dx = point.x - track.x,
    dy = point.y - flightY(state.distance, state.altitude),
    dz = state.distance - point.d;
  const sy = Math.sin(yaw),
    cy = Math.cos(yaw),
    sp = Math.sin(hull.pitch),
    cp = Math.cos(hull.pitch);
  const sr = Math.sin(roll),
    cr = Math.cos(roll);
  const x1 = cy * dx - sy * dz,
    z1 = sy * dx + cy * dz;
  const y2 = cp * dy + sp * z1;
  out.x = cr * x1 + sr * y2;
  out.y = -sr * x1 + cr * y2 - 1.1;
  out.z = -sp * dy + cp * z1;
  out.rankYaw = point.heading - courseAttitude(point.d, point.lateral).courseYaw + yaw;
  out.lift = clamp(point.pitch * 0.63, -0.3, 0.32);
  return out;
}

export function projectedTow(state) {
  if (state.tow) return state.tow;
  const { distance, lateral, altitude } = state,
    track = courseAttitude(distance, lateral),
    hull = hullAttitude(state);
  const yaw = track.courseYaw + hull.slipYaw,
    roll = hull.roll - track.curveRoll;
  const sr = Math.sin(roll),
    cr = Math.cos(roll),
    sp = Math.sin(hull.pitch),
    cp = Math.cos(hull.pitch);
  const sy = Math.sin(yaw),
    cy = Math.cos(yaw),
    originY = flightY(distance, altitude);
  // The pilot camera uses Three's YXZ Euler order: local roll, pitch, then yaw.
  function project(local) {
    const y = local.y + 1.1;
    const x1 = local.x * cr - y * sr,
      y1 = local.x * sr + y * cr;
    const z2 = y1 * sp + local.z * cp;
    return {
      x: track.x + cy * x1 + sy * z2,
      y: originY + cp * y1 - sp * local.z,
      d: distance + sy * x1 - cy * z2,
    };
  }
  return {
    front: project(rankCenter(state, true)),
    wheel: project(rankCenter(state, false)),
    rear: project({ x: 0, y: 0, z: 0 }),
  };
}
