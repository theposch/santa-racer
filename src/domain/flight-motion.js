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

  // Rein pressure banks the leaders. Bank integrates into a flight-path heading.
  // Route assistance unwinds that heading when the reins are released.
  const directionSpeed = clamp(235 / Math.max(80, race.speed), 0.65, 1.45);
  const turning = race.stats.turn * directionSpeed * (race.braking ? 1.55 : 1);
  const steerTorque = 3.4 * turning * (0.83 * race.leadBank + 0.17 * rein);
  const neutral = Math.abs(rein) < 0.0001;
  const unwind = neutral ? 19 : rein * race.leadHeading < 0 ? 10 : 1.1;
  race.leadHeading *= Math.exp(-unwind * dt);
  if (!neutral) race.leadHeading += steerTorque * dt;
  const limit = race.braking ? 0.65 : 0.58;
  // As the outside runner nears the corridor edge, the leaders follow its
  // tangent. Countersteering inward retains the full available turn.
  const edgeClearance = clamp((1 - Math.abs(race.lateral)) / 0.22, 0, 1);
  const outward = race.leadHeading * race.lateral > 0;
  const yawLimit = limit * (outward ? edgeClearance : 1);
  race.leadHeading = clamp(race.leadHeading, -yawLimit, yawLimit);

  // The leading pair takes rein input first. The traces draw the hull into its arc.
  const bankResponse = reversing ? 31 : neutral ? 26 : 20;
  race.bank = damp(race.bank, race.leadBank, bankResponse, dt);
  const towResponse = neutral ? 28 : rein * race.heading < 0 ? 23 : 15;
  race.heading = damp(race.heading, race.leadHeading, towResponse, dt);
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
  const response = stick * race.pitch < 0 ? 20 : 14;
  race.pitch = damp(race.pitch, stick, response, dt);
  const old = race.altitude;
  race.altitude = clamp(old + race.pitch * 0.63 * dt, 0.04, 1);
  race.climbRate = (flightY(race.distance, race.altitude) - flightY(race.distance, old)) / dt;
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
  if (race.braking) {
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
  const deceleration = race.braking ? 162 : 58;
  const errorSpeed = trimSpeed - race.speed;
  const trimRate = race.braking || race.boosting ? 10 : errorSpeed < 0 ? 1.4 : 3.2;
  const thrust = clamp(errorSpeed * trimRate, -deceleration, acceleration);
  const poweredSpeed = (race.speed + thrust * dt) / 3.6;
  const heightGain = race.climbRate * dt;
  // Work done by the enchanted harness exchanges kinetic energy with height.
  // The elevated effective gravity makes this noticeable within roof-scale climbs.
  const squaredSpeed = poweredSpeed * poweredSpeed - 2 * 54 * heightGain;
  race.speed = 3.6 * Math.sqrt(Math.max(18 * 18, squaredSpeed));
}

function advanceFlight(race, dt) {
  const speed = race.speed / 3.6;
  const vertical = clamp(race.climbRate, -speed * 0.82, speed * 0.82);
  const horizontal = Math.sqrt(speed * speed - vertical * vertical);
  const wind = (0.024 * Math.sin(race.distance / 220)) / race.stats.windResistance;
  const routeSlope =
    (flightX(race.distance + 1, race.lateral) - flightX(race.distance - 1, race.lateral)) / 2;
  const worldHeading = Math.atan(routeSlope) + race.heading;
  race.forwardSpeed = horizontal * Math.cos(worldHeading);
  const crossTrackSpeed = horizontal * Math.sin(worldHeading) - routeSlope * race.forwardSpeed;
  const drift = crossTrackSpeed / laneWidthAt(race.distance) + wind;
  const previous = race.lateral;
  race.lateral = clamp(previous + drift * dt, -1, 1);
  race.lateralSpeed = (race.lateral - previous) / dt;
  race.distance = Math.min(race.length, race.distance + race.forwardSpeed * dt);
  race.progress = race.distance / race.length;
}

export function updateMotion(race, input, dt) {
  race.braking = Boolean(input.brake);
  updateBoost(race, input, dt);
  steerTeam(race, input, dt);
  changeHeight(race, input, dt);
  changeAirspeed(race, dt);
  advanceFlight(race, dt);
}
