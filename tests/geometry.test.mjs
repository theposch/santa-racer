import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGE, routeCenter } from '../src/domain/stage.js';
import {
  flightX,
  flightY,
  gateX,
  gateOpening,
  inGate,
  river,
  width,
  roofGeometry,
  parcelLanding,
} from '../src/domain/course.js';
import { createRace, stepRace, defaultProfile } from '../src/domain/index.js';

test('the legal gate opening matches the rendered ellipse and leaves room for the team', () => {
  for (const gate of STAGE.splits) {
    const { x, y, radiusX, radiusY } = gateOpening(gate.distance, true);
    assert.equal(x, gateX(gate.distance));
    assert.ok(radiusX > 8 && radiusY > 8);
    assert.equal(inGate(x, y, gate.distance), true);
    assert.equal(inGate(x + radiusX + 0.01, y, gate.distance), false);
    assert.equal(inGate(x + radiusX * 0.9, y + radiusY * 0.85, gate.distance), false);
    assert.ok(
      inGate(
        flightX(gate.distance, routeCenter(gate.distance)),
        flightY(gate.distance, 0.42) + 1.1,
        gate.distance,
      ),
    );
  }
});

test('all flight heights clear road decks, with a protected passage under the Tower Bridge walkways', () => {
  for (const d of [870, 2730, 4000, 5580, 8130, 9820, 11200, 12750]) {
    for (let offset = -12; offset <= 12; offset += 2) {
      assert.ok(flightY(d + offset, 0.04) > 16.1, 'street light clearance at ' + d);
      if (d === 11200) assert.ok(flightY(d + offset, 1) + 3 < 41, 'bridge walkway clearance');
    }
  }
});

test('delivery houses stand on the bank and successful parcel endpoints are inside the depicted roofs', () => {
  for (const target of STAGE.targets) {
    const roof = roofGeometry(target);
    assert.ok(
      Math.abs(roof.x - river(target.distance)) >= width(target.distance) + roof.halfWidth - 2,
      target.name + ' must stand on land',
    );
    assert.ok(roof.y > 4);
    assert.ok(roof.halfLength >= 10 && roof.halfWidth >= 8);
  }
  const race = createRace(defaultProfile());
  while (!race.finished) {
    const aim = race.aim;
    const steer = aim ? Math.max(-1, Math.min(1, 4 * (aim.target.lateral - race.tow.front.lateral))) : 0;
    const pitch = aim ? 4 * (aim.target.altitude - race.tow.front.altitude) : 0;
    stepRace(race, { steer, pitch, drop: aim?.ready }, 1 / 60);
    if (race.lastDrop?.hit) {
      const drop = race.lastDrop,
        roof = roofGeometry(race.targets[drop.targetIndex]);
      const endpoint = parcelLanding(drop, 1);
      assert.ok(Math.abs(endpoint.x - roof.x) <= roof.halfWidth);
      assert.ok(Math.abs(endpoint.distance - roof.distance) <= roof.halfLength);
      assert.ok(Math.abs(endpoint.y - roof.y) < 0.01);
    }
  }
  assert.equal(race.delivered, 5);
});
