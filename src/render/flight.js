import { createStageResolution } from './stage-resolution.js';
import { viewMotion } from './speed-cues.js';
import { buildCourseLights, buildSlipstream } from './course-lights.js';
import { isSoftwareGPU } from './flight-gpu.js';
import { updateDashboardNeedles } from './sleigh-dashboard.js';
import * as T from '/vendor/three.module.js';
import { courseX, flightX, flightY } from './course.js';
import { atmosphere } from './atmosphere.js';
import { buildCity } from './city.js';
import { createFinishPass } from './finish-pass.js';
import { skylineArchitecture } from './skyline-architecture.js';
import { plantPlaneTrees } from './plane-trees.js';
import { riverfront } from './riverfront.js';
import { buildLandmarks } from './landmarks.js';
import { courseMarkers } from './markers.js';
import { buildSleigh } from './sleigh.js';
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
  const camera = new T.PerspectiveCamera(62, 1, 0.16, 2350);
  const sky = atmosphere(scene, renderer),
    city = buildCity(scene, settings?.quality),
    landmarks = buildLandmarks(scene),
    markers = courseMarkers(scene),
    quays = riverfront(scene, settings?.quality),
    architecture = skylineArchitecture(scene),
    trees = plantPlaneTrees(scene, settings?.quality);
  const rig = new T.Group(),
    chase = buildSleigh(profile),
    cockpit = buildSleigh(profile, { cockpit: true }),
    team = buildTeam(),
    boost = rigBoost(profile);
  const courseLights = buildCourseLights(scene),
    slipstream = buildSlipstream(scene);
  rig.add(chase, cockpit, team.group, boost.group);
  scene.add(rig);
  const target = new T.Vector3(),
    eye = new T.Vector3(),
    smoothedEye = new T.Vector3();
  const viewport = new T.Vector2();
  let lastTime = null,
    lastView = '',
    fov = 62;
  const render = (state, opts = {}) => {
    const w = canvas.clientWidth || innerWidth,
      h = canvas.clientHeight || innerHeight;
    const ratio = resolution.sample(opts.frameMs);
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
    renderer.getSize(viewport);
    if (viewport.x !== w || viewport.y !== h) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    const t = opts.time ?? state.elapsed,
      dt = lastTime === null ? 0 : Math.min(0.1, Math.max(0, t - lastTime));
    lastTime = t;
    const d = state.distance,
      first = opts.camera === 'cockpit',
      reduced = opts.motion === false;
    const yaw = -Math.atan((courseX(d + 10) - courseX(d - 10)) / 20);
    const feel = viewMotion(state, first, !reduced);
    const turnSlope = (courseX(d + 15) - 2 * courseX(d) + courseX(d - 15)) / 225;
    const curveRoll = T.MathUtils.clamp(turnSlope * 40, -0.18, 0.18);
    rig.position.set(flightX(d, state.lateral), flightY(d, state.altitude), -d);
    rig.rotation.order = 'YXZ';
    rig.rotation.set(
      feel.pitch + (reduced ? 0 : 0.009 * Math.sin(t * 2)),
      yaw + feel.slipYaw,
      feel.roll - curveRoll,
      'YXZ',
    );
    rig.updateMatrixWorld(true);
    chase.visible = !first;
    cockpit.visible = first;
    if (first) updateDashboardNeedles(cockpit, state);
    team.update(state, dt);
    boost.update(state);
    const steerViewYaw = yaw + feel.slipYaw * (first ? 0.63 : 0.4);
    if (first) {
      eye.set(0, 1.49, 0.16);
      target.set(0, 0.02 + feel.pitch * (reduced ? 2.8 : 6.8), -12);
    } else {
      // Follow the sprung hull through a bend, leaving the upcoming gate in view.
      eye.set(feel.eyeSide, 2.48 + (reduced ? 0 : feel.pullback * 0.16), 3.42 + feel.pullback);
      target.set(0, 1.25 + feel.pitch * (reduced ? 1 : 3), -6.4);
    }
    eye.applyAxisAngle(T.Object3D.DEFAULT_UP, first ? yaw + feel.slipYaw : yaw);
    target.applyAxisAngle(T.Object3D.DEFAULT_UP, steerViewYaw).add(rig.position);
    if (!reduced) eye.y += 0.012 * Math.sin(t * 2.4);
    if (lastView !== opts.camera || dt === 0) smoothedEye.copy(eye);
    else smoothedEye.lerp(eye, 1 - Math.exp(-dt * (first ? 30 : 10)));
    camera.position.copy(smoothedEye).add(rig.position);
    camera.up.set(0, 1, 0);
    camera.lookAt(target);
    camera.rotateZ(feel.cameraRoll - (reduced ? 0 : curveRoll * 0.32));
    const desiredFov = feel.fov;
    fov = T.MathUtils.lerp(fov, desiredFov, lastView === opts.camera ? 1 - Math.exp(-dt * 5) : 1);
    if (Math.abs(fov - camera.fov) > 0.015) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    lastView = opts.camera;
    city.update(d);
    quays.update(d);
    architecture.update(d);
    trees.update(d);
    landmarks.update(d);
    markers.update(state);
    courseLights.update(d);
    slipstream.update(state, camera, yaw, feel);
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
