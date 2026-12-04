import { flightX, flightY } from './course.js';
import { LINE_LAYOUT } from './flight-line-layout.js';
import { BYPASS_PENALTY } from './stage.js';
import { TEAM_LENGTH } from './tow-path.js';
import { FLIGHT_POST_RADIUS, sweptPostContact } from './flight-post-contact.js';
import { projectedTow } from './tow-geometry.js';

const approachDistance = TEAM_LENGTH + 2.5;
const teamRadius = 1.32;
const verticalRadius = 0.8;
export { FLIGHT_POST_RADIUS };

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

function resetSweep(race) {
  race.postSections = null;
  race.touchedPost = null;
  race.lineFront = null;
  race.lineWheel = null;
  race.lastTowSample = null;
}

export function initializeFlightLines(race) {
  race.flightLineIndex = 0;
  resetSweep(race);
  race.lastFlightLine = null;
  race.lineSurgeUntil = 0;
  race.flightLines = { fast: 0, wide: 0, graze: 0, miss: 0 };
}

function inside(point, aperture) {
  return (
    Math.abs(point.x - aperture.x) <= aperture.halfWidth - teamRadius - FLIGHT_POST_RADIUS &&
    Math.abs(point.y - aperture.y) <= aperture.halfHeight - verticalRadius
  );
}

// Clip the ribbon swept by the team and runners to the finite span of a pylon.
// Overflying the tip or passing under the foot is a clean miss, with no contact.
function clipsPost(front, rear, postX, aperture) {
  const low = aperture.y - aperture.halfHeight - verticalRadius;
  const high = aperture.y + aperture.halfHeight + verticalRadius;
  const dy = rear.y - front.y;
  let from = 0,
    to = 1;
  if (Math.abs(dy) < 0.000001) {
    if (front.y < low || front.y > high) return false;
  } else {
    const a = (low - front.y) / dy,
      b = (high - front.y) / dy;
    from = Math.max(0, Math.min(a, b));
    to = Math.min(1, Math.max(a, b));
    if (from > to) return false;
  }
  const dx = rear.x - front.x;
  const x1 = front.x + from * dx,
    x2 = front.x + to * dx;
  const radius = teamRadius + FLIGHT_POST_RADIUS;
  return Math.min(x1, x2) <= postX + radius && Math.max(x1, x2) >= postX - radius;
}

function passResult(front, wheel, rear, line) {
  for (const side of ['fast', 'wide']) {
    const aperture = line[side];
    if (inside(front, aperture) && inside(wheel, aperture) && inside(rear, aperture)) return { result: side };
    for (const postX of [aperture.x - aperture.halfWidth, aperture.x + aperture.halfWidth]) {
      if (clipsPost(front, wheel, postX, aperture) || clipsPost(wheel, rear, postX, aperture))
        return { result: 'graze', postX };
    }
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
  } else if (result === 'graze') {
    race.speed *= 0.78;
    race.lineSurgeUntil = 0;
    race.cleanSector = false;
  } else if (result === 'miss') {
    race.penalties += BYPASS_PENALTY;
    race.cleanSector = false;
  }
  race.flightLines[result]++;
  race.lastFlightLine = {
    id: line.id,
    name: line.name,
    time: race.elapsed,
    ...crossing,
    timePenalty: result === 'miss' ? BYPASS_PENALTY : 0,
    charge: race.boost - initialCharge,
    speedChange: race.speed - before,
  };
  race.flightLineIndex++;
  resetSweep(race);
}

// Interpolate between consecutive world positions of each rank at the real gate
// plane. The lead pair can cross several ticks before the hull in a long carve.
function crossing(previous, current, plane) {
  if (current.d < plane || current.d <= previous.d) return null;
  const t = Math.max(0, Math.min(1, (plane - previous.d) / (current.d - previous.d)));
  return { x: previous.x + t * (current.x - previous.x), y: previous.y + t * (current.y - previous.y) };
}

export function tickFlightLines(race, previousDistance, previousLateral, previousAltitude) {
  let line = FLIGHT_LINES[race.flightLineIndex];
  // Seeking past a gate must never retroactively award it. A legitimate final
  // runner crossing may occur just after the rig origin has passed the plane.
  if (race.tow && race.lastTowSample && race.lastTowSample !== race.previousTow) resetSweep(race);
  while (line && previousDistance > line.distance + 1.2) {
    resetSweep(race);
    line = FLIGHT_LINES[++race.flightLineIndex];
  }
  if (!line || race.distance < line.distance - approachDistance || race.distance <= previousDistance) return;
  const previous =
    race.lastTowSample ??
    race.previousTow ??
    projectedTow({
      ...race,
      distance: previousDistance,
      lateral: previousLateral,
      altitude: previousAltitude,
    });
  const current = projectedTow(race);
  race.lastTowSample = current;
  if (race.tow && race.previousTow && race.touchedPost == null)
    race.touchedPost = sweptPostContact(race, line);
  race.lineFront ??= crossing(previous.front, current.front, line.distance);
  race.lineWheel ??= crossing(previous.wheel, current.wheel, line.distance);
  const rear = crossing(previous.rear, current.rear, line.distance);
  if (rear && race.lineFront && race.lineWheel) {
    const result =
      race.touchedPost == null
        ? passResult(race.lineFront, race.lineWheel, rear, line)
        : { result: 'graze', postX: race.touchedPost };
    resolveLine(race, line, result);
  }
}
