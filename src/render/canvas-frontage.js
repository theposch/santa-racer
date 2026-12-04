import { river, width } from './course.js';

const CELL = 20;
const HORIZON = 1000;
const WALL_HEIGHT = 4.15;
const SIDEWALK = 7.4;
const ROAD_WIDTH = 11.5;

function tile(path, tint, opacity) {
  const image = new Image();
  const result = { image: null };
  image.onload = () => {
    // Small shaded tiles are cheap to warp into the narrow strips near the banks.
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const graphics = canvas.getContext('2d');
    graphics.drawImage(image, 0, 0, 256, 128);
    graphics.fillStyle = tint;
    graphics.globalAlpha = opacity;
    graphics.fillRect(0, 0, 256, 128);
    result.image = canvas;
  };
  image.src = '/santa-racer/textures/' + path + '.webp';
  return result;
}

function glowSprite() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 48;
  const ctx = canvas.getContext('2d'),
    light = ctx.createRadialGradient(24, 24, 0.25, 24, 24, 24);
  light.addColorStop(0, 'rgba(255,225,170,.96)');
  light.addColorStop(0.12, 'rgba(255,204,127,.68)');
  light.addColorStop(0.32, 'rgba(255,182,90,.30)');
  light.addColorStop(1, 'rgba(255,165,64,0)');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, 48, 48);
  return canvas;
}

function path(ctx, a, b, c, d) {
  ctx.beginPath();
  ctx.moveTo(...a);
  ctx.lineTo(...b);
  ctx.lineTo(...c);
  ctx.lineTo(...d);
  ctx.closePath();
}
function fill(ctx, a, b, c, d, color) {
  path(ctx, a, b, c, d);
  ctx.fillStyle = color;
  ctx.fill();
}
function line(ctx, a, b, color, weight) {
  ctx.beginPath();
  ctx.moveTo(...a);
  ctx.lineTo(...b);
  ctx.strokeStyle = color;
  ctx.lineWidth = weight;
  ctx.stroke();
}
function visible(a, b, c, d, w, h) {
  return (
    Math.min(a[0], b[0], c[0], d[0]) < w + 40 &&
    Math.max(a[0], b[0], c[0], d[0]) > -40 &&
    Math.min(a[1], b[1], c[1], d[1]) < h + 40 &&
    Math.max(a[1], b[1], c[1], d[1]) > -40
  );
}

// UV mapping is affine per triangle. The closest cells are split into shorter
// sections to keep foreshortened stones attached to the road as the sleigh passes.
export function mapQuadTexture(ctx, img, a, b, c, d) {
  const w = img.width,
    h = img.height;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(...a);
  ctx.lineTo(...b);
  ctx.lineTo(...d);
  ctx.closePath();
  ctx.clip();
  ctx.transform((b[0] - a[0]) / w, (b[1] - a[1]) / w, (d[0] - a[0]) / h, (d[1] - a[1]) / h, a[0], a[1]);
  ctx.drawImage(img, 0, 0);
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(...b);
  ctx.lineTo(...c);
  ctx.lineTo(...d);
  ctx.closePath();
  ctx.clip();
  ctx.transform(
    (c[0] - d[0]) / w,
    (c[1] - d[1]) / w,
    (c[0] - b[0]) / h,
    (c[1] - b[1]) / h,
    b[0] + d[0] - c[0],
    b[1] + d[1] - c[1],
  );
  ctx.drawImage(img, 0, 0);
  ctx.restore();
}

function streetLamp(ctx, project, x, d, w, h, glow, near) {
  const foot = project(x, WALL_HEIGHT, d),
    lamp = project(x, 9.3, d);
  const height = foot[1] - lamp[1],
    size = Math.max(0.7, height * 0.077);
  if (lamp[0] < -30 || lamp[0] > w + 30 || lamp[1] > h + 10 || height < 1.1) return;
  if (near) {
    const step = project(x, 5.2, d),
      cap = project(x, 8.54, d);
    line(ctx, foot, step, '#34434b', Math.max(0.75, height * 0.064));
    line(ctx, step, cap, '#35414b', Math.max(0.65, height * 0.025));
    fill(
      ctx,
      [lamp[0] - size * 0.68, cap[1]],
      [lamp[0] + size * 0.68, cap[1]],
      [lamp[0] + size, lamp[1]],
      [lamp[0] - size, lamp[1]],
      '#efbd7c',
    );
    line(
      ctx,
      [lamp[0] - size * 1.27, lamp[1]],
      [lamp[0] + size * 1.27, lamp[1]],
      '#5d5652',
      Math.max(0.8, size * 0.62),
    );
    // Sodium light slides across the wet paving directly below the lantern.
    const poolW = Math.max(1.5, height * 0.58),
      poolH = Math.max(0.65, height * 0.11);
    ctx.globalAlpha = 0.39;
    ctx.drawImage(glow, foot[0] - poolW / 2, foot[1] - poolH / 2, poolW, poolH);
    ctx.globalAlpha = 1;
    const wet = project(x, 0, d + 3.5),
      blur = Math.min(35, height * 0.39);
    ctx.globalAlpha = 0.25;
    ctx.drawImage(glow, wet[0] - blur * 0.2, wet[1] - blur * 0.35, blur * 0.4, blur * 1.4);
    ctx.globalAlpha = 1;
  } else line(ctx, foot, lamp, '#41494e', 0.65);
  const radius = Math.max(2.0, Math.min(26, size * 3.8));
  ctx.drawImage(glow, lamp[0] - radius, lamp[1] - radius * 0.63, radius * 2, radius * 2);
}

