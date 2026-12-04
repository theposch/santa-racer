import { STAGE, defaultProfile, loadProfile, saveSettings } from './domain/index.js';
import { header, hub } from './hub.js';
import { records, panel } from './panels.js';
const app = document.querySelector('#app');
let profile = defaultProfile(),
  cleanup = () => {},
  version = 0,
  current = new URLSearchParams(window.location.search).get('view') === 'workshop' ? 'garage' : 'home';
function updateProfile(next) {
  if (!next) return;
  profile = next;
  const label = app.querySelector('[data-canes]');
  if (label) label.textContent = profile.candies;
}
function closePanel() {
  const el = app.querySelector('dialog');
  if (el) {
    el.close();
    el.remove();
  }
}
function showPanel(id) {
  closePanel();
  app.insertAdjacentHTML('beforeend', panel(id, profile));
  const dialog = app.querySelector('dialog');
  dialog.showModal();
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (
        event.clientX < r.left ||
        event.clientX > r.right ||
        event.clientY < r.top ||
        event.clientY > r.bottom
      )
        closePanel();
    }
  });
}
async function screen(id) {
  closePanel();
  cleanup();
  cleanup = () => {};
  const token = ++version;
  current = id;
  if (id === 'home') {
    app.innerHTML = header(profile, id) + hub(profile, (STAGE.length / 1000).toFixed(1));
    return;
  }
  if (id === 'records') {
    app.innerHTML = header(profile, id) + records(profile);
    return;
  }
  app.innerHTML =
    '<div class="view-root"><div class="load-screen">Preparing ' +
    (id === 'race' ? 'stage' : 'workshop') +
    '…</div></div>';
  const target = app.querySelector('.view-root');
  try {
    let dispose;
    if (id === 'race') {
      const { mountRace } = await import('./race/screen.js');
      if (token !== version) return;
      dispose = await mountRace(target, {
        profile,
        onUpdate: updateProfile,
        settings: {
          ...profile.settings,
          sound: !profile.settings.muted,
          motion: !profile.settings.reducedMotion,
        },
        onExit: (reason) =>
          screen(reason === 'restart' ? 'race' : reason === 'garage' ? 'garage' : 'home'),
        onFinish: (_summary, next) => updateProfile(next),
      });
    } else {
      const { mountGarage } = await import('./garage/garage.js');
      if (token !== version) return;
      dispose = await mountGarage(target, {
        profile,
        onBack: () => screen('home'),
        onUpdate: updateProfile,
        onRace: () => screen('race'),
      });
    }
    if (token === version) cleanup = typeof dispose === 'function' ? dispose : () => {};
    else dispose?.();
  } catch (error) {
    console.error(error);
    if (token === version)
      target.innerHTML =
        '<div class="load-screen"><h2>Unable to load this view</h2><p>Check your connection and try again.</p><button class="brief-button" data-action="home">Return to rally hub</button></div>';
  }
}
app.addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]');
  if (!button || button.disabled) return;
  const id = button.dataset.action;
  if (['home', 'records', 'race', 'garage'].includes(id)) screen(id);
  else if (['brief', 'settings', 'controls'].includes(id)) showPanel(id);
  else if (id === 'close') closePanel();
});
app.addEventListener('change', async (event) => {
  const input = event.target;
  const key = input.dataset.setting;
  if (!key) return;
  const patch =
    key === 'sound'
      ? { muted: !input.checked }
      : key === 'motion'
        ? { reducedMotion: input.checked }
        : key === 'quality'
          ? { quality: input.value }
          : { camera: input.value };
  try {
    updateProfile(await saveSettings(patch));
  } catch {
    input.setCustomValidity('Unable to save this setting.');
    input.reportValidity();
  }
});
try {
  updateProfile(await loadProfile());
} catch (error) {
  console.warn('Profile load failed.', error);
}
screen(current);
