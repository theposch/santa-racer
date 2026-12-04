import * as T from '/santa-racer/vendor/three.module.js';
import { mesh, tube, oval, cyl, box, mat } from './sleigh-mesh.js';

// Loft a convex nose across the front of the coach. The ogee keeps the sightline open.
export function addCoachwork(g, m) {
  const pts = [],
    indices = [],
    count = 22,
    rows = 10;
  const rim = [];
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= count; i++) {
      const f = i / count,
        t = j / rows,
        u = Math.abs(2 * f - 1),
        x = (f - 0.5) * 1.43;
      const y = 0.518 + t * (0.389 + u * u * 0.101);
      const z = -0.83 - 0.49 * t - 0.064 * Math.sin(Math.PI * t) - 0.035 * (1 - u * u);
      pts.push(x, y, z);
      if (j === rows) rim.push([x, y + 0.006, z]);
      if (i < count && j < rows) {
        const a = j * (count + 1) + i,
          b = a + 1,
          c = a + count + 1,
          d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const cowl = mesh(g, geometry, m.paint);
  cowl.name = 'Rolled lacquer bow';
  tube(g, m.brass, rim, 0.023, 28, 8);
  for (const s of [-1, 1]) {
    const x = s * 0.35;
    tube(
      g,
      m.brass,
      [
        [x, 0.52, -0.86],
        [x, 0.59, -0.985],
        [x, 0.69, -1.13],
        [x, 0.8, -1.27],
        [x, 0.9, -1.34],
      ],
      0.01,
      16,
      5,
    );
  }
  // Perforated front badge with slim perimeter makes the nose readable in the garage.
  const center = [0, 0.759, -1.246];
  const crest = oval(g, m.brass, center, [0.089, 0.061, 0.018]);
  crest.rotation.x = -0.62;
  for (let j = -2; j <= 2; j++)
    cyl(g, m.black, [j * 0.018, 0.743, -1.266], [j * 0.018, 0.77, -1.285], 0.0031, 0.0031, 5);
  tube(
    g,
    m.brass,
    [
      [-0.71, 0.64, 1.19],
      [-0.4, 0.73, 1.25],
      [0, 0.76, 1.25],
      [0.4, 0.73, 1.25],
      [0.71, 0.64, 1.19],
    ],
    0.023,
    22,
    8,
  );
}
function assembly(parent, name) {
  const group = new T.Group();
  group.name = name;
  parent.add(group);
  return group;
}

function upholsteryGrid(group, material, point, columns, rows, name) {
  const positions = [],
    indices = [],
    uv = [];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= columns; i++) {
      const u = i / columns,
        v = j / rows;
      positions.push(...point(u * 2 - 1, v * 2 - 1));
      uv.push(u, v);
      if (i === columns || j === rows) continue;
      const a = j * (columns + 1) + i;
      indices.push(a, a + columns + 1, a + 1, a + 1, a + columns + 1, a + columns + 2);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  mesh(group, geometry, material).name = name;
}

function edgePoint(u, v) {
  // Curved rectangular cushion corners preserve its full width around the seated driver.
  return [u * (1 - 0.075 * v ** 6), v * (1 - 0.12 * u ** 6)];
}

function cushionPoint(u, v) {
  const [x, z] = edgePoint(u, v);
  const loft = (1 - u ** 4) * (1 - v ** 4);
  const channel = 0.011 * Math.pow(0.5 + 0.5 * Math.cos(Math.PI * 6 * u), 9) * loft;
  return [0.6 * x, 0.787 + 0.081 * loft - channel, 0.016 + 0.324 * z];
}

function backPoint(u, v) {
  const [x, s] = edgePoint(u, v);
  const loft = (1 - u ** 4) * (1 - v ** 4);
  const seam = 0.012 * Math.pow(0.5 + 0.5 * Math.cos(Math.PI * 6 * u), 9);
  const y = 0.993 + 0.255 * s + 0.027 * (1 - u * u);
  return [0.586 * x, y, 0.41 + 0.035 * v - 0.08 * loft + seam * loft];
}

function welt(group, mat, fn, thickness, name) {
  const perimeter = [];
  for (let k = 0; k < 16; k++) perimeter.push(fn(-1 + k / 8, -1));
  for (let k = 0; k < 16; k++) perimeter.push(fn(1, -1 + k / 8));
  for (let k = 0; k < 16; k++) perimeter.push(fn(1 - k / 8, 1));
  for (let k = 0; k <= 16; k++) perimeter.push(fn(-1, 1 - k / 8));
  const pipe = tube(group, mat, perimeter, thickness, 70, 6);
  pipe.name = name;
}

export function addSeat(g, m) {
  const base = assembly(g, 'Joinery | driver bench');
  box(base, m.wood, [0, 0.643, 0.027], [1.136, 0.17, 0.594], 0.016).name = 'Walnut storage plinth';
  box(base, m.wood, [0, 0.73, 0.02], [1.184, 0.052, 0.64], 0.015).name = 'Cushion carrier';
  for (const side of [-1, 1]) {
    box(base, m.wood, [side * 0.565, 0.643, 0.021], [0.038, 0.167, 0.55], 0.01).name = 'Seat-box end stile';
    for (const z of [-0.215, 0.25]) {
      box(base, m.brass, [side * 0.559, 0.575, z], [0.09, 0.015, 0.085], 0.003).name = 'Floor fixing plate';
      cyl(base, m.steel, [side * 0.582, 0.579, z], [side * 0.582, 0.593, z], 0.011, 0.011, 6).name =
        'Floor bolt';
    }
    const upright = box(base, m.wood, [side * 0.52, 0.948, 0.439], [0.077, 0.526, 0.076], 0.014);
    upright.rotation.x = 0.13;
    upright.name = 'Raked timber back upright';
    box(base, m.brass, [side * 0.502, 0.755, 0.457], [0.076, 0.148, 0.015], 0.004).name = 'Bench hinge leaf';
    cyl(
      base,
      m.brass,
      [side * 0.502 - 0.05, 0.791, 0.463],
      [side * 0.502 + 0.05, 0.791, 0.463],
      0.013,
      0.013,
      12,
    ).name = 'Hinge pin';
    for (const y of [0.721, 0.77])
      cyl(base, m.steel, [side * 0.502, y, 0.465], [side * 0.502, y, 0.47], 0.009, 0.009, 8);
  }
  box(base, m.wood, [0, 1.085, 0.456], [1.14, 0.313, 0.062], 0.022).name = 'Joined backrest frame';
  const seat = assembly(g, 'Upholstery | channeled saddle leather');
  box(seat, m.leather, [0, 0.762, 0.015], [1.177, 0.069, 0.623], 0.018).name = 'Hand-bound cushion skirt';
  upholsteryGrid(seat, m.leather, cushionPoint, 42, 17, 'Fluted hide seat cushion');
  welt(seat, m.leather, cushionPoint, 0.007, 'Rolled cushion welt');
  // The back is upholstered on its forward-facing (-Z) surface.
  upholsteryGrid(seat, m.leather, backPoint, 42, 19, 'Fluted hide back pad');
  welt(seat, m.leather, backPoint, 0.014, 'Padded back edge');
  const crown = [];
  for (let i = 0; i <= 28; i++) {
    const [x, y, z] = backPoint(i / 14 - 1, 1);
    crown.push([x, y - 0.005, z + 0.025]);
  }
  tube(base, m.wood, crown, 0.022, 40, 8).name = 'Polished walnut crest rail';
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const [x, y, z] = backPoint(side, -0.78 + i * 0.24);
      oval(seat, m.brass, [x, y, z - 0.008], [0.006, 0.006, 0.004], 8).name = 'Upholstery nail';
    }
    const bolster = oval(seat, m.leather, [side * 0.547, 0.806, 0.015], [0.04, 0.05, 0.26], 20);
    bolster.name = 'Seat side bolster';
  }
  for (let k = -2; k <= 2; k++) {
    const u = k / 3;
    const seam = [];
    for (let j = 0; j <= 12; j++) {
      const [x, y, z] = backPoint(u, -0.88 + j * 0.145);
      seam.push([x, y, z - 0.0015]);
    }
    tube(seat, m.leather, seam, 0.0033, 13, 4).name = 'Stitched vertical back channel';
    for (const v of [-0.37, 0.39]) {
      const [x, y, z] = backPoint(u, v);
      oval(seat, m.leather, [x, y, z - 0.003], [0.013, 0.011, 0.005], 10).name =
        'Leather-covered tuft button';
    }
  }
}

