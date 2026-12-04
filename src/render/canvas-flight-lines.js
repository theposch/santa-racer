import { grazeSpray } from './line-contact.js';
import { buildLineMarkers, nearbyLines, postBands } from './line-marker-layout.js';

function poly(ctx, vertices, fill) {
  ctx.beginPath();
  ctx.moveTo(...vertices[0]);
  for (let i = 1; i < vertices.length; i++) ctx.lineTo(...vertices[i]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}
function pylon(ctx, project, post, style) {
  const { x, baseY, topY, height, distance: d } = post;
  const at = (xx, y, delta = 0) => project(xx, y, d + delta);
  if (post.anchor) {
    const [ax, ay, ad] = post.anchor,
      tip = project(ax, ay + 0.31, ad),
      foot = at(x, baseY);
    ctx.beginPath();
    ctx.moveTo(...tip);
    ctx.lineTo(...foot);
    ctx.strokeStyle = 'rgba(75,91,102,.60)';
    ctx.lineWidth = 0.65;
    ctx.stroke();
    const buoy = [
      project(ax - 0.94, ay, ad),
      project(ax - 0.61, ay + 0.34, ad),
      project(ax + 0.61, ay + 0.34, ad),
      project(ax + 0.94, ay, ad),
    ];
    poly(ctx, buoy, style.shell);
  }
  const flag = post.flag.map((p) => project(...p));
  poly(ctx, flag, style.flag);
  poly(ctx, [flag[0], flag[2], flag[3], flag[4]], style.shell);
  poly(
    ctx,
    post.stripe.map((p) => project(...p)),
    style.stripe,
  );
  for (const [v0, v1, r0, r1, key] of postBands) {
    const y0 = baseY + v0 * height,
      y1 = baseY + v1 * height;
    const a = at(x - r0, y0),
      b = at(x + r0, y0),
      c = at(x + r1, y1),
      e = at(x - r1, y1);
    if (c[0] - e[0] < 0.85) {
      c[0] += 0.27;
      e[0] -= 0.27;
      b[0] += 0.27;
      a[0] -= 0.27;
    }
    poly(ctx, [a, b, c, e], style[key]);
    if (b[0] - a[0] > 1.8 && key !== 'led') {
      const left = at(x - 0.1 * r0, y0),
        upper = at(x - 0.1 * r1, y1);
      poly(ctx, [a, left, upper, e], 'rgba(13,21,28,.35)');
    }
  }
  ctx.beginPath();
  ctx.moveTo(...at(post.insideX, baseY));
  ctx.lineTo(...at(post.insideX, topY));
  ctx.lineWidth = 0.6;
  ctx.strokeStyle = style.led;
  ctx.stroke();
  const high = at(x, topY);
  const r = Math.max(1.2, Math.min(9, Math.abs(at(x + 0.75, topY)[0] - high[0]) * 1.6));
  const halo = ctx.createRadialGradient(high[0], high[1], 0, high[0], high[1], r * 1.75);
  halo.addColorStop(0, style.led);
  halo.addColorStop(1, 'transparent');
  ctx.fillStyle = halo;
  const alpha = ctx.globalAlpha;
  ctx.globalAlpha = alpha * 0.6;
  ctx.beginPath();
  ctx.arc(...high, r * 1.75, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = style.stripe;
  ctx.beginPath();
  ctx.arc(...high, Math.max(0.7, r * 0.43), 0, Math.PI * 2);
  ctx.fill();
}
export function canvasFlightLines(lines) {
  const markers = lines.map(buildLineMarkers);
  const spray = grazeSpray(lines);
  return (ctx, project, race) => {
    const distance = race.distance;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (const marker of nearbyLines(markers, distance)) {
      const ahead = marker.distance - distance;
      if (ahead < 2) continue;
      ctx.globalAlpha = Math.max(0.24, Math.min(1, 1 - (ahead - 300) / 580));
      for (const lane of marker.lanes) {
        for (const points of lane.chevrons) {
          if (points[0][2] - distance < 1.5) continue;
          const [a, b, c] = points.map((p) => project(...p));
          ctx.beginPath();
          ctx.moveTo(...a);
          ctx.lineTo(...b);
          ctx.lineTo(...c);
          ctx.strokeStyle = lane.style.led;
          ctx.lineWidth = Math.max(0.9, Math.min(9, Math.abs(c[0] - a[0]) * 0.052));
          ctx.stroke();
        }
        for (const post of lane.posts) pylon(ctx, project, post, lane.style);
      }
    }
    ctx.globalAlpha = 0.94;
    ctx.strokeStyle = '#ffdfaa';
    ctx.lineWidth = 1.3;
    for (const [a, b] of spray(race)) {
      if (a[2] - distance < 0.4) continue;
      ctx.beginPath();
      ctx.moveTo(...project(...a));
      ctx.lineTo(...project(...b));
      ctx.stroke();
    }
    ctx.restore();
  };
}
