import { routeCenter } from './stage.js';

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const axis = (n) => (Number.isFinite(n) ? clamp(n, -1, 1) : 0);

// Retain fine movement near centre and full throw at either end of a touch stick.
function responseCurve(value) {
  return value * (0.78 + 0.22 * value * value);
}

function approachAxis(current, target, response, seconds) {
  const reversing = current * target < 0;
  const rate = response * (reversing ? 1.9 : target === 0 ? 1.65 : 1);
  return target + (current - target) * Math.exp(-rate * seconds);
}

function steer(race, input, seconds) {
  const stick = responseCurve(axis(input.steer));
  race.bank = approachAxis(race.bank, stick, race.stats.response, seconds);
  const crosswind = (0.024 * Math.sin(race.distance / 220)) / race.stats.windResistance;
  const oldLane = race.lateral;
  const cornering = 1.28 * race.stats.turn * (race.braking ? 1.16 : 1);
  race.lateral = clamp(oldLane + (cornering * race.bank + crosswind) * seconds, -1, 1);
  race.lateralSpeed = (race.lateral - oldLane) / seconds;

  const targetPitch = responseCurve(axis(input.pitch));
  race.pitch = approachAxis(race.pitch, targetPitch, 13, seconds);
  const oldHeight = race.altitude;
  race.altitude = clamp(oldHeight + race.pitch * 0.63 * seconds, 0.04, 1);
  return (race.altitude - oldHeight) / seconds;
}

function updateBoost(race, input, seconds) {
  race.boosting = Boolean(input.boost && race.boost > 0 && !race.braking);
  if (race.boosting) {
    race.boost = Math.max(0, race.boost - (seconds * 100) / race.stats.boostSeconds);
  } else if (!input.boost) {
    race.boost = Math.min(100, race.boost + seconds * 2.1);
  }
}

export function updateMotion(race, input, seconds) {
  race.braking = Boolean(input.brake);
  const climb = steer(race, input, seconds);
  updateBoost(race, input, seconds);

  const stats = race.stats;
  const scrape = Math.abs(race.lateral) > 0.97;
  if (scrape) race.cleanSector = false;
  const lineError = Math.abs(race.lateral - routeCenter(race.distance));
  const drag = Math.min(32, lineError * 15 + Math.abs(race.bank) * 13) * stats.turnDrag;
  let cruise = stats.topSpeed - drag - climb * 14;
  if (race.boosting) cruise += stats.boostSpeed;
  if (race.braking) cruise *= 0.5;
  if (scrape) cruise *= 0.75;

  const acceleration = race.boosting ? 1.52 * stats.boostSpeed : stats.acceleration;
  const deceleration = race.braking ? 162 : 58;
  race.speed += clamp(cruise - race.speed, -deceleration * seconds, acceleration * seconds);
  race.distance = Math.min(race.length, race.distance + (race.speed / 3.6) * seconds);
  race.progress = race.distance / race.length;
}
