// Hull-local metres, with the fingers ahead of the elbows (negative Z).
export const DRIVER_SHOULDER = Object.freeze([0.25, 1.35, 0.065]);
export const DRIVER_ELBOW = Object.freeze([0.414, 1.112, -0.083]);
export const REIN_GRIP = Object.freeze([0.39, 1.12, -0.441]);

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
export function updateDriverControls(state, dt, out) {
  out.bank = clamp(state.leadBank ?? state.bank ?? 0, -1, 1);
  const target = state.braking ? 1 : 0;
  const previous = out.brakePressure ?? 0;
  out.brakePressure = target + (previous - target) * Math.exp(-(target ? 17 : 12) * Math.max(0, dt));
  return out;
}

export function reinPull(controls, side) {
  const steer = clamp((controls.bank ?? 0) * side, -1, 1);
  const brake = clamp(controls.brakePressure ?? (controls.braking ? 1 : 0), 0, 1);
  // The outside hand feeds some leather; even the outside rein stays checked under braking.
  const corner = steer < 0 ? steer * 0.44 : steer;
  return corner * (1 - 0.74 * brake) + 0.88 * brake;
}

export const shoulderAngle = (pull) => -0.46 * pull;
export const elbowAngle = (pull) => 0.68 * pull;

export function driverReinEndpoint(controls, side, out) {
  const pull = reinPull(controls, side);
  const shoulder = shoulderAngle(pull),
    forearm = shoulder + elbowAngle(pull);
  const upperY = DRIVER_ELBOW[1] - DRIVER_SHOULDER[1],
    upperZ = DRIVER_ELBOW[2] - DRIVER_SHOULDER[2];
  const lowerY = REIN_GRIP[1] - DRIVER_ELBOW[1],
    lowerZ = REIN_GRIP[2] - DRIVER_ELBOW[2];
  out.x = REIN_GRIP[0] * side;
  out.y =
    DRIVER_SHOULDER[1] +
    upperY * Math.cos(shoulder) -
    upperZ * Math.sin(shoulder) +
    lowerY * Math.cos(forearm) -
    lowerZ * Math.sin(forearm);
  out.z =
    DRIVER_SHOULDER[2] +
    upperY * Math.sin(shoulder) +
    upperZ * Math.cos(shoulder) +
    lowerY * Math.sin(forearm) +
    lowerZ * Math.cos(forearm);
  return out;
}
