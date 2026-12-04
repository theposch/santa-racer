import { flightX, flightY, roofGeometry } from './course.js';

export function updateAim(race) {
  const index = race.targets.findIndex((target) => target.status === 'pending' && !target.released);
  if (index < 0) {
    race.aim = null;
    return;
  }
  const target = race.targets[index];
  const roof = roofGeometry(target);
  const startX = flightX(race.distance, race.lateral);
  const startY = flightY(race.distance, race.altitude) + 0.7;
  const dropHeight = Math.max(0.15, startY - roof.y);
  const verticalSpeed = race.climbRate;
  const flight =
    ((verticalSpeed + Math.sqrt(verticalSpeed * verticalSpeed + 2 * 9.81 * dropHeight)) / 9.81) *
    race.stats.glide;
  const flightTime = flight + race.stats.releaseDelay;
  const impactDistance = race.distance + race.forwardSpeed * flightTime;
  const meters = target.distance - race.distance;
  // A parcel keeps the sleigh's lane and sideways drift, so it follows the course
  // round a bend: lined up over the roof's lane means a hit.
  const lane = Math.max(-1.2, Math.min(1.2, race.lateral + race.lateralSpeed * flightTime));
  const impactX = flightX(impactDistance, lane);
  const aligned = Math.abs(impactX - roof.x) <= roof.halfWidth - 0.5;
  const correction = (flightX(impactDistance, target.lateral) - impactX) / 34;
  const ready = aligned && Math.abs(impactDistance - target.distance) <= roof.halfLength - 0.5;
  race.aim = {
    index,
    target,
    meters,
    impactDistance,
    impactX,
    startX,
    startY,
    endY: roof.y,
    flightTime,
    verticalSpeed,
    aligned,
    correction,
    ready,
  };
}

export function tickParcel(race, release) {
  updateAim(race);
  const aim = race.aim;
  if (release && aim && aim.meters < 550 && aim.meters > 0) {
    const parcel = {
      time: race.elapsed,
      distance: race.distance,
      lateral: race.lateral,
      altitude: race.altitude,
      impactDistance: aim.impactDistance,
      hit: aim.ready,
      verticalSpeed: aim.verticalSpeed,
      startX: aim.startX,
      startY: aim.startY,
      endY: aim.endY,
      impactX: aim.impactX,
      arrival: race.elapsed + aim.flightTime,
      targetIndex: aim.index,
    };
    race.lastDrop = parcel;
    race.dropped++;
    aim.target.released = true;
    aim.target.parcel = parcel;
  }
  for (const target of race.targets) {
    if (target.status !== 'pending') continue;
    if (target.released) {
      if (race.elapsed < target.parcel.arrival) continue;
      target.status = target.parcel.hit ? 'hit' : 'miss';
      if (target.parcel.hit) race.delivered++;
    } else if (race.distance > target.distance) {
      target.status = 'miss';
    }
  }
}
