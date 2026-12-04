import * as T from '/santa-racer/vendor/three.module.js';
import { mesh, tube, oval } from './sleigh-mesh.js';

const cache = new Map();
export function textureFile(name, color = true) {
  if (typeof document === 'undefined') return null;
  if (!cache.has(name)) {
    const tex = new T.TextureLoader().load('/santa-racer/textures/sleigh-' + name + '.webp', () =>
      document.dispatchEvent(new Event('sleigh-material-ready')),
    );
    tex.colorSpace = color ? T.SRGBColorSpace : T.NoColorSpace;
    tex.anisotropy = 8;
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    cache.set(name, tex);
  }
  return cache.get(name);
}
export function texturedMaterial(name, props = {}) {
  const material = new T.MeshStandardMaterial({ ...props, map: textureFile(name) });
  material.userData.textureName = name;
  return material;
}
export function skinPatch(g, material, width, height, sample, flipped = false) {
  const pos = [],
    uv = [],
    idx = [];
  for (let j = 0; j <= height; j++)
    for (let i = 0; i <= width; i++) {
      const u = i / width,
        v = j / height;
      pos.push(...sample(u, v));
      uv.push(u, v);
      if (i < width && j < height) {
        const a = j * (width + 1) + i,
          b = a + 1,
          c = a + width + 1,
          d = c + 1;
        if (flipped) idx.push(a, c, b, b, c, d);
        else idx.push(a, b, c, b, d, c);
      }
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.userData.authoredUV = true;
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return mesh(g, geo, material);
}
export function curve(n, fn) {
  return Array.from({ length: n }, (_, i) => fn(i / (n - 1)));
}

// Breasted shoulder, low cutaway door and raised rumble seat rib.
const sections = [
  [-1.62, 1.16, 1.075, 0.564],
  [-1.56, 1.08, 0.94, 0.599],
  [-1.42, 1.005, 0.77, 0.64],
  [-1.15, 1.035, 0.63, 0.684],
  [-0.86, 1.085, 0.527, 0.716],
  [-0.62, 1.045, 0.493, 0.73],
  [-0.3, 0.946, 0.473, 0.737],
  [-0.05, 0.893, 0.47, 0.743],
  [0.2, 0.918, 0.48, 0.745],
  [0.43, 1.012, 0.49, 0.747],
  [0.68, 1.245, 0.512, 0.748],
  [0.9, 1.421, 0.542, 0.729],
  [1.08, 1.449, 0.606, 0.715],
  [1.24, 1.368, 0.735, 0.694],
  [1.365, 1.175, 0.9, 0.673],
];
function section(z, col) {
  let i = 1;
  while (i < sections.length - 1 && z > sections[i][0]) i++;
  const a = sections[i - 1],
    b = sections[i],
    p = sections[Math.max(0, i - 2)],
    q = sections[Math.min(sections.length - 1, i + 1)];
  const dt = b[0] - a[0],
    u = Math.max(0, Math.min(1, (z - a[0]) / dt)),
    du = u * u;
  const ta = ((b[col] - p[col]) / (b[0] - p[0])) * dt,
    tb = ((q[col] - a[col]) / (q[0] - a[0])) * dt;
  return (
    (2 * du * u - 3 * du + 1) * a[col] +
    (du * u - 2 * du + u) * ta +
    (-2 * du * u + 3 * du) * b[col] +
    (du * u - du) * tb
  );
}
export function sidePoint(s, z, v, offset = 0) {
  const bottom = section(z, 2),
    top = section(z, 1);
  const bulge = Math.sin(v * Math.PI) * 0.041 - (1 - v) ** 3 * 0.047;
  return [s * (section(z, 3) + bulge + offset), bottom + (top - bottom) * v, z];
}
const zFrom = (u) => -1.62 + u * 2.985;
function gildedScroll(g, m, s, z, v, scale) {
  const curves = [
    [
      [0, 0],
      [-0.14, -0.06],
      [-0.42, -0.17],
      [-0.68, -0.06],
      [-0.74, 0.2],
      [-0.55, 0.34],
      [-0.45, 0.23],
      [-0.52, 0.13],
    ],
    [
      [-0.42, -0.17],
      [-0.46, -0.37],
      [-0.62, -0.48],
      [-0.82, -0.39],
      [-0.93, -0.25],
    ],
    [
      [-0.45, -0.23],
      [-0.55, -0.35],
      [-0.7, -0.32],
    ],
    [
      [0.06, 0.02],
      [0.36, 0.2],
      [0.52, 0.4],
      [0.62, 0.69],
      [0.57, 0.85],
    ],
    [
      [0.39, 0.25],
      [0.56, 0.25],
      [0.76, 0.39],
      [0.82, 0.58],
    ],
  ];
  for (const pts of curves) {
    tube(
      g,
      m.gold,
      pts.map(([dz, dy]) => sidePoint(s, z + dz * scale, v + dy * 0.29, 0.013)),
      0.007,
      18,
      5,
    );
  }
}
export function outerShell(g, m) {
  const art = texturedMaterial('marquetry', {
    color: '#ffe5ae',
    alphaTest: 0.15,
    metalness: 0.53,
    roughness: 0.32,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  art.userData.alpha = true;
  for (const s of [-1, 1]) {
    const sample = (u, v) => sidePoint(s, zFrom(u), v);
    skinPatch(g, m.paint, 60, 9, sample, s === 1).name = 'Convex coach door';
    skinPatch(g, m.wood, 44, 4, (u, v) => sidePoint(s, zFrom(u), v, -0.041), s === -1);
    for (const [v, r, material] of [
      [1, 0.023, m.brass],
      [0.95, 0.0068, m.gold],
      [0.895, 0.0038, m.gold],
      [0.11, 0.017, m.wood],
      [0.074, 0.009, m.brass],
      [0, 0.021, m.gold],
    ]) {
      tube(
        g,
        material,
        curve(36, (u) => sidePoint(s, zFrom(u), v, 0.009)),
        r,
        66,
        7,
      );
    }
    skinPatch(
      g,
      art,
      38,
      4,
      (u, v) => sidePoint(s, -0.86 + u * 1.69, 0.205 + v * 0.54, 0.003),
      s === 1,
    ).name = 'Gilded reindeer marquetry';
    gildedScroll(g, m, s, 1.07, 0.53, 0.235);
    gildedScroll(g, m, s, -0.94, 0.46, 0.23);
    // Fluted sail supports with tiny acorn finials.
    for (const [z, v, r] of [
      [-1.62, 1, 0.055],
      [1.08, 1, 0.045],
      [-0.89, 0.14, 0.013],
      [0.91, 0.14, 0.013],
    ]) {
      oval(g, m.brass, sidePoint(s, z, v, 0.018), [r, r * 1.13, r], 14);
    }
  }
}
