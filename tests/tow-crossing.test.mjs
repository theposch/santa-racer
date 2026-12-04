import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import {
  FLIGHT_LINES,
  FLIGHT_POST_RADIUS,
  initializeFlightLines,
  tickFlightLines,
} from '../src/domain/flight-lines.js';
import { readFile } from 'node:fs/promises';
import { createRace, stepRace } from '../src/domain/rally.js';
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
    const clipped = probe(line, -0.115, 0.53, -0.22);
    assert.equal(clipped.r.lastFlightLine.result, 'graze', line.name);
    assert.equal(clipped.r.lastFlightLine.postX, line.fast.x - line.fast.halfWidth);
    assert.ok(Math.abs(clipped.expected.x - clipped.r.lastFlightLine.postX) < 1.64);
    const wide = probe(line, 0, 0.53, -0.22, 'wide');
    assert.equal(wide.r.lastFlightLine.result, 'wide', line.name);
    assert.equal(wide.r.penalties, 0);
  }
});

const { buildTeam } = await import('../src/render/team.js');

async function loadTeam(t) {
  // Decode the production GLB, including skin, morph targets and gait clips.
  // Pixels are immaterial for measuring vertices, so the texture decoder is stubbed.
  const bytes = await readFile(new URL('../public/models/reindeer.glb', import.meta.url));
  const uri = URL.createObjectURL(new Blob([bytes]));
  globalThis.self = globalThis;
  globalThis.ProgressEvent = class extends Event {};
  globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
  T.DefaultLoadingManager.setURLModifier((url) => (url === '/models/reindeer.glb' ? uri : url));
  const team = buildTeam();
  t.after(() => {
    team.dispose();
    T.DefaultLoadingManager.setURLModifier(undefined);
    URL.revokeObjectURL(uri);
    delete globalThis.self;
    delete globalThis.ProgressEvent;
    delete globalThis.createImageBitmap;
  });
  await team.ready;
  return team;
}

// Sample every skinned vertex across the physical plane, interpolating between
// successive simulation ticks so a 200 km/h animal cannot skip the post.
function measureAnimal(deer) {
  const parts = [];
  deer.traverse((mesh) => {
    if (mesh.isSkinnedMesh)
      parts.push({
        mesh,
        previous: new Float64Array(mesh.geometry.attributes.position.count * 3).fill(NaN),
      });
  });
  const v = new T.Vector3();
  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;
  let minPostDistance = Infinity;
  return {
    update(line, aperture) {
      for (const { mesh, previous } of parts) {
        for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
          mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
          const j = i * 3,
            lastZ = previous[j + 2];
          if (lastZ > -line.distance && v.z <= -line.distance) {
            const f = (lastZ + line.distance) / (lastZ - v.z);
            const x = previous[j] + f * (v.x - previous[j]);
            const y = previous[j + 1] + f * (v.y - previous[j + 1]);
            minX = Math.min(minX, x);
            maxX = Math.max(maxX, x);
            minY = Math.min(minY, y);
            maxY = Math.max(maxY, y);
          }
          if (Number.isFinite(lastZ)) {
            // The last few centimetres of a bank can touch the cylinder just
            // before the vertex crosses its centre plane.
            const x0 = previous[j] - (aperture.x + aperture.halfWidth),
              z0 = lastZ + line.distance;
            const dx = v.x - previous[j],
              dz = v.z - lastZ;
            const t = Math.min(1, Math.max(0, -(x0 * dx + z0 * dz) / (dx * dx + dz * dz)));
            const y = previous[j + 1] + t * (v.y - previous[j + 1]);
            if (Math.abs(y - aperture.y) <= aperture.halfHeight) {
              minPostDistance = Math.min(minPostDistance, Math.hypot(x0 + t * dx, z0 + t * dz));
            }
          }
          v.toArray(previous, j);
        }
      }
    },
    extent: () => ({ minX, maxX, minY, maxY, minPostDistance }),
  };
}

