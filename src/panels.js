import { icon } from './icons.js';
import { formatTime, routeMap } from './hub.js';
import { STAGE, getBuildRecord } from './domain/index.js';
const medalRows = () =>
  Object.entries(STAGE.medals)
    .map(
      ([medal, t]) =>
        '<li><span class="medal ' +
        medal +
        '"></span><span>' +
        medal[0].toUpperCase() +
        medal.slice(1) +
        '</span><b>' +
        formatTime(t) +
        '</b></li>',
    )
    .join('');
export function records(profile) {
  const summary = profile.lastResult;
  const fitted = getBuildRecord(profile);
  return (
    '<main class="record-page"><div class="record-intro"><span class="eyebrow">' +
    icon('trophy', 16) +
    ' STAGE RECORDS</span><h1>PERSONAL BESTS</h1><p>London Midnight Run · Solo time trial</p></div><div class="record-grid"><section class="record-block"><h2>CAREER BEST</h2><strong class="big-time">' +
    formatTime(profile.bestTime) +
    '</strong><ul class="split-list"><li><span>Stock sleigh</span><b>' +
    formatTime(profile.stockBestTime) +
    '</b></li><li><span>Equipped build</span><b>' +
    formatTime(fitted?.time) +
    '</b></li></ul><p>' +
    (profile.runs
      ? profile.runs + ' completed stage' + (profile.runs === 1 ? '' : 's')
      : 'Complete the stage to set your first time.') +
    '</p><button class="primary-button" data-action="race">' +
    icon('play', 16) +
    'START STAGE</button></section><section class="record-block"><h2>MEDAL TARGETS</h2><ul class="split-list">' +
    medalRows() +
    '</ul></section><section class="record-block"><h2>BEST RUN SPLITS</h2><ul class="split-list">' +
    STAGE.splits
      .map(
        (s, i) =>
          '<li><span>' +
          s.name +
          '</span><b>' +
          formatTime(profile.bestSplits[i]?.time ?? profile.bestSplits[i]) +
          '</b></li>',
      )
      .join('') +
    '</ul></section></div>' +
    (summary
      ? '<p class="last-run">Last finish · ' +
        formatTime(summary.time) +
        ' · ' +
        summary.delivered +
        '/5 deliveries · +' +
        summary.reward +
        ' candy canes</p>'
      : '') +
    '</main>'
  );
}
function controlRow(name, value) {
  return '<li><span>' + name + '</span><b>' + value + '</b></li>';
}
function switchRow(id, title, checked, help) {
  return (
    '<label class="switch-row"><span><b>' +
    title +
    '</b><small>' +
    help +
    '</small></span><input type="checkbox" data-setting="' +
    id +
    '" ' +
    (checked ? 'checked' : '') +
    '></label>'
  );
}
export function panel(kind, profile) {
  const close =
    '<button class="icon-btn close-sheet" aria-label="Close dialog" data-action="close">' +
    icon('close', 17) +
    '</button>';
  let body = '';
  if (kind === 'brief')
    body =
      '<span class="eyebrow">' +
      icon('map', 15) +
      ' ROUTE INTEL</span><h2>STAGE BRIEFING</h2><p>Launch over Battersea, follow the Thames east, and cross the finish above Canary Wharf. The clock starts at launch.</p><div class="panel-map">' +
      routeMap() +
      '</div><ul class="split-list">' +
      STAGE.splits
        .map(
          (s) => '<li><span>' + s.name + '</span><b>' + (s.distance / 1000).toFixed(1) + ' KM</b></li>',
        )
        .join('') +
      '<li><span>Canary Wharf finish</span><b>14.0 KM</b></li></ul><p>Thread the amber pylons for a sprint exit or take the wider blue opening. Flying around both just forfeits the reward. Five rooftop deliveries carry a candy-cane bonus.</p><button data-action="race" class="primary-button">' +
      icon('play', 16) +
      'START STAGE</button>';
  if (kind === 'controls')
    body =
      '<span class="eyebrow">' +
      icon('gamepad', 17) +
      ' PILOT CONTROLS</span><h2>FLIGHT CONTROLS</h2><p>You fly the sleigh directly: it answers the instant you steer, and the reindeer lean into the turn ahead of you. Brake for a tighter turn, or hold brake while turning to powerslide and charge nitro. Tuck in behind a rival to slipstream past.</p><h3>TOUCH</h3><ul class="split-list">' +
      controlRow('Guide the team · climb/dive', 'Drag the left pad') +
      controlRow('Boost, brake, and deliver', 'Right thumb buttons') +
      controlRow('Change view', 'Camera button') +
      '</ul><h3>KEYBOARD</h3><ul class="split-list">' +
      controlRow('Steer and change altitude', 'W A S D / Arrows') +
      controlRow('Nitro', 'Shift') +
      controlRow('Air brake', 'Space') +
      controlRow('Powerslide (charges nitro)', 'Space + turn') +
      controlRow('Drop present', 'E') +
      controlRow('Switch camera', 'C') +
      controlRow('Pause', 'Esc') +
      '</ul>';
  if (kind === 'settings')
    body =
      '<span class="eyebrow">' +
      icon('settings', 15) +
      ' PREFERENCES</span><h2>RALLY SETTINGS</h2>' +
      switchRow('sound', 'Race audio', !profile.settings.muted, 'Engine, wind, and stage cues.') +
      switchRow(
        'motion',
        'Reduced camera motion',
        !!profile.settings.reducedMotion,
        'Steadier camera movement during flight.',
      ) +
      '<label class="switch-row"><span><b>Starting view</b><small>Default camera at the start line.</small></span><select data-setting="camera"><option value="chase" ' +
      (profile.settings.camera === 'chase' ? 'selected' : '') +
      '>Chase</option><option value="cockpit" ' +
      (profile.settings.camera === 'cockpit' ? 'selected' : '') +
      '>Cockpit</option></select></label>' +
      '<label class="switch-row"><span><b>Graphics</b><small>Resolution and scene detail for the stage.</small></span><select data-setting="quality"><option value="quality" ' +
      (profile.settings.quality !== 'performance' ? 'selected' : '') +
      '>High detail</option><option value="performance" ' +
      (profile.settings.quality === 'performance' ? 'selected' : '') +
      '>Performance</option></select></label>';
  return '<dialog class="sheet" aria-label="' + kind + '">' + close + body + '</dialog>';
}
