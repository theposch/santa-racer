import { createGarage } from './profile.js';
import { createBrowserStore } from './storage.js';
export { PARTS, SLOTS, PAINTS, FINISHES, resolveStats, getBuildRecord } from './catalog.js';
export { STAGE, routeCenter, medalForTime } from './stage.js';
export { createRace, stepRace, finishSummary } from './rally.js';
export { defaultProfile, normalizeProfile, createGarage } from './profile.js';
export { createMemoryStore, createBrowserStore } from './storage.js';

const garage = createGarage(createBrowserStore());
export const { loadProfile, buyPart, equipPart, settleRace, saveSettings, setPaint, setFinish } = garage;
