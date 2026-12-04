import * as T from '/santa-racer/vendor/three.module.js';
import { batchStatic } from './batch-static.js';
import { river, width, random } from './course.js';

function officeGlass() {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 512;
  const c = cv.getContext('2d'),
    rng = random(612);
  c.fillStyle = '#122034';
  c.fillRect(0, 0, 256, 512);
  for (let row = 0; row < 55; row++) {
    let lit = rng() > 0.51,
      rstate = 0.7 + rng() * 0.3;
    for (let col = 0; col < 24; col++) {
      if (rng() > 0.54) lit = rng() > 0.44;
      c.fillStyle = lit
        ? rng() > 0.73
          ? '#b79b72'
          : '#' + [187, 168, 129].map((n) => Math.floor(n * rstate).toString(16)).join('')
        : rng() > 0.54
          ? '#32465c'
          : '#203044';
      c.fillRect((col * 256) / 24 + 1, (row * 512) / 55 + 1, 256 / 24 - 1.6, 512 / 55 - 1.6);
    }
  }
  const texture = new T.CanvasTexture(cv);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
function rib(group, a, b, w, mat) {
  const v = new T.Vector3(...a),
    dir = new T.Vector3(...b).sub(v);
  const piece = new T.Mesh(new T.CylinderGeometry(w, w, dir.length(), 4), mat);
  piece.position.copy(v).addScaledVector(dir, 0.5);
  piece.quaternion.setFromUnitVectors(T.Object3D.DEFAULT_UP, dir.normalize());
  group.add(piece);
}
function box(group, x, y, z, w, h, l, mat) {
  const o = new T.Mesh(new T.BoxGeometry(w, h, l), mat);
  o.position.set(x, y, z);
  group.add(o);
  return o;
}
function shard(g, m) {
  const base = 43,
    h = 205;
  // Narrow triangular shards overlap as they taper, leaving the crown open.
  for (let k = 0; k < 4; k++) {
    const a = 0.65 + (k * Math.PI) / 2,
      b = a + Math.PI / 2;
    const u = [base * Math.cos(a), 0, base * Math.sin(a)],
      v = [base * Math.cos(b), 0, base * Math.sin(b)];
    const peak = [5 * Math.cos(b), h + (k === 1 ? 20 : k * 3), 5 * Math.sin(b)];
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute([...u, ...v, ...peak], 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 0.51, 1], 2));
    geo.computeVertexNormals();
    g.add(new T.Mesh(geo, m.glass));
    rib(g, u, peak, 0.28, m.trim);
    for (let j = 1; j <= 4; j++) {
      const t = j / 5,
        start = u.map((v0, i) => v0 + (v[i] - v0) * t);
      rib(g, start, peak, 0.16, m.trim);
    }
  }
}
function gherkin(g, m) {
  const points = [],
    height = 146;
  for (let i = 0; i <= 25; i++) {
    const t = i / 25;
    points.push(new T.Vector2(15 * (1 - t) + 14 * Math.sin(Math.PI * t) ** 0.73, height * t));
  }
  const shell = new T.Mesh(new T.LatheGeometry(points, 36), m.glass);
  g.add(shell);
  for (let j = 0; j < 10; j++)
    for (const dir of [-1, 1]) {
      let prev = null;
      for (let i = 0; i <= 13; i++) {
        const t = i / 13,
          rad = 15 * (1 - t) + 14 * Math.sin(Math.PI * t) ** 0.73 + 0.1,
          a = (j / 10) * Math.PI * 2 + dir * t * 3.3;
        const point = [Math.sin(a) * rad, t * height, Math.cos(a) * rad];
        if (prev) rib(g, prev, point, 0.26, m.trim);
        prev = point;
      }
    }
}
function canada(g, m) {
  box(g, 0, 64, 0, 41, 128, 40, m.glass);
  const crown = new T.Mesh(new T.ConeGeometry(29.5, 20, 4, 1, false, Math.PI / 4), m.trim);
  crown.position.y = 138;
  g.add(crown);
  for (const dx of [-20, 20]) for (const dz of [-19.5, 19.5]) box(g, dx, 64, dz, 0.5, 128, 0.5, m.trim);
}
function church(g, m) {
  box(g, 0, 13, 0, 21, 24, 42, m.wall);
  const sloping = new T.Mesh(new T.ConeGeometry(14.5, 9, 4, 1, false, Math.PI / 4), m.trim);
  sloping.scale.z = 1.9;
  sloping.position.y = 28;
  g.add(sloping);
  box(g, 0, 27, 17, 10, 28, 10, m.wall);
  box(g, 0, 41, 17, 11.3, 1.4, 11.3, m.trim);
  for (let j = 0; j < 3; j++) {
    const r = 4.7 - j * 0.85,
      base = 41 + j * 3.7;
    const collar = new T.Mesh(new T.CylinderGeometry(r * 0.7, r, 4, 8), m.wall);
    collar.position.set(0, base + 2, 17);
    g.add(collar);
  }
  const spire = new T.Mesh(new T.ConeGeometry(2.75, 12, 8), m.trim);
  spire.position.set(0, 58, 17);
  g.add(spire);
  for (let j = 0; j < 6; j++)
    for (const x of [-10.55, 10.55]) box(g, x, 16, -15 + j * 5, 0.15, 6, 1.38, m.light);
}
export function skylineArchitecture(scene) {
  const tex = officeGlass();
  const m = {
    glass: new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide, color: 0xb4bac9 }),
    trim: new T.MeshStandardMaterial({ color: 0x78828e, roughness: 0.54, metalness: 0.34 }),
    wall: new T.MeshStandardMaterial({ color: 0x857976, roughness: 0.9 }),
    light: new T.MeshBasicMaterial({ color: 0xe5c09a }),
  };
  const buildings = [];
  const add = (type, d, side, setback, scale = 1) => {
    const group = new T.Group();
    type(group, m);
    group.traverse((o) => {
      if (o.geometry) o.geometry.userData.authoredUV = true;
    });
    batchStatic(group);
    group.position.set(river(d) + side * (width(d) + setback), 4, -d);
    group.scale.setScalar(scale);
    group.rotation.y = 0.14 * Math.sin(d / 1100);
    buildings.push({ d, group });
    scene.add(group);
  };
  add(shard, 10450, 1, 124);
  add(gherkin, 10300, -1, 287);
  add(canada, 14170, -1, 76);
  add(canada, 14380, 1, 180, 0.74);
  for (const [d, side, back, s] of [
    [730, -1, 150, 0.88],
    [2250, 1, 67, 1],
    [4700, -1, 70, 0.93],
    [6310, 1, 60, 1],
    [8800, -1, 120, 1.12],
    [11900, 1, 160, 0.84],
  ])
    add(church, d, side, back, s);
  return {
    update(distance) {
      for (const { d, group } of buildings) group.visible = d - distance < 1950 && d - distance > -160;
    },
  };
}
