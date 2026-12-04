import { createStageResolution } from './stage-resolution.js';
import { createPilotCamera } from './pilot-camera.js';
import { buildCourseLights, buildSlipstream } from './course-lights.js';
import { isSoftwareGPU } from './flight-gpu.js';
import { updateDashboardNeedles } from './sleigh-dashboard.js';
import * as T from '/santa-racer/vendor/three.module.js';
import { atmosphere } from './atmosphere.js';
import { buildCity } from './city.js';
import { createFinishPass } from './finish-pass.js';
import { skylineArchitecture } from './skyline-architecture.js';
import { plantPlaneTrees } from './plane-trees.js';
import { riverfront } from './riverfront.js';
import { buildLandmarks } from './landmarks.js';
import { courseMarkers } from './markers.js';
import { buildSleigh } from './sleigh.js';
import { updateDriverControls } from './driver-pose.js';
import { updateDriverPose } from './sleigh-driver.js';
import { buildTeam } from './team.js';

function rigBoost(profile) {
  const group = new T.Group(),
    cores = [];
  const outlet = { flashpair: 1.57, afterglow: 1.72 }[profile.equipped?.booster] ?? 1.34;
  for (const side of [-1, 1]) {
    const base = new T.ConeGeometry(0.145, 1.6, 16, 1, true);
    base.rotateX(Math.PI / 2);
    const plume = new T.Mesh(
      base,
      new T.MeshBasicMaterial({
        color: '#8ddaff',
        transparent: true,
        opacity: 0.54,
        blending: T.AdditiveBlending,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    );
    plume.position.set(side * 0.59, 0.65, outlet + 0.8);
    group.add(plume);
    cores.push(plume);
  }
  return {
    group,
    update(state) {
      group.visible = state.boosting;
      for (const c of cores) {
        c.scale.z = 0.82 + 0.17 * Math.sin(state.elapsed * 44);
        c.position.z = outlet + 0.8 * c.scale.z;
      }
    },
  };
}
function disposeScene(scene) {
  const geometries = new Set(),
    materials = new Set(),
    textures = new Set();
  scene.traverse((o) => {
    if (o.geometry) geometries.add(o.geometry);
    if (o.material)
      for (const mat of [].concat(o.material)) {
        materials.add(mat);
        for (const obj of Object.values(mat)) if (obj?.isTexture) textures.add(obj);
      }
  });
  for (const t of textures) t.dispose();
  for (const g of geometries) g.dispose();
  for (const m of materials) m.dispose();
}
function threeRenderer(canvas, { profile, settings }, gl) {
  const renderer = new T.WebGLRenderer({
    canvas,
    context: gl,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.09;
  const resolution = createStageResolution(window.devicePixelRatio, settings?.quality);
  renderer.setPixelRatio(resolution.ratio);
  const pass = createFinishPass(renderer, settings?.quality !== 'performance');
  const scene = new T.Scene();
  scene.background = new T.Color('#293e5c');
  scene.fog = new T.FogExp2('#354158', 0.00135);

  const sky = atmosphere(scene, renderer),
    city = buildCity(scene, settings?.quality),
    landmarks = buildLandmarks(scene),
    markers = courseMarkers(scene),
    quays = riverfront(scene, settings?.quality),
    architecture = skylineArchitecture(scene),
    trees = plantPlaneTrees(scene, settings?.quality);
  const rig = new T.Group(),
    chase = buildSleigh(profile, { animatedDriver: true }),
    cockpit = buildSleigh(profile, { cockpit: true, animatedDriver: true }),
    team = buildTeam(),
    boost = rigBoost(profile);
  const courseLights = buildCourseLights(scene),
    slipstream = buildSlipstream(scene);
  rig.add(chase, cockpit, team.group, boost.group);
  scene.add(rig);
  const view = createPilotCamera(rig),
    camera = view.camera;
  const viewport = new T.Vector2();
  const driverControls = { bank: 0, brakePressure: 0 };
  const render = (state, opts = {}) => {
    const w = canvas.clientWidth || innerWidth,
      h = canvas.clientHeight || innerHeight;
    const ratio = resolution.sample(opts.frameMs);
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
    renderer.getSize(viewport);
    if (viewport.x !== w || viewport.y !== h) renderer.setSize(w, h, false);
    const { feel, courseYaw, delta } = view.update(state, opts, w, h);
    const first = opts.camera === 'cockpit',
      d = state.distance;
    chase.visible = !first;
    cockpit.visible = first;
    if (first) updateDashboardNeedles(cockpit, state);
    updateDriverControls(state, delta, driverControls);
    updateDriverPose(first ? cockpit : chase, driverControls);
    team.update(state, delta, driverControls);
    boost.update(state);
    city.update(d);
    quays.update(d);
    architecture.update(d);
    trees.update(d);
    landmarks.update(d);
    markers.update(state);
    courseLights.update(d);
    slipstream.update(state, camera, courseYaw, feel);
    sky.update(camera, state);
    pass.draw(scene, camera);
  };
  return {
    render,
    ready: team.ready,
    dispose() {
      city.dispose();
      pass.dispose();
      team.group.removeFromParent();
      team.dispose();
      sky.dispose();
      disposeScene(scene);
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
export async function createFlightRenderer(canvas, { profile = {}, settings = {} } = {}) {
  const gl = canvas.getContext('webgl2', {
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
    failIfMajorPerformanceCaveat: true,
  });
  if (!gl || isSoftwareGPU(gl)) {
    let surface = canvas;
    if (gl) {
      // Canvas bindings are immutable after a context has been acquired.
      surface = canvas.cloneNode(false);
      canvas.replaceWith(surface);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
    const { createFallback } = await import('./flight-fallback.js');
    return createFallback(surface, { profile, settings });
  }
  let view;
  try {
    view = threeRenderer(canvas, { profile, settings }, gl);
    await view.ready;
    // Mobile OSes can reclaim the GPU even after a successful stage start.
    // Keep the race clock and inputs alive while the lightweight view takes over.
    let disposed = false;
    const lost = async (event) => {
      event.preventDefault();
      const previous = view;
      view = null;
      if (disposed) return;
      const replacement = canvas.cloneNode(false);
      canvas.replaceWith(replacement);
      previous?.dispose();
      const { createFallback } = await import('./flight-fallback.js');
      if (!disposed) view = createFallback(replacement, { profile, settings });
    };
    canvas.addEventListener('webglcontextlost', lost, { once: true });
    return {
      render(state, options) {
        view?.render(state, options);
      },
      dispose() {
        disposed = true;
        canvas.removeEventListener('webglcontextlost', lost);
        view?.dispose();
        view = null;
      },
    };
  } catch (error) {
    console.warn('Using the lightweight stage renderer.', error);
    view?.dispose();
    const replacement = canvas.cloneNode(false);
    canvas.replaceWith(replacement);
    const { createFallback } = await import('./flight-fallback.js');
    return createFallback(replacement, { profile, settings });
  }
}
