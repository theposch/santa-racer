import { advanceTow, ensureTowPath } from './tow-path.js';
import { routeCenter } from './stage.js';
import { flightX, flightY, laneWidthAt } from './course.js';

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const axis = (n) => (Number.isFinite(n) ? clamp(n, -1, 1) : 0);
const damp = (current, target, rate, dt) => target + (current - target) * Math.exp(-rate * dt);

function responseCurve(value) {
  return value * (0.78 + 0.22 * value * value);
}

function steerTeam(race, input, dt) {
  race.steer = axis(input.steer);
  const rein = responseCurve(race.steer);
  const reversing = rein * race.leadBank < 0;
  const gain = race.stats.response * (reversing ? 3.4 : 2.2);
  race.leadBank = damp(race.leadBank, rein, gain, dt);

  // The rein sets the leaders' desired heading across the course. Releasing
  // it guides them back onto the local tangent from their current lane.
  const front = race.tow.front;
  const directionSpeed = clamp(235 / Math.max(80, race.speed), 0.78, 1.25);
  const turning = race.stats.turn * directionSpeed * (race.braking ? 1.5 : 1);
  const requestedHeading = (0.43 * rein + 0.24 * race.leadBank) * turning;
  const neutral = Math.abs(rein) < 0.0001;
  const response = neutral ? 20 : rein * race.leadHeading < 0 ? 23 : 14;
  const clearance = clamp((1 - Math.abs(front.lateral)) / 0.21, 0, 1);
  const limit = (race.braking ? 0.84 : 0.69) * (requestedHeading * front.lateral > 0 ? clearance : 1);
  const nextHeading = damp(race.leadHeading, clamp(requestedHeading, -limit, limit), response, dt);
  // A full rein reversal describes a bend the harness can physically follow.
  // Limiting curvature in metres keeps the camera and traces readable at low speed.
  const pressure = neutral ? 1 : 0.16 + 0.84 * Math.abs(rein);
  const equipment = race.stats.turn * (0.8 + (0.2 * race.stats.response) / 13);
  const yawStep = clamp(race.speed / 3.6 / 13.5, 1.6, 6.3) * pressure * equipment * dt;
  race.leadHeading += clamp(nextHeading - race.leadHeading, -yawStep, yawStep);
  if (race.leadHeading * front.lateral > 0)
    race.leadHeading = clamp(race.leadHeading, -0.84 * clearance, 0.84 * clearance);
  const yawGap = Math.abs(race.leadHeading - race.heading);
  const pull = clamp(
    0.24 +
      2.4 * yawGap +
      0.2 * Math.abs(race.leadBank) +
      (race.boosting ? 0.38 : 0) -
      (race.braking ? 0.14 : 0),
    0,
    1,
  );
  race.towLoad = damp(race.towLoad, pull, 14, dt);
}

function changeHeight(race, input, dt) {
  const stick = responseCurve(axis(input.pitch));
  const response = stick * race.leadPitch < 0 ? 20 : 14;
  race.leadPitch = damp(race.leadPitch, stick, response, dt);
  const front = race.tow.front;
  const altitude = clamp(front.altitude + race.leadPitch * 0.63 * dt, 0.04, 1);
  race.leadClimbRate = (flightY(front.d, altitude) - flightY(front.d, front.altitude)) / dt;
  return altitude;
}

function updateBoost(race, input, seconds) {
  race.boosting = Boolean(input.boost && race.boost > 0 && !race.braking);
  if (race.boosting) {
    race.boost = Math.max(0, race.boost - (seconds * 100) / race.stats.boostSeconds);
  } else if (!input.boost) {
    race.boost = Math.min(100, race.boost + seconds * 2.1);
  }
}

