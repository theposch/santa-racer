import * as T from '/santa-racer/vendor/three.module.js';
import { box, cyl, mesh, sidePanel, mat, tube } from './sleigh-mesh.js';
import { assembly, pin, timber } from './sleigh-frame.js';
import { textureFile } from './sleigh-surfaces.js';

function strip(group, material, name, path, u0, u1, y0, y1, w0, w1, profile) {
  const vertices = [],
    indices = [],
    n = 56;
  for (let i = 0; i <= n; i++) {
    const u = u0 + ((u1 - u0) * i) / n,
      p = path.getPoint(u),
      tan = path.getTangent(u),
      h = profile(u);
    const coords = [
      [w0, y0],
      [w1, y0],
      [w1, y1],
      [w0, y1],
    ];
    for (let k = 0; k < 4; k++) {
      const [dx, dy] = coords[k];
      vertices.push(p.x + dx, p.y + dy * h * tan.z, p.z - dy * h * tan.y);
      if (i < n) {
        const a = i * 4 + k,
          b = i * 4 + ((k + 1) % 4);
        indices.push(a, b, a + 4, b, b + 4, a + 4);
      }
    }
  }
  indices.push(0, 1, 2, 0, 2, 3, n * 4, n * 4 + 2, n * 4 + 1, n * 4, n * 4 + 3, n * 4 + 2);
  const geom = new T.BufferGeometry();
  geom.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geom.setIndex(indices);
  // Flat interlaminar faces preserve the glint at the edge of the steel shoe.
  const flat = geom.toNonIndexed();
  geom.dispose();
  flat.computeVertexNormals();
  mesh(group, flat, material).name = name;
}
function runnerStack(parent, m, path, carver) {
  const g = assembly(parent, 'Steam-bent laminated runner and wear strip');
  const light = mat('#82582e', 0.04, 0.43, { map: textureFile('lacquer') });
  light.userData.textureName = 'lacquer';
  const middle = mat('#53301f', 0.06, 0.5, { map: textureFile('lacquer') });
  middle.userData.textureName = 'lacquer';
  const h = (u) => (0.034 + 0.027 * Math.sin(u * Math.PI) ** 0.6) * (carver ? 1.1 : 1);
  const woods = [m.wood, light, middle, light, carver ? m.paint : m.wood];
  woods.forEach((wood, i) =>
    strip(
      g,
      wood,
      'Bent ash lamination ' + (i + 1),
      path,
      0,
      1,
      -0.8 + i * 0.34,
      -0.8 + (i + 1) * 0.34,
      -0.052,
      0.052,
      h,
    ),
  );
  strip(g, m.steel, 'Replaceable forged steel wear blade', path, 0.19, 1, -1.05, -0.81, -0.055, 0.055, h);
  for (const side of [-1, 1])
    strip(
      g,
      m.brass,
      'Brass stave binding edge',
      path,
      0.026,
      0.98,
      0.75,
      0.89,
      side * 0.052,
      side * 0.0535,
      h,
    );
}
function support(parent, m, s, z, forward) {
  const group = assembly(parent, forward ? 'Forward knee and shoe' : 'Rear knee and shoe');
  const x = s * 0.64;
  const toe = z + (forward ? -0.14 : 0.14),
    heel = z + (forward ? 0.085 : -0.085),
    yToe = 0.132;
  const desk = box(group, m.steel, [x, yToe + 0.006, toe], [0.124, 0.034, 0.235], 0.005);
  desk.name = 'Formed iron runner shoe';
  const post = timber(
    group,
    m.wood,
    'Tapered ash knee',
    [x, yToe + 0.014, toe],
    [s * 0.625, 0.463, heel],
    0.078,
    0.089,
    0.006,
  );
  const seat = box(group, m.wood, [s * 0.625, 0.443, heel], [0.11, 0.054, 0.225], 0.007);
  seat.name = 'Tenoned knee capital';
  for (const face of [-1, 1]) {
    const fx = x + face * 0.045;
    const outline = [
      [toe - 0.097, 0.142],
      [toe + 0.108, 0.142],
      [toe + 0.089, 0.192],
      [toe + 0.042, 0.216],
      [toe - 0.047, 0.214],
      [toe - 0.091, 0.179],
    ];
    sidePanel(group, m.steel, fx, outline, 0.003).name = 'Iron knee cheek plate';
    const high = [
      [heel - 0.105, 0.434],
      [heel + 0.106, 0.434],
      [heel + 0.095, 0.45],
      [heel + 0.061, 0.471],
      [heel - 0.078, 0.471],
    ];
    sidePanel(group, m.brass, s * 0.625 + face * 0.051, high, 0.004).name = 'Mortise strap';
  }
  for (const off of [-0.055, 0.052]) pin(group, m, s, x + s * 0.051, 0.157, toe + off, 0.011);
  pin(group, m, s, x + s * 0.042, 0.204, toe + 0.003, 0.014);
  pin(group, m, s, s * 0.625 + s * 0.052, 0.452, heel, 0.014);
  const braceEnd = z + (forward ? 0.28 : -0.28);
  timber(
    group,
    m.wood,
    'Raking brace',
    [x, 0.149, toe + (forward ? 0.052 : -0.052)],
    [s * 0.625, 0.45, braceEnd],
    0.044,
    0.052,
    0.004,
  );
  box(group, m.steel, [s * 0.625, 0.44, braceEnd], [0.062, 0.032, 0.095], 0.004).name = 'Brace saddle';
}
function towingFrame(parent, m) {
  const g = assembly(parent, 'Drawbar and harness attachments');
  const z = -1.225,
    y = 0.319;
  timber(g, m.wood, 'Ash drawbar', [-0.685, y, z], [0.685, y, z], 0.071, 0.089, 0.008);
  for (const s of [-1, 1]) {
    const x = s * 0.641;
    timber(g, m.wood, 'Drawbar strut', [x, 0.441, -0.9], [x, y, z], 0.055, 0.063, 0.005);
    box(g, m.steel, [x, y, z], [0.098, 0.089, 0.097], 0.007).name = 'Forged end binding';
    pin(g, m, s, x + s * 0.051, y, z, 0.013);
    cyl(g, m.brass, [s * 0.51, y, z - 0.049], [s * 0.51, y, z - 0.083], 0.023, 0.018, 12).name =
      'Trace eye shoulder';
    const eye = mesh(g, new T.TorusGeometry(0.04, 0.009, 7, 16), m.steel, [s * 0.51, y, z - 0.106]);
    eye.rotation.y = Math.PI / 2;
    eye.name = 'Forged harness trace eye';
  }
}
export function addRunningGear(group, m, eq) {
  const carver = eq.runners === 'carvers',
    long = eq.runners === 'streamlines';
  const front = -1.8 - (carver ? 0.09 : 0),
    tail = long ? 1.69 : 1.48;
  const points = [
    [-1.46, 0.54],
    [-1.36, 0.607],
    [-1.48, 0.687],
    [-1.64, 0.653],
    [front, 0.5],
    [front - 0.01, 0.368],
    [-1.65, 0.224],
    [-1.385, 0.134],
    [-0.98, 0.089],
    [-0.43, 0.078],
    [0.35, 0.078],
    [0.91, 0.089],
    [tail - 0.12, 0.123],
    [tail, 0.169],
    [tail + 0.038, 0.201],
  ];
  for (const s of [-1, 1]) {
    const runner = assembly(group, s > 0 ? 'Starboard runner assembly' : 'Port runner assembly');
    const p = new T.CatmullRomCurve3(points.map(([z, y]) => new T.Vector3(s * 0.64, y, z)));
    runnerStack(runner, m, p, carver);
    support(runner, m, s, -0.78, true);
    support(runner, m, s, 0.76, false);
  }
  towingFrame(group, m);
}
