import * as T from '/santa-racer/vendor/three.module.js';
import { box, cyl, sidePanel, tube, mat } from './sleigh-mesh.js';
import { sidePoint } from './sleigh-surfaces.js';

export function assembly(parent, name) {
  const part = new T.Group();
  part.name = name;
  parent.add(part);
  return part;
}
export function timber(group, m, name, start, end, width, depth, bevel = 0.008) {
  const a = new T.Vector3(...start),
    b = new T.Vector3(...end),
    d = b.clone().sub(a);
  const beam = box(group, m, a.clone().lerp(b, 0.5).toArray(), [width, d.length(), depth], bevel);
  beam.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
  beam.name = name;
  return beam;
}
export function pin(group, m, side, x, y, z, r = 0.016) {
  const w = 0.011,
    washer = cyl(group, m.brass, [x, y, z], [x + side * w, y, z], r * 1.38, r * 1.38, 12);
  washer.name = 'Spun brass washer';
  cyl(group, m.steel, [x + side * w, y, z], [x + side * (w + 0.011), y, z], r, r, 6).name =
    'Hex head through-bolt';
}
export function addFloorAndBodyFrame(g, m) {
  const frame = assembly(g, 'Coach frame • oak sills and housed crossmembers');
  for (const s of [-1, 1]) {
    const x = s * 0.625;
    box(frame, m.wood, [x, 0.495, 0.018], [0.095, 0.124, 2.26], 0.011).name = 'Longitudinal oak sill';
    for (const z of [-0.92, -0.28, 0.34, 0.88]) {
      box(frame, m.wood, [x, 0.548, z], [0.104, 0.065, 0.121], 0.004).name = 'Housed end of crossmember';
      pin(frame, m, s, x + s * 0.055, 0.498, z, 0.012);
    }
  }
  for (const z of [-0.92, -0.28, 0.34, 0.88]) {
    box(frame, m.wood, [0, 0.51, z], [1.32, 0.075, 0.105], 0.006).name = 'Through-tenoned crossmember';
  }
  const floor = assembly(g, 'Rebated ash footboards');
  for (let i = -4; i <= 4; i++) {
    const x = i * 0.141,
      shorten = (Math.abs(i) / 4) * 0.075;
    box(floor, m.wood, [x, 0.568, 0.037 + shorten / 2], [0.136, 0.043, 2.14 - shorten], 0.004).name =
      'Ash tongue-and-groove board';
    for (const z of [-0.92, 0.34, 0.88])
      cyl(floor, m.steel, [x, 0.588, z], [x, 0.593, z], 0.007, 0.007, 7).name = 'Countersunk floor screw';
  }
  for (const s of [-1, 1]) {
    const rail = assembly(g, s > 0 ? 'Starboard timber body framing' : 'Port timber body framing');
    const runs = [];
    for (let i = 0; i <= 18; i++) {
      const z = -1.33 + (i * 2.58) / 18,
        pt = sidePoint(s, z, 0.08, -0.039);
      runs.push(pt);
    }
    tube(rail, m.wood, runs, 0.037, 32, 7).name = 'Bent bottom rail';
    for (const z of [-0.97, -0.49, 0.3, 0.73, 1.1]) {
      const low = sidePoint(s, z, 0.04, -0.052),
        high = sidePoint(s, z, 0.97, -0.049);
      timber(rail, m.wood, 'Coach-panel stile', low, high, 0.041, 0.06, 0.004);
      for (const v of [0.12, 0.87]) {
        const point = sidePoint(s, z, v, 0.005);
        pin(rail, m, s, point[0], point[1], z, 0.008);
      }
    }
    // A framed seam beneath the luggage bay follows the fall of the rear quarter panel.
    for (const z of [-0.56, 0.58]) {
      const seam = Array.from({ length: 8 }, (_, i) =>
        sidePoint(s, z + 0.029 * (i / 7), 0.17 + i * 0.085, 0.002),
      );
      tube(rail, m.wood, seam, 0.0034, 10, 4).name = 'Coach panel rebate';
    }
  }
  const locker = assembly(g, 'Luggage locker • rear deck');
  for (const z of [0.66, 1.027])
    timber(locker, m.wood, 'Locker floor joist', [-0.61, 0.674, z], [0.61, 0.674, z], 0.061, 0.084);
  for (let i = -3; i <= 3; i++)
    box(locker, m.wood, [i * 0.164, 0.711, 0.86], [0.16, 0.039, 0.464], 0.004).name = 'Locker deck board';
}
