import * as T from '/santa-racer/vendor/three.module.js';
import { box, oval, mesh, mat, tube, cyl } from './sleigh-mesh.js';
import { curve, skinPatch, texturedMaterial } from './sleigh-surfaces.js';

function stern(u, v, push = 0) {
  const f = 2 * u - 1,
    arch = 1 - f * f;
  const half = 0.59 + Math.sin(v * 1.78) * 0.121;
  return [
    f * half,
    0.526 + v * (0.635 + arch * 0.04),
    1.06 + v * 0.235 + Math.sin(v * Math.PI) * 0.124 + arch * 0.079 + push,
  ];
}
function star(g, m, x, y, z, r) {
  const shape = new T.Shape();
  for (let i = 0; i < 16; i++) {
    const a = (Math.PI * i) / 8,
      d = i % 2 ? r * 0.24 : r * (i % 4 === 0 ? 1 : 0.62),
      px = Math.sin(a) * d,
      py = Math.cos(a) * d;
    i ? shape.lineTo(px, py) : shape.moveTo(px, py);
  }
  shape.closePath();
  const geo = new T.ExtrudeGeometry(shape, {
    depth: 0.013,
    bevelSize: 0.006,
    bevelSegments: 2,
    bevelThickness: 0.006,
  });
  mesh(g, geo, m, [x, y, z]).name = 'Hammered north star';
}
function coachTailLamp(g, m, point, ruby) {
  const [x, y, z] = point;
  // The lens and its cage sit in a through-bolted socket against the rear panel.
  cyl(g, m.black, [x, y, z - 0.025], [x, y, z + 0.023], 0.059, 0.056, 16).name =
    'Tail lamp mounting gasket';
  cyl(g, m.brass, [x, y, z + 0.015], [x, y, z + 0.032], 0.06, 0.055, 20).name = 'Spun brass lamp bezel';
  oval(g, ruby, [x, y, z + 0.033], [0.044, 0.044, 0.03], 20).name = 'Faceted garnet tail lens';
  for (let i = -1; i <= 1; i++) {
    const dy = i * 0.016,
      w = Math.sqrt(0.044 ** 2 - dy ** 2);
    tube(
      g,
      m.brass,
      curve(9, (u) => {
        const dx = (u * 2 - 1) * w;
        return [
          x + dx,
          y + dy,
          z + 0.034 + Math.sqrt(Math.max(0, 1 - (dx / 0.044) ** 2 - (dy / 0.044) ** 2)) * 0.031,
        ];
      }),
      0.0022,
      9,
      5,
    ).name = 'Lens guard wire';
  }
  for (const delta of [-0.061, 0.061]) {
    cyl(g, m.brass, [x, y + delta, z - 0.02], [x, y + delta, z + 0.012], 0.011, 0.01, 8).name =
      'Tail lamp backplate screw';
  }
}
export function addStern(g, m) {
  const ruby = mat('#9d3326', 0.2, 0.26, { emissive: '#af240a', emissiveIntensity: 0.66 });
  skinPatch(g, m.paint, 32, 14, stern).name = 'Bent mahogany transom';
  for (const [v, r, mater] of [
    [0.012, 0.028, m.wood],
    [0.063, 0.013, m.brass],
    [0.22, 0.014, m.gold],
    [0.9, 0.013, m.gold],
    [1, 0.035, m.brass],
  ]) {
    tube(
      g,
      mater,
      curve(22, (u) => stern(u, v, 0.015)),
      r,
      26,
      8,
    );
  }
  // A stepped raised central panel occupies the warm central reflection in chase view.
  skinPatch(g, m.wood, 22, 6, (u, v) => stern(0.17 + u * 0.66, 0.31 + v * 0.48, 0.014)).name =
    'Carved stern escutcheon';
  for (const s of [-1, 1]) {
    for (const [pts, r] of [
      [
        [
          [0, 0.09],
          [0.22, 0.48],
          [0.38, 0.74],
          [0.63, 1.0],
          [0.84, 1.13],
          [1, 1.08],
        ],
        0.016,
      ],
      [
        [
          [0.18, 0.28],
          [0.37, 0.44],
          [0.61, 0.5],
          [0.75, 0.56],
          [0.79, 0.73],
          [0.68, 0.78],
          [0.61, 0.72],
        ],
        0.01,
      ],
      [
        [
          [0.39, 0.48],
          [0.58, 0.39],
          [0.69, 0.23],
          [0.85, 0.18],
          [0.94, 0.27],
        ],
        0.008,
      ],
      [
        [
          [0.22, 0.29],
          [0.38, 0.17],
          [0.59, 0.1],
          [0.67, 0.18],
        ],
        0.006,
      ],
    ]) {
      tube(
        g,
        m.gold,
        pts.map(([a, b]) => stern(0.5 + s * (0.13 + a * 0.34), 0.34 + b * 0.365, 0.041)),
        r,
        22,
        6,
      );
    }
    const pos = stern(0.5 + s * 0.44, 0.46, 0.032);
    coachTailLamp(g, m, pos, ruby);
    tube(
      g,
      m.brass,
      [
        [s * 0.54, 0.65, 1.17],
        [s * 0.6, 0.78, 1.29],
        [s * 0.625, 1.05, 1.355],
        [s * 0.65, 1.24, 1.27],
      ],
      0.025,
      18,
      7,
    );
  }
  const c = stern(0.5, 0.56, 0.036);
  oval(g, m.brass, c, [0.163, 0.148, 0.038]);
  oval(g, m.black, [c[0], c[1], c[2] + 0.023], [0.143, 0.13, 0.036]);
  star(g, m.gold, 0, c[1], c[2] + 0.055, 0.11);
  for (let k = 0; k < 16; k++) {
    const a = (k * Math.PI) / 8;
    oval(
      g,
      m.gold,
      [0.148 * Math.sin(a), c[1] + 0.136 * Math.cos(a), c[2] + 0.027],
      [0.007, 0.007, 0.005],
      7,
    );
  }
}
function packageBox(g, m, pos, size, paper, ribbon, rot) {
  const item = new T.Group();
  item.position.set(...pos);
  item.rotation.y = rot;
  g.add(item);
  const [w, h, d] = size;
  const body = box(item, paper, [0, h / 2, 0], [w, h, d], 0.016);
  body.name = 'Hand wrapped parcel';
  const lid = box(item, paper, [0, h - 0.014, 0], [w + 0.006, 0.056, d + 0.006], 0.009);
  lid.name = 'Folded paper edge';
  box(item, ribbon, [w * 0.035, h / 2, 0], [w * 0.135, h + 0.016, d + 0.012], 0.002);
  box(item, ribbon, [0, h / 2, 0], [w + 0.012, h + 0.019, d * 0.125], 0.002);
  const edge = mat('#e0c287', 0.24, 0.44);
  for (const k of [-1, 1]) {
    tube(
      item,
      edge,
      [
        [w * 0.035 + k * w * 0.058, h + 0.012, -d * 0.48],
        [w * 0.035 + k * w * 0.058, h + 0.012, 0],
        [w * 0.035 + k * w * 0.058, h + 0.012, d * 0.48],
      ],
      0.0028,
      8,
      4,
    );
    const loop = curve(15, (u) => [
      Math.sin(u * Math.PI) * k * 0.09,
      0.023 + h + Math.sin(u * Math.PI * 2) * 0.031 + Math.sin(Math.PI * u) * 0.046,
      Math.sin(u * Math.PI) * 0.031,
    ]);
    tube(item, ribbon, loop, 0.013, 20, 6);
  }
}
export function addCargo(g, m) {
  const red = texturedMaterial('holly', { roughness: 0.66, metalness: 0.12 }),
    green = texturedMaterial('spruce', { roughness: 0.68, metalness: 0.12 });
  const velvet = mat('#922331', 0.12, 0.56);
  packageBox(g, m, [-0.295, 0.73, 0.905], [0.567, 0.357, 0.445], green, m.gold, -0.038);
  packageBox(g, m, [0.264, 0.75, 0.932], [0.484, 0.412, 0.419], red, m.gold, 0.07);
  packageBox(g, m, [-0.2, 1.092, 0.93], [0.379, 0.226, 0.331], red, m.gold, -0.139);
  packageBox(g, m, [0.253, 1.175, 0.948], [0.354, 0.237, 0.33], green, velvet, 0.13);
  const cloth = texturedMaterial('tartan', { roughness: 0.94, side: T.DoubleSide });
  // A folded travel rug drapes over the luggage bay to soften the hard coach silhouette.
  const path = new T.CatmullRomCurve3([
    new T.Vector3(-0.51, 1.058, 0.696),
    new T.Vector3(-0.51, 1.122, 0.81),
    new T.Vector3(-0.51, 1.126, 1.056),
    new T.Vector3(-0.51, 1.054, 1.17),
    new T.Vector3(-0.51, 0.967, 1.18),
  ]);
  const blanket = (u, v) => {
    const point = path.getPoint(v);
    return [
      point.x + u * 0.245,
      point.y + 0.018 * Math.sin(u * 12 + v * 2),
      point.z + 0.014 * Math.cos(u * 12),
    ];
  };
  skinPatch(g, cloth, 13, 20, blanket).name = 'Tartan travelling rug';
  for (let k = 0; k < 14; k++) {
    const pt = blanket(k / 14, 1);
    tube(
      g,
      m.stitch,
      [pt, [pt[0] - 0.004, pt[1] - 0.02, pt[2] + 0.004], [pt[0] + 0.003, pt[1] - 0.042, pt[2] + 0.01]],
      0.0027,
      5,
      4,
    );
  }
  for (const s of [-1, 1]) {
    const x = s * 0.355;
    tube(
      g,
      m.leather,
      [
        [x, 0.72, 0.66],
        [x, 1.11, 0.685],
        [x, 1.16, 0.75],
        [x, 1.16, 1.068],
        [x, 1.12, 1.14],
        [x, 0.73, 1.18],
      ],
      0.017,
      22,
      6,
    );
    box(g, m.brass, [x, 0.93, 1.177], [0.05, 0.071, 0.019], 0.006);
  }
}
