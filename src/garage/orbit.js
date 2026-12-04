import * as T from '/santa-racer/vendor/three.module.js';

const clamp = T.MathUtils.clamp;
export function workshopOrbit(canvas, onChange = () => {}) {
  let yaw = 1.09,
    pitch = 0.16,
    magnification = 1,
    velocity = 0;
  const contacts = new Map();
  function span() {
    const [a, b] = contacts.values();
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }
  function nudgeZoom(factor) {
    magnification = clamp(magnification * factor, 0.73, 2.35);
    onChange();
  }
  function down(e) {
    contacts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    canvas.setPointerCapture(e.pointerId);
    velocity = 0;
    canvas.classList.add('gr-grabbing');
  }
  function move(e) {
    const previous = contacts.get(e.pointerId);
    if (!previous) return;
    const before = span();
    contacts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (contacts.size > 1) {
      const after = span();
      if (before > 4 && after > 4) nudgeZoom(after / before);
      return;
    }
    const dx = e.clientX - previous.x,
      dy = e.clientY - previous.y;
    yaw -= dx * 0.0075;
    pitch = clamp(pitch + dy * 0.0036, -0.12, 0.81);
    velocity = clamp(-dx * 0.04, -0.9, 0.9);
    onChange();
  }
  function up(e) {
    contacts.delete(e.pointerId);
    if (!contacts.size) canvas.classList.remove('gr-grabbing');
  }
  function wheel(e) {
    e.preventDefault();
    nudgeZoom(Math.exp(-clamp(e.deltaY, -200, 200) * 0.002));
  }
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', wheel, { passive: false });
  function apply(camera, w, h, dt = 0) {
    if (!contacts.size && dt > 0) {
      yaw += velocity * dt;
      velocity *= Math.exp(-dt * 5);
      if (Math.abs(velocity) < 0.0001) velocity = 0;
    }
    const aspect = w / h,
      coverage = aspect > 0.95 ? 0.56 : 0.9,
      wanted = Math.max(4.1, 3.3 / (coverage * aspect * 0.554)) / magnification;
    const radius = clamp(wanted, 2.08, 6.05);
    // Widen the lens on portrait viewports before an orbit could exit the workshop walls.
    const fov = (2 * Math.atan((Math.tan(T.MathUtils.degToRad(15.5)) * wanted) / radius) * 180) / Math.PI;
    if (
      camera.aspect !== aspect ||
      Math.abs(camera.fov - fov) > 0.001 ||
      camera.userData.viewW !== w ||
      camera.userData.viewH !== h
    ) {
      camera.aspect = aspect;
      camera.fov = fov;
      camera.setViewOffset(w, h, -w * 0.06, h * 0.055, w, h);
      camera.userData.viewW = w;
      camera.userData.viewH = h;
      camera.updateProjectionMatrix();
    }
    camera.position.set(
      Math.sin(yaw) * radius * Math.cos(pitch),
      Math.max(0.075, 0.685 + Math.sin(pitch) * radius),
      Math.cos(yaw) * radius * Math.cos(pitch),
    );
    camera.lookAt(0, 0.69, 0);
    camera.updateMatrixWorld();
  }
  return {
    apply,
    zoom(direction) {
      nudgeZoom(1.24 ** direction);
    },
    rotate(direction) {
      yaw += direction * 0.52;
      onChange();
    },
    dispose() {
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      canvas.removeEventListener('wheel', wheel);
    },
  };
}
