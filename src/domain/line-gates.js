import { flightX, flightY, gateOpening, stageGates } from './course.js';

export const PRECISION_RADIUS = 0.3;
const recharge = 16;
const guides = stageGates()
  .filter((gate) => !gate.split)
  .sort((a, b) => a.d - b.d)
  .map(({ d }) => ({ distance: d, ...gateOpening(d, false) }));

export function initializeLineGates(race) {
  race.nextLineGate = 0;
  race.lastPrecisionGate = null;
}

export function tickLineGates(race, previousDistance, previousLateral, previousAltitude) {
  let gate = guides[race.nextLineGate];
  while (gate && gate.distance <= race.distance) {
    if (gate.distance > previousDistance) {
      const t = (gate.distance - previousDistance) / (race.distance - previousDistance);
      const lateral = previousLateral + (race.lateral - previousLateral) * t;
      const altitude = previousAltitude + (race.altitude - previousAltitude) * t;
      const x = (flightX(gate.distance, lateral) - gate.x) / gate.radiusX;
      const y = (flightY(gate.distance, altitude) + 1.1 - gate.y) / gate.radiusY;
      if (x * x + y * y <= PRECISION_RADIUS * PRECISION_RADIUS) {
        const charge = Math.min(recharge, 100 - race.boost);
        race.boost += charge;
        race.lastPrecisionGate = { distance: gate.distance, time: race.elapsed, charge };
      }
    }
    gate = guides[++race.nextLineGate];
  }
}
