import { icon, brandMark } from './icons.js';
export function formatTime(time) {
  if (!Number.isFinite(time) || time <= 0) return '—:—.––';
  return (
    Math.floor(time / 60) +
    ':' +
    String(Math.floor(time) % 60).padStart(2, '0') +
    '.' +
    String(Math.floor((time % 1) * 100)).padStart(2, '0')
  );
}
export const flag =
  '<span class="uk-flag" role="img" aria-label="United Kingdom"></span>';
export const stageTitle = 'London Midnight Run';
export function header(profile, page) {
  const tabs = [
    ['home', 'flag', 'Rally hub'],
    ['garage', 'tools', 'Workshop'],
    ['records', 'clock', 'Records'],
  ];
  return (
    '<header class="topbar"><button class="wordmark" data-action="home" aria-label="Christmas Rush home">' +
    brandMark +
    '<span>CHRISTMAS <b>RUSH</b></span></button><nav aria-label="Main menu">' +
    tabs
      .map(
        ([id, key, name]) =>
          '<button class="nav-tab ' +
          (page === id ? 'selected' : '') +
          '" data-action="' +
          id +
          '" ' +
          (page === id ? 'aria-current="page"' : '') +
          '>' +
          icon(key, 17) +
          name +
          '</button>',
      )
      .join('') +
    '</nav><div class="wallet" title="Candy canes">' +
    icon('candy', 19) +
    '<strong data-canes>' +
    profile.candies +
    '</strong><span>CANES</span></div><button class="icon-btn settings" data-action="settings" aria-label="Settings">' +
    icon('settings', 20) +
    '</button></header>'
  );
}
export function routeMap() {
  return (
    '<svg class="route-map" viewBox="0 0 350 100" preserveAspectRatio="none" aria-hidden="true"><defs><pattern id="grid" width="23" height="17" patternTransform="rotate(-17)" patternUnits="userSpaceOnUse"><path d="M0 0h23v17H0z M7 0v17m0-9h16" fill="none" stroke="#39434c" stroke-width=".8"/></pattern></defs><rect width="350" height="100" fill="#171d21"/><rect width="350" height="100" fill="url(#grid)"/><path d="M-12 80Q26 76 56 57t48-6q28 10 40-10t30-13q23 5 30 27t40 2q30-25 56-10t65-20" fill="none" stroke="#253c4c" stroke-width="13"/><path d="M12 74 41 63 59 52 80 48 103 55 127 46 149 23 173 22 190 35 202 54 220 61 244 50 267 34 291 37 313 48 333 33" fill="none" stroke="#ffbc43" stroke-width="2.8" stroke-linejoin="round"/>' +
    [
      [12, 74],
      [80, 48],
      [149, 23],
      [220, 61],
      [333, 33],
    ]
      .map(
        ([x, y]) =>
          '<circle cx="' +
          x +
          '" cy="' +
          y +
          '" r="3.3" fill="#15171b" stroke="#ffca68" stroke-width="2"/>',
      )
      .join('') +
    '</svg>'
  );
}
function meta(i, label, value) {
  return (
    '<div class="hero-stat">' +
    icon(i, 21) +
    '<div><span>' +
    label +
    '</span><strong>' +
    value +
    '</strong></div></div>'
  );
}
export function hub(profile, distance) {
  return (
    '<main class="hub"><section class="hero"><div class="hero-shade"></div><div class="hero-content"><div class="hero-kicker"><span class="stage-badge">' +
    icon('flag', 14) +
    ' STAGE 01</span><span class="kicker-rule"></span>SOLO TIME TRIAL</div><h1>LONDON<br><em>MIDNIGHT RUN</em></h1><p class="hero-copy">Race the clock over London. Drop presents, earn candy canes, and build your ultimate sleigh.</p><div class="hero-stats">' +
    meta('route', 'DISTANCE', distance + ' KM') +
    meta('clock', 'DURATION', '3–4 MIN') +
    meta('gift', 'DELIVERIES', '5 DROPS') +
    '</div><div class="hero-actions"><button class="primary-button" data-action="race">' +
    icon('play', 19) +
    'START STAGE</button><button class="brief-button" data-action="brief">' +
    icon('map', 19) +
    'Stage briefing</button></div></div><div class="hero-location">' +
    flag +
    ' LONDON, UK</div></section><section class="desk"><div class="desk-heading"><h2>RALLY DASHBOARD</h2><span class="desk-line"></span><button data-action="controls">' +
    icon('gamepad', 18) +
    ' Controls</button></div><div class="desk-grid"><button class="desk-card garage-card" data-action="garage"><div class="card-art garage-art"></div><div class="card-tint"></div><div class="card-info"><span class="eyebrow">' +
    icon('tools', 14) +
    ' WORKSHOP</span><strong>Alpine S-01</strong><small>Customize your sleigh</small></div><i>' +
    icon('arrow', 15) +
    '</i></button><button class="desk-card route-card" data-action="brief"><div class="card-art map-art">' +
    routeMap() +
    '</div><div class="card-tint"></div><div class="card-info"><span class="eyebrow">' +
    icon('map', 15) +
    ' ROUTE INTEL</span><strong>London stage</strong><small>Battersea to Canary Wharf</small></div><i>' +
    icon('arrow', 15) +
    '</i></button><button class="desk-card record-card" data-action="records"><div class="card-art record-art"></div><div class="card-tint"></div><div class="card-info"><span class="eyebrow">' +
    icon('trophy', 15) +
    ' PERSONAL BEST</span><strong>' +
    formatTime(profile.bestTime) +
    '</strong><small>' +
    (profile.bestTime
      ? 'View your stage records'
      : 'Set your first stage time') +
    '</small></div><i>' +
    icon('arrow', 15) +
    '</i></button></div></section></main>'
  );
}
