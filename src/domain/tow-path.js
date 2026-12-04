import { flightX, flightY, laneWidthAt } from './course.js';

export const TRACE_LENGTH = 5.3;
export const TEAM_LENGTH = 2 * TRACE_LENGTH;
const BODY_HEIGHT = 1.1;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

function pathPoint(d, lateral, altitude, heading = 0, bank = 0, pitch = 0) {
  return {
    d,
    x: flightX(d, lateral),
    y: flightY(d, altitude) + BODY_HEIGHT,
    lateral,
    altitude,
    heading,
    bank,
    pitch,
  };
}

// The pilot flies the hull. Each pair of reindeer is placed on the arc the hull
// is about to fly, and leans into a new rein before the hull has finished rolling.
// The lead pair therefore still shows the turn first without delaying the controls.
function rank(race, length, lead) {
  const speed = Math.max(20, (race.speed ?? 80) / 3.6);
  const seconds = length / speed;
  const d = race.distance + length * Math.cos(race.heading ?? 0);
  const width = laneWidthAt(race.distance);
  const anticipation = 3.8 * lead * ((race.leadBank ?? 0) - (race.bank ?? 0));
  const lateral = clamp(race.lateral + ((race.strafe ?? 0) * seconds + anticipation) / width, -1.04, 1.04);
  const altitude = clamp(race.altitude + (race.lift ?? 0) * seconds * 1.2, 0.02, 1.02);
  const bank = (race.bank ?? 0) + lead * ((race.leadBank ?? 0) - (race.bank ?? 0));
  const heading = (race.heading ?? 0) + lead * ((race.leadHeading ?? 0) - (race.heading ?? 0));
  return pathPoint(d, lateral, altitude, heading, bank, (race.leadPitch ?? 0) * lead + (race.pitch ?? 0) * (1 - lead));
}

export function placeTeam(race) {
  const previous = race.tow;
  race.tow = {
    front: rank(race, TEAM_LENGTH, 1),
    wheel: rank(race, TRACE_LENGTH, 0.5),
    rear: pathPoint(race.distance, race.lateral, race.altitude, race.heading, race.bank, race.pitch),
  };
  race.previousTow = previous ?? race.tow;
}

// Launch, restart or a checkpoint restore: settle every motion term and stand
// the team straight ahead of the hull.
export function resetTowPath(race) {
  race.bank = 0;
  race.heading = 0;
  race.pitch = 0;
  race.strafe = 0;
  race.lift = 0;
  race.leadHeading = 0;
  race.leadBank = 0;
  race.leadPitch = 0;
  race.climbRate = 0;
  race.leadClimbRate = 0;
  race.lateralSpeed = 0;
  race.towLoad = 0.24;
  race.tow = null;
  placeTeam(race);
}
