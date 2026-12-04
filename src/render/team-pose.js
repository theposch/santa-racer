import { TEAM_LAYOUT } from '../domain/team-layout.js';
import { rankCenter } from '../domain/tow-geometry.js';

const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value));

export { TEAM_LAYOUT };
export const TEAM_GAITS = ['Idle', 'Launch', 'Stride', 'Glide', 'BankLeft', 'BankRight', 'Boost', 'Brake'];

function selectGait(state, elapsed, leadBank, offset) {
  if (elapsed <= 0) return 0;
  if (elapsed < 1.55) return 1;
  if (state.braking) return 7;
  if (state.boosting) return 6;
  // Vertical travel commands the legs even through a bank. Small changes from
  // position control leave the level-flight cadence undisturbed.
  if (state.climbRate < -4) return 3;
  if (state.climbRate > 4) return 2;
  if (Math.abs(leadBank) > 0.44) return leadBank > 0 ? 5 : 4;
  // Flight alternates between a short propulsion cycle and a tucked glide.
  return (elapsed + offset * 0.32) % 6.8 < 4.25 ? 2 : 3;
}

// Convert the rank's independent world attitude into the hull frame. Its pivot
// is at chest height: banking rotates its feet beneath the trace, rather than
// swinging the whole chest off the physical line around a hoof-level origin.
function orientRank(rank, previous, layout, bodyBob, bodyPitch, out) {
  const rise = previous ? rank.y - previous.y : 0;
  const run = previous ? Math.hypot(rank.x - previous.x, rank.d - previous.d) : 0;
  const pitch = (run > 0.001 ? Math.atan2(rise, run) : rank.pitch * 0.24) + bodyPitch;
  const bank = -0.53 * rank.bank;
  const cy = Math.cos(out.rankYaw),
    sy = Math.sin(out.rankYaw),
    cp = Math.cos(pitch),
    sp = Math.sin(pitch);
  const cb = Math.cos(bank),
    sb = Math.sin(bank),
    ch = Math.cos(out.hullPitch),
    sh = Math.sin(out.hullPitch);
  const cr = Math.cos(out.hullRoll),
    sr = Math.sin(out.hullRoll);
  // Resolve the forward, transverse and vertical axes, removing hull pitch
  // and roll from each. Hull yaw has already been removed by rankCenter.
  const fX = sy * cp,
    fZ = -cy * cp,
    fY = ch * sp + sh * fZ;
  const forwardX = cr * fX + sr * fY,
    forwardY = -sr * fX + cr * fY,
    forwardZ = -sh * sp + ch * fZ;
  const rX = cy * cb - sy * sp * sb,
    rZ = sy * cb + cy * sp * sb,
    rY = ch * cp * sb + sh * rZ;
  const rightX = cr * rX + sr * rY,
    rightY = -sr * rX + cr * rY,
    rightZ = -sh * cp * sb + ch * rZ;
  const uX = -cy * sb - sy * sp * cb,
    uZ = -sy * sb + cy * sp * cb,
    uY = ch * cp * cb + sh * uZ;
  const upX = cr * uX + sr * uY,
    upY = -sr * uX + cr * uY,
    upZ = -sh * cp * cb + ch * uZ;
  out.turn = Math.atan2(-forwardX, -forwardZ);
  out.pitch = Math.asin(clamp(forwardY, -1, 1));
  out.roll = Math.atan2(rightY, upY);
  const chest = 1.1 * layout.scale;
  out.x += layout.x * rightX - chest * upX;
  out.y += 1.1 + bodyBob + layout.x * rightY - chest * upY;
  out.z += layout.x * rightZ - chest * upZ;
}

// Reindeer travel on two successive draw lengths. +X is right, travel is -Z.
// Angles are rotations relative to the hull, which already carries its own yaw and roll.
export function teamPose(state, index, out = {}) {
  const layout = TEAM_LAYOUT[index],
    leader = index >= 2;
  const elapsed = state.elapsed ?? 0,
    bank = state.bank ?? 0,
    leadBank = state.leadBank ?? bank;
  const stick = state.steer ?? leadBank;
  rankCenter(state, leader, out);
  const { rankYaw, lift } = out;
  const load = clamp(state.towLoad ?? (state.boosting ? 0.98 : state.braking ? 0.24 : 0.62), 0, 1);
  const strideCycles = (state.distance ?? 0) * 0.0078 + elapsed * 0.55 + layout.phase;
  const phase = strideCycles - Math.floor(strideCycles);
  const rank = leader ? state.tow?.front : state.tow?.wheel;
  const rankBank = rank?.bank ?? leadBank;
  const gait = selectGait(state, elapsed, rankBank, layout.phase);
  const gather = gait === 2 || gait === 1 || gait === 6;
  const beat = Math.sin(phase * 2 * Math.PI);
  const bodyBob = (leader ? 0.94 : 1.04) * (gather ? 0.057 : 0.02) * beat;
  const bodyPitch = (state.boosting ? 0.038 : state.braking ? -0.058 : 0) + beat * (gather ? 0.026 : 0.006);
  if (rank) {
    orientRank(
      rank,
      leader ? state.previousTow?.front : state.previousTow?.wheel,
      layout,
      bodyBob,
      bodyPitch,
      out,
    );
  } else {
    out.turn = -rankYaw;
    out.roll = -(leadBank - bank) * (leader ? 0.23 : 0.115) - 0.086 * rankYaw;
    out.pitch = lift * (leader ? 0.51 : 0.32) + bodyPitch;
    out.x += layout.x * Math.cos(rankYaw);
    out.z += layout.x * Math.sin(rankYaw);
    out.y += bodyBob + Math.sign(layout.x) * rankYaw * 0.105;
  }
  out.headYaw = -clamp(
    (stick - rankBank) * (leader ? 0.18 : 0.065) + rankYaw * (leader ? 0.29 : 0.18) + rankBank * 0.043,
    -0.205,
    0.205,
  );
  out.headPitch = 0.035 * (1 - load) - (state.braking ? 0.04 : 0) + 0.018 * beat;
  out.phase = phase;
  out.cadence = 0.55 + ((state.speed ?? 0) / 3.6) * 0.0078;
  out.gaitRow = gait;
  out.gait = TEAM_GAITS[gait];
  out.tension = load;
  const steeringLoad = clamp(stick * 0.65 + leadBank * 0.35, -1, 1) * 0.29;
  out.tensionLeft = clamp(0.51 + load * 0.22 - steeringLoad, 0, 1);
  out.tensionRight = clamp(0.51 + load * 0.22 + steeringLoad, 0, 1);
  out.scale = layout.scale;
  return out;
}

export function traceSag(tension, length) {
  return Math.min(0.29, Math.max(0.001, length) * (0.01 + 0.091 * (1 - clamp(tension, 0, 1)) ** 1.45));
}
