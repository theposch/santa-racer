import { placeTeam } from './tow-path.js';
import { courseX, flightX, flightY, laneWidthAt } from './course.js';

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const axis = (n) => (Number.isFinite(n) ? clamp(n, -1, 1) : 0);
const damp = (current, target, rate, dt) => target + (current - target) * Math.exp(-rate * dt);

// Metres per second of sideways travel at full rein, and lane heights per second of climb.
export const STRAFE = 31;
export const CLIMB = 0.95;

function responseCurve(value) {
  return value * (0.7 + 0.3 * value * value);
}

// The pilot flies the hull itself. A rein press starts the sleigh moving on the
// very next tick, eases in over about a tenth of a second and glides out on release.
function steerHull(race, input, dt) {
  race.steer = axis(input.steer);
  const rein = responseCurve(race.steer);
  const stats = race.stats;
  // More airspeed gives the runners more bite, so the arc stays similar at any pace.
  const authority = clamp(race.speed / 230, 0.6, 1.2) * stats.turn;
  const grip = race.drifting ? 1.3 : race.braking ? 1.12 : 1;
  let target = rein * STRAFE * authority * grip;
  // A bend carries the sleigh towards its outside bank until the pilot leans in.
  const d = race.distance;
  const bend = (courseX(d + 10) - 2 * courseX(d) + courseX(d - 10)) / 100;
  const metresPerSecond = race.speed / 3.6;
  target -= clamp(bend * metresPerSecond * metresPerSecond * 0.55, -9, 9) * (race.drifting ? 0.4 : 1);
  const quick = (stats.response / 13) * (rein === 0 ? 6 : target * race.strafe < 0 ? 15 : 10.5);
  race.strafe = damp(race.strafe ?? 0, target, quick, dt);
  // The bank leads the motion slightly so the lean is visible the instant a key goes down.
  const lean = clamp(race.strafe / (STRAFE * 1.05) + 0.22 * rein, -1, 1);
  race.bank = damp(race.bank, lean, 11, dt);
  race.leadBank = damp(race.leadBank, clamp(rein * 0.85 + 0.3 * lean, -1, 1), 16, dt);
  race.towLoad = damp(
    race.towLoad,
    clamp(0.3 + 0.35 * Math.abs(rein) + (race.boosting ? 0.38 : 0) - (race.braking ? 0.14 : 0), 0, 1),
    14,
    dt,
  );
}

function changeHeight(race, input, dt) {
  const stick = responseCurve(axis(input.pitch));
  race.leadPitch = damp(race.leadPitch, stick, 16, dt);
  race.lift = damp(race.lift ?? 0, stick * CLIMB, stick === 0 ? 8 : 11, dt);
  const altitude = clamp(race.altitude + race.lift * dt, 0.04, 1);
  if (altitude === 0.04 || altitude === 1) race.lift *= 0.5;
  race.climbRate = (flightY(race.distance, altitude) - flightY(race.distance, race.altitude)) / dt;
  race.leadClimbRate = race.climbRate;
  race.pitch = damp(race.pitch, stick, 10, dt);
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
  // Hard cornering scrubs a little pace; streamlined runners scrub less.
  let trimSpeed = stats.topSpeed - 9 * Math.abs(race.bank) * stats.turnDrag;
  if (race.boosting) trimSpeed += stats.boostSpeed;
  // A rival's wake tows the team along: tuck in close behind to slingshot past.
  trimSpeed += 30 * (race.draft ?? 0);
  // Diving trades height for a burst of pace and a climb costs a little.
  trimSpeed += clamp(-race.climbRate * 1.3, -12, 22);
  if (race.drifting) {
    trimSpeed *= 0.93;
  } else if (race.braking) {
    trimSpeed *= 0.5;
    race.lineSurgeUntil = 0;
  } else {
    const carry = clamp(((race.lineSurgeUntil ?? 0) - race.elapsed) / 0.55, 0, 1);
    trimSpeed += 44 * carry;
  }
  if (race.rubbing) trimSpeed *= 0.9;
  const acceleration = race.boosting ? 1.52 * stats.boostSpeed : stats.acceleration;
  const deceleration = race.drifting ? 30 : race.braking ? 162 : 46;
  const errorSpeed = trimSpeed - race.speed;
  const trimRate = race.braking || race.boosting ? 10 : errorSpeed < 0 ? 1.4 : 3.2;
  race.speed = Math.max(60, race.speed + clamp(errorSpeed * trimRate, -deceleration, acceleration) * dt);
}

function advanceFlight(race, altitude, dt) {
  const d = race.distance;
  const speed = race.speed / 3.6;
  const vertical = clamp(race.climbRate, -speed * 0.6, speed * 0.6);
  const horizontal = Math.sqrt(speed * speed - vertical * vertical);
  // Heading is measured from the local course tangent, positive to the right.
  race.heading = Math.asin(clamp(race.strafe / horizontal, -0.62, 0.62));
  const routeSlope = (flightX(d + 1, race.lateral) - flightX(d - 1, race.lateral)) / 2;
  const worldHeading = Math.atan(routeSlope) + race.heading;
  const forwardSpeed = horizontal * Math.cos(worldHeading);
  const crossTrackSpeed = horizontal * Math.sin(worldHeading) - routeSlope * forwardSpeed;
  let lateral = race.lateral + (crossTrackSpeed / laneWidthAt(d)) * dt;
  // The course edge is a cushion: it turns the sleigh back and rubs off a little speed.
  race.rubbing = Math.abs(lateral) > 0.97;
  if (Math.abs(lateral) > 1) {
    lateral = Math.sign(lateral);
    if (race.strafe * lateral > 0) race.strafe *= 0.3;
  }
  if (race.rubbing) race.cleanSector = false;
  const nextD = Math.min(race.length, d + forwardSpeed * dt);
  race.lateralSpeed = (lateral - race.lateral) / dt;
  race.forwardSpeed = (nextD - d) / dt;
  race.distance = nextD;
  race.progress = nextD / race.length;
  race.lateral = lateral;
  race.altitude = altitude;
  race.leadHeading = race.heading + 0.16 * (race.leadBank - race.bank);
  placeTeam(race);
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
  race.braking = Boolean(input.brake);
  updateDrift(race, input, dt);
  updateBoost(race, input, dt);
  steerHull(race, input, dt);
  const altitude = changeHeight(race, input, dt);
  changeAirspeed(race, dt);
  advanceFlight(race, altitude, dt);
}
