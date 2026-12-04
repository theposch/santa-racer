import * as T from '/santa-racer/vendor/three.module.js';

export const vec = (p) => new T.Vector3(...p);
export const mat = (color, metalness = 0.05, roughness = 0.55, extra = {}) =>
  new T.MeshStandardMaterial({ color, metalness, roughness, ...extra });
export function mesh(group, geometry, material, pos = [0, 0, 0]) {
  const obj = new T.Mesh(geometry, material);
  obj.position.set(...pos);
  obj.castShadow = true;
  obj.receiveShadow = true;
  group.add(obj);
  return obj;
}
export function box(g, m, pos, size, bevel = 0) {
  if (!bevel) return mesh(g, new T.BoxGeometry(...size), m, pos);
  const [w, h, d] = size,
    r = Math.min(w / 4, h / 4, d / 4, bevel);
  const s = new T.Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2);
  s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r);
  s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2);
  s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r);
  s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  const geom = new T.ExtrudeGeometry(s, {
    depth: d - r * 2,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelThickness: r,
    bevelSize: r / 2,
    curveSegments: 4,
  });
  geom.translate(0, 0, -d / 2 + r);
  return mesh(g, geom, m, pos);
}
export function oval(g, m, pos, scale, seg = 16) {
  const obj = mesh(g, new T.SphereGeometry(1, seg, Math.max(6, seg / 2)), m, pos);
  obj.scale.set(...scale);
  return obj;
}
export function tube(g, m, pts, r = 0.025, segments = 24, sides = 7) {
  const path = new T.CatmullRomCurve3(pts.map(vec));
  return mesh(g, new T.TubeGeometry(path, segments, r, sides, false), m);
}
export function cyl(g, m, a, b, r1, r2 = r1, segments = 12) {
  const va = vec(a),
    vb = vec(b),
    dir = vb.clone().sub(va);
  const obj = mesh(g, new T.CylinderGeometry(r2, r1, dir.length(), segments), m);
  obj.position.copy(va.add(vb).multiplyScalar(0.5));
  obj.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize());
  return obj;
}
export function rings(g, m, levels, n = 20) {
  const vs = [],
    ix = [];
  for (const [x, y, z, rx, rz] of levels) {
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * Math.PI) / n;
      vs.push(x + Math.cos(a) * rx, y, z + Math.sin(a) * rz);
    }
  }
  for (let k = 0; k < levels.length - 1; k++)
    for (let i = 0; i < n; i++) {
      const a = k * n + i,
        b = k * n + ((i + 1) % n),
        c = a + n,
        d = b + n;
      ix.push(a, c, b, b, c, d);
    }
  const geom = new T.BufferGeometry();
  geom.setAttribute('position', new T.Float32BufferAttribute(vs, 3));
  geom.setIndex(ix);
  geom.computeVertexNormals();
  return mesh(g, geom, m);
}
export function sidePanel(g, m, x, outline, depth = 0.045) {
  const shape = new T.Shape();
  outline.forEach(([z, y], i) => (i ? shape.lineTo(z, y) : shape.moveTo(z, y)));
  shape.closePath();
  const geom = new T.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSize: 0.014,
    bevelThickness: 0.014,
    bevelSegments: 2,
    curveSegments: 5,
  });
  geom.rotateY(-Math.PI / 2);
  return mesh(g, geom, m, [x + depth / 2, 0, 0]);
}
