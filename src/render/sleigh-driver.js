import * as T from '/vendor/three.module.js';
import { oval, mat, tube, box, mesh, rings } from './sleigh-mesh.js';
import { textureFile, texturedMaterial, curve, skinPatch } from './sleigh-surfaces.js';

function paddedLimb(group, material, start, end, radius, width) {
  const a = new T.Vector3(...start),
    b = new T.Vector3(...end),
    diff = b.clone().sub(a);
  const limb = oval(
    group,
    material,
    a.clone().lerp(b, 0.5).toArray(),
    [radius, diff.length() * 0.65, width],
    20,
  );
  limb.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), diff.normalize());
  return limb;
}
function coat(group, m) {
  const profile = [
    [0.823, 0.225, 0.178, 0.105],
    [0.88, 0.274, 0.184, 0.115],
    [0.94, 0.34, 0.219, 0.16],
    [0.98, 0.346, 0.229, 0.17],
    [1.022, 0.307, 0.207, 0.155],
    [1.075, 0.309, 0.204, 0.149],
    [1.17, 0.329, 0.225, 0.126],
    [1.29, 0.34, 0.229, 0.1],
    [1.37, 0.336, 0.198, 0.068],
    [1.425, 0.28, 0.166, 0.053],
    [1.47, 0.185, 0.119, 0.036],
  ];
  function surface(u, v, offset = 0) {
    const t = v * (profile.length - 1),
      idx = Math.floor(t),
      a = profile[idx],
      b = profile[Math.min(profile.length - 1, idx + 1)],
      f = t - idx;
    const [h, rx, rz, z] = a.map((n, k) => n * (1 - f) + b[k] * f),
      angle = u * Math.PI * 2;
    const folds =
      (Math.cos(angle * 7 + v * 6) * 0.008 + Math.sin(angle * 13 - v * 4) * 0.003) * (1 - v * 0.65);
    return [Math.cos(angle) * (rx + folds + offset), h, Math.sin(angle) * (rz + folds + offset) + z];
  }
  skinPatch(group, m.red, 56, 28, surface, true).name = 'Cut wool driving coat';
  for (const [v, material, r] of [
    [0.098, m.fur, 0.016],
    [0.36, m.glove, 0.024],
    [0.41, m.leather, 0.014],
    [0.42, m.piping, 0.002],
  ]) {
    tube(
      group,
      material,
      curve(32, (u) => surface(u, v, 0.003)),
      r,
      48,
      7,
    );
  }
  for (const u of [0.15, 0.35, 0.645, 0.855]) {
    tube(
      group,
      m.darkRed,
      curve(12, (t) => surface(u + 0.034 * Math.sin(t * 3.14), 0.48 + t * 0.42, 0.004)),
      0.005,
      20,
      5,
    );
  }
  // Shoulder yoke with twin edge stitches.
  for (let i = 0; i < 2; i++)
    tube(
      group,
      m.piping,
      curve(21, (t) =>
        surface(0.025 + t * 0.45, 0.82 + 0.044 * Math.cos(t * Math.PI * 2) + i * 0.012, 0.009),
      ),
      0.0025,
      28,
      5,
    );
  const collar = curve(32, (u) => {
    const a = u * Math.PI * 2;
    return [Math.cos(a) * 0.196, 1.431 + Math.sin(a) * 0.018, 0.052 + Math.sin(a) * 0.143];
  });
  tube(group, m.fur, collar, 0.053, 40, 10);
}
function cuffedHat(group, m) {
  const shell = rings(
    group,
    m.red,
    [
      [0, 1.704, 0.046, 0.166, 0.146],
      [-0.01, 1.788, 0.06, 0.157, 0.136],
      [-0.038, 1.845, 0.1, 0.128, 0.109],
      [-0.087, 1.889, 0.156, 0.103, 0.083],
      [-0.135, 1.896, 0.208, 0.081, 0.068],
      [-0.172, 1.879, 0.254, 0.056, 0.047],
      [-0.194, 1.827, 0.29, 0.036, 0.03],
      [-0.195, 1.754, 0.292, 0.018, 0.014],
    ],
    28,
  );
  shell.name = 'Folded alpine cap';
  const brim = curve(37, (u) => {
    const a = u * Math.PI * 2;
    return [Math.cos(a) * 0.151, 1.718 + Math.sin(a) * 0.019, 0.049 + Math.sin(a) * 0.129];
  });
  tube(group, m.fur, brim, 0.042, 46, 9);
  tube(
    group,
    m.darkRed,
    [
      [-0.04, 1.74, 0.188],
      [-0.065, 1.822, 0.228],
      [-0.13, 1.858, 0.269],
      [-0.177, 1.83, 0.295],
    ],
    0.004,
    13,
    5,
  );
  oval(group, m.fur, [-0.19, 1.724, 0.292], [0.057, 0.065, 0.057], 18);
}
function head(group, m) {
  const face = oval(group, m.skin, [0, 1.593, 0.034], [0.151, 0.184, 0.133], 26);
  face.name = 'Santa';
  for (const s of [-1, 1]) {
    oval(group, m.skin, [s * 0.145, 1.604, 0.023], [0.024, 0.047, 0.032], 14);
    oval(group, m.fur, [s * 0.13, 1.554, 0.087], [0.037, 0.107, 0.084], 18);
    const eye = oval(group, m.iris, [s * 0.056, 1.633, -0.083], [0.026, 0.009, 0.006], 10);
    eye.rotation.z = s * 0.08;
    tube(
      group,
      m.fur,
      [
        [s * 0.023, 1.652, -0.092],
        [s * 0.056, 1.663, -0.086],
        [s * 0.092, 1.648, -0.065],
      ],
      0.009,
      8,
      6,
    );
    tube(
      group,
      m.brass,
      curve(19, (u) => [
        s * 0.059 + Math.cos(u * Math.PI * 2) * 0.044,
        1.625 + Math.sin(u * Math.PI * 2) * 0.024,
        -0.091,
      ]),
      0.0024,
      20,
      5,
    );
  }
  oval(group, m.skin, [0, 1.61, -0.105], [0.035, 0.045, 0.037], 14);
  rings(
    group,
    m.fur,
    [
      [0, 1.388, -0.04, 0.027, 0.029],
      [0, 1.43, -0.051, 0.092, 0.082],
      [0, 1.51, -0.04, 0.138, 0.09],
      [0, 1.56, -0.032, 0.139, 0.085],
    ],
    24,
  );
  oval(group, m.fur, [0, 1.621, 0.113], [0.14, 0.115, 0.082]);
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++) {
      tube(
        group,
        m.fur,
        [
          [s * (0.021 + i * 0.028), 1.543, -0.111 + i * 0.007],
          [s * (0.043 + i * 0.023), 1.503, -0.131 + i * 0.011],
          [s * (0.048 + i * 0.016), 1.463, -0.11 + i * 0.009],
        ],
        0.009,
        9,
        5,
      );
    }
  cuffedHat(group, m);
}
function addGloves(group, m, s) {
  const hand = new T.Group();
  hand.position.set(s * 0.388, 1.105, -0.405);
  hand.rotation.z = s * 0.2;
  group.add(hand);
  oval(hand, m.glove, [0, 0, 0.012], [0.073, 0.063, 0.086], 20);
  for (let i = 0; i < 4; i++) {
    const x = s * (i - 1.45) * 0.025;
    const finger = oval(hand, m.glove, [x, 0.007 - i * 0.003, -0.043], [0.017, 0.042, 0.049], 14);
    finger.rotation.x = -0.42;
    tube(
      hand,
      m.stitch,
      [
        [x - 0.005, 0.039, 0.001],
        [x - 0.006, 0.047, -0.021],
        [x - 0.006, 0.038, -0.043],
      ],
      0.0014,
      7,
      4,
    );
  }
  paddedLimb(hand, m.glove, [-s * 0.056, 0.014, -0.003], [-s * 0.063, -0.022, -0.057], 0.028, 0.033);
  for (const gap of [-0.024, 0.004, 0.029]) {
    tube(
      hand,
      m.stitch,
      [
        [gap, 0.056, 0.028],
        [gap * 0.9, 0.058, 0.002],
        [gap * 0.97, 0.047, -0.016],
      ],
      0.0017,
      7,
      4,
    );
  }
  const strap = tube(
    group,
    m.glove,
    [
      [s * 0.383, 1.09, -0.405],
      [s * 0.376, 1.08, -0.489],
      [s * 0.337, 1.038, -0.54],
    ],
    0.022,
    12,
    8,
  );
  strap.name = 'Leather-bound rein grip';
}
export function addDriver(g, cockpit) {
  const driver = new T.Group();
  driver.name = 'Driver';
  g.add(driver);
  const m = {
    red: texturedMaterial('wool', { color: '#b8212c', roughness: 0.82 }),
    darkRed: mat('#59101c', 0.03, 0.76),
    piping: mat('#914838', 0.04, 0.69),
    fur: texturedMaterial('wool', { color: '#e2d5bd', roughness: 0.94 }),
    glove: texturedMaterial('leather', { color: '#412c27', roughness: 0.55 }),
    leather: mat('#5a3421', 0.12, 0.48),
    skin: mat('#c09374', 0, 0.8),
    iris: mat('#423125'),
    brass: mat('#b29465', 0.68, 0.32),
    stitch: mat('#9b7761'),
  };
  if (!cockpit) {
    coat(driver, m);
    head(driver, m);
  }
  for (const s of [-1, 1]) {
    const shoulder = [s * 0.25, 1.35, 0.065],
      elbow = [s * 0.414, 1.112, -0.083],
      wrist = [s * 0.39, 1.1, -0.33];
    paddedLimb(driver, m.red, shoulder, elbow, 0.107, 0.105);
    paddedLimb(driver, m.red, elbow, wrist, 0.09, 0.083);
    oval(driver, m.red, elbow, [0.088, 0.09, 0.088]);
    tube(
      driver,
      m.darkRed,
      [
        [s * 0.345, 1.331, 0.127],
        [s * 0.38, 1.25, 0.052],
        [s * 0.47, 1.145, -0.068],
        [s * 0.46, 1.127, -0.18],
        [s * 0.422, 1.13, -0.303],
      ],
      0.004,
      13,
      5,
    );
    oval(driver, m.fur, wrist, [0.091, 0.079, 0.06], 18);
    addGloves(driver, m, s);
    tube(
      driver,
      m.leather,
      [
        [s * 0.39, 1.12, -0.441],
        [s * 0.415, 1.125, -0.83],
        [s * 0.47, 1.2, -1.32],
        [s * 0.49, 1.22, -1.73],
      ],
      0.01,
      16,
      6,
    );
  }
}