function flyFirstFork(team, side, setupOffset) {
  const line = FLIGHT_LINES[0],
    aperture = line[side];
  const race = createRace(),
    hull = new T.Group(),
    view = createPilotCamera(hull);
  hull.add(team.group);
  const inspectors = Array.from({ length: 4 }, (_, i) =>
    measureAnimal(team.group.getObjectByName('Reindeer ' + (i + 1))),
  );
  const clamp = (n) => Math.max(-1, Math.min(1, n));
  let countersteered = false;
  for (let tick = 0; tick < 1500 && !race.lastFlightLine; tick++) {
    const front = race.tow.front,
      remaining = line.distance - front.d;
    let steer = clamp((aperture.lateral + setupOffset - front.lateral) * 7);
    if (remaining <= 15) steer = remaining > 3 ? 1 : -1;
    stepRace(race, { steer, pitch: clamp((aperture.altitude - front.altitude) * 5) }, 1 / 60);
    if (Math.abs(remaining) < 2 && race.leadBank * race.bank < -0.2) countersteered = true;
    if (remaining > 25) continue;
    view.update(race, { camera: 'chase', time: race.elapsed }, 844, 390);
    team.update(race, 1 / 60);
    hull.updateMatrixWorld(true);
    if (remaining < 5) for (const inspector of inspectors) inspector.update(line, aperture);
  }
  assert.ok(countersteered, 'the leaders and runners took opposing banks at the posts');
  return { outcome: race.lastFlightLine, extents: inspectors.map((i) => i.extent()) };
}

test('a real launch into full countersteer scores the same aperture and upright crossed by all four animated meshes', async (t) => {
  const team = await loadTeam(t);
  for (const [side, offset, expected] of [
    // Two closely spaced entries on either side of the same pylon. These
    // distinguish true antler/hoof strikes from a wider symmetric hitbox.
    ['fast', -0.165, 'fast'],
    ['fast', -0.16, 'graze'],
    ['fast', -0.05, 'graze'],
    ['fast', -0.04, 'graze'],
    ['fast', -0.035, 'miss'],
    ['wide', -0.25, 'wide'],
  ]) {
    await t.test(side + ' approach ' + offset + ' scores ' + expected, () => {
      const { outcome, extents } = flyFirstFork(team, side, offset);
      const aperture = FLIGHT_LINES[0][side];
      assert.ok(
        extents.every((b) => b.minX < b.maxX),
        'each independently animated animal crossed',
      );
      const nearest = Math.min(...extents.map((b) => b.minPostDistance));
      assert.ok(
        extents.every(
          (b) => b.minY > aperture.y - aperture.halfHeight && b.maxY < aperture.y + aperture.halfHeight,
        ),
        'the four animals crossed within the finite post heights',
      );
      if (expected === 'graze') {
        assert.ok(nearest < FLIGHT_POST_RADIUS, 'a skinned vertex went through the upright');
        assert.equal(
          outcome.result,
          'graze',
          'An animated vertex crossed ' + nearest.toFixed(3) + 'm from the post centre',
        );
        assert.equal(outcome.postX, aperture.x + aperture.halfWidth);
      } else if (expected === 'miss') {
        assert.ok(extents.every((b) => b.minX > aperture.x + aperture.halfWidth + FLIGHT_POST_RADIUS));
        assert.ok(
          nearest > FLIGHT_POST_RADIUS + 0.025,
          'the nearest moving antler cleared the outside of the upright',
        );
      } else {
        assert.ok(
          nearest > FLIGHT_POST_RADIUS,
          'the animated skin cleared the pylon throughout the swept turn',
        );
        assert.ok(
          extents.every(
            (b) =>
              b.minX > aperture.x - aperture.halfWidth + FLIGHT_POST_RADIUS &&
              b.maxX < aperture.x + aperture.halfWidth - FLIGHT_POST_RADIUS,
          ),
          'every animal cleared both uprights',
        );
      }
      assert.equal(outcome.result, expected);
    });
  }
});
