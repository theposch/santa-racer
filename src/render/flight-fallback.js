import { viewMotion } from './speed-cues.js';
import { canvasSlipstream } from './canvas-slipstream.js';
import { buildCanvasFrontage, mapQuadTexture } from './canvas-frontage.js';
import { PRECISION_RADIUS } from '../domain/line-gates.js';
import { fittedVehicle } from './fallback-vehicle.js';
import { STAGE } from '../domain/stage.js';
import {
  flightX,
  flightY,
  gateOpening,
  roofGeometry,
  parcelLanding,
  stageGates,
  river,
  width as riverWidth,
  random,
} from './course.js';

const imageAsset = (name) => {
  const img = new Image();
  img.src = '/textures/' + name + '.webp';
  return img;
};
const available = (img) => img.complete && img.naturalWidth;
function polygon(ctx, points, fill) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function generateBlocks() {
  const blocks = [],
    roll = random(24781);
  for (let distance = 0; distance < STAGE.length + 1500; distance += 28) {
    for (const side of [-1, 1])
      for (const row of [0, 1]) {
        blocks.push({
          distance: distance + roll() * 8,
          x: river(distance) + side * (riverWidth(distance) + 29 + row * 40 + roll() * 12),
          span: 20 + roll() * 13,
          height: 12 + roll() * 25 + row * 9,
          face: Math.floor(roll() * 4),
          quayFacade: roll() > 0.42,
          snow: roll() > 0.21,
        });
      }
  }
  return blocks;
}

function shadeFronts(atlas) {
  const faces = [];
  atlas.addEventListener(
    'load',
    () => {
      const width = atlas.naturalWidth / 4;
      for (let n = 0; n < 4; n++) {
        const canvas = document.createElement('canvas');
        canvas.width = 192;
        canvas.height = 256;
        const g = canvas.getContext('2d');
        g.drawImage(atlas, n * width, 0, width, atlas.naturalHeight, 0, 0, 192, 256);
        g.fillStyle = 'rgba(15,28,48,.34)';
        g.fillRect(0, 0, 192, 256);
        faces[n] = canvas;
      }
    },
    { once: true },
  );
  return faces;
}
function drawBlock(ctx, project, block, atlas, sideAtlas, roof, eyeX, eyeY) {
  const { x, distance: d, height, span } = block;
  const left = x - span / 2,
    right = x + span / 2,
    near = d,
    far = d + 23;
  const a = project(left, height, near),
    b = project(right, height, near);
  const c = project(right, height, far),
    e = project(left, height, far);
  const floor = project(x, 0, near)[1];
  if (
    Math.max(b[0], c[0]) < -35 ||
    Math.min(a[0], e[0]) > ctx.canvas.width + 35 ||
    Math.min(a[1], e[1]) > ctx.canvas.height
  )
    return;
  const frontWidth = b[0] - a[0],
    frontHeight = floor - a[1];
  if (frontHeight < 1 || frontWidth < 1) return;
  if (available(atlas)) {
    const strip = atlas.naturalWidth / 4;
    ctx.drawImage(
      atlas,
      block.face * strip,
      0,
      strip,
      atlas.naturalHeight,
      a[0],
      a[1],
      frontWidth,
      frontHeight,
    );
    ctx.fillStyle = 'rgba(17,34,55,.22)';
    ctx.fillRect(a[0], a[1], frontWidth, frontHeight);
  } else {
    ctx.fillStyle = '#38404a';
    ctx.fillRect(a[0], a[1], frontWidth, frontHeight);
  }
  const nearSide = eyeX < x ? a : b,
    farSide = eyeX < x ? e : c;
  const farFoot = [farSide[0], project(x, 0, far)[1]],
    nearFoot = [nearSide[0], floor];
  const sideWidth = Math.abs(nearSide[0] - farSide[0]);
  if (sideWidth > 1.2 && sideAtlas[block.face]) {
    mapQuadTexture(ctx, sideAtlas[block.face], nearSide, farSide, farFoot, nearFoot);
  } else {
    polygon(ctx, [nearSide, farSide, farFoot, nearFoot], '#293544');
  }
  if (eyeY > height) {
    polygon(ctx, [a, b, c, e], block.snow ? '#607183' : '#354451');
    if (available(roof) && Math.abs(a[1] - e[1]) > 1.8) mapQuadTexture(ctx, roof, a, b, c, e);
  }
}

