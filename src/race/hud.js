import {STAGE} from '../domain/stage.js';
const paths = {
  straight: '<path d="M12 21V4m-6 6 6-6 6 6"/>',
  right: '<path d="M5 21v-8a5 5 0 0 1 5-5h10m-6-6 6 6-6 6"/>',
  bends: '<path d="M5 21v-3c0-5 13-4 13-9 0-3-4-5-7-5H7m4-3L7 4l4 4"/>',
  climb: '<path d="m4 18 7-7 3 2 7-8m-7 0h7v7"/>',
  descend: '<path d="m4 6 7 7 3-2 7 8m-7 0h7v-7"/>',
  pause: '<path d="M8 5v14M16 5v14" stroke-width="3"/>',
  play: '<path d="m8 5 11 7-11 7z" fill="currentColor"/>',
  camera: '<rect x="3" y="7" width="18" height="13" rx="3"/><path d="m7 7 2-3h6l2 3"/><circle cx="12" cy="13" r="3"/>',
  gift: '<path d="M4 11h16v9H4zM3 7h18v4H3zM12 7v13"/><path d="M12 7C5 8 5 2 8 3c2 0 4 4 4 4Zm0 0s2-4 4-4c3-1 3 5-4 4Z"/>',
  bolt: '<path d="m14 2-10 12h7l-1 8L21 9h-8z" fill="currentColor" stroke="none"/>',
  brake: '<path d="m5 16 7-8 7 8M5 20l7-8 7 8" />',
  clock: '<circle cx="12" cy="13" r="8"/><path d="M12 8v5l3 2M9 2h6M12 2v3"/>',
  flag: '<path d="M5 21V4c5-3 9 3 14 0v10c-5 3-9-3-14 0"/>',
  audio: '<path d="M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>'
};
export function icon(key) {
  return '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+paths[key]+'</svg>';
}
export function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '—';
  const centiseconds = Math.floor(Math.max(0,seconds) * 100 + 0.00001);
  return Math.floor(centiseconds / 6000) + ':' + String(Math.floor(centiseconds / 100) % 60).padStart(2,'0') + '.' + String(centiseconds % 100).padStart(2,'0');
}
export function raceMarkup() {
  return `<section class="cr-race" aria-label="London rally stage">
    <canvas class="cr-flight" aria-label="London sleigh rally in progress"></canvas>
    <div class="cr-hud">
      <div class="cr-top">
        <div class="cr-clock"><span class="cr-cap"><i></i>STAGE TIME</span><strong data-time>0:00.00</strong><small data-target-time></small></div>
        <div class="cr-course"><div><span>BATTERSEA</span><span>CANARY WHARF</span></div><div class="cr-track"><i data-progress></i></div></div>
        <div class="cr-tools">
          <button type="button" data-action="camera" aria-label="Switch camera" title="Switch camera (C)">${icon('camera')}</button>
          <button type="button" data-action="pause" aria-label="Pause stage" title="Pause (P)">${icon('pause')}</button>
        </div>
      </div>
      <div class="cr-note"><i data-nav-icon>${icon('straight')}</i><div><span class="cr-cap">PACE NOTE</span><b data-nav>Follow the river</b></div></div>
      <div class="cr-dropstate">${icon('gift')}<span data-delivered>0 / 5</span></div>
      <div data-flash class="cr-flash" aria-live="polite"></div>
      <div class="cr-drop-hint" data-drop-hint hidden></div>
      <div data-count class="cr-count"><span>${STAGE.name.toUpperCase()}</span><strong>3</strong></div>
      <div class="cr-lower">
        <div class="cr-stick" data-stick role="group" aria-label="Steer and change altitude"><i></i><span></span></div>
        <div class="cr-speed"><div><b data-speed>000</b><small>KM/H</small></div><div class="cr-energy"><i data-charge></i></div><span data-boost-label>BOOST</span></div>
        <div class="cr-act">
          <button type="button" data-hold="brake" class="cr-brake" aria-label="Air brake">${icon('brake')}<small>BRAKE</small></button>
          <button type="button" data-hold="drop" class="cr-parcel" aria-label="Drop present">${icon('gift')}<small>DROP</small></button>
          <button type="button" data-hold="boost" class="cr-boost" aria-label="Activate boost">${icon('bolt')}<small>BOOST</small></button>
        </div>
      </div>
      <div class="cr-keys">WASD / ↑↓←→ <b>Fly</b><i>·</i> Shift <b>Boost</b><i>·</i> Space <b>Brake</b><i>·</i> E <b>Drop</b></div>
    </div>
    <div class="cr-overlay" data-overlay hidden></div>
  </section>`;
}
export function deliveryCue(aim, lateral, altitude = aim?.target.altitude) {
  if (!aim || aim.meters >= 400 || aim.meters <= 0) return '';
  if (aim.ready) return '✦  DROP PRESENT';
  const correction = aim.correction ?? (aim.target.lateral - lateral);
  const action = aim.aligned ? 'HOLD LINE' : correction < 0 ? '←  FLY LEFT' : 'FLY RIGHT  →';
  const vertical = aim.target.altitude - altitude;
  const pitch = Math.abs(vertical) > 0.15 ? vertical > 0 ? ' ↑ CLIMB' : ' ↓ DESCEND' : '';
  return action + pitch + '  ·  ' + Math.round(aim.meters) + ' M';
}
export function boostMeterLabel(state) {
  const hit = state.lastPrecisionGate;
  if (hit && state.elapsed - hit.time <= 1.35) {
    const charge = Math.round(hit.charge);
    return charge ? 'CLEAN LINE  +' + charge + '%' : 'CLEAN LINE';
  }
  return state.boosting ? 'BOOST ACTIVE' : 'BOOST';
}
export function createHud(root) {
  const pick = name => root.querySelector('[data-'+name+']');
  const time = pick('time'), speed = pick('speed'), progress = pick('progress');
  const targetTime = pick('target-time'), boostLabel = pick('boost-label');
  const charge = pick('charge'), nav = pick('nav'), navIcon = pick('nav-icon'), deliveries = pick('delivered');
  const callIcons = ['straight','right','climb','bends','straight','descend'];
  const paceIcon = new Map(STAGE.sections.map((section, i) => [section.call,callIcons[i]]));
  const drop = pick('drop-hint'), flashEl = pick('flash'), count = pick('count');
  let lastNav = '', messageExpires = 0;
  function flash(text, elapsed) {
    flashEl.textContent = text;
    flashEl.classList.add('cr-visible');
    messageExpires = elapsed + 3.0;
  }
  return {
    flash,
    countdown(n) {
      count.hidden = n < 0;
      if (!count.hidden) count.querySelector('strong').textContent = n === 0 ? 'GO' : String(n);
    },
    frame(state) {
      if (!targetTime.textContent) {
        targetTime.textContent = state.referenceTime ? 'BEST  ' + formatTime(state.referenceTime) : 'SILVER  ' + formatTime(STAGE.medals.silver);
      }
      time.textContent = formatTime(state.elapsed);
      const kph = String(Math.round(state.speed)).padStart(3,'0');
      if (speed.textContent !== kph) speed.textContent = kph;
      progress.style.width = (state.progress * 100).toFixed(2)+'%';
      charge.style.width = state.boost+'%';
      const label = boostMeterLabel(state);
      if (boostLabel.textContent !== label) boostLabel.textContent = label;
      charge.classList.toggle('cr-discharging', state.boosting);
      if (lastNav !== state.nav) {
        nav.textContent = state.nav;
        navIcon.innerHTML = icon(paceIcon.get(state.nav) || 'straight');
        lastNav = state.nav;
      }
      const total = state.delivered+' / '+state.targets.length;
      if (deliveries.textContent !== total) deliveries.textContent = total;
      const aim = state.aim;
      const cue = deliveryCue(aim, state.lateral, state.altitude);
      drop.hidden = !cue;
      if (cue) {
        drop.textContent = cue;
        drop.classList.toggle('is-aligned', aim.ready);
      }
      if (state.elapsed > messageExpires) flashEl.classList.remove('cr-visible');
    }
  };
}
export function pausePanel(camera, sound, motion) {
  return `<section class="cr-panel" role="dialog" aria-modal="true" aria-labelledby="race-menu-title">
    <span class="cr-cap"><i></i>${STAGE.name.toUpperCase()}</span>
    <h2 id="race-menu-title">Stage paused.</h2>
    <div class="cr-options">
      <button data-menu="camera"><span>Camera</span><b>${camera === 'cockpit' ? 'Cockpit' : 'Chase'} ↔</b></button>
      <button data-menu="sound"><span>Stage audio</span><b>${sound ? 'On' : 'Off'} ↔</b></button>
      <button data-menu="motion"><span>Camera motion</span><b>${motion ? 'Full' : 'Reduced'} ↔</b></button>
    </div>
    <button class="cr-mainbutton" data-menu="resume">${icon('play')} Resume stage</button>
    <div class="cr-subactions"><button data-menu="restart">Restart stage</button><button data-menu="garage">Return to workshop</button></div>
  </section>`;
}
export function resultsPanel(summary, previousBest) {
  const pb = !previousBest || summary.time < previousBest;
  const splitRows = summary.splits.map(s => '<div><span>'+s.name+'</span><b>'+formatTime(s.time)+'</b></div>').join('');
  return `<section class="cr-panel cr-result" role="dialog" aria-modal="true" aria-labelledby="race-result-title">
   <span class="cr-cap"><i></i>STAGE COMPLETE</span><h2 id="race-result-title">London results.</h2>
   <div class="cr-result-time"><strong>${formatTime(summary.time)}</strong><b>${(summary.medal || 'FINISH').toUpperCase()}${pb ? ' · PERSONAL BEST' : ''}</b></div>
   <div class="cr-res-columns"><div class="cr-numbers"><span class="cr-cap">SPLIT TIMES</span>${splitRows}</div>
   <div class="cr-numbers"><span class="cr-cap">CANDY CANES</span><div><span>Finish</span><b>+${summary.baseReward}</b></div><div><span>Gifts · ${summary.delivered}/5</span><b>+${summary.deliveryReward}</b></div><div><span>${summary.medal || 'Stage'} bonus</span><b>+${summary.medalReward}</b></div><div class="cr-total"><span>Total</span><b>+${summary.reward}</b></div></div></div>
   <button class="cr-mainbutton" data-menu="garage">Back to workshop ${icon('arrow')}</button><button class="cr-repeat" data-menu="restart">Run again</button>
  </section>`;
}
