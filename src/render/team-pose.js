import { rankCenter } from '../domain/tow-geometry.js';

const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value));

export const TEAM_LAYOUT = [
  { x: -0.8, z: -3.85, scale: 1.025, phase: 0.04, antlers: 0.86, coat: 0xefdfcf },
  { x: 0.8, z: -3.85, scale: 0.975, phase: 0.46, antlers: 0.05, coat: 0xffffff },
  { x: -0.55, z: -6.8, scale: 1.01, phase: 0.29, antlers: 0.58, coat: 0xe6c3aa },
  { x: 0.55, z: -6.8, scale: 0.96, phase: 0.78, antlers: 0.25, coat: 0xf9e8d2 },
];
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

// Reindeer travel on two successive draw lengths. +X is right, travel is -Z.
// Angles are rotations relative to the hull, which already carries its own yaw and roll.
export function teamPose(state, index, out = {}) {
  const layout = TEAM_LAYOUT[index],
    leader = index >= 2,
    side = Math.sign(layout.x);
  const elapsed = state.elapsed ?? 0,
    bank = state.bank ?? 0,
    leadBank = state.leadBank ?? bank;
  const stick = state.steer ?? leadBank;
  rankCenter(state, leader, out);
  const { rankYaw, lift } = out;
  const load = clamp(state.towLoad ?? (state.boosting ? 0.98 : state.braking ? 0.24 : 0.62), 0, 1);
  const strideCycles = (state.distance ?? 0) * 0.0078 + elapsed * 0.55 + layout.phase;
  const phase = strideCycles - Math.floor(strideCycles);
  const gait = selectGait(state, elapsed, leadBank, layout.phase);
  const gather = gait === 2 || gait === 1 || gait === 6;
  out.x += layout.x * Math.cos(rankYaw);
  out.z += layout.x * Math.sin(rankYaw);
  const beat = Math.sin(phase * 2 * Math.PI),
    asym = leader ? 0.94 : 1.04;
  out.y += asym * (gather ? 0.057 : 0.02) * beat + side * rankYaw * 0.105;
  out.turn = -rankYaw;
  out.roll = -(leadBank - bank) * (leader ? 0.23 : 0.115) - 0.086 * rankYaw;
  out.pitch =
    lift * (leader ? 0.51 : 0.32) +
    (state.boosting ? 0.038 : state.braking ? -0.058 : 0) +
    beat * (gather ? 0.026 : 0.006);
  out.headYaw = -clamp(
    (stick - leadBank) * 0.18 + rankYaw * (leader ? 0.29 : 0.18) + leadBank * 0.043,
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
