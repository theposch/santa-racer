const controls = new Set([
  'KeyA', 'KeyD', 'KeyW', 'KeyS', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
  'ShiftLeft', 'ShiftRight', 'Space', 'KeyB', 'KeyX', 'KeyE', 'KeyC', 'Escape', 'KeyP'
]);

export function createInputs(root, { enabled, pause, changeCamera, wakeAudio }) {
  const keys = new Set();
  const pressed = new Set();
  const events = new AbortController();
  const listener = { signal: events.signal };
  const pad = root.querySelector('[data-stick]');
  const axes = { x: 0, y: 0 };
  let stickPointer = null;
  let queuedDrop = false;

  function resetPad() {
    stickPointer = null;
    axes.x = 0;
    axes.y = 0;
    pad.style.setProperty('--thumb-x', '0px');
    pad.style.setProperty('--thumb-y', '0px');
  }
  function reset() {
    keys.clear();
    pressed.clear();
    queuedDrop = false;
    resetPad();
    root.querySelectorAll('.is-held').forEach(el => el.classList.remove('is-held'));
  }
  function keydown(e) {
    if (!controls.has(e.code)) return;
    if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault();
      if (!e.repeat) pause();
      return;
    }
    if (!enabled()) return;
    e.preventDefault();
    if (e.repeat) return;
    wakeAudio();
    keys.add(e.code);
    if (e.code === 'KeyC') changeCamera();
    if (e.code === 'KeyE' || e.code === 'KeyX') queuedDrop = true;
  }
  window.addEventListener('keydown', keydown, listener);
  window.addEventListener('keyup', e => keys.delete(e.code), listener);
  window.addEventListener('blur', reset, listener);

  function moveStick(e) {
    if (e.pointerId !== stickPointer) return;
    const r = pad.getBoundingClientRect();
    const x = (e.clientX - r.left - r.width / 2) / (r.width * 0.34);
    const y = (r.top + r.height / 2 - e.clientY) / (r.height * 0.34);
    const scale = 1 / Math.max(1, Math.hypot(x, y));
    axes.x = x * scale;
    axes.y = y * scale;
    pad.style.setProperty('--thumb-x', axes.x * r.width * 0.29 + 'px');
    pad.style.setProperty('--thumb-y', -axes.y * r.width * 0.29 + 'px');
  }
  pad.addEventListener('pointerdown', e => {
    if (!enabled() || stickPointer !== null) return;
    e.preventDefault();
    wakeAudio();
    stickPointer = e.pointerId;
    pad.setPointerCapture(e.pointerId);
    moveStick(e);
  }, listener);
  pad.addEventListener('pointermove', moveStick, listener);
  pad.addEventListener('lostpointercapture', e => {
    if (e.pointerId === stickPointer) resetPad();
  }, listener);

  root.querySelectorAll('[data-hold]').forEach(button => {
    const action = button.dataset.hold;
    button.addEventListener('pointerdown', e => {
      if (!enabled()) return;
      e.preventDefault();
      wakeAudio();
      button.setPointerCapture(e.pointerId);
      pressed.add(action);
      button.classList.add('is-held');
      if (action === 'drop') queuedDrop = true;
    }, listener);
    button.addEventListener('lostpointercapture', () => {
      pressed.delete(action);
      button.classList.remove('is-held');
    }, listener);
    // Assistive technology can activate these controls via a synthesized click.
    button.addEventListener('click', e => {
      if (e.detail !== 0 || !enabled()) return;
      if (action === 'drop') queuedDrop = true;
      else if (pressed.has(action)) pressed.delete(action);
      else pressed.add(action);
    }, listener);
  });

  const down = (...names) => names.some(k => keys.has(k));
  return {
    read() {
      const drop = queuedDrop;
      queuedDrop = false;
      const keyboardX = Number(down('KeyD', 'ArrowRight')) - Number(down('KeyA', 'ArrowLeft'));
      const keyboardY = Number(down('KeyW', 'ArrowUp')) - Number(down('KeyS', 'ArrowDown'));
      return {
        steer: keyboardX || axes.x, pitch: keyboardY || axes.y,
        brake: down('Space', 'KeyB') || pressed.has('brake'),
        boost: down('ShiftLeft', 'ShiftRight') || pressed.has('boost'), drop
      };
    },
    reset,
    dispose() { reset(); events.abort(); }
  };
}
