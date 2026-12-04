import { FLIGHT_POST_RADIUS } from '../domain/flight-lines.js';
import { river, width as riverWidth } from '../domain/course.js';
// All points use world X, world Y, and positive stage distance. Both renderers consume them.
export const lineStyles = {
  fast: {
    shell: '#df8e26',
    stripe: '#fff0bd',
    led: '#ffc351',
    trim: '#72481f',
    flag: '#c88e31',
    ink: '#362b21',
  },
  wide: {
    shell: '#30758a',
    stripe: '#c7eceb',
    led: '#82ced8',
    trim: '#2b4852',
    flag: '#357185',
    ink: '#e2eeed',
  },
};
export const postBands = [
  [0, 0.035, 0.43, 0.48, 'trim'],
  [0.035, 0.085, 0.48, 0.43, 'shell'],
  [0.085, 0.112, 0.425, 0.425, 'stripe'],
  [0.112, 0.4, 0.416, 0.32, 'shell'],
  [0.4, 0.445, 0.32, 0.302, 'stripe'],
  [0.445, 0.477, 0.302, 0.294, 'trim'],
  [0.477, 0.49, 0.294, 0.291, 'led'],
  [0.49, 0.77, 0.291, 0.235, 'shell'],
  [0.77, 0.8, 0.235, 0.222, 'stripe'],
  [0.8, 0.94, 0.22, 0.164, 'shell'],
  [0.94, 0.978, 0.165, 0.165, 'trim'],
  [0.978, 1, 0.165, 0.141, 'led'],
].map(([v0, v1, r0, r1, key]) => [
  v0,
  v1,
  (r0 * FLIGHT_POST_RADIUS) / 0.48,
  (r1 * FLIGHT_POST_RADIUS) / 0.48,
  key,
]);
const visibility = 640;
function laneFor(key, a, d) {
  const style = lineStyles[key],
    posts = [];
  const baseY = a.y - a.halfHeight,
    topY = a.y + a.halfHeight,
    height = topY - baseY;
  for (const side of [-1, 1]) {
    const x = a.x + side * a.halfWidth,
      width = key === 'fast' ? 1.5 : 1.62;
    const corner = (u, v, depth) => [x + side * (0.14 + width * u), baseY + v * height, d + depth];
    // Real cloth panels are rigged on the outside face of each pylon.
    const flag = [
      corner(0, 0.97, 0),
      corner(1, 0.91, 0.17),
      corner(0.91, 0.66, 0.26),
      corner(0.22, 0.42, 0.12),
      corner(0, 0.45, 0),
    ];
    const stripe = [
      corner(0.18, 0.78, -0.055),
      corner(0.69, 0.82, 0.025),
      corner(0.69, 0.77, 0.025),
      corner(0.36, 0.725, -0.014),
      corner(0.66, 0.682, 0.022),
      corner(0.64, 0.635, 0.022),
      corner(0.15, 0.685, -0.055),
    ];
    const anchorX = x + side * 3.2,
      anchorD = d + 2.1;
    const anchor =
      Math.abs(anchorX - river(anchorD)) < riverWidth(anchorD) - 2.3 ? [anchorX, 0.42, anchorD] : null;
    posts.push({
      x,
      side,
      baseY,
      topY,
      height,
      distance: d,
      flag,
      stripe,
      anchor,
      insideX: x - side * FLIGHT_POST_RADIUS,
      outsideX: x + side * FLIGHT_POST_RADIUS,
    });
  }
  const chevrons = [16, 34].map((offset) => {
    const y = baseY - 0.43,
      reach = key === 'fast' ? 1.45 : 1.7;
    return [
      [a.x - reach, y, d - offset - 2.25],
      [a.x, y, d - offset],
      [a.x + reach, y, d - offset - 2.25],
    ];
  });
  return { key, style, posts, chevrons, opening: a };
}
export function buildLineMarkers(line) {
  return {
    id: line.id,
    name: line.name,
    distance: line.distance,
    lanes: ['fast', 'wide'].map((key) => laneFor(key, line[key], line.distance)),
  };
}
export function nearbyLines(lines, distance) {
  return lines
    .filter((line) => line.distance - distance >= -5 && line.distance - distance <= visibility)
    .reverse();
}