function drawTeam(ctx, images, w, h, race, cockpit, feel, motion) {
  const { deer, chase, cabin } = images,
    center = w * 0.5 + race.bank * w * (cockpit ? 0.008 : 0.038);
  const size = Math.min(w, h * 2.4);
  const runners = [];
  for (let rank = 0; rank < 2; rank++)
    for (let s of [-1, 1]) {
      const left =
        center -
        feel.slipYaw * w * (rank ? 0.18 : 0.095) +
        s * size * (cockpit ? (rank ? 0.056 : 0.084) : rank ? 0.038 : 0.054);
      const y =
        h * ((cockpit ? (rank ? 0.52 : 0.6) : rank ? 0.48 : 0.55) - feel.pitch * (rank ? 0.45 : 0.23));
      const sizeY = h * (cockpit ? (rank ? 0.23 : 0.33) : rank ? 0.14 : 0.2);
      runners.push({ x: left, y, h: sizeY, rank, side: s });
    }
  ctx.save();
  ctx.translate(center, h * 0.65);
  ctx.rotate(race.bank * (cockpit ? 0.075 : 0.2));
  ctx.translate(-center, -h * 0.65);
  for (const a of [...runners].reverse()) {
    const phase = race.elapsed * (race.boosting ? 9 : 6.3) + (a.side > 0 ? 2 : 0) + a.rank * 2;
    const bob = Math.sin(phase) * a.h * (motion ? 0.016 : 0.006),
      amp = a.h * 0.8;
    const destY = a.y + bob - a.h * 0.5;
    for (const strap of [-1, 1]) {
      const sx = a.x + strap * amp * 0.15,
        sy = destY + a.h * 0.53;
      const tx = center + a.side * size * (cockpit ? 0.16 : 0.06) + strap * amp * 0.11,
        ty = h * (cockpit ? 0.91 : 0.73);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo((sx + tx) / 2, sy + (ty - sy) * 0.6, tx, ty);
      ctx.strokeStyle = '#6c4d35';
      ctx.lineWidth = Math.max(1, size * 0.0018);
      ctx.stroke();
    }
    if (available(deer)) {
      const sw = deer.naturalWidth / 6;
      ctx.drawImage(
        deer,
        (Math.floor(phase) % 6) * sw,
        0,
        sw,
        deer.naturalHeight,
        a.x - amp / 2,
        destY,
        amp,
        a.h,
      );
    }
  }
  const vehicle = cockpit ? cabin : chase;
  if (vehicle instanceof HTMLCanvasElement || available(vehicle)) {
    let cw = cockpit ? size * 0.86 : Math.min(size * 0.46, h * 0.73) * (1.065 - feel.pullback * 0.09),
      ch = (cw * (vehicle.naturalHeight || vehicle.height)) / (vehicle.naturalWidth || vehicle.width);
    ctx.drawImage(vehicle, center - cw / 2, (cockpit ? h + ch * 0.18 : h * 0.97) - ch, cw, ch);
  }
  ctx.restore();
}

