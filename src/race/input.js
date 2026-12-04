const directions = {
  KeyA: ['steer', -1],
  ArrowLeft: ['steer', -1],
  KeyD: ['steer', 1],
  ArrowRight: ['steer', 1],
  KeyW: ['pitch', 1],
  ArrowUp: ['pitch', 1],
  KeyS: ['pitch', -1],
  ArrowDown: ['pitch', -1],
};
const buttons = {
  ShiftLeft: 'boost',
  ShiftRight: 'boost',
  Space: 'brake',
  KeyB: 'brake',
  KeyE: 'drop',
  KeyX: 'drop',
};
const keys = new Set([...Object.keys(directions), ...Object.keys(buttons), 'KeyC', 'Escape', 'KeyP']);

// Preserve the full lateral range while the thumb also commands climb or dive.
function axisAt(offset, travel) {
  const deadzone = 2.5;
  const amount = Math.min(1, Math.max(0, (Math.abs(offset) - deadzone) / (travel - deadzone)));
  return amount === 0 ? 0 : Math.sign(offset) * amount;
}

export function createInputs(root, { enabled, pause, changeCamera, wakeAudio }) {
  const events = new AbortController();
  const listener = { signal: events.signal };
  const pad = root.querySelector('[data-stick]');
  const actionButtons = Array.from(root.querySelectorAll('[data-hold]'));
  const heldDirections = new Set();
  const heldActions = new Map();
  const pendingActions = new Map();
  const keyboardPulse = { steer: 0, pitch: 0 };
  const stickPulse = { steer: 0, pitch: 0 };
  const stick = { steer: 0, pitch: 0 };
  let stickPointer = null,
    padBox;

  function keyboardAxis(axis) {
    let value = 0;
    for (const key of heldDirections) if (directions[key][0] === axis) value = directions[key][1];
    return value;
  }

  function updateButton(action) {
    const held = Array.from(heldActions.values()).includes(action);
    actionButtons.find((el) => el.dataset.hold === action)?.classList.toggle('is-held', held);
  }
  function startAction(source, action) {
    pendingActions.set(source, action);
    if (action !== 'drop') heldActions.set(source, action);
    updateButton(action);
  }
  function endAction(source, action, canceled = false) {
    heldActions.delete(source);
    if (canceled) pendingActions.delete(source);
    updateButton(action);
  }

  function keydown(e) {
    if (!keys.has(e.code)) return;
    if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault();
      if (!e.repeat) pause();
      return;
    }
    if (!enabled()) return;
    e.preventDefault();
    if (e.repeat) return;
    wakeAudio();
    if (directions[e.code]) {
      heldDirections.add(e.code);
      const [axis, value] = directions[e.code];
      keyboardPulse[axis] = value;
    } else if (buttons[e.code]) startAction(e.code, buttons[e.code]);
    else if (e.code === 'KeyC') changeCamera();
  }
  function keyup(e) {
    if (heldDirections.delete(e.code)) {
      const axis = directions[e.code][0];
      const remaining = keyboardAxis(axis);
      if (remaining) keyboardPulse[axis] = remaining;
    }
    if (buttons[e.code]) endAction(e.code, buttons[e.code]);
  }
  window.addEventListener('keydown', keydown, listener);
  window.addEventListener('keyup', keyup, listener);

  function setThumb(x, y) {
    pad.style.setProperty('--thumb-x', x + 'px');
    pad.style.setProperty('--thumb-y', y + 'px');
  }
  function moveStick(e) {
    if (e.pointerId !== stickPointer) return;
    const dx = e.clientX - padBox.left - padBox.width / 2;
    const dy = padBox.top + padBox.height / 2 - e.clientY;
    const travel = Math.min(28, padBox.width * 0.28);
    stick.steer = stickPulse.steer = axisAt(dx, travel);
    stick.pitch = stickPulse.pitch = axisAt(dy, travel);
    const thumbRadius = padBox.width * 0.29;
    const scale = Math.min(1, thumbRadius / Math.max(1, Math.hypot(dx, dy)));
    setThumb(dx * scale, -dy * scale);
  }
  function releaseStick(e, canceled = false) {
    if (e.pointerId !== stickPointer) return;
    stickPointer = null;
    stick.steer = stick.pitch = 0;
    if (canceled) stickPulse.steer = stickPulse.pitch = 0;
    pad.classList.remove('is-held');
    setThumb(0, 0);
  }
  pad.addEventListener(
    'pointerdown',
    (e) => {
      if (!enabled() || stickPointer !== null) return;
      e.preventDefault();
      wakeAudio();
      stickPointer = e.pointerId;
      padBox = pad.getBoundingClientRect();
      pad.classList.add('is-held');
      pad.setPointerCapture(e.pointerId);
      moveStick(e);
    },
    listener,
  );
  // Raw updates can arrive ahead of the browser's frame-aligned pointermove events.
  pad.addEventListener('pointerrawupdate', moveStick, listener);
  pad.addEventListener('pointermove', moveStick, listener);
  pad.addEventListener('pointerup', (e) => releaseStick(e), listener);
  pad.addEventListener('pointercancel', (e) => releaseStick(e, true), listener);
  pad.addEventListener('lostpointercapture', (e) => releaseStick(e, true), listener);

  for (const button of actionButtons) {
    const action = button.dataset.hold;
    const owners = new Set();
    function release(e, canceled = false) {
      if (!owners.delete(e.pointerId)) return;
      endAction(e.pointerId, action, canceled);
    }
    button.addEventListener(
      'pointerdown',
      (e) => {
        if (!enabled()) return;
        e.preventDefault();
        wakeAudio();
        owners.add(e.pointerId);
        button.setPointerCapture(e.pointerId);
        startAction(e.pointerId, action);
      },
      listener,
    );
    button.addEventListener('pointerup', (e) => release(e), listener);
    button.addEventListener('pointercancel', (e) => release(e, true), listener);
    button.addEventListener('lostpointercapture', (e) => release(e, true), listener);
    button.addEventListener(
      'click',
      (e) => {
        if (e.detail !== 0 || !enabled()) return;
        const source = 'accessible-' + action;
        if (heldActions.has(source)) endAction(source, action, true);
        else startAction(source, action);
      },
      listener,
    );
  }

  function acknowledge() {
    keyboardPulse.steer = keyboardPulse.pitch = stickPulse.steer = stickPulse.pitch = 0;
    pendingActions.clear();
  }
  function reset() {
    heldDirections.clear();
    heldActions.clear();
    acknowledge();
    if (stickPointer !== null) releaseStick({ pointerId: stickPointer }, true);
    for (const button of actionButtons) button.classList.remove('is-held');
  }
  window.addEventListener('blur', reset, listener);
  return {
    read() {
      const active = new Set([...heldActions.values(), ...pendingActions.values()]);
      return {
        steer: keyboardAxis('steer') || keyboardPulse.steer || stick.steer || stickPulse.steer,
        pitch: keyboardAxis('pitch') || keyboardPulse.pitch || stick.pitch || stickPulse.pitch,
        boost: active.has('boost'),
        brake: active.has('brake'),
        drop: active.has('drop'),
      };
    },
    acknowledge,
    reset,
    dispose() {
      reset();
      events.abort();
    },
  };
}
