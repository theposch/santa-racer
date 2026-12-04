import { flightY } from '../domain/course.js';

// Short, deterministic fragments inherit the forward velocity of the sleigh.
export function grazeSpray(lines) {
  let previous = null,
    origin = null;
  const byId = new Map(lines.map((line) => [line.id, line]));
  return (state) => {
    const hit = state.lastFlightLine,
      age = state.elapsed - (hit?.time ?? -10);
    if (hit?.result !== 'graze' || !Number.isFinite(hit.postX) || age < 0 || age > 0.36) return [];
    if (hit !== previous) {
      previous = hit;
      const line = byId.get(hit.id);
      if (!line) {
        origin = null;
        return [];
      }
      origin = {
        x: hit.postX,
        y: flightY(line.distance, state.altitude) + 1.1,
        d: line.distance,
        speed: state.speed / 3.6,
      };
    }
    if (!origin) return [];
    const rays = [];
    for (let j = 0; j < 9; j++) {
      if (age > 0.16 + j * 0.023) continue;
      const angle = j * 2.39996,
        vx = Math.cos(angle) * (1.9 + j * 0.25),
        vy = Math.sin(angle) * 2.5 + 0.6;
      const vz = origin.speed * (1.13 + j * 0.025),
        t2 = Math.max(0, age - 0.028);
      const point = (t) => [origin.x + vx * t, origin.y + vy * t - 5 * t * t, origin.d + vz * t];
      rays.push([point(t2), point(age)]);
    }
    return rays;
  };
}