export function createFallback(canvas, { profile = {} } = {}) {
  const requested = new Set();
  let disposed = false;
  const ctx = canvas.getContext('2d', { alpha: false });
  const img = {
    horizon: imageAsset('london-horizon'),
    faces: imageAsset('london-facades'),
    fronts: imageAsset('riverfront-atlas'),
    roof: imageAsset('frosted-slate'),
    skyline: imageAsset('skyline-glow'),
    deer: imageAsset('reindeer-stride'),
    chase: imageAsset('sleigh-chase'),
    cabin: imageAsset('sleigh-cockpit'),
  };
  const sides = { faces: shadeFronts(img.faces), fronts: shadeFronts(img.fronts) };
  const blocks = generateBlocks();
  const gates = stageGates();
  const fronts = buildCanvasFrontage(),
    flow = canvasSlipstream(ctx);
  let fov = 0,
    lastView = null,
    lastFrame = 0;

  function render(race, { camera = 'chase', time = race.elapsed, motion = true } = {}) {
    const view = camera === 'cockpit' ? 'cabin' : 'chase';
    if (!requested.has(view)) {
      requested.add(view);
      const bake = fittedVehicle(profile, view === 'cabin');
      bake
        ?.then((sprite) => {
          if (!disposed) img[view] = sprite;
        })
        .catch(() => {
          requested.delete(view);
        });
    }
    const w = Math.max(2, Math.round(canvas.clientWidth || innerWidth)),
      h = Math.max(2, Math.round(canvas.clientHeight || innerHeight));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const first = camera === 'cockpit',
      feel = viewMotion(race, first, motion);
    const eyeX = flightX(race.distance, race.lateral) + feel.eyeSide,
      eyeY = flightY(race.distance, race.altitude) + (first ? 1.49 : 2.5);
    const slope = (flightX(race.distance + 15) - flightX(race.distance - 15)) / 30;
    const heading = Math.tan(Math.atan(slope) - feel.slipYaw * (first ? 0.63 : 0.4));
    const horizon = h * ((first ? 0.415 : 0.39) + feel.pitch * (motion ? 0.62 : 0.18));
    if (lastView !== camera) fov = feel.fov;
    else fov += (feel.fov - fov) * (1 - Math.exp(-Math.max(0, Math.min(0.15, time - lastFrame)) * 6));
    lastView = camera;
    lastFrame = time;
    const lens = (h * 0.6) / Math.tan((fov * Math.PI) / 360);
    const project = (x, y, d) => {
      const z = Math.max(0.05, d - race.distance);
      return [w * 0.5 + ((x - eyeX) / z - heading) * lens, horizon + ((eyeY - y) * lens) / z];
    };
    ctx.save();
    ctx.translate(w / 2, horizon);
    ctx.rotate(feel.cameraRoll);
    ctx.scale(1.08, 1.08);
    ctx.translate(-w / 2, -horizon);
    ctx.fillStyle = '#132239';
    ctx.fillRect(-w, -h, w * 3, h * 3);
    if (available(img.horizon)) {
      const height = Math.max(h * 0.67, w * 0.28),
        bgw = (height * img.horizon.naturalWidth) / img.horizon.naturalHeight;
      const x = w / 2 - bgw * 0.5 - heading * w * 0.19 - race.lateral * w * 0.019;
      for (let i = -1; i < 2; i++)
        ctx.drawImage(img.horizon, x + i * bgw, horizon - height * 0.89, bgw, height);
    }
    if (available(img.skyline)) {
      const beltH = (lens * 470) / 1450;
      const beltWidth = (beltH * img.skyline.naturalWidth) / img.skyline.naturalHeight;
      const bearing = Math.atan(heading) - 0.16 + 0.51 * Math.sin(race.distance / 5400);
      const bx = w * 0.5 - beltWidth * 0.45 - bearing * lens - race.lateral * 3;
      const by = horizon - (lens * (290 - eyeY)) / 1450;
      for (let n = -2; n <= 2; n++) ctx.drawImage(img.skyline, bx + n * beltWidth, by, beltWidth + 1, beltH);
    }
    const water = ctx.createLinearGradient(0, horizon, 0, h);
    water.addColorStop(0, '#536077');
    water.addColorStop(0.19, '#2e4057');
    water.addColorStop(1, '#101d31');
    ctx.fillStyle = water;
    ctx.fillRect(-w, horizon + h * 0.045, w * 3, h * 2);
    flow.water(project, race, eyeX, eyeY, lens, horizon, w, h);
    for (let i = 1; i < 82; i++) {
      const d = race.distance - (race.distance % 13) + i * 13;
      const p = project(river(d) + Math.sin(d * 0.53) * riverWidth(d), 0, d);
      const span = Math.min(50, (lens / (d - race.distance)) * 3);
      ctx.fillStyle = i % 3 ? '#73849969' : '#ecb26690';
      ctx.fillRect(p[0], p[1], span, Math.max(0.6, span * 0.035));
    }
    fronts.draw(ctx, project, race, w, h);
    const start = Math.max(0, Math.floor(race.distance / 28) - 1) * 4;
    for (let j = Math.min(blocks.length - 1, start + 172); j >= start; j--) {
      if (blocks[j].distance - race.distance < 5) continue;
      const atlas = blocks[j].quayFacade ? 'fronts' : 'faces';
      drawBlock(ctx, project, blocks[j], img[atlas], sides[atlas], img.roof, eyeX, eyeY);
    }
    flow.flags(project, race, w, h);
    for (const g of gates) {
      const z = g.d - race.distance;
      if (z < 5 || z > 1200) continue;
      const opening = gateOpening(g.d, g.split);
      const p = project(opening.x, opening.y, g.d);
      const radius = (opening.radiusX * lens) / z;
      ctx.beginPath();
      ctx.ellipse(p[0], p[1], radius, (opening.radiusY * lens) / z, 0, 0, Math.PI * 2);
      ctx.lineWidth = Math.max(1, radius * 0.025);
      ctx.strokeStyle = g.split ? '#ffe4aa' : '#f9bf6a';
      ctx.stroke();
      if (!g.split && radius > 2) {
        const rx = radius * PRECISION_RADIUS,
          ry = ((opening.radiusY * lens) / z) * PRECISION_RADIUS;
        ctx.strokeStyle = '#c4e6ed';
        ctx.lineWidth = Math.max(0.82, rx * 0.036);
        for (let i = 0; i < 4; i++) {
          const angle = ((i + 0.5) * Math.PI) / 2;
          ctx.beginPath();
          ctx.ellipse(p[0], p[1], rx, ry, 0, angle - 0.18, angle + 0.18);
          ctx.stroke();
        }
      }
    }
    for (const target of race.targets) {
      const z = target.distance - race.distance;
      if (z < 8 || z > 650 || target.status !== 'pending') continue;
      const roof = roofGeometry(target),
        [x, y] = project(roof.x, roof.y, target.distance);
      const corners = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([dx, dz]) =>
        project(roof.x + dx * roof.halfWidth, roof.y, target.distance + dz * roof.halfLength),
      );
      polygon(ctx, corners, '#a4b5c7');
      const radius = Math.max(6, Math.min(50, (lens * 8) / z));
      ctx.lineWidth = 2;
      ctx.strokeStyle = race.aim?.ready ? '#aee6ab' : '#ffcf6f';
      ctx.beginPath();
      ctx.ellipse(x, y, radius, radius * 0.38, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fff4d8';
      ctx.font = 'bold ' + Math.round(radius * 0.7 + 8) + 'px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('◆', x, y - radius * 0.54);
    }
    const aim = race.aim;
    if (aim && aim.meters < 480 && aim.meters > 0) {
      const [x, y] = project(aim.impactX, aim.endY + 0.4, aim.impactDistance);
      const r = (3 * lens) / Math.max(5, aim.impactDistance - race.distance);
      ctx.beginPath();
      ctx.strokeStyle = aim.ready ? '#88ffbb' : '#bcdff6';
      ctx.ellipse(x, y, r, r * 0.4, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    const drop = race.lastDrop;
    if (drop && race.elapsed < drop.arrival) {
      const f = (race.elapsed - drop.time) / (drop.arrival - drop.time),
        pt = parcelLanding(drop, f);
      const [x, y] = project(pt.x, pt.y, pt.distance + 1.8);
      const size = Math.min(24, Math.max(3, (0.7 * lens) / Math.max(2, pt.distance + 1.8 - race.distance)));
      ctx.fillStyle = '#a9283e';
      ctx.fillRect(x - size / 2, y - size / 2, size, size);
      ctx.fillStyle = '#efbd70';
      ctx.fillRect(x - size * 0.075, y - size / 2, size * 0.15, size);
    }
    flow.flakes(race, feel, w, h, horizon, lens);
    ctx.restore();
    drawTeam(ctx, img, w, h, race, first, feel, motion);
  }
  return {
    render,
    dispose() {
      disposed = true;
    },
  };
}
