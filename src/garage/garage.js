import * as domain from '../domain/index.js';
import { garageFrame, performanceTray, focusPart } from './overlay.js';
import { createPreview } from './preview.js';
import { statGauges, drawGauge } from './stats.js';

const label = {
  drive: 'Drive',
  runners: 'Runners',
  booster: 'Booster',
  harness: 'Harness',
  gear: 'Gift gear',
  paint: 'Lacquer',
  trim: 'Metal trim',
  upholstery: 'Upholstery',
  decal: 'Decals',
  underglow: 'Underglow',
  nitro: 'Nitro flame',
};
const neonSwatch = (id, name) => [id, name, domain.NEON[id]];
const finishOptions = {
  trim: [
    ['brass', 'Antique brass', '#b9945c'],
    ['silver', 'Polished silver', '#bdc5ca'],
    ['black', 'Black nickel', '#353d43'],
  ],
  upholstery: [
    ['oxblood', 'Oxblood', '#562827'],
    ['saddle', 'Saddle tan', '#996431'],
    ['pine', 'Pine', '#324539'],
  ],
  decal: [
    ['none', 'Clean panels', '#484c50'],
    ['northstar', 'North star', '#b99762'],
    ['pinstripe', 'Pinstripe', '#ddc389'],
    ['rally', 'Rally stripes', '#eacbb4'],
  ],
  underglow: [
    ['none', 'Lights off', '#2a2e33'],
    neonSwatch('ice', 'Ice blue'),
    neonSwatch('ember', 'Ember'),
    neonSwatch('violet', 'Ultraviolet'),
    neonSwatch('lime', 'Toxic lime'),
    neonSwatch('rose', 'Hot rose'),
    neonSwatch('gold', 'Gold rush'),
  ],
  nitro: [
    neonSwatch('ice', 'Ice blue'),
    neonSwatch('ember', 'Ember'),
    neonSwatch('violet', 'Ultraviolet'),
    neonSwatch('lime', 'Toxic lime'),
    neonSwatch('rose', 'Hot rose'),
  ],
};
export async function mountGarage(host, { profile: initial, onBack, onUpdate, onRace } = {}) {
  let profile = initial || (await domain.loadProfile()),
    mode = 'performance',
    slot = 'drive',
    selected = profile.equipped.drive,
    finishSlot = 'paint',
    finishValue = profile.paint,
    busy = false,
    alive = true;
  host.innerHTML = garageFrame();
  const $ = (s) => host.querySelector(s),
    workshop = $('.garage'),
    preview = createPreview($('.gr-view'), profile);
  const chosen = () => domain.PARTS.find((p) => p.id === selected);
  function previewProfile() {
    if (mode === 'performance')
      return { ...profile, equipped: { ...profile.equipped, [slot]: selected } };
    if (finishSlot === 'paint') return { ...profile, paint: finishValue };
    return { ...profile, finishes: { ...profile.finishes, [finishSlot]: finishValue } };
  }
  const burning = () => mode === 'customize' && finishSlot === 'nitro';
  const appearanceKey = (vehicle) =>
    JSON.stringify([vehicle.equipped, vehicle.paint, vehicle.finishes, burning()]);
  let displayedAppearance = appearanceKey(profile);
  function update(redrawModel = true) {
    if (!alive) return;
    const hypothetical = previewProfile(),
      stats = domain.resolveStats(hypothetical);
    const nextAppearance = appearanceKey(hypothetical);
    if (redrawModel && nextAppearance !== displayedAppearance) {
      preview.update(hypothetical, { burn: burning() });
      displayedAppearance = nextAppearance;
    }
    $('[data-wallet]').textContent = profile.candies.toLocaleString();
    $('.gr-stats').innerHTML = statGauges(domain.resolveStats(profile), stats, slot)
      .map(drawGauge)
      .join('');
    $('.gr-modes').innerHTML = [
      ['performance', 'Performance'],
      ['customize', 'Customize'],
    ]
      .map(
        ([id, name]) =>
          '<button aria-pressed="' +
          (id === mode) +
          '" data-act="mode" data-id="' +
          id +
          '">' +
          name +
          '</button>',
      )
      .join('');
    const slots = mode === 'performance' ? domain.SLOTS : ['paint', 'underglow', 'nitro', 'trim', 'upholstery', 'decal'];
    $('.gr-options').innerHTML = slots
      .map(
        (id) =>
          '<button data-act="slot" data-id="' +
          id +
          '" aria-pressed="' +
          (id === (mode === 'performance' ? slot : finishSlot)) +
          '">' +
          label[id] +
          '</button>',
      )
      .join('');
    if (mode === 'performance') {
      const active = chosen();
      const equipped = profile.equipped[slot] === selected;
      const owned = profile.owned.includes(selected);
      $('.gr-items').innerHTML = performanceTray(profile.equipped, profile.owned, selected);
      $('.gr-action').innerHTML =
        '<div><strong>' +
        active.comparison +
        '</strong><p>' +
        active.description +
        '</p></div><button class="gr-apply" data-act="commit" ' +
        (busy || equipped || (!owned && profile.candies < active.price) ? 'disabled' : '') +
        '>' +
        (equipped
          ? 'Equipped'
          : owned
            ? 'Equip part'
            : profile.candies < active.price
              ? 'Need ' + (active.price - profile.candies) + ' more canes'
              : 'Buy part · ' + active.price) +
        '</button>';
    } else {
      const opts =
          finishSlot === 'paint'
            ? domain.PAINTS.map((p) => [p.color, p.name, p.color])
            : finishOptions[finishSlot],
        current = finishSlot === 'paint' ? profile.paint : profile.finishes?.[finishSlot] || opts[0][0];
      $('.gr-items').innerHTML = opts
        .map(
          ([id, name, color]) =>
            '<button class="gr-swatch" aria-pressed="' +
            (finishValue === id) +
            '" data-act="item" data-id="' +
            id +
            '"><i style="background:' +
            color +
            '"></i><strong>' +
            name +
            '</strong>' +
            (current === id ? '<span aria-label="Fitted">✓</span>' : '') +
            '</button>',
        )
        .join('');
      $('.gr-action').innerHTML =
        '<div><strong>' +
        opts.find((x) => x[0] === finishValue)[1] +
        '</strong><p>' +
        label[finishSlot] +
        ' finish</p></div><button class="gr-apply" data-act="commit" ' +
        (busy || finishValue === current ? 'disabled' : '') +
        '>' +
        (finishValue === current ? 'Applied' : 'Apply finish') +
        '</button>';
    }
  }
  function resetFinish() {
    finishValue =
      finishSlot === 'paint'
        ? profile.paint
        : profile.finishes?.[finishSlot] || finishOptions[finishSlot][0][0];
  }
  async function click(event) {
    const btn = event.target.closest('button[data-act]');
    if (!btn || busy) return;
    const { act, id } = btn.dataset;
    $('.gr-msg').textContent = '';
    if (act === 'inspect') {
      const inspecting = workshop.classList.toggle('gr-inspecting');
      btn.setAttribute('aria-pressed', String(inspecting));
      btn.textContent = inspecting ? 'EXIT INSPECTION' : 'INSPECT';
      return;
    }
    if (act === 'zoom-in' || act === 'zoom-out') return preview.zoom(act === 'zoom-in' ? 1 : -1);
    if (act === 'back') return onBack?.();
    if (act === 'race') return onRace?.();
    if (act === 'left' || act === 'right') return preview.rotate(act === 'left' ? -1 : 1);
    if (act === 'mode') {
      mode = id;
      if (mode === 'performance') selected = profile.equipped[slot];
      else resetFinish();
    }
    if (act === 'slot') {
      if (mode === 'performance') {
        slot = id;
        selected = profile.equipped[slot];
      } else {
        finishSlot = id;
        resetFinish();
      }
    }
    if (act === 'item') {
      if (mode === 'performance') {
        selected = id;
        slot = chosen().slot;
      } else finishValue = id;
    }
    if (act === 'commit') {
      busy = true;
      btn.disabled = true;
      try {
        if (mode === 'performance')
          profile = profile.owned.includes(selected)
            ? await domain.equipPart(selected)
            : await domain.buyPart(selected);
        else
          profile =
            finishSlot === 'paint'
              ? await domain.setPaint(finishValue)
              : await domain.setFinish(finishSlot, finishValue);
        if (alive) onUpdate?.(profile);
      } catch (err) {
        if (alive) $('.gr-msg').textContent = err.message;
      } finally {
        busy = false;
      }
    }
    update();
    if (act === 'slot' || act === 'mode')
      focusPart($('.gr-items'), mode === 'performance' ? selected : finishValue);
  }
  function key(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      if (workshop.classList.contains('gr-inspecting'))
        workshop.querySelector('[data-act="inspect"]').click();
      else onBack?.();
    }
  }
  window.addEventListener('keydown', key);
  workshop.addEventListener('click', click);
  update(false);
  focusPart($('.gr-items'), selected, 'instant');
  return () => {
    alive = false;
    window.removeEventListener('keydown', key);
    workshop.removeEventListener('click', click);
    preview.dispose();
  };
}
