import { courseAttitude } from '../domain/tow-geometry.js';
import * as T from '/santa-racer/vendor/three.module.js';
import { flightY } from './course.js';
import { viewMotion } from './speed-cues.js';

// Rival sleighs use the same hull frame as the player's rig.
export function placeHull(hull, state, feel = viewMotion(state, false, true)) {
  const { x, courseYaw, curveRoll } = courseAttitude(state.distance, state.lateral);
  hull.position.set(x, flightY(state.distance, state.altitude), -state.distance);
  hull.rotation.set(feel.pitch, courseYaw + feel.slipYaw, feel.roll - curveRoll, 'YXZ');
  hull.updateWorldMatrix(true, false);
  return courseYaw;
}

// The hull frame, the driver's eye and the camera projection are shared by both
// renderers. In particular the camera never swings outside the cockpit on a bank.
export function createPilotCamera(hull = new T.Object3D()) {
  const camera = new T.PerspectiveCamera(62, 1, 0.16, 2350);
  const eyeOffset = new T.Vector3(),
    arm = new T.Vector3(),
    aim = new T.Vector3();
  const point = new T.Vector3(),
    world = new T.Vector3();
  const up = T.Object3D.DEFAULT_UP;
  let lastTime, lastMode, shortAxisFov;
  function update(state, opts, w, h) {
    const t = opts.time ?? state.elapsed;
    const delta = lastTime === undefined ? 0 : Math.min(0.1, Math.max(0, t - lastTime));
    const first = opts.camera === 'cockpit',
      motion = opts.motion !== false,
      d = state.distance;
    // High-refresh phones often draw the same fixed physics tick twice. The
    // second draw must preserve the lens and boom interpolation from the first.
    const changed = lastTime === undefined || lastMode !== opts.camera || t < lastTime || t - lastTime > 0.5;
    const feel = viewMotion(state, first, motion);
    const { x, courseYaw, curveRoll } = courseAttitude(d, state.lateral);
    const yaw = courseYaw + feel.slipYaw;
    hull.position.set(x, flightY(d, state.altitude), -d);
    hull.rotation.set(feel.pitch, yaw, feel.roll - curveRoll, 'YXZ');
    hull.updateWorldMatrix(true, false);
    const sightYaw = courseYaw + feel.lookYaw;
    if (first) {
      eyeOffset.set(0, 1.49, 0.16).applyQuaternion(hull.quaternion);
      // Lean stays attached to the seat. Gaze may dip to show the dash, and the
      // independent horizon damping keeps full-lock input readable on a phone.
      const angle = feel.liftLook * (motion ? 1 : 0.28) - 0.113;
      aim
        .set(0, Math.tan(angle) * 18, -18)
        .applyAxisAngle(up, sightYaw)
        .add(eyeOffset);
    } else {
      // In a dive the tow team drops behind the driver's silhouette. Raise the
      // chase boom smoothly with nose-down attitude to keep the collars visible.
      const descent = T.MathUtils.smoothstep(-feel.pitch, 0.035, 0.255);
      arm.set(feel.eyeSide, 2.72 + feel.pullback * 0.2 + 2.1 * descent, 4.15 + feel.pullback);

      arm.applyAxisAngle(up, courseYaw + feel.slipYaw * 0.69);
      if (changed) eyeOffset.copy(arm);
      else eyeOffset.lerp(arm, 1 - Math.exp(-delta * 6.5));
      aim.set(0, 1.25 + feel.liftLook * 4.5 - 0.48 * descent, -6.6).applyAxisAngle(up, sightYaw);
    }
    camera.position.copy(eyeOffset).add(hull.position);
    if (feel.shake > 0) {
      // Airframe buffet: two incommensurate sines per axis, never a random jump.
      const k = feel.shake;
      camera.position.x += k * (Math.sin(t * 53.1) + 0.6 * Math.sin(t * 91.7));
      camera.position.y += k * (Math.sin(t * 61.3 + 1.7) + 0.5 * Math.sin(t * 113.9));
    }
    camera.up.copy(up);
    camera.lookAt(aim.add(hull.position));
    camera.rotateZ(feel.cameraRoll - (motion ? curveRoll * 0.3 : 0));
    shortAxisFov = changed ? feel.fov : T.MathUtils.lerp(shortAxisFov, feel.fov, 1 - Math.exp(-delta * 6));
    // Retain the rally lens across the shorter screen dimension. Turning the
    // phone upright adds sky and foreground while preserving room to steer.
    const fov =
      w >= h
        ? shortAxisFov
        : T.MathUtils.radToDeg(2 * Math.atan((Math.tan(T.MathUtils.degToRad(shortAxisFov) * 0.5) * h) / w));
    if (Math.abs(camera.fov - fov) > 0.005 || camera.aspect !== w / h) {
      camera.fov = fov;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld(true);
    lastTime = t;
    lastMode = opts.camera;
    camera.getWorldDirection(aim);
    const bearing = Math.atan2(aim.x, -aim.z);
    const slope = aim.y / Math.hypot(aim.x, aim.z);
    const roll = feel.cameraRoll - (motion ? curveRoll * 0.3 : 0);
    return { feel, courseYaw, sightYaw, bearing, slope, roll, delta };
  }
  function localPoint(x, y, z, w, h) {
    point.set(x, y, z).applyMatrix4(hull.matrixWorld).project(camera);
    return { x: (point.x * 0.5 + 0.5) * w, y: (0.5 - 0.5 * point.y) * h };
  }
  function localScale(x, y, z, w, h) {
    world.set(x, y, z).applyMatrix4(hull.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
    return h / (2 * Math.tan((camera.fov * Math.PI) / 360) * Math.max(0.1, -world.z));
  }
  // Course geometry is painted into an upright canvas before the horizon roll
  // is applied once. Depth originates at the pilot eye, including its chase arm.
  function courseProjector(width, height) {
    camera.getWorldDirection(aim);
    const cosPitch = Math.hypot(aim.x, aim.z),
      sinPitch = aim.y;
    const sinYaw = aim.x / cosPitch,
      cosYaw = -aim.z / cosPitch;
    const lens = height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    const { x: eyeX, y: eyeY, z: eyeZ } = camera.position;
    return (x, y, d) => {
      const dx = x - eyeX,
        dy = y - eyeY,
        dz = d + eyeZ;
      const ahead = sinYaw * dx + cosYaw * dz;
      const depth = Math.max(1.1, cosPitch * ahead + sinPitch * dy);
      return [
        width * 0.5 + ((cosYaw * dx - sinYaw * dz) * lens) / depth,
        height * 0.5 + ((sinPitch * ahead - cosPitch * dy) * lens) / depth,
      ];
    };
  }
  return { camera, hull, update, localPoint, localScale, courseProjector };
}
