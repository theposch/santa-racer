import { icon } from '../icons.js';
import { SLOTS, PARTS } from '../domain/catalog.js';

export const garageFrame = () => `
  <main class="garage">
    <div class="gr-view"></div>
    <header class="gr-top">
      <button class="gr-back" data-act="back" aria-label="Back to rally hub">‹</button>
      <div class="gr-title"><small>NORTH POLE</small><h1>WORKSHOP</h1></div>
      <div class="gr-modes" aria-label="Workshop mode"></div>
      <div class="gr-wallet" aria-label="Candy cane balance">${icon('candy', 19)} <b data-wallet></b></div>
      <button class="gr-start" data-act="race">${icon('flag', 17)} START STAGE</button>
    </header>
    <aside class="gr-spec">
      <div class="gr-model"><span class="gr-tag">S1</span><h2>ALPINE S-01</h2></div>
      <div class="gr-stats"></div>
    </aside>
    <div class="gr-orbit"><button data-act="left" aria-label="Rotate sleigh left">‹</button>
      <span>ROTATE</span><button data-act="right" aria-label="Rotate sleigh right">›</button>
      <button class="gr-inspect" data-act="inspect" aria-pressed="false">INSPECT</button>
      <button class="gr-zoom" data-act="zoom-out" aria-label="Zoom out">−</button>
      <button class="gr-zoom" data-act="zoom-in" aria-label="Zoom in">+</button>
    </div>
    <section class="gr-dock" aria-label="Sleigh equipment">
      <div class="gr-selection"><div class="gr-action"></div><div class="gr-msg" role="status"></div></div>
      <div class="gr-items" aria-label="Available equipment"></div>
      <div class="gr-options" aria-label="Equipment category"></div>
    </section>
  </main>`;

export function performanceTray(equipped, owned, selected) {
  return PARTS.map((part) => {
    const stock = part.price === 0;
    const column = SLOTS.indexOf(part.slot);
    const row = PARTS.filter((option) => option.slot === part.slot).indexOf(part);
    const badge =
      equipped[part.slot] === part.id
        ? 'FITTED'
        : owned.includes(part.id)
          ? 'OWNED'
          : icon('candy', 12) + ' ' + part.price;
    return `<button class="gr-part tier-${row}" data-act="item" data-id="${part.id}"
      aria-pressed="${selected === part.id}" title="${part.name} · ${part.comparison}">
      <span class="gr-part-art" style="--col:${column};--row:${row};"></span>
      <span class="gr-part-status">${badge}</span>
      <span class="gr-part-footer"><small>${stock ? 'STOCK' : row === 1 ? 'SPORT' : 'PRO'}</small><strong>${part.name}</strong></span>
    </button>`;
  }).join('');
}

export function focusPart(tray, selected, behavior = 'smooth') {
  const item = [...tray.children].find((child) => child.dataset.id === selected);
  if (!item) return;
  const target = item.offsetLeft - tray.offsetLeft - tray.clientWidth * 0.22;
  // Keep the category's whole group visible where space permits.
  tray.scrollTo({ left: Math.max(0, target), behavior });
}
