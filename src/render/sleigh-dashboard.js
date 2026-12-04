import * as T from '/santa-racer/vendor/three.module.js';
import { box, cyl, mat, mesh, oval, tube } from './sleigh-mesh.js';
import { flightY } from '../domain/course.js';

const instruments = [
  { key: 'boost', x: -0.288, y: 0.015, radius: 0.084, column: 1, row: 0 },
  { key: 'speed', x: 0, y: 0.039, radius: 0.132, column: 0, row: 0 },
  { key: 'height', x: 0.288, y: 0.015, radius: 0.084, column: 0, row: 1 },
];

let instrumentMap;
function faceMaterial() {
  if (!instrumentMap && typeof document !== 'undefined') {
    instrumentMap = new T.TextureLoader().load('/santa-racer/textures/sleigh-instruments.webp',()=>document.dispatchEvent(new Event('sleigh-material-ready')));
    instrumentMap.colorSpace = T.SRGBColorSpace;
    instrumentMap.anisotropy = 4;
  }
  const material = mat('#fff8ed', 0.04, 0.46, { map: instrumentMap||null });
  material.userData.textureName = 'instruments';
  return material;
}

function carrier(group) {
  const frame = new T.Group();
  frame.position.set(0, 0.975, -0.762);
  frame.rotation.x = -0.26;
  group.add(frame);
  return frame;
}

function caseOutline() {
  const s = new T.Shape();
  s.moveTo(-0.61, -0.062);
  s.bezierCurveTo(-0.61, 0.012, -0.555, 0.078, -0.49, 0.089);
  s.bezierCurveTo(-0.414, 0.108, -0.381, 0.135, -0.3, 0.136);
  s.bezierCurveTo(-0.205, 0.137, -0.185, 0.112, -0.143, 0.147);
  s.bezierCurveTo(-0.07, 0.233, 0.07, 0.233, 0.143, 0.147);
  s.bezierCurveTo(0.185, 0.112, 0.205, 0.137, 0.3, 0.136);
  s.bezierCurveTo(0.381, 0.135, 0.414, 0.108, 0.49, 0.089);
  s.bezierCurveTo(0.555, 0.078, 0.61, 0.012, 0.61, -0.062);
  s.bezierCurveTo(0.55, -0.115, 0.44, -0.111, 0.33, -0.105);
  s.bezierCurveTo(0.22, -0.102, 0.15, -0.149, 0, -0.15);
  s.bezierCurveTo(-0.15, -0.149, -0.22, -0.102, -0.33, -0.105);
  s.bezierCurveTo(-0.44, -0.111, -0.55, -0.115, -0.61, -0.062);
  return s;
}

function brassRim(frame, material, x, y, z, r, tubeRadius) {
  return mesh(frame, new T.TorusGeometry(r, tubeRadius, 7, 48), material, [x, y, z]);
}

function enamelDial(frame, m, face, dial) {
  const { x, y, radius: r, column, row } = dial;
  // Recessed black gaskets between the rolled outer bezel and gold chapter ring.
  cyl(frame, m.brass, [x, y, 0.018], [x, y, 0.039], r * 1.12, r * 1.07, 48);
  cyl(frame, m.black, [x, y, 0.039], [x, y, 0.044], r * 1.045, r * 1.045, 48);
  brassRim(frame, m.brass, x, y, 0.047, r * 1.045, r * 0.042);
  brassRim(frame, m.gold, x, y, 0.048, r * 0.978, r * 0.013);
  const geometry = new T.CircleGeometry(r, 60);
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    const u = (column + uv.getX(i)) / 2;
    const v = (1 - row + uv.getY(i)) / 2;
    uv.setXY(i, u, v);
  }
  geometry.userData.authoredUV = true;
  mesh(frame, geometry, face, [x, y, 0.047]).name = dial.key + ' enamel dial';
  for (const a of [-0.78, 0.78, 2.35, -2.35]) {
    const xx = x + Math.sin(a) * r * 1.075,
      yy = y + Math.cos(a) * r * 1.075;
    cyl(frame, m.gold, [xx, yy, 0.04], [xx, yy, 0.049], 0.0029, 0.003, 8);
  }
}

