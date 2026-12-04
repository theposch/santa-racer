import { hullAttitude } from '../domain/tow-geometry.js';
import { flightY, gateX, random } from './course.js';
import { STAGE } from '../domain/stage.js';
import { nearFlightLine } from '../domain/flight-line-layout.js';

const limit = (v, min, max) => Math.min(max, Math.max(min, v));
export function viewMotion(state, cockpit, motionEnabled) {
  const speed = state.speed ?? 0,
    fraction = limit((speed - 50) / 255, 0, 1),
    bank = state.bank ?? 0;
  // The reins move the leaders first. Keep the pilot looking over the cowl so
  // the team visibly crosses it before the hull and its camera follow.
  const { slipYaw, towAngle, pitch, roll } = hullAttitude(state);
  // A powerslide swings the hull; the pilot keeps looking down the flown path.
  const slide = (state.drift ?? 0) * 0.24;
  // The chase camera keeps its eye on the course ahead; the sleigh yaws within the frame.
  const lookYaw = cockpit ? slipYaw + slide * 0.8 : (slipYaw + slide) * 0.42;
  const sprintPulse = limit(((state.lineSurgeUntil ?? 0) - (state.elapsed ?? 0)) / 1.5, 0, 1);
  return {
    slipYaw,
    lookYaw,
    towAngle,
    roll,
    pitch,
    liftLook: pitch * (cockpit ? 0.69 : 0.48),
    cameraRoll: motionEnabled ? -bank * (cockpit ? 0.09 : 0.075) : 0,
    // The chase boom swings to the outside of a bend so the banked hull shows its flank.
    // It trails a sideways move, so the sleigh visibly slides across the frame first.
    eyeSide: motionEnabled && !cockpit ? limit(-(state.strafe ?? bank * 30) * 0.019, -0.62, 0.62) : 0,
    fov:
      (cockpit ? 67 : 60) +
      (motionEnabled
        ? fraction * 13 + Math.max(state.boosting ? 9 : 0, sprintPulse * 5.5) + 3 * (state.draft ?? 0)
        : 5),
    pullback: motionEnabled ? fraction * 0.95 + (state.boosting ? 0.85 : 0) : 0.4,
    // Buffet belongs to the chase boom alone; the cockpit eye stays bolted to the seat.
    shake:
      motionEnabled && !cockpit
        ? (state.boosting ? 0.012 : 0) + 0.01 * Math.abs(state.drift ?? 0)
        : 0,
    rush: motionEnabled ? limit((speed - 120) / 240, 0, 1) : 0,
    streak: motionEnabled ? fraction : 0,
  };
}

// Reflective slalom whiskers give the eye two physical scales: these pass a
// few metres from the team, while the skyline moves much more slowly.
export function guideLights() {
  const markers = [];
  for (let d = 35; d < STAGE.length; d += 47) {
    if (nearFlightLine(d, 85)) continue;
    const x = gateX(d),
      y = flightY(d, 0.4);
    const apex = (Math.sin(d / 290) + Math.sin(d / 1150)) * 0.7;
    for (const side of [-1, 1]) {
      const width = 13.4 + side * apex;
      markers.push({
        x: x + side * width,
        y: y - 0.62 + side * 0.17,
        d,
        side,
        accent: Math.floor(d / 47) % 4 === 0,
      });
    }
  }
  return markers;
}

export function snowVolume(amount) {
  const rng = random(75121),
    offsets = new Float32Array(amount * 3);
  for (let i = 0; i < offsets.length; i += 3) {
    const angle = rng() * Math.PI * 2,
      radius = 3.1 + Math.sqrt(rng()) * 18;
    offsets[i] = Math.cos(angle) * radius;
    offsets[i + 1] = Math.sin(angle) * radius * 0.7;
    offsets[i + 2] = rng() * 52;
  }
  return offsets;
}
// Positions are camera-heading local, with +depth ahead. Travel through the
// volume produces a true perspective streak, decreasing to a flake at low speed.
export function updateSnow(out, offsets, metres, speed, boost) {
  const streak = limit(speed / 210, 0.06, 1.9) * (boost ? 2.7 : 1.7);
  for (let i = 0, j = 0; i < offsets.length; i += 3, j += 6) {
    const x = offsets[i],
      y = offsets[i + 1],
      z = ((((offsets[i + 2] - metres) % 52) + 52) % 52) + 1.6;
    out[j] = x;
    out[j + 1] = y;
    out[j + 2] = z;
    out[j + 3] = x + 0.018;
    out[j + 4] = y + 0.048;
    out[j + 5] = z + streak;
  }
}
