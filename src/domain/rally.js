import { flightX, flightY, inGate } from './course.js';
import { getBuildRecord, resolveStats } from './catalog.js';
import { STAGE, medalForTime, routeCenter } from './stage.js';
import { updateAim, tickParcel } from './parcel.js';

import { updateMotion } from './flight-motion.js';
import { initializeLineGates, tickLineGates } from './line-gates.js';

const dt = 1 / 60;

export function createRace(profile = {}) {
  const previous = getBuildRecord(profile);
  const race = {
    id:
      globalThis.crypto?.randomUUID?.() ?? 'stage-' + Date.now() + '-' + Math.random().toString(36).slice(2),
    elapsed: 0,
    distance: 0,
    length: STAGE.length,
    progress: 0,
    speed: 80,
    lateral: 0,
    altitude: 0.42,
    bank: 0,
    pitch: 0,
    braking: false,
    lateralSpeed: 0,
    boost: 60,
    boosting: false,
    delivered: 0,
    dropped: 0,
    splits: [],
    section: 0,
    nav: STAGE.sections[0].call,
    finished: false,
    lastDrop: null,
    aim: null,
    stats: resolveStats(profile),
    build: { ...profile.equipped },
    targets: STAGE.targets.map((target) => ({ ...target, status: 'pending' })),
    referenceSplits: previous?.splits ?? profile.bestSplits ?? [],
    referenceTime: previous?.time ?? profile.bestTime ?? null,
    penalties: 0,
    lastRecovery: -Infinity,
    accumulator: 0,
    dropHeld: false,
    dropQueued: false,
    cleanSector: true,
  };
  initializeLineGates(race);
  updateAim(race);
  return race;
}

function tickStage(race) {
  const next = STAGE.sections[race.section + 1];
  if (next && race.distance >= next.start) race.section++;
  const upcoming = STAGE.sections[race.section + 1];
  const lead = (race.speed / 3.6) * 3;
  race.nav =
    upcoming && upcoming.start - race.distance < lead ? upcoming.call : STAGE.sections[race.section].call;
  const index = race.splits.length;
  const split = STAGE.splits[index];
  if (split && race.distance >= split.distance) {
    const gateCenter = routeCenter(split.distance);
    if (
      !inGate(
        flightX(split.distance, race.lateral),
        flightY(split.distance, race.altitude) + 1.1,
        split.distance,
      )
    ) {
      race.penalties += 2;
      race.elapsed += 2;
      race.lateral = gateCenter;
      race.altitude = 0.4;
      race.speed *= 0.68;
      race.lastRecovery = race.elapsed;
      race.cleanSector = false;
    }
    const reference =
      race.referenceSplits[index]?.time ?? (STAGE.medals.silver * split.distance) / race.length;
    race.splits.push({ ...split, time: race.elapsed, delta: race.elapsed - reference });
    if (race.cleanSector) race.boost = Math.min(100, race.boost + 18);
    race.cleanSector = true;
  }
}

export function stepRace(race, input = {}, seconds = 0) {
  if (race.finished || !Number.isFinite(seconds) || seconds <= 0) return race;
  if (input.drop && !race.dropHeld) race.dropQueued = true;
  race.dropHeld = Boolean(input.drop);
  race.accumulator += seconds;
  while (race.accumulator + 1e-10 >= dt && !race.finished) {
    race.accumulator = Math.max(0, race.accumulator - dt);
    race.elapsed += dt;
    const { distance, lateral, altitude } = race;
    updateMotion(race, input, dt);
    tickLineGates(race, distance, lateral, altitude);
    tickStage(race);
    tickParcel(race, race.dropQueued);
    race.dropQueued = false;
    race.finished = race.distance >= race.length;
  }
  return race;
}

export function finishSummary(race) {
  if (!race.finished) throw new Error('Finish the stage to collect rewards.');
  const medal = medalForTime(race.elapsed);
  const medalReward = { gold: 60, silver: 40, bronze: 20, finish: 0 }[medal];
  const baseReward = 120;
  const deliveryReward = race.delivered * 20;
  return {
    id: race.id,
    time: race.elapsed,
    medal,
    delivered: race.delivered,
    splits: race.splits.map((s) => ({ ...s })),
    build: { ...race.build },
    penalties: race.penalties,
    baseReward,
    deliveryReward,
    medalReward,
    reward: baseReward + deliveryReward + medalReward,
  };
}
