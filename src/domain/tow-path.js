import { flightX, flightY, laneWidthAt } from './course.js';

export const TRACE_LENGTH = 5.3;
export const TEAM_LENGTH = 2 * TRACE_LENGTH;
const BODY_HEIGHT = 1.1;

// Each sample records a place the leaders actually visited. Arc length, not
// elapsed time, pays out the traces as the team accelerates or slows down.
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
    station: 0,
  };
}

function length(a, b) {
  return Math.hypot(b.x - a.x, b.y - a.y, b.d - a.d);
}

function between(a, b, station) {
  const f = (station - a.station) / (b.station - a.station);
  const mix = (key) => a[key] + (b[key] - a[key]) * f;
  const d = mix('d'),
    x = mix('x');
  return {
    d,
    x,
    y: mix('y'),
    lateral: (x - flightX(d, 0)) / laneWidthAt(d),
    altitude: mix('altitude'),
    heading: mix('heading'),
    bank: mix('bank'),
    pitch: mix('pitch'),
    station,
  };
}

function atStation(history, station) {
  const end = history.findIndex((point) => point.station >= station);
  if (end <= 0) return history[0];
  return between(history[end - 1], history[end], station);
}

export function resetTowPath(race) {
  const { distance, lateral, altitude } = race;
  // Seed the launch/recovery along the actual course tangent at this position.
  // Both draw lengths are measured in world metres, even on a steep river bend.
  const history = [pathPoint(distance, lateral, altitude)];
  const seedStep = TEAM_LENGTH / 12;
  for (let i = 0; i < 12; i++) {
    const last = history.at(-1);
    const forward = pathPoint(last.d + 1, lateral, altitude);
    const next = pathPoint(last.d + seedStep / length(last, forward), lateral, altitude);
    next.station = last.station + length(last, next);
    history.push(next);
  }
  const front = history.at(-1);
  race.towTrail = history;
  race.tow = { front, wheel: atStation(history, front.station - TRACE_LENGTH), rear: history[0] };
  race.previousTow = race.tow;
  race.bank = 0;
  race.heading = 0;
  race.pitch = 0;
  race.leadHeading = 0;
  race.leadBank = 0;
  race.leadPitch = 0;
  race.climbRate = 0;
  race.leadClimbRate = 0;
  race.lateralSpeed = 0;
  race.towLoad = 0.24;
}

// Replays and checkpoint restores may place the hull directly at an authored
// coordinate. A displaced hull cannot continue towing an old segment of river.
export function ensureTowPath(race) {
  const rear = race.tow?.rear;
  if (
    !rear ||
    Math.abs(race.distance - rear.d) > 0.001 ||
    Math.abs(race.lateral - rear.lateral) > 0.0001 ||
    Math.abs(race.altitude - rear.altitude) > 0.0001
  ) {
    resetTowPath(race);
  }
}

export function advanceTow(race, nextD, nextLateral, nextAltitude, dt) {
  const old = race.tow;
  const history = race.towTrail;
  const front = pathPoint(nextD, nextLateral, nextAltitude, race.leadHeading, race.leadBank, race.leadPitch);
  front.station = old.front.station + length(old.front, front);
  history.push(front);
  const hullStation = front.station - TEAM_LENGTH;
  while (history.length > 2 && history[1].station < hullStation) history.shift();
  const wheel = atStation(history, front.station - TRACE_LENGTH);
  const rear = atStation(history, hullStation);
  race.previousTow = old;
  race.tow = { front, wheel, rear };
  race.distance = Math.min(race.length, rear.d);
  race.progress = race.distance / race.length;
  race.lateral = rear.lateral;
  race.altitude = rear.altitude;
  race.bank = rear.bank;
  race.pitch = rear.pitch;
  race.lateralSpeed = (rear.lateral - old.rear.lateral) / dt;
  race.climbRate = (flightY(rear.d, rear.altitude) - flightY(rear.d, old.rear.altitude)) / dt;
  race.forwardSpeed = (rear.d - old.rear.d) / dt;
  const slope = (flightX(rear.d + 1, rear.lateral) - flightX(rear.d - 1, rear.lateral)) / 2;
  race.heading = Math.atan2(rear.x - old.rear.x, rear.d - old.rear.d) - Math.atan(slope);
}