function changeAirspeed(race, dt) {
  const stats = race.stats;
  const scrape = Math.abs(race.lateral) > 0.97;
  if (scrape) race.cleanSector = false;
  const error = Math.abs(race.lateral - routeCenter(race.distance));
  const inducedDrag = (error * 15 + Math.abs(race.bank) * 13) * stats.turnDrag;
  let trimSpeed = stats.topSpeed - Math.min(32, inducedDrag);
  if (race.boosting) trimSpeed += stats.boostSpeed;
  // A rival's wake tows the team along: tuck in close behind to slingshot past.
  trimSpeed += 30 * (race.draft ?? 0);
  if (race.drifting) {
    trimSpeed *= 0.9;
  } else if (race.braking) {
    trimSpeed *= 0.5;
    race.lineSurgeUntil = 0;
  } else {
    const carry = clamp(((race.lineSurgeUntil ?? 0) - race.elapsed) / 0.55, 0, 1);
    trimSpeed += 44 * carry;
  }
  if (scrape) trimSpeed *= 0.75;

  // Only real vertical travel exchanges altitude for airspeed. The return to
  // trim speed is gradual enough to carry dive speed through the next turn.
  const acceleration = race.boosting ? 1.52 * stats.boostSpeed : stats.acceleration;
  const deceleration = race.drifting ? 34 : race.braking ? 162 : 58;
  const errorSpeed = trimSpeed - race.speed;
  const trimRate = race.braking || race.boosting ? 10 : errorSpeed < 0 ? 1.4 : 3.2;
  const thrust = clamp(errorSpeed * trimRate, -deceleration, acceleration);
  const poweredSpeed = (race.speed + thrust * dt) / 3.6;
  const heightGain = race.leadClimbRate * dt;
  // Work done by the enchanted harness exchanges kinetic energy with height.
  // The elevated effective gravity makes this noticeable within roof-scale climbs.
  const squaredSpeed = poweredSpeed * poweredSpeed - 2 * 54 * heightGain;
  race.speed = 3.6 * Math.sqrt(Math.max(18 * 18, squaredSpeed));
}

function advanceFlight(race, altitude, dt) {
  const front = race.tow.front;
  const speed = race.speed / 3.6;
  const vertical = clamp(race.leadClimbRate, -speed * 0.82, speed * 0.82);
  const horizontal = Math.sqrt(speed * speed - vertical * vertical);
  const wind = (0.024 * Math.sin(front.d / 220)) / race.stats.windResistance;
  const routeSlope = (flightX(front.d + 1, front.lateral) - flightX(front.d - 1, front.lateral)) / 2;
  const worldHeading = Math.atan(routeSlope) + race.leadHeading;
  const forwardSpeed = horizontal * Math.cos(worldHeading);
  const crossTrackSpeed = horizontal * Math.sin(worldHeading) - routeSlope * forwardSpeed;
  const drift = crossTrackSpeed / laneWidthAt(front.d) + wind;
  const lateral = clamp(front.lateral + drift * dt, -1, 1);
  advanceTow(race, front.d + forwardSpeed * dt, lateral, altitude, dt);
}

// Air brake plus a committed rein throws the hull into a powerslide. The team
// keeps pulling, the tail swings wide, and the scrubbed energy charges the nitro.
function updateDrift(race, input, dt) {
  const rein = axis(input.steer);
  const sliding = race.braking && Math.abs(rein) > 0.35 && race.speed > 105;
  if (sliding && !race.drifting) race.driftStart = race.elapsed;
  if (!sliding && race.drifting) {
    const held = race.elapsed - race.driftStart;
    if (held > 0.45) race.lastDrift = { time: race.elapsed, held, charge: race.driftCharge ?? 0 };
    race.driftCharge = 0;
  }
  race.drifting = sliding;
  race.drift = damp(race.drift ?? 0, sliding ? Math.sign(rein) : 0, sliding ? 6.5 : 4.2, dt);
  if (sliding) {
    const gain = Math.min(100 - race.boost, 13 * Math.abs(race.drift) * dt);
    race.boost += gain;
    race.driftCharge = (race.driftCharge ?? 0) + gain;
  }
  if (race.draft > 0 && !race.boosting) race.boost = Math.min(100, race.boost + 7 * race.draft * dt);
}

export function updateMotion(race, input, dt) {
  ensureTowPath(race);
  race.braking = Boolean(input.brake);
  updateDrift(race, input, dt);
  updateBoost(race, input, dt);
  steerTeam(race, input, dt);
  const altitude = changeHeight(race, input, dt);
  changeAirspeed(race, dt);
  advanceFlight(race, altitude, dt);
}
