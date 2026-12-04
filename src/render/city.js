import * as T from '/santa-racer/vendor/three.module.js';
import { random } from './course.js';
import { makeChunk } from './city-chunk.js';
import { streamCity } from './city-stream.js';

function glassTexture() {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const ctx = cv.getContext('2d'),
    rng = random(192);
  ctx.fillStyle = '#17293b';
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 32; x++)
    for (let y = 0; y < 30; y++) {
      const v = rng();
      ctx.fillStyle = v > 0.79 ? (v > 0.95 ? '#ead6a4' : '#998d71') : v > 0.54 ? '#57667b' : '#25394c';
      ctx.fillRect(8 * x + 1, 8.5 * y + 1, 6, 5.8);
    }
  const tx = new T.CanvasTexture(cv);
  tx.colorSpace = T.SRGBColorSpace;
  return tx;
}

export function buildCity(scene, quality) {
  const texture = (path) => {
    const t = new T.TextureLoader().load(path);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  const mat = (map) => new T.MeshBasicMaterial({ map, vertexColors: true, side: T.DoubleSide });
  const antique = mat(texture('/santa-racer/textures/london-facades.webp'));
  const waterfront = mat(texture('/santa-racer/textures/riverfront-atlas.webp')),
    glassmat = mat(glassTexture());
  const roofmat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
    tiles = mat(texture('/santa-racer/textures/frosted-slate.webp'));
  const wallStone = texture('/santa-racer/textures/quay-stone.webp'),
    cobbles = texture('/santa-racer/textures/london-cobbles.webp');
  for (const t of [wallStone, cobbles]) t.wrapS = t.wrapT = T.RepeatWrapping;
  const bankmat = mat(wallStone),
    roadmat = mat(cobbles);
  const glowmat = new T.PointsMaterial({ color: 0xffdda6, size: 0.82, sizeAttenuation: true });

  const materials = {
    bank: bankmat,
    road: roadmat,
    tiles,
    quay: waterfront,
    house: antique,
    modern: glassmat,
    roof: roofmat,
  };
  const resident = new Map();
  let prepared = null,
    wanted = null,
    pending = false,
    lost = false,
    worker = null;
  function prepare(start) {
    wanted = start;
    if (!worker || pending || prepared?.start === start) return;
    pending = true;
    worker.postMessage(start);
  }
  if (typeof Worker !== 'undefined') {
    try {
      worker = new Worker(new URL('./city-worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }) => {
        pending = false;
        if (lost) return;
        if (data.start === wanted) prepared = data;
        else if (wanted !== null) prepare(wanted);
      };
      worker.onerror = () => {
        worker.terminate();
        worker = null;
        pending = false;
      };
    } catch {
      worker = null;
    }
  }
  const stream = streamCity({
    viewDistance: quality === 'performance' ? 1050 : 1800,
    prepare,
    load(start) {
      const chunk = prepared?.start === start ? prepared.chunk : makeChunk(start);
      prepared = null;
      const group = new T.Group();
      for (const [name, raw] of Object.entries(chunk.layers)) {
        const geo = new T.BufferGeometry();
        geo.setAttribute('position', new T.BufferAttribute(raw.p, 3));
        geo.setAttribute('color', new T.BufferAttribute(raw.c, 3, true));
        geo.setAttribute('uv', new T.BufferAttribute(raw.uv, 2));
        geo.computeBoundingSphere();
        group.add(new T.Mesh(geo, materials[name]));
      }
      const points = new T.BufferGeometry();
      points.setAttribute('position', new T.BufferAttribute(chunk.lights, 3));
      group.add(new T.Points(points, glowmat));
      scene.add(group);
      resident.set(start, group);
    },
    unload(start) {
      const chunk = resident.get(start);
      chunk.removeFromParent();
      chunk.traverse((o) => o.geometry?.dispose());
      resident.delete(start);
    },
  });
  stream.update(0);
  return {
    update: stream.update,
    dispose() {
      lost = true;
      worker?.terminate();
      prepared = null;
      stream.dispose();
      for (const m of [...Object.values(materials), glowmat]) {
        m.map?.dispose();
        m.dispose();
      }
    },
  };
}