export function addLantern(g, m, x, z) {
  const side = Math.sign(x),
    y = 0.99;
  const lamp = assembly(g, side < 0 ? 'Port coach lantern' : 'Starboard coach lantern');
  lamp.position.set(x, y, z);
  const iron = mat('#514435', 0.72, 0.31),
    glass = mat('#a6947a', 0.13, 0.19, {
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
      side: T.DoubleSide,
    });
  const bracket = assembly(lamp, 'Bow bracket and mounting bolts');
  const plate = box(bracket, m.brass, [side * 0.072, -0.104, 0.014], [0.026, 0.155, 0.107], 0.007);
  plate.rotation.z = side * 0.12;
  for (const yo of [-0.15, -0.065])
    for (const zo of [-0.021, 0.05]) {
      cyl(bracket, m.steel, [side * 0.08, yo, zo], [side * 0.094, yo, zo], 0.008, 0.008, 6);
    }
  cyl(bracket, m.brass, [side * 0.069, -0.061, 0.015], [0, -0.04, 0], 0.013, 0.013, 10);
  cyl(bracket, m.brass, [side * 0.071, -0.147, 0.013], [0, -0.044, 0], 0.009, 0.01, 10);
  cyl(lamp, iron, [0, -0.062, 0], [0, -0.019, 0], 0.027, 0.045, 16).name = 'Fluted receiver socket';
  cyl(lamp, m.brass, [0, -0.021, 0], [0, 0.007, 0], 0.046, 0.083, 8).name = 'Pressed brass oil reservoir';
  cyl(lamp, iron, [0, 0.006, 0], [0, 0.016, 0], 0.081, 0.081, 8);
  cyl(lamp, m.brass, [0, 0.017, 0], [0, 0.033, 0], 0.031, 0.019, 12).name = 'Wick collar';
  cyl(lamp, glass, [0, 0.016, 0], [0, 0.167, 0], 0.074, 0.083, 8).name = 'Eight fitted smoked glass panes';
  const flame = new T.LatheGeometry(
    [
      [0, 0],
      [0.011, 0.004],
      [0.018, 0.018],
      [0.014, 0.038],
      [0.008, 0.061],
      [0.002, 0.086],
      [0, 0.092],
    ].map(([r, h]) => new T.Vector2(r, h)),
    12,
  );
  mesh(lamp, flame, m.glow, [0, 0.031, 0]).name = 'Amber wick flame';
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4,
      dx = Math.sin(a),
      dz = Math.cos(a);
    cyl(lamp, m.brass, [0.074 * dx, 0.012, 0.074 * dz], [0.084 * dx, 0.17, 0.084 * dz], 0.0025, 0.0031, 6);
  }
  cyl(lamp, iron, [0, 0.166, 0], [0, 0.183, 0], 0.088, 0.092, 8).name = 'Smoke hood cornice';
  cyl(lamp, m.brass, [0, 0.184, 0], [0, 0.231, 0], 0.097, 0.03, 8).name = 'Faceted rain cap';
  cyl(lamp, iron, [0, 0.23, 0], [0, 0.25, 0], 0.023, 0.021, 12).name = 'Flue';
  cyl(lamp, m.brass, [0, 0.25, 0], [0, 0.258, 0], 0.03, 0.024, 12);
  const handle = mesh(lamp, new T.TorusGeometry(0.021, 0.0035, 6, 16), m.brass, [0, 0.269, 0]);
  handle.name = 'Folding service ring';
}
