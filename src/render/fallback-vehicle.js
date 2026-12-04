import * as T from '/santa-racer/vendor/three.module.js';
import { buildSleigh } from './sleigh.js';
import { projectSleigh } from './canvas-projector.js';
import { defaultProfile } from '../domain/profile.js';

const factory = defaultProfile();
const cached = new Map();
function signature(profile) {
  return JSON.stringify([
    profile.paint ?? factory.paint,
    ...Object.keys(factory.equipped).map((key) => profile.equipped?.[key] ?? factory.equipped[key]),
    ...Object.keys(factory.finishes).map((key) => profile.finishes?.[key] ?? factory.finishes[key]),
  ]);
}
const stockSignature = signature(factory);
const yieldFrame = () => new Promise((resolve) => setTimeout(resolve, 16));

async function rasterize(profile, first) {
  await yieldFrame();
  const model = buildSleigh(profile, { driver: true, cockpit: first });
  try {
    const maps = new Set();
    model.traverse((o) => {
      if (o.material?.map) maps.add(o.material.map);
    });
    // The same cached source textures are shared with the workshop.
    const deadline = performance.now() + 2500;
    while ([...maps].some((t) => !t.image?.width) && performance.now() < deadline) await yieldFrame();
    const canvas = document.createElement('canvas');
    canvas.width = first ? 720 : 600;
    canvas.height = first ? 864 : 450;
    const camera = new T.PerspectiveCamera(first ? 52 : 41, canvas.width / canvas.height, 0.06, 35);
    if (first) {
      camera.setViewOffset(720, 315, 0, 0, 720, 864);
      camera.position.set(0, 1.535, 0.115);
      camera.lookAt(0, 1.035, -0.98);
    } else {
      camera.position.set(1.03, 3.05, 5.05);
      camera.lookAt(0, 1.035, -0.1);
    }
    camera.updateMatrixWorld();
    projectSleigh(canvas.getContext('2d'), model, camera);
    return canvas;
  } finally {
    model.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
  }
}

export function fittedVehicle(profile, first) {
  const build = signature(profile);
  if (build === stockSignature) return null;
  const key = build + (first ? '|cockpit' : '|chase');
  if (!cached.has(key)) {
    const result = rasterize(profile, first).catch((err) => {
      cached.delete(key);
      throw err;
    });
    cached.set(key, result);
    if (cached.size > 4) cached.delete(cached.keys().next().value);
  }
  return cached.get(key);
}
