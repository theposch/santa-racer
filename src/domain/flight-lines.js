import { flightX, flightY } from './course.js';
import { LINE_LAYOUT } from './flight-line-layout.js';

export const FLIGHT_POST_RADIUS = 0.32;
// Half the hull's beam plus a hand's width: inside this margin the pass is clean.
const clearance = 0.85;
const reach = 1.25;

function opening(distance, aperture) {
  return {
    ...aperture,
    x: flightX(distance, aperture.lateral),
    y: flightY(distance, aperture.altitude) + 1.1,
  };
}

export const FLIGHT_LINES = LINE_LAYOUT.map((line) => ({
  ...line,
  fast: opening(line.distance, line.fast),
  wide: opening(line.distance, line.wide),
}));

export function initializeFlightLines(race) {
  race.flightLineIndex = 0;
  race.lastFlightLine = null;
  race.lineSurgeUntil = 0;
  race.flightLines = { fast: 0, wide: 0, graze: 0, miss: 0 };
}

// The hull's centre decides the pass at the gate plane. A fork is an offer:
// the sprint opening pays in speed and nitro, the wide one in a little nitro,
// a brushed pylon costs a little pace, and flying around costs nothing but the reward.
export function passResult(x, y, line) {
  for (const side of ['fast', 'wide']) {
    const aperture = line[side];
    const dx = Math.abs(x - aperture.x),
      dy = Math.abs(y - aperture.y);
    if (dy > aperture.halfHeight + 0.6) continue;
    if (dx <= aperture.halfWidth - clearance) return { result: side };
    if (dx <= aperture.halfWidth + reach)
      return { result: 'graze', postX: aperture.x + Math.sign(x - aperture.x) * aperture.halfWidth };
  }
  return { result: 'miss' };
}

function resolveLine(race, line, crossing) {
  const { result } = crossing;
  const before = race.speed,
    initialCharge = race.boost;
  if (result === 'fast') {
    race.boost = Math.min(100, race.boost + 18);
    if (!race.braking) {
      race.speed += Math.max(0, Math.min(34, race.stats.topSpeed + race.stats.boostSpeed - race.speed));
      race.lineSurgeUntil = race.elapsed + 1.5;
    }
  } else if (result === 'wide') {
    race.boost = Math.min(100, race.boost + 7);
  } else if (result === 'graze') {
    race.speed *= 0.92;
    race.lineSurgeUntil = 0;
    race.cleanSector = false;
  }
  race.flightLines[result]++;
  race.lastFlightLine = {
    id: line.id,
    name: line.name,
    time: race.elapsed,
    ...crossing,
    timePenalty: 0,
    charge: race.boost - initialCharge,
    speedChange: race.speed - before,
  };
}

export function tickFlightLines(race, previousDistance, previousLateral, previousAltitude) {
  let line = FLIGHT_LINES[race.flightLineIndex];
  while (line && race.distance >= line.distance) {
    // A seek past the gate never awards it retroactively.
    if (previousDistance < line.distance && race.distance > previousDistance) {
      const t = (line.distance - previousDistance) / (race.distance - previousDistance);
      const lateral = previousLateral + (race.lateral - previousLateral) * t;
      const altitude = previousAltitude + (race.altitude - previousAltitude) * t;
      resolveLine(
        race,
        line,
        passResult(flightX(line.distance, lateral), flightY(line.distance, altitude) + 1.1, line),
      );
    }
    line = FLIGHT_LINES[++race.flightLineIndex];
  }
}
