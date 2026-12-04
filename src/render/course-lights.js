import * as T from '/santa-racer/vendor/three.module.js';
import { guideLights, snowVolume, updateSnow } from './speed-cues.js';

const markerPalette = { reed: '#43516a', silver: '#a6c3d8', rubine: '#c64331', glow: '#ffd497' };
export function buildCourseLights(scene) {
  const markers = guideLights(),
    groups = [];
  const rod = new T.CylinderGeometry(0.038, 0.058, 2.6, 5),
    collar = new T.CylinderGeometry(0.074, 0.074, 0.28, 6);
  const tape = new T.PlaneGeometry(0.34, 0.74);
  const mats = Object.fromEntries(
    Object.entries(markerPalette).map(([k, c]) => [
      k,
      new T.MeshBasicMaterial({ color: c, side: T.DoubleSide }),
    ]),
  );
  const temp = new T.Object3D();
  for (let i = 0; i < markers.length; i += 20) {
    const cells = markers.slice(i, i + 20),
      g = new T.Group();
    const post = new T.InstancedMesh(rod, mats.reed, cells.length),
      lamp = new T.InstancedMesh(collar, mats.glow, cells.length);
    const flag = new T.InstancedMesh(tape, mats.rubine, cells.length);
    for (const [n, cell] of cells.entries()) {
      const { x, y, d, side, accent } = cell;
      temp.rotation.set(0, 0, -side * 0.105);
      temp.scale.set(1, 1, 1);
      temp.position.set(x, y - 1.3, -d);
      temp.updateMatrix();
      post.setMatrixAt(n, temp.matrix);
      temp.position.set(x + side * 0.13, y - 0.12, -d);
      temp.scale.set(accent ? 2.1 : 1.4, 1, 1);
      temp.updateMatrix();
      lamp.setMatrixAt(n, temp.matrix);
      temp.scale.set(1, 1, 1);
      temp.position.set(x + side * 0.22, y - 0.64, -d);
      temp.rotation.z = -side * 0.11;
      temp.updateMatrix();
      flag.setMatrixAt(n, temp.matrix);
    }
    g.add(post, lamp, flag);
    scene.add(g);
    groups.push({ g, first: cells[0].d, last: cells.at(-1).d });
  }
  return {
    update(distance) {
      for (const { g, first, last } of groups) g.visible = first < distance + 550 && last > distance - 25;
    },
  };
}
export function buildSlipstream(scene) {
  const particles = snowVolume(145),
    raw = new Float32Array(particles.length * 2);
  const geo = new T.BufferGeometry(),
    attr = new T.BufferAttribute(raw, 3);
  attr.setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position', attr);
  const material = new T.LineBasicMaterial({
    color: '#e2e8ed',
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const field = new T.LineSegments(geo, material);
  field.frustumCulled = false;
  scene.add(field);
  return {
    update(state, camera, yaw, settings) {
      field.visible = settings.streak > 0.04 && state.elapsed > 0;
      if (!field.visible) return;
      updateSnow(raw, particles, state.distance, state.speed, state.boosting);
      // Reflect local depth to use the scene's -Z forward convention.
      for (let i = 2; i < raw.length; i += 3) raw[i] = -raw[i];
      field.position.copy(camera.position);
      field.rotation.y = yaw;
      material.opacity = 0.12 + settings.streak * (state.boosting ? 0.38 : 0.22);
      attr.needsUpdate = true;
    },
  };
}
