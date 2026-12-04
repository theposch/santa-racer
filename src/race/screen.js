import {createRace, stepRace, finishSummary, settleRace, saveSettings, createRivals, stepRivals, standings} from '../domain/index.js';
import {createFlightRenderer} from '../render/flight.js';
import {FLIGHT_LINES} from '../domain/flight-lines.js';
import {createInputs} from './input.js';
import {makeStageAudio} from './audio.js';
import {raceMarkup, createHud, pausePanel, resultsPanel} from './hud.js';

export function mountRace(container, {profile, settings = {}, onExit, onFinish, onUpdate}) {
  container.innerHTML = raceMarkup();
  const root = container.querySelector('.cr-race');
  const overlay = root.querySelector('[data-overlay]');
  const hudElement = root.querySelector('.cr-hud');
  const race = createRace(profile);
  const rivals = createRivals(race);
  let order = standings(rivals, race), lastDrift = null, drafting = false, wasBoosting = false;
  let camera = settings.camera === 'cockpit' ? 'cockpit' : 'chase';
  let sound = settings.sound ?? !settings.muted, motion = settings.motion ?? !settings.reducedMotion;
  function persistPreference(patch) { saveSettings(patch).then(onUpdate).catch(() => {}); }
  const audio = makeStageAudio(sound);
  const hud = createHud(root,FLIGHT_LINES);
  const events = new AbortController();
  const listener = {signal: events.signal};
  const previousBest = profile?.bestTime ?? null;
  let renderer, raf, disposed = false, paused = false, loading = true;
  let countdown = 3, lastSecond = 4, previousFrame = null, lastTime = -1;
  let delivering = false, finished = false, previousCall = '';
  const input = createInputs(root,{
    enabled: () => !loading && !paused && !finished,
    pause: togglePause, changeCamera: flipCamera, wakeAudio: audio.wake
  });
  audio.wake();
  function flipCamera() {
    camera = camera === 'chase' ? 'cockpit' : 'chase';
    persistPreference({camera});
    if (!paused) hud.flash(camera === 'chase' ? 'CHASE CAMERA' : 'COCKPIT CAMERA',race.elapsed);
  }
  function paintPause() {
    overlay.innerHTML = pausePanel(camera, sound, motion);
    overlay.querySelector('[data-menu="resume"]').focus({preventScroll:true});
  }
  function setPause(value) {
    if (finished || disposed || loading || paused === value) return;
    paused = value;
    hudElement.inert = paused;
    input.reset();
    previousFrame = null;
    audio.pause(paused);
    overlay.hidden = !paused;
    if (paused) paintPause();
    else { overlay.innerHTML = ''; audio.wake(); }
  }
  function togglePause() { setPause(!paused); }
  function leave(reason) {
    if (delivering) return;
    dispose();
    onExit?.(reason);
  }
  function command(e) {
    const btn = e.target.closest('button');
    if (!btn || !root.contains(btn)) return;
    if (btn.dataset.action === 'camera' && !paused && !finished) flipCamera();
    if (btn.dataset.action === 'pause') togglePause();
    switch (btn.dataset.menu) {
      case 'resume': setPause(false); break;
      case 'sound': sound = !sound; audio.setEnabled(sound); persistPreference({muted:!sound}); paintPause(); break;
      case 'motion': motion = !motion; persistPreference({reducedMotion:!motion}); paintPause(); break;
      case 'camera': flipCamera(); paintPause(); break;
      case 'garage': case 'restart': leave(btn.dataset.menu); break;
    }
  }
  root.addEventListener('click', command, listener);
  document.addEventListener('visibilitychange', () => { if(document.hidden) setPause(true); }, listener);
  window.addEventListener('blur', () => setPause(true), listener);

  async function complete() {
    finished = true;
    hudElement.inert = true;
    input.reset();
    order = standings(rivals, race);
    race.finalPosition = order.position;
    race.fieldSize = order.total;
    const summary = finishSummary(race);
    audio.idle();
    overlay.hidden = false;
    overlay.innerHTML = resultsPanel(summary, previousBest);
    overlay.querySelector('[data-menu="garage"]').focus({preventScroll:true});
    audio.note(523,0.14); audio.note(659,0.16,0.14); audio.note(784,0.4,0.28);
    delivering = true;
    let saved;
    try {
      saved = await settleRace(race);
    } catch {
      const note = document.createElement('p');
      note.textContent = 'This browser could not save the run.';
      overlay.querySelector('.cr-result')?.append(note);
    } finally {
      delivering = false;
    }
    if (!disposed && saved) onFinish?.(summary,saved);
  }
  function draw(steer=0,frameMs=0) {
    renderer.render(race, {camera,frameMs,time: Math.max(0, 3-countdown) + race.elapsed,steer,
      quality: settings.quality, motion, reducedMotion: !motion, rivals});
    hud.frame(race, order);
  }
  function frame(ms) {
    if (disposed || finished) return;
    const dt = previousFrame === null ? 0 : Math.max(0,(ms - previousFrame)/1000);
    previousFrame = ms;
    if (!paused) {
      if (countdown > 0) {
        input.acknowledge();
        countdown = Math.max(0, countdown - dt);
        const current = Math.ceil(countdown);
        if (current !== lastSecond) { hud.countdown(current); audio.note(current ? 440 : 880,current ? 0.09 : 0.22); lastSecond = current; }
        draw();
      } else {
        const controls = input.read();
        const splitCount = race.splits.length;
        const lastTargets = race.delivered;
        const previousGate = race.lastPrecisionGate;
        const beforeStep = race.elapsed;
        stepRace(race,controls,dt);
        stepRivals(rivals,race,dt);
        const before = order;
        order = standings(rivals,race);
        if (race.elapsed > 2 && order.position !== before.position) {
          if (order.position < before.position) {
            const passed = order.rows[order.position];
            hud.callout(order.position === 1 ? 'RACE LEADER' : 'OVERTAKE · ' + (passed?.name ?? '').toUpperCase(), 'gold');
            audio.note(880,0.09); audio.note(1320,0.16,0.08);
          } else hud.callout('POSITION LOST', 'red');
        }
        if (race.lastDrift && race.lastDrift !== lastDrift) {
          lastDrift = race.lastDrift;
          hud.callout('DRIFT  +' + Math.round(lastDrift.charge) + '% NITRO', 'cyan');
          audio.note(990,0.1);
        }
        const inWake = (race.draft ?? 0) > 0.35;
        if (inWake && !drafting) hud.callout('SLIPSTREAM', 'cyan');
        drafting = inWake || (drafting && (race.draft ?? 0) > 0.15);
        if (race.boosting && !wasBoosting) hud.callout('NITRO', 'cyan');
        wasBoosting = race.boosting;
        if (race.elapsed !== beforeStep) input.acknowledge();
        if (race.lastPrecisionGate !== previousGate && race.lastPrecisionGate.charge > 0) {
          audio.note(1046, 0.085);
        }
        if (race.elapsed > 0.8) hud.countdown(-1);
        if (race.splits.length > splitCount) {
          const split = race.splits.at(-1);
          const delta = split.delta;
          hud.flash(split.name.toUpperCase()+(Number.isFinite(delta) ? '  '+(delta>0?'+':'')+delta.toFixed(2)+' s' : ''),race.elapsed);
          audio.note(740,0.14);
        }
        if (race.delivered > lastTargets) { hud.flash('PRESENT DELIVERED', race.elapsed); audio.delivered(); }
        else if (race.lastDrop && race.lastDrop.time !== lastTime && !race.lastDrop.hit) hud.flash('DROP MISSED',race.elapsed);
        if (race.lastDrop) lastTime = race.lastDrop.time;
        if (race.nav !== previousCall) { audio.navigator(race.nav); previousCall = race.nav; }
        audio.frame(race);
        draw(controls.steer,dt*1000);
        if (race.finished) { complete(); return; }
      }
    }
    raf = requestAnimationFrame(frame);
  }
  async function launch() {
    try {
      renderer = await createFlightRenderer(root.querySelector('canvas'), {profile,settings});
      if (disposed) {renderer.dispose(); return;}
      loading = false;
      draw();
      if (document.hidden) setPause(true);
      raf = requestAnimationFrame(frame);
    } catch (error) {
      if (disposed) return;
      console.error('Rally renderer could not start', error);
      overlay.hidden = false;
      overlay.innerHTML = '<section class="cr-panel"><h2>Stage unavailable.</h2><p>The flight scene could not start on this device.</p><button class="cr-mainbutton" data-menu="garage">Return to workshop</button></section>';
    }
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(raf);
    events.abort(); input.dispose(); audio.dispose(); renderer?.dispose();
    root.remove();
  }
  launch();
  return dispose;
}
