import { buildWorkshopScene } from './workshop-scene.js';
import * as T from '/santa-racer/vendor/three.module.js';
import { buildSleigh } from '../render/sleigh.js';
import { buildNitro } from '../render/street-fx.js';
import { workshopOrbit } from './orbit.js';
import { fallbackPreview } from './canvas-preview.js';

function contactTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d'),
    gradient = c.createRadialGradient(64, 64, 1, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(3,8,10,.91)');
  gradient.addColorStop(0.48, 'rgba(3,8,10,.52)');
  gradient.addColorStop(1, 'rgba(3,8,10,0)');
  c.fillStyle = gradient;
  c.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(canvas);
}
function releaseModel(obj) {
  if (!obj) return;
  const materials = new Set();
  obj.traverse((child) => {
    child.geometry?.dispose();
    if (child.material) materials.add(child.material);
  });
  materials.forEach((m) => m.dispose());
}
export function createPreview(host, profile) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-label', 'Drag to rotate the 3D sleigh preview');
  host.append(canvas);
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  });
  if (!gl) {
    canvas.remove();
    return fallbackPreview(host, profile);
  }
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const software =
    info && /swiftshader|llvmpipe|software rasterizer/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  let renderer;
  try {
    renderer = new T.WebGLRenderer({
      canvas,
      context: gl,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
  } catch {
    canvas.remove();
    return fallbackPreview(host, profile);
  }
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(software ? 0.72 : Math.min(devicePixelRatio || 1, 1.8));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(31, 1, 0.1, 40);
  scene.add(new T.HemisphereLight(0xb5cae3, 0x4c3529, 0.58));
  for (const [color, power, pos] of [
    [0xffdfb0, 1.65, [2, 5, 3]],
    [0x9bb8d5, 0.84, [-4, 3, -3]],
    [0xffb577, 0.49, [-2, 3, 4]],
  ]) {
    const light = new T.DirectionalLight(color, power);
    light.position.set(...pos);
    if (pos[0] === 2) {
      light.castShadow = true;
      light.shadow.mapSize.setScalar(software ? 512 : 1024);
      Object.assign(light.shadow.camera, {
        left: -2.2,
        right: 2.2,
        top: 2.3,
        bottom: -2.3,
        near: 0.1,
        far: 15,
      });
      light.shadow.bias = -0.00035;
      light.shadow.normalBias = 0.007;
    }
    scene.add(light);
  }
  let disposed = false;
  const room = buildWorkshopScene(scene, renderer);
  const shadowTexture = contactTexture(),
    shadowMat = new T.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false });
  const shadow = new T.Mesh(new T.PlaneGeometry(2.4, 3.3), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.0028;
  scene.add(shadow);
  const floor = new T.Mesh(
    new T.PlaneGeometry(5.6, 6.3),
    new T.ShadowMaterial({ color: 0x110c08, opacity: 0.57 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.004;
  floor.receiveShadow = true;
  scene.add(floor);
  const contacts = [-1, 1].map((side) => {
    const contact = new T.Mesh(new T.PlaneGeometry(0.26, 2.25), shadowMat);
    contact.rotation.x = -Math.PI / 2;
    contact.position.set(0.64 * side, 0.0032, -0.06);
    scene.add(contact);
    return contact;
  });
  let model,
    lastTime = 0,
    frame = 0,
    lastPaint = 0,
    refreshUntil = 0,
    dirty = true;
  const renderedPosition = new T.Vector3(Infinity, Infinity, Infinity);
  let renderedFov = 0;
  // Uploaded materials arrive asynchronously. Refresh on load, orbit, resize or part changes.
  // An idle workshop does not need to redraw a motionless shadowed scene at 60 Hz.
  const refresh = () => {
    dirty = true;
    refreshUntil = performance.now() + 4500;
  };
  document.addEventListener('sleigh-material-ready', refresh);
  const orbit = workshopOrbit(canvas);
  let nitro = null;
  function update(data, { burn = false } = {}) {
    const old = model;
    model = buildSleigh(data, { driver: false, aura: false });
    // Fire the afterburners on the stand while a flame colour is being chosen.
    nitro = burn ? buildNitro(data) : null;
    // Place the actual wear blade on the turntable for every fitted runner profile.
    const bounds = new T.Box3().setFromObject(model);
    model.position.y = 0.0015 - bounds.min.y;
    if (nitro) model.add(nitro.group);
    room.markDirty();
    scene.add(model);
    renderer.shadowMap.needsUpdate = true;
    refresh();
    if (old) scene.remove(old);
    releaseModel(old);
  }
  function resize() {
    const w = Math.max(1, host.clientWidth),
      h = Math.max(1, host.clientHeight);
    renderer.setSize(w, h, false);
    refresh();
    orbit.apply(cam, w, h);
  }
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  function draw(now) {
    if (disposed) return;
    const dt = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;
    orbit.apply(cam, Math.max(1, host.clientWidth), Math.max(1, host.clientHeight), dt);
    if (nitro) {
      nitro.update({ boosting: true, elapsed: now / 1000 }, dt);
      dirty = true;
    }
    const moving =
      renderedPosition.distanceToSquared(cam.position) > 0.000001 ||
      Math.abs(renderedFov - cam.fov) > 0.001;
    if (dirty || moving || room.needsRender?.() || (now < refreshUntil && now - lastPaint > 350)) {
      room.update(cam, now);
      // The reflection pass temporarily hides the vehicle. Refresh the key shadow
      // with the complete assembly before presenting a changed fitment.
      if (dirty) renderer.shadowMap.needsUpdate = true;
      renderer.render(scene, cam);
      dirty = false;
      lastPaint = now;
      renderedPosition.copy(cam.position);
      renderedFov = cam.fov;
    }
    frame = requestAnimationFrame(draw);
  }
  update(profile);
  resize();
  frame = requestAnimationFrame(draw);
  return {
    update,
    zoom: orbit.zoom,
    rotate: orbit.rotate,
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      ro.disconnect();
      orbit.dispose();
      document.removeEventListener('sleigh-material-ready', refresh);
      releaseModel(model);
      contacts.forEach((c) => c.geometry.dispose());
      floor.material.dispose();
      floor.geometry.dispose();
      shadowTexture.dispose();
      shadowMat.dispose();
      shadow.geometry.dispose();
      room.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