export function buildCanvasFrontage() {
  const wall = tile('quay-stone', '#142539', 0.35);
  const street = tile('london-cobbles', '#1b2736', 0.5);
  const glow = glowSprite();
  // Full stations stay at fixed world positions. Only the clipped first station
  // moves with the camera, so rail posts, kerbs and lamps pass at ground speed.
  const nodes = new Map();
  function shore(d, side) {
    let banks = nodes.get(d);
    if (!banks) {
      const center = river(d),
        half = width(d);
      banks = [center - half, center + half];
      if (d % CELL === 0) nodes.set(d, banks);
    }
    return banks[side === 1 ? 1 : 0];
  }
  function surface(ctx, project, race, w, h, side, nearD, farD) {
    const nearX = shore(nearD, side),
      farX = shore(farD, side);
    const near = (offset, height) => project(nearX + side * offset, height, nearD);
    const far = (offset, height) => project(farX + side * offset, height, farD);
    const t = farD - race.distance;
    const a = near(0, WALL_HEIGHT),
      b = far(0, WALL_HEIGHT),
      c = far(0, -1),
      e = near(0, -1);
    const farOut = far(700, WALL_HEIGHT),
      nearOut = near(700, WALL_HEIGHT);
    if (!visible(a, b, farOut, nearOut, w, h) && !visible(a, b, c, e, w, h)) return;
    if (visible(a, b, c, e, w, h)) {
      fill(ctx, a, b, c, e, t > 400 ? '#49515a' : '#4a5158');
      if (wall.image && t < 260) {
        ctx.globalAlpha = Math.min(1, (260 - t) / 95);
        mapQuadTexture(ctx, wall.image, a, b, c, e);
        ctx.globalAlpha = 1;
      }
      if (t < 290) line(ctx, a, b, '#85919b', Math.min(2.4, Math.max(0.7, (e[1] - a[1]) * 0.07)));
    }
    // Ground continues behind the buildings all the way out of the view. The
    // strip on either side begins at the corresponding top edge of the river wall.
    fill(ctx, a, b, farOut, nearOut, t > 430 ? '#45505b' : '#303941');
    const foot = near(SIDEWALK, WALL_HEIGHT),
      farFoot = far(SIDEWALK, WALL_HEIGHT);
    const road = near(SIDEWALK + ROAD_WIDTH, WALL_HEIGHT - 0.12),
      farRoad = far(SIDEWALK + ROAD_WIDTH, WALL_HEIGHT - 0.12);
    fill(ctx, a, b, farFoot, foot, t > 420 ? '#737e88' : '#75818a');
    if (street.image && t < 205 && visible(a, b, farFoot, foot, w, h)) {
      mapQuadTexture(ctx, street.image, a, b, farFoot, foot);
      ctx.globalAlpha = 0.23;
      fill(ctx, a, b, farFoot, foot, '#abb9c2');
      ctx.globalAlpha = 1;
    }
    fill(ctx, foot, farFoot, farRoad, road, t > 420 ? '#545d65' : '#313a43');
    if (street.image && t < 240 && visible(foot, farFoot, farRoad, road, w, h)) {
      ctx.globalAlpha = Math.min(1, (240 - t) / 100);
      mapQuadTexture(ctx, street.image, foot, farFoot, farRoad, road);
      ctx.globalAlpha = 1;
    }
    if (t > 360) return;
    line(ctx, foot, farFoot, '#a8a6a0', Math.min(2.2, Math.max(0.65, Math.abs(foot[1] - farFoot[1]) * 0.07)));
    line(ctx, road, farRoad, '#8b8580', 0.65);
    const lane = SIDEWALK + ROAD_WIDTH * 0.5,
      dashD = nearD + (farD - nearD) * 0.34;
    const tip = project(shore(dashD, side) + side * lane, WALL_HEIGHT, dashD);
    line(
      ctx,
      near(lane, WALL_HEIGHT),
      tip,
      '#beb7a2',
      Math.min(2.3, Math.max(0.55, Math.abs(road[1] - farRoad[1]) * 0.04)),
    );
    // Cast iron balustrade on the waterside; close posts give a clear scale cue.
    if (t < 155) {
      line(
        ctx,
        near(SIDEWALK + 0.3, WALL_HEIGHT - 0.11),
        far(SIDEWALK + 0.3, WALL_HEIGHT - 0.11),
        '#9c895e',
        0.72,
      );
      line(ctx, near(0.4, 5.22), far(0.4, 5.22), '#485157', 1.0);
      const post = near(0.4, 5.32);
      line(ctx, post, near(0.4, WALL_HEIGHT), '#424a4e', 1.3);
    }
  }
  return {
    draw(ctx, project, race, w, h) {
      const nearClip = race.distance + 3.5;
      const first = Math.floor(nearClip / CELL),
        last = Math.ceil((race.distance + HORIZON) / CELL);
      ctx.save();
      for (let i = last; i >= first; i--) {
        const nearD = Math.max(i * CELL, nearClip),
          farD = (i + 1) * CELL;
        for (const side of [-1, 1]) {
          surface(ctx, project, race, w, h, side, nearD, farD);
          if (i % 2 === 0 && i * CELL >= nearClip) {
            const d = i * CELL;
            streetLamp(ctx, project, shore(d, side) + side * 2.1, d, w, h, glow, d - race.distance < 200);
          }
        }
      }
      ctx.restore();
    },
  };
}
