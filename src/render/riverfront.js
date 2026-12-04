import * as T from '/santa-racer/vendor/three.module.js';
import { river, width, random } from './course.js';

const box = new T.BoxGeometry(1, 1, 1),
  round = new T.CylinderGeometry(0.5, 0.5, 1, 8);
const pine = new T.ConeGeometry(0.5, 1, 13),
  boatHull = new T.SphereGeometry(0.5, 16, 8);
const m = {
  tree: '#17352e',
  snow: '#a0afba',
  timber: '#45362e',
  plank: '#6c5a4b',
  hull: '#282c36',
  red: '#743731',
  ivory: '#e4d4b6',
  glass: '#b79361',
  stone: '#717277',
  leaves: '#315048',
};
function texture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const cx = c.getContext('2d');
  const gr = cx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, '#fff');
  gr.addColorStop(0.14, '#ffedce');
  gr.addColorStop(0.27, '#e8cba1');
  gr.addColorStop(0.36, 'rgba(255,218,164,.46)');
  gr.addColorStop(0.65, 'rgba(255,212,135,.12)');
  gr.addColorStop(1, 'rgba(255,212,135,0)');
  cx.fillStyle = gr;
  cx.fillRect(0, 0, 64, 64);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}
export function riverfront(scene, quality) {
  const lightMap = texture(),
    groups = [],
    dummy = new T.Object3D();
  const material = Object.fromEntries(
    Object.entries(m).map(([k, v]) => [k, new T.MeshStandardMaterial({ color: v, roughness: 0.77 })]),
  );
  const glow = new T.PointsMaterial({
    size: 0.85,
    map: lightMap,
    vertexColors: true,
    sizeAttenuation: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  });
  const geos = { box, round, pine, boatHull };
  for (let start = -210; start < 14500; start += 530) {
    const g = new T.Group(),
      shapes = new Map(),
      lights = [],
      colors = [],
      rng = random(start + 1400);
    function obj(mesh, mat, x, y, z, w, h, l, yaw = 0) {
      const key = mesh + '|' + mat;
      if (!shapes.has(key)) shapes.set(key, []);
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(w, h, l);
      dummy.updateMatrix();
      shapes.get(key).push(dummy.matrix.clone());
    }
    function bulb(x, y, z, c) {
      lights.push(x, y, z);
      colors.push(...c);
    }
    function fir(x, z, h) {
      obj('round', 'timber', x, 5.8, z, 0.5, 3.7, 0.5);
      for (let j = 0; j < 4; j++) {
        const sz = (1 - j * 0.2) * h * 0.51,
          base = 5 + j * h * 0.17;
        obj('pine', j % 2 ? 'leaves' : 'tree', x, base + h * 0.26, z, sz, h * 0.52, sz, 0.75 * j);
        obj('pine', 'snow', x, base + h * 0.35, z, sz * 0.56, h * 0.32, sz * 0.56, 0.75 * j);
      }
      for (let j = 0; j < 46; j++) {
        const t = j / 46,
          a = t * Math.PI * 9,
          r = (1 - t) * h * 0.229;
        bulb(x + Math.cos(a) * r, 5.2 + t * h * 0.92, z + Math.sin(a) * r, [1, 0.55, 0.13]);
      }
    }
    for (let sign of [-1, 1]) {
      for (let j = 0; j < 20; j++) {
        const d = start + j * 26.5,
          x = river(d) + sign * (width(d) + 8),
          z = -d;
        if (j % 3 === 0) fir(x, z, 6 + rng() * 3.8);
        // Festoon lights arc between equidistant riverside lamp posts.
        for (let k = 0; k < 13; k++) {
          const sd = d + (26.5 * k) / 13;
          bulb(
            river(sd) + sign * (width(sd) + 3),
            7.75 - 1.45 * Math.sin((k / 13) * Math.PI),
            -sd,
            k % 5 === 0 ? [0.9, 0.28, 0.08] : [1, 0.72, 0.34],
          );
        }
        if (j % 2 === 0) {
          const cx = x + sign * 10;
          obj('box', j % 3 ? 'hull' : 'red', cx, 4.83, z, 2.0, 1.08, 3.85);
          obj('box', 'glass', cx, 5.57, z + 0.15, 1.57, 0.54, 2.23);
          for (const dx of [-0.7, 0.7]) {
            bulb(cx + dx, 4.88, z + 1.94, [1, 0.18, 0.06]);
            bulb(cx + dx, 4.92, z - 1.94, [1, 0.93, 0.65]);
          }
        }
      }
      if (rng() > 0.15) {
        const d = start + 80 + rng() * 330,
          x = river(d) + sign * (width(d) - 13),
          z = -d,
          k = 0.65 + rng() * 0.65;
        obj('boatHull', 'red', x, 0.2, z, 5 * k, 2.55 * k, 17 * k);
        obj('box', 'ivory', x, 1.09 * k, z, 4.2 * k, 0.57 * k, 12 * k);
        obj('box', 'glass', x, 1.98 * k, z, 3.43 * k, 1.35 * k, 7.2 * k);
        obj('box', 'ivory', x, 2.75 * k, z, 3.86 * k, 0.26 * k, 7.9 * k);
        for (const ax of [-1, 1])
          for (let j = 0; j < 8; j++) bulb(x + ax * 1.8 * k, 2.2 * k, z + (j - 3.5) * k, [1, 0.68, 0.31]);
      }
    }
    for (const [key, arr] of shapes) {
      const [type, mat] = key.split('|'),
        o = new T.InstancedMesh(geos[type], material[mat], arr.length);
      arr.forEach((v, i) => o.setMatrixAt(i, v));
      g.add(o);
    }
    const geom = new T.BufferGeometry();
    geom.setAttribute('position', new T.Float32BufferAttribute(lights, 3));
    geom.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    g.add(new T.Points(geom, glow));
    scene.add(g);
    groups.push({ g, start });
  }
  return {
    update(d) {
      for (const { g, start } of groups)
        g.visible = start < d + (quality === 'performance' ? 500 : 920) && start + 530 > d - 80;
    },
  };
}
