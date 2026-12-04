import * as T from '/santa-racer/vendor/three.module.js';
import { mesh, oval, tube } from './sleigh-mesh.js';
import { sidePoint, curve, skinPatch } from './sleigh-surfaces.js';

function leaf(group, material, side, baseZ, baseV, tipZ, tipV, span) {
  const samp = (u, v) => {
    const bulge = Math.sin(Math.PI * u),
      width = span * bulge * (v * 2 - 1) * 0.6;
    const z = baseZ * (1 - u) + tipZ * u + width * 0.27;
    const h = baseV * (1 - u) + tipV * u + Math.sin(Math.PI * u) * 0.055 + width;
    return sidePoint(side, z, h, 0.012 + bulge * (0.003 + Math.max(0, 1 - Math.abs(v * 2 - 1)) * 0.011));
  };
  return skinPatch(group, material, 9, 4, samp, side === 1);
}
function carvedFinial(g, m, s) {
  const pos = sidePoint(s, -1.605, 1, 0.003),
    group = new T.Group();
  group.position.set(...pos);
  g.add(group);
  // A cast brass polar bud, with a fluted neck rooted in the laminated stem.
  const pts = [
    [0.032, -0.035],
    [0.048, -0.02],
    [0.045, -0.008],
    [0.045, 0.006],
    [0.032, 0.013],
    [0.026, 0.026],
    [0.042, 0.036],
    [0.038, 0.042],
    [0.023, 0.048],
    [0.019, 0.054],
    [0.031, 0.076],
    [0.033, 0.088],
    [0.027, 0.106],
    [0.012, 0.128],
    [0.002, 0.136],
  ];
  const geo = new T.LatheGeometry(
    pts.map((p) => new T.Vector2(...p)),
    20,
  );
  mesh(group, geo, m.brass).name = 'Cast acorn finial';
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    tube(
      group,
      m.gold,
      [
        [0.025 * Math.sin(a), 0.067, 0.025 * Math.cos(a)],
        [0.03 * Math.sin(a), 0.088, 0.03 * Math.cos(a)],
        [0.016 * Math.sin(a), 0.113, 0.016 * Math.cos(a)],
      ],
      0.003,
      8,
      5,
    );
  }
}
export function addCarvings(g, m) {
  for (const s of [-1, 1]) {
    for (const [z, v, dz, dv, w] of [
      [0.87, 0.47, 0.98, 0.72, 0.045],
      [0.88, 0.45, 1.064, 0.59, 0.048],
      [0.87, 0.44, 1.096, 0.465, 0.037],
      [0.88, 0.43, 1.018, 0.339, 0.052],
      [1.007, 0.59, 1.108, 0.75, 0.034],
      [-1.04, 0.46, -1.16, 0.68, 0.035],
      [-1.02, 0.43, -1.22, 0.46, 0.043],
      [-1.025, 0.43, -1.165, 0.31, 0.035],
    ])
      leaf(g, m.gold, s, z, v, dz, dv, w);
    carvedFinial(g, m, s);
  }
  // Curved belly boards conceal the square edges of the footwell from low viewing angles.
  for (const s of [-1, 1]) {
    skinPatch(
      g,
      m.wood,
      44,
      8,
      (u, v) => {
        const z = -1.22 + u * 2.49,
          pt = sidePoint(s, z, 0);
        return [pt[0] * Math.cos((v * Math.PI) / 2), pt[1] - 0.055 * Math.sin((v * Math.PI) / 2), z];
      },
      s < 0,
    );
  }
}

export function addLivery(g, m, id) {
  if (!['northstar', 'rally', 'pinstripe'].includes(id)) return;
  for (const side of [-1, 1]) {
    if (id === 'pinstripe') {
      for (const v of [0.14, 0.17]) {
        const line = curve(34, (u) => sidePoint(side, -1.2 + 2.48 * u, v, 0.006));
        tube(g, m.ivory, line, 0.0036, 42, 5).name = 'Ivory painted pinstripe';
      }
    } else if (id === 'rally') {
      for (const off of [0, 0.089]) {
        skinPatch(
          g,
          m.ivory,
          2,
          12,
          (u, v) => sidePoint(side, -1.08 + off + 0.048 * u + 0.12 * v, 0.2 + 0.62 * v, 0.0038),
          side > 0,
        );
      }
    } else {
      const pts = Array.from({ length: 8 }, (_, i) => {
          const a = (i * Math.PI) / 4,
            r = i % 2 ? 0.028 : 0.095;
          return sidePoint(side, -0.975 + Math.sin(a) * r, 0.5 + (Math.cos(a) * r) / 0.5, 0.004);
        }),
        mid = sidePoint(side, -0.975, 0.5, 0.0048),
        verts = [];
      for (let j = 0; j < 8; j++) {
        const a = pts[j],
          b = pts[(j + 1) % 8];
        verts.push(...mid, ...a, ...b, ...mid, ...b, ...a);
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
      geo.computeVertexNormals();
      mesh(g, geo, m.ivory).name = 'Hand painted north star';
    }
  }
}