function rosette(frame, m, side) {
  const outline = [
    [0.389, 0.042],
    [0.423, 0.049],
    [0.475, 0.054],
    [0.509, 0.04],
    [0.52, 0.018],
    [0.505, -0.002],
    [0.483, 0.004],
    [0.478, 0.019],
    [0.491, 0.026],
  ];
  tube(
    frame,
    m.gold,
    outline.map(([x, y]) => [side * x, y, 0.026]),
    0.0035,
    25,
    5,
  );
  const leaf = [
    [0.392, 0.027],
    [0.432, 0.025],
    [0.469, -0.013],
    [0.53, -0.024],
    [0.559, -0.009],
  ];
  tube(
    frame,
    m.gold,
    leaf.map(([x, y]) => [side * x, y, 0.026]),
    0.0025,
    19,
    5,
  );
  for (const [x, y] of [
    [0.555, -0.058],
    [0.394, -0.052],
    [0.418, 0.073],
  ]) {
    oval(frame, m.brass, [side * x, y, 0.025], [0.007, 0.007, 0.004], 8);
  }
  for (let j = 0; j < 4; j++) {
    const x = side * (0.164 + j * 0.017);
    tube(
      frame,
      m.brass,
      [
        [x, -0.027, 0.025],
        [x + side * 0.008, 0.007, 0.025],
        [x + side * 0.01, 0.021, 0.025],
      ],
      0.0024,
      5,
      4,
    );
  }
}

export function addDashboard(group, m) {
  const frame = carrier(group);
  const outline = caseOutline();
  const shell = new T.ExtrudeGeometry(outline, {
    depth: 0.088,
    steps: 1,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.013,
    bevelSegments: 3,
    curveSegments: 8,
  });
  mesh(frame, shell, m.wood, [0, 0, -0.081]).name = 'Carved walnut instrument binnacle';
  const points = outline.getPoints(7);
  tube(
    frame,
    m.brass,
    points.map((p) => [p.x, p.y, 0.023]),
    0.0052,
    110,
    6,
  );
  tube(
    frame,
    m.gold,
    points.map((p) => [p.x * 0.985, p.y * 0.965, 0.025]),
    0.0018,
    110,
    4,
  );
  const face = faceMaterial();
  for (const dial of instruments) enamelDial(frame, m, face, dial);
  for (const side of [-1, 1]) rosette(frame, m, side);
  tube(
    frame,
    m.brass,
    [
      [-0.64, 0.051, -0.112],
      [-0.49, 0.113, -0.125],
      [-0.29, 0.151, -0.129],
      [0, 0.216, -0.135],
      [0.29, 0.151, -0.129],
      [0.49, 0.113, -0.125],
      [0.64, 0.051, -0.112],
    ],
    0.014,
    42,
    8,
  );
  for (const side of [-1, 1]) {
    cyl(frame, m.brass, [side * 0.56, -0.13, -0.042], [side * 0.56, 0.025, -0.055], 0.015, 0.012, 12);
    cyl(frame, m.black, [side * 0.55, -0.055, 0.024], [side * 0.55, -0.055, 0.043], 0.021, 0.021, 16);
    cyl(frame, m.brass, [side * 0.55, -0.055, 0.043], [side * 0.55, -0.055, 0.054], 0.018, 0.017, 16);
    box(frame, m.ivory, [side * 0.55, -0.047, 0.055], [0.0025, 0.012, 0.002]);
  }
}

export function addDashboardNeedles(group) {
  const frame = carrier(group);
  const joints = {};
  const needle = mat('#f2ba77', 0.29, 0.23, { emissive: '#ad3b1d', emissiveIntensity: 0.19 });
  const hub = mat('#ac8d5d', 0.74, 0.3);
  for (const { key, x, y, radius: r } of instruments) {
    const pivot = new T.Group();
    pivot.position.set(x, y, 0.05);
    frame.add(pivot);
    const shape = new T.Shape();
    shape.moveTo(-r * 0.041, -r * 0.17);
    shape.lineTo(-r * 0.027, r * 0.58);
    shape.lineTo(0, r * 0.88);
    shape.lineTo(r * 0.027, r * 0.58);
    shape.lineTo(r * 0.041, -r * 0.17);
    shape.closePath();
    mesh(pivot, new T.ShapeGeometry(shape), needle);
    cyl(pivot, hub, [0, 0, 0.001], [0, 0, 0.006], r * 0.079, r * 0.062, 14);
    pivot.rotation.z = key === 'boost' ? -0.24 : 2.36;
    joints[key] = pivot;
  }
  group.userData.instrumentNeedles = joints;
}

export function updateDashboardNeedles(group, state) {
  const needles = group.userData.instrumentNeedles;
  if (!needles) return;
  const values = {
    speed: state.speed / 400,
    boost: state.boost / 100,
    height: flightY(state.distance, state.altitude) / 100,
  };
  for (const [key, value] of Object.entries(values)) {
    needles[key].rotation.z = (0.75 - Math.min(1, Math.max(0, value)) * 1.5) * Math.PI;
  }
}
