import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { FLIGHT_LINES, initializeFlightLines, tickFlightLines } from '../src/domain/flight-lines.js';
import { teamPose } from '../src/render/team-pose.js';
registerHooks({
  resolve(id, context, next) {
    return next(id.startsWith('/vendor/') ? new URL('../public' + id, import.meta.url).href : id, context);
  },
});
const T = await import('/vendor/three.module.js');
const { createPilotCamera } = await import('../src/render/pilot-camera.js');

function probe(line, offset, heading, leadHeading, side = 'fast') {
  const aperture = line[side];
  const hull = new T.Group(),
    view = createPilotCamera(hull);
  const r = {
    lateral: 0,
    altitude: aperture.altitude,
    elapsed: 51,
    speed: 247,
    distance: line.distance - 13,
    heading,
    leadHeading,
    leadBank: -0.76,
    bank: 0.81,
    pitch: 0.22,
    climbRate: 4,
    boost: 40,
    penalties: 0,
    stats: { topSpeed: 247, boostSpeed: 100 },
    cleanSector: true,
  };
  initializeFlightLines(r);
  r.flightLineIndex = FLIGHT_LINES.indexOf(line);
  function setPosition(d) {
    r.distance = d;
    r.lateral = aperture.lateral + offset + ((d - line.distance) * Math.tan(heading)) / 34;
    view.update(r, { camera: 'chase', time: r.elapsed }, 844, 390);
    const poses = [teamPose(r, 2), teamPose(r, 3)];
    return new T.Vector3(
      (poses[0].x + poses[1].x) / 2,
      1.1 + (poses[0].y + poses[1].y) / 2,
      (poses[0].z + poses[1].z) / 2,
    ).applyMatrix4(hull.matrixWorld);
  }
  const metresPerSample = 0.3;
  let previous = setPosition(r.distance),
    expected,
    measured;
  for (let d = r.distance + metresPerSample; d < line.distance + 0.6; d += metresPerSample) {
    const oldX = r.lateral,
      oldY = r.altitude,
      oldD = r.distance;
    const next = setPosition(d);
    if (-previous.z < line.distance && -next.z >= line.distance) {
      expected = previous.clone().lerp(next, (line.distance + previous.z) / (previous.z - next.z));
    }
    tickFlightLines(r, oldD, oldX, oldY);
    if (r.lineFront && !measured) measured = { ...r.lineFront };
    previous = next;
  }
  return { r, expected, measured };
}

test('swept front crossing follows the visible articulated pair through two real slaloms in countersteer', () => {
  for (const line of [FLIGHT_LINES[1], FLIGHT_LINES[12]]) {
    const { measured, expected } = probe(line, 0.03, 0.53, -0.22);
    assert.ok(measured && expected);
    const error = Math.hypot(measured.x - expected.x, measured.y - expected.y);
    assert.ok(error < 0.12, line.name + ' diverged from the rendered team by ' + error.toFixed(3) + 'm');
  }
});

test('countersteering clears the inside line until the lead rank touches the left post', () => {
  for (const line of [FLIGHT_LINES[1], FLIGHT_LINES[12]]) {
    const clean = probe(line, -0.06, 0.53, -0.22);
    assert.equal(clean.r.lastFlightLine.result, 'fast', line.name);
    const clipped = probe(line, -0.1, 0.53, -0.22);
    assert.equal(clipped.r.lastFlightLine.result, 'graze', line.name);
    assert.equal(clipped.r.lastFlightLine.postX, line.fast.x - line.fast.halfWidth);
    assert.ok(Math.abs(clipped.expected.x - clipped.r.lastFlightLine.postX) < 1.64);
    const wide = probe(line, 0, 0.53, -0.22, 'wide');
    assert.equal(wide.r.lastFlightLine.result, 'wide', line.name);
    assert.equal(wide.r.penalties, 0);
  }
});
