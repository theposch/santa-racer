import { guideLights, snowVolume, updateSnow } from './speed-cues.js';
import { random } from './course.js';

function waterTile() {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 256;
  const ctx = cv.getContext('2d'),
    rng = random(3701);
  for (let i = 0; i < 6800; i++) {
    const x = rng() * 512,
      y = rng() * 256,
      len = 0.7 + 5 * rng() ** 2;
    const wave = Math.sin(x * 0.024 + y * 0.086 + Math.sin(y * 0.07) * 1.5);
    ctx.fillStyle = wave > 0.35 ? 'rgba(161,186,200,.32)' : 'rgba(9,21,37,.23)';
    ctx.fillRect(x, y, len, 1);
  }
  return cv;
}
export function canvasSlipstream(ctx) {
  const guides = guideLights(),
    snow = snowVolume(115),
    air = new Float32Array(snow.length * 2);
  const tile = waterTile(),
    pattern = ctx.createPattern(tile, 'repeat');
  function water(project, race, eyeX, eyeY, lens, horizon, w, h) {
    if (!pattern) return;
    ctx.save();
    ctx.fillStyle = pattern;
    // Sample the water plane in horizontal strips. Each strip uses its world
    // depth for texture scale and scroll, so near waves sweep past much faster.
    for (let y = Math.max(0, Math.ceil(horizon + 2)); y < h + 35; ) {
      const d = (eyeY * lens) / Math.max(2, y - horizon);
      const end = Math.min(h + 35, y + Math.max(2, Math.ceil((y - horizon) * 0.045)));
      const zNext = (eyeY * lens) / Math.max(2, end - horizon);
      const sx = lens / d / 7.5,
        sy = (end - y) / Math.max(1, (d - zNext) * 7.5);
      const point = project(eyeX, 0, race.distance + d);
      ctx.save();
      ctx.translate(point[0] - eyeX * 7.5 * sx, y);
      ctx.scale(sx, sy);
      ctx.translate(0, ((race.distance + d) * 7.5) % 256);
      ctx.fillRect(
        (-w * 2) / sx + eyeX * 7.5,
        -((race.distance + d) * 7.5) % 256,
        (w * 4) / sx,
        (end - y + 0.35) / sy,
      );
      ctx.restore();
      y = end;
    }
    ctx.restore();
  }
  let firstGuide = 0;
  function flags(project, race, w, h) {
    const cutoff = race.distance + 1.6;
    while (firstGuide < guides.length && guides[firstGuide].d < cutoff) firstGuide++;
    while (firstGuide > 0 && guides[firstGuide - 1].d >= cutoff) firstGuide--;
    const last = Math.min(guides.length, firstGuide + 30);
    // Reverse painter order as nearby gate poles overlap distant ones.
    for (let i = last - 1; i >= firstGuide; i--) {
      const p = guides[i],
        ahead = p.d - race.distance;
      if (ahead < 1.6 || ahead > 565) continue;
      const a = project(p.x, p.y - 2.6, p.d),
        b = project(p.x + p.side * 0.26, p.y, p.d);
      if (b[0] < -35 || b[0] > w + 35 || b[1] < -50 || a[1] > h + 65) continue;
      const size = Math.max(0.65, (a[1] - b[1]) * 0.068),
        width = Math.max(1, size * 1.8);
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(0.7, size * 0.8);
      ctx.strokeStyle = '#5f6d7b';
      ctx.beginPath();
      ctx.moveTo(...a);
      ctx.lineTo(...b);
      ctx.stroke();
      ctx.fillStyle = '#c34230';
      ctx.beginPath();
      ctx.moveTo(b[0], b[1] + size);
      ctx.lineTo(b[0] + p.side * width * 1.5, b[1] + size * 1.4);
      ctx.lineTo(b[0] + p.side * width * 1.25, b[1] + size * 4.6);
      ctx.lineTo(b[0], b[1] + size * 4);
      ctx.fill();
      ctx.fillStyle = '#ffe5aa';
      ctx.fillRect(b[0] - width * 0.48, b[1] - 0.5, width, Math.max(0.7, size * 0.9));
    }
  }
  function flakes(race, feel, w, h, horizon, lens) {
    if (feel.streak < 0.04 || race.elapsed <= 0) return;
    updateSnow(air, snow, race.distance, race.speed, race.boosting);
    ctx.strokeStyle = 'rgba(224,234,247,' + (0.12 + 0.27 * feel.streak) + ')';
    ctx.lineWidth = 1.04;
    ctx.beginPath();
    for (let i = 0; i < air.length; i += 6) {
      const a = lens / air[i + 2],
        b = lens / air[i + 5],
        x = w * 0.5 + air[i] * a,
        y = horizon - air[i + 1] * a;
      if (y < -8 || y > h + 8 || x < -8 || x > w + 8) continue;
      ctx.moveTo(x, y);
      ctx.lineTo(w * 0.5 + air[i + 3] * b, horizon - air[i + 4] * b);
    }
    ctx.stroke();
  }
  return { water, flags, flakes };
}
