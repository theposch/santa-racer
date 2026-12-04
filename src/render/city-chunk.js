import { river, width, random, courseX, flightY } from './course.js';

function data() {
  return { p: [], c: [], uv: [] };
}
function quad(b, a, c, d, e, color, uv = [0, 0, 1, 1]) {
  b.p.push(...a, ...c, ...d, ...a, ...d, ...e);
  const [r, g, blue] = color.map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255));
  for (let i = 0; i < 6; i++) b.c.push(r, g, blue);
  const [u, v, s, t] = uv;
  b.uv.push(u, v, s, v, s, t, u, v, s, t, u, t);
}
function wall(b, a, c, h, base, panel, tileWidth, floorHeight, light) {
  const across = Math.max(1, Math.round(Math.hypot(c[0] - a[0], c[1] - a[1]) / tileWidth));
  const up = Math.max(1, Math.round((h - base) / floorHeight)),
    col = [light, light, light];
  for (let i = 0; i < across; i++) {
    const x = a[0] + ((c[0] - a[0]) * i) / across,
      z = a[1] + ((c[1] - a[1]) * i) / across;
    const x2 = a[0] + ((c[0] - a[0]) * (i + 1)) / across,
      z2 = a[1] + ((c[1] - a[1]) * (i + 1)) / across;
    for (let j = 0; j < up; j++) {
      const y = base + ((h - base) * j) / up,
        y2 = base + ((h - base) * (j + 1)) / up;
      quad(b, [x, y, z], [x2, y, z2], [x2, y2, z2], [x, y2, z], col, [
        (panel + 0.005) / 4,
        0.002,
        (panel + 0.995) / 4,
        0.998,
      ]);
    }
  }
}
function solid(b, x, y, z, w, h, l, col) {
  const a = x - w / 2,
    c = x + w / 2,
    d = z - l / 2,
    e = z + l / 2,
    f = y + h;
  quad(b, [a, y, e], [c, y, e], [c, f, e], [a, f, e], col);
  quad(b, [c, y, d], [a, y, d], [a, f, d], [c, f, d], col);
  quad(b, [c, y, e], [c, y, d], [c, f, d], [c, f, e], col);
  quad(b, [a, y, d], [a, y, e], [a, f, e], [a, f, d], col);
  quad(
    b,
    [a, f, e],
    [c, f, e],
    [c, f, d],
    [a, f, d],
    col.map((v) => v * 1.16),
  );
}
function fitFootprint(start, buffer, x, z, yaw) {
  const cos = Math.cos(yaw),
    sin = Math.sin(yaw);
  for (let i = start; i < buffer.p.length; i += 3) {
    const lx = buffer.p[i],
      lz = buffer.p[i + 2];
    buffer.p[i] = x + lx * cos + lz * sin;
    buffer.p[i + 2] = z + lz * cos - lx * sin;
  }
}
function roofShape(tiles, bodies, halfW, halfL, h, kind, rng) {
  const w = halfW,
    l = halfL;
  const snowy = 0.61 + rng() * 0.38,
    c = [snowy * 0.8, snowy * 0.86, snowy];
  const peak = h + (kind === 'mansard' ? 3.8 : 2 + rng() * 5.5),
    topW = kind === 'mansard' ? w - 2.7 : 0;
  const end = kind === 'gable' ? l : l * 0.79;
  const a = [-w, h, l],
    b = [w, h, l],
    d = [w, h, -l],
    e = [-w, h, -l],
    ar = [-topW, peak, end],
    br = [topW, peak, end],
    dr = [topW, peak, -end],
    er = [-topW, peak, -end];
  if (kind === 'flat') {
    quad(tiles, a, b, d, e, c);
    solid(bodies, -w + 0.2, h, l * 0.03, 0.4, 0.75, 2 * l, [0.055, 0.064, 0.077]);
    solid(bodies, w - 0.2, h, l * 0.03, 0.4, 0.75, 2 * l, [0.07, 0.077, 0.09]);
    solid(bodies, 0, h, l, 2 * w, 0.65, 0.4, [0.08, 0.09, 0.102]);
    return;
  }
  quad(tiles, a, e, er, ar, c);
  quad(
    tiles,
    b,
    br,
    dr,
    d,
    c.map((v) => v * 0.84),
  );
  quad(
    tiles,
    a,
    ar,
    br,
    b,
    c.map((v) => v * 0.72),
  );
  quad(tiles, d, dr, er, e, c);
  if (topW > 0) quad(tiles, ar, br, dr, er, c);
}
function addFrontDetail(bodies, x, h, l, rng, type) {
  const s = Math.sign(x),
    off = x + s * 0.17,
    trim = [0.099, 0.103, 0.115],
    pillars = type === 'brick' ? 4 : 2;
  // Shallow pilasters and cornices break the face under raking winter light.
  for (let i = 0; i <= pillars; i++)
    solid(bodies, off, 4, -l + (i * 2 * l) / pillars, 0.38, h - 4, 0.42, trim);
  solid(bodies, off, h - 0.65, 0, 0.52, 0.52, 2 * l + 0.45, [0.18, 0.195, 0.21]);
  if (type === 'stone') solid(bodies, off, h * 0.55, 0, 0.54, 0.34, 2 * l, [0.17, 0.174, 0.177]);
  if (rng() > 0.45) {
    const z = (rng() - 0.5) * l;
    solid(bodies, off + s * 0.68, 5.7, z, 1.65, 0.23, 3.7, [0.041, 0.045, 0.059]);
    solid(bodies, off + s * 1.34, 4, z + 1.4, 0.09, 1.75, 0.09, trim);
    solid(bodies, off + s * 1.34, 4, z - 1.4, 0.09, 1.75, 0.09, trim);
  }
}
export function makeChunk(start) {
  const house = data(),
    quay = data(),
    modern = data(),
    roof = data(),
    tiled = data(),
    bankFaces = data(),
    road = data(),
    lights = [],
    rng = random(start + 1900);
  for (const side of [-1, 1]) {
    for (let dz = 0; dz < 400; dz += 20) {
      const d = start + dz,
        dp = d + 20,
        z = -d,
        zn = -dp,
        bank = river(d) + side * width(d),
        next = river(dp) + side * width(dp);
      quad(
        bankFaces,
        [bank, -1, z],
        [next, -1, zn],
        [next, 4.2, zn],
        [bank, 4.2, z],
        [0.55, 0.61, 0.74],
        [0, 0, 2.4, 1],
      );
      quad(
        road,
        [bank, 4.2, z],
        [next, 4.2, zn],
        [next + side * 4.8, 4.2, zn],
        [bank + side * 4.8, 4.2, z],
        [0.81, 0.86, 0.95],
        [0, 0, 2.45, 0.68],
      );
      quad(
        road,
        [bank + side * 4.8, 4, z],
        [next + side * 4.8, 4, zn],
        [next + side * 1200, 4, zn],
        [bank + side * 1200, 4, z],
        [0.45, 0.51, 0.62],
        [0, 0, 2.4, 148],
      );
      const lx = bank + side * 3;
      solid(roof, lx, 4.2, z, 0.19, 4, 0.19, [0.035, 0.039, 0.05]);
      lights.push(lx, 8.32, z);
      // Stone coping and spaced masonry buttresses line the river wall.
      const railY = 4.65;
      quad(
        roof,
        [bank, railY, z],
        [next, railY, zn],
        [next + 0.56 * side, railY, zn],
        [bank + 0.56 * side, railY, z],
        [0.16, 0.17, 0.18],
      );
      quad(
        roof,
        [bank, 4.15, z],
        [next, 4.15, zn],
        [next, railY, zn],
        [bank, railY, z],
        [0.055, 0.062, 0.073],
      );
      solid(roof, bank - 0.34 * side, -0.1, z, 1.2, 4.4, 1.05, [0.047, 0.052, 0.062]);
    }
    for (let row = 0; row < 6; row++) {
      for (let dz = -rng() * 8; dz < 400; ) {
        const district = rng(),
          wharf = row === 0 && district > 0.57,
          buried = row > 2;
        const length = wharf ? 36 + rng() * 38 : 16 + rng() * 35,
          gap = (rng() > 0.78 ? 17 : 2) + rng() * 7;
        const d = start + dz + length / 2;
        dz += length + gap;
        const w = (wharf ? 24 : 14) + rng() * 14 + row * 2;
        const riverTangent = (river(d + 8) - river(d - 8)) / 16;
        const inland = row === 0 ? 15 + rng() * 8 : 18 + row * 53 + rng() * 26;
        const x = river(d) + side * (width(d) + w / 2 + inland);
        // Leave a separate city block for the power station and the waterfront churches.
        if (
          side < 0 &&
          ((Math.abs(d - 870) < 79 && row < 2) ||
            (Math.abs(d - 3400) < 53 && row === 0) ||
            (Math.abs(d - 7370) < 57 && row < 2))
        )
          continue;
        if (row === 0 && district < 0.105) continue; // Pocket parks and river stairs.
        const yaw = -Math.atan(riverTangent) + (rng() - 0.5) * (buried ? 0.68 : 0.145);
        const tower = (d > 11800 || (d > 7200 && d < 10000 && row > 2)) && rng() > (buried ? 0.34 : 0.69);
        let h = tower ? 33 + rng() * 69 + row * 5 : 12 + rng() * 18 + row * 1.7 + (wharf ? 3 : 0);
        if (Math.abs(x - courseX(d)) < w / 2 + 42) h = Math.min(h, flightY(d, 0) - 10);
        h = Math.max(7, h);
        const face = tower ? modern : wharf || rng() > 0.55 ? quay : house;
        const positions = [face.p.length, roof.p.length, tiled.p.length];
        const hw = w / 2,
          hl = length / 2,
          a = [-hw, hl],
          b = [hw, hl],
          c = [hw, -hl],
          e = [-hw, -hl];
        const panel = Math.floor(rng() * 4),
          style = panel === 1 || panel === 3 ? 'brick' : 'stone',
          shade = 0.68 + rng() * 0.32;
        for (const [i, j, f] of [
          [a, b, 0.96],
          [b, c, 0.78],
          [c, e, 0.89],
          [e, a, 0.99],
        ])
          wall(face, i, j, h, 4, panel, tower ? 22 : 20, tower ? 30 : 36, shade * f);
        const kind = tower
          ? 'flat'
          : wharf
            ? 'gable'
            : rng() > 0.63
              ? 'mansard'
              : rng() > 0.3
                ? 'hip'
                : 'flat';
        roofShape(tiled, roof, hw, hl, h + 0.03, kind, rng);
        if (row < 3) {
          addFrontDetail(roof, -side * hw, h, hl, rng, style);
          const chimneys = tower ? 1 : Math.max(1, Math.floor(length / 17));
          for (let i = 0; i < chimneys; i++) {
            const cx = (rng() - 0.5) * w * 0.44,
              cz = ((i + 0.5) / chimneys) * length - hl;
            const base = h + (kind === 'flat' ? 0 : 2.0);
            if (tower) {
              solid(roof, cx, base, cz, 3.1, 2.4, 3.3, [0.045, 0.052, 0.073]);
              continue;
            }
            solid(roof, cx, base, cz, 1.3, 3.4, 2.4, [0.113, 0.066, 0.053]);
            solid(roof, cx, base + 3.3, cz, 1.6, 0.28, 2.6, [0.129, 0.128, 0.137]);
            for (const iz of [-0.65, 0.65])
              solid(roof, cx, base + 3.5, cz + iz, 0.46, 0.78, 0.52, [0.14, 0.073, 0.054]);
          }
        }
        [face, roof, tiled].forEach((buf, i) => fitFootprint(positions[i], buf, x, -d, yaw));
      }
    }
  }

  const layers = { bank: bankFaces, road, tiles: tiled, quay, house, modern, roof };
  const packed = { lights: new Float32Array(lights), layers: {} };
  for (const [name, raw] of Object.entries(layers)) {
    if (raw.p.length)
      packed.layers[name] = {
        p: new Float32Array(raw.p),
        c: new Uint8Array(raw.c),
        uv: new Float32Array(raw.uv),
      };
  }
  return packed;
}
