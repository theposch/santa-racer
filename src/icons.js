const paths = {
  flag: '<path d="M4 21V4m0 0c5-4 11 4 16 0v10c-5 4-11-4-16 0"/><path d="M8 5v4h4V6m0 4v4h4v-3m0-5v4h4"/>',
  tools:
    '<path d="m4 20 8-8m3-3a5 5 0 0 0 6-6l-4 4-3-3 4-3a6 6 0 0 0-7 7L2 17a2 2 0 0 0 4 4l7-8"/>',
  trophy:
    '<path d="M7 3h10v6a5 5 0 0 1-10 0zm0 2H3v2a5 5 0 0 0 5 5m9-7h4v2a5 5 0 0 1-5 5m-4 3v5m-5 1h10"/>',
  candy:
    '<path d="m5 21 9-15a2 2 0 0 1 3 2l-1 2 3 2 1-2a6 6 0 0 0-10-6L2 19zm3-11 3 2m-6 2 3 2m8-13 1 3"/>',
  settings:
    '<path d="m10 3 .5-1h3l.5 2 2 .9 2-.5 1.5 2.5-1 2 .5 2.1 1.8 1v3l-2 1-1.1 2 0 2-2.7 1-1.5-1.1-2 .1-1.6 1-2.5-1.3-.2-2-1.6-1.5-2-.2-1-2.8 1.5-1.5v-2l-1-1.7 1.4-2.4 2 .1 1.8-1.4z"/><circle cx="11.8" cy="11.7" r="3.1"/>',
  play: '<path fill="currentColor" stroke="none" d="M6 3.5v17l14-8.5z"/>',
  map: '<path d="m2 6 6-3 8 3 6-3v15l-6 3-8-3-6 3zm6-3v15m8-12v15"/>',
  clock:
    '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2m-6-14h6m-3 0v3m6 2 2-2"/>',
  gift: '<path d="M3 8h18v4H3zm2 4v9h14v-9M12 8v13"/><path d="M12 8C6 8 4 6 6 3c2-2 5 1 6 5zm0 0c6 0 8-2 6-5-2-2-5 1-6 5z"/>',
  route:
    '<circle cx="5" cy="18" r="2"/><circle cx="19" cy="6" r="2"/><path d="M7 18h8c5 0 5-6 0-6H9c-5 0-5-6 0-6h8"/>',
  arrow: '<path d="m8 5 7 7-7 7"/>',
  close: '<path d="m5 5 14 14M19 5 5 19"/>',
  gamepad:
    '<path d="M7 7h10c3 0 4 3 5 9 .4 4-3 5-5 2l-2-2H9l-2 2c-2 3-5 2-5-2 1-6 2-9 5-9z"/><path d="M5 11h5m-2.5-2.5v5M15 11h.1m3 2h.1"/>',
  mountain: '<path d="m2 19 8-13 5 8 2-4 5 9z"/>',
  pin: '<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 14 0z"/><circle cx="12" cy="10" r="2"/>',
  audio:
    '<path d="M3 9h4l5-4v14l-5-4H3zm13 0a5 5 0 0 1 0 6m3-9a9 9 0 0 1 0 12"/>',
};
export const icon = (key, size = 20) =>
  '<svg aria-hidden="true" width="' +
  size +
  '" height="' +
  size +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' +
  paths[key] +
  '</svg>';
export const brandMark =
  '<svg viewBox="0 0 60 43" aria-hidden="true"><g fill="currentColor"><path d="M1 32 19 11h9L10 32zM16 32 34 11h10L26 32zM33 32l18-21h9L42 32z"/></g></svg>';
