import * as T from '/santa-racer/vendor/three.module.js';
import { random, river, width } from './course.js';

function winterTree(seed, depth) {
  const rng = random(seed),
    pos = [],
    nor = [],
    color = [],
    base = new T.Color('#4b4440');
  function branch(root, len, r, dir, depth) {
    const up = dir.clone().normalize(),
      cross = new T.Vector3(1, 0, 0).cross(up).normalize(),
      other = up.clone().cross(cross);
    const top = root.clone().addScaledVector(up, len),
      hue = 0.5 + rng() * 0.48;
    const ring = (center, rad, k) =>
      center
        .clone()
        .addScaledVector(cross, Math.cos((k / 5) * Math.PI * 2) * rad)
        .addScaledVector(other, Math.sin((k / 5) * Math.PI * 2) * rad);
    for (let i = 0; i < 5; i++) {
      const a = ring(root, r, i),
        b = ring(root, r, i + 1),
        c = ring(top, r * 0.5, i + 1),
        d = ring(top, r * 0.5, i);
      const normal = b.clone().sub(a).cross(d.clone().sub(a)).normalize();
      for (const v of [a, b, c, a, c, d]) {
        pos.push(v.x, v.y, v.z);
        nor.push(normal.x, normal.y, normal.z);
        color.push(base.r * hue, base.g * hue, base.b * hue);
      }
    }
    if (depth < 1) return;
    const arms = depth > 3 ? 4 : 3;
    for (let i = 0; i < arms; i++) {
      const phi = (i / arms) * Math.PI * 2 + rng() * 0.95,
        leaf = up
          .clone()
          .multiplyScalar(0.7)
          .add(new T.Vector3(Math.cos(phi) * 0.92, 0.22 + rng() * 0.72, Math.sin(phi) * 0.92))
          .normalize();
      branch(top, len * (0.48 + rng() * 0.23), r * (0.43 + rng() * 0.13), leaf, depth - 1);
    }
  }
  branch(new T.Vector3(), 3.2, 0.28, new T.Vector3(0.09, 1, 0.04), depth);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(color, 3));
  return geometry;
}
export function plantPlaneTrees(scene, quality) {
  // At the scaled resolution the finest twig fans are smaller than one pixel.
  const depth = quality === 'performance' ? 3 : 4;
  const geos = [winterTree(32, depth), winterTree(91, depth)],
    material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, side: T.DoubleSide });
  const groups = [],
    tmp = new T.Object3D();
  for (let start = -200; start < 14500; start += 480) {
    const g = new T.Group(),
      rng = random(start + 620);
    for (const [i, geo] of geos.entries()) {
      const trees = new T.InstancedMesh(geo, material, 14);
      for (let j = 0; j < 14; j++) {
        const side = j % 2 ? 1 : -1,
          d = start + Math.floor(j / 2) * 68 + i * 29 + rng() * 12;
        const x = river(d) + side * (width(d) + 11.8 + rng() * 2);
        const s = 0.63 + rng() * 0.48;
        tmp.position.set(x, 4, -d);
        tmp.rotation.set(0, rng() * Math.PI * 2, 0);
        tmp.scale.set(s, s * (1 + rng() * 0.32), s);
        tmp.updateMatrix();
        trees.setMatrixAt(j, tmp.matrix);
      }
      g.add(trees);
    }
    groups.push({ g, start });
    scene.add(g);
  }
  return {
    update(d) {
      for (const { g, start } of groups) g.visible = start < d + 440 && start + 480 > d - 100;
    },
  };
}
