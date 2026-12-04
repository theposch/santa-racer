import { STAGE, routeCenter } from './stage.js';
import { nearFlightLine } from './flight-line-layout.js';

export const laneWidth = 34;
export const river = (d) => 142 * Math.sin(d / 490) + 96 * Math.sin(d / 1190) + 34 * Math.sin(d / 245);
export const width = (d) => 77 + 14 * Math.sin(d / 390) + 14 * Math.cos(d / 820);
const pulse = (d, center, spread) => Math.exp(-((d - center) ** 2) / spread ** 2);
const bridgeDistances = [870, 2730, 4000, 5580, 8130, 9820, 11200, 12750];

function baseCourse(d) {
  return (
    river(d) -
    48 * Math.cos(d / 610) +
    76 * pulse(d, 6300, 900) -
    110 * pulse(d, 8950, 850) -
    24 * pulse(d, 400, 790)
  );
}

// Curve the approach over each quay so the delivery building sits on solid ground.
const approaches = STAGE.targets.map((target) => {
  const { distance, lateral } = target;
  const shoreSide = Math.sign(lateral);
  const roofX = river(distance) + shoreSide * (width(distance) + 16);
  return { distance, shift: roofX - baseCourse(distance) - lateral * laneWidth };
});
export function courseX(d) {
  let x = baseCourse(d);
  for (const { distance, shift } of approaches) {
    if (Math.abs(d - distance) < 1500) x += shift * pulse(d, distance, 380);
  }
  return x;
}
export function laneWidthAt(d) {
  return laneWidth - 12 * pulse(d, 11200, 170);
}
export function groundClearance(d) {
  const riverSkim = 13 * pulse(d, 635, 158) + 8 * pulse(d, 2480, 170);
  return 14 + 23 * pulse(d, 6700, 1100) + 28 * pulse(d, 9000, 1400) + 6 * Math.sin(d / 840) - riverSkim;
}
export function flightX(d, lateral = 0) {
  return courseX(d) + lateral * laneWidthAt(d);
}
export function flightY(d, altitude = 0.42) {
  const natural = groundClearance(d) + altitude * 30;
  const closest = bridgeDistances.reduce((a, b) => (Math.abs(d - a) < Math.abs(d - b) ? a : b));
  const influence = Math.exp(-(((d - closest) / 90) ** 4));
  const base = Math.max(natural, 18);
  const clear = closest === 11200 ? Math.min(base, 35.8) : base;
  return natural + (clear - natural) * influence;
}
export const gateX = (d) => flightX(d, routeCenter(d));
export function gateOpening(d, split) {
  return {
    x: gateX(d),
    y: flightY(d, 0.4) + 1.1,
    radiusX: (split ? 0.85 : 0.56) * laneWidthAt(d),
    radiusY: split ? 18 : 13,
  };
}
export function inGate(x, y, distance) {
  const opening = gateOpening(distance, true);
  // Allow for the antlers and runner tips at the edge of the aperture.
  return (
    ((x - opening.x) / (opening.radiusX - 1.3)) ** 2 + ((y - opening.y) / (opening.radiusY - 1.4)) ** 2 <= 1
  );
}
export function roofGeometry(target) {
  return {
    x: flightX(target.distance, target.lateral),
    y: flightY(target.distance, target.altitude) - 13,
    distance: target.distance,
    halfWidth: 11,
    halfLength: 14,
  };
}
export function parcelLanding(drop, fraction) {
  const f = Math.min(1, Math.max(0, fraction));
  return {
    x: drop.startX + (drop.impactX - drop.startX) * f,
    distance: drop.distance + (drop.impactDistance - drop.distance) * f,
    y:
      drop.startY +
      (drop.endY - drop.startY) * f * f +
      drop.verticalSpeed * (drop.arrival - drop.time) * f * (1 - f),
  };
}

export function stageGates() {
  const gates = STAGE.splits.map((split) => ({ d: split.distance, split: true }));
  gates.push({ d: STAGE.length, split: true });
  for (let d = 140; d < STAGE.length; d += d < 1300 ? 225 : 372) {
    if (nearFlightLine(d, 105)) continue;
    if (gates.some((gate) => gate.split && Math.abs(gate.d - d) < 240)) continue;
    gates.push({ d, split: false });
  }
  return gates.sort((a, b) => b.d - a.d);
}
