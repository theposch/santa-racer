import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatTime, deliveryCue, resultsPanel, boostMeterLabel } from '../src/race/hud.js';

test('the boost meter acknowledges the last precision gate and then returns to live boost status', () => {
  const race = { elapsed: 13, boosting: true, lastPrecisionGate: { time: 12, charge: 16 } };
  assert.equal(boostMeterLabel(race), 'CLEAN LINE  +16%');
  race.lastPrecisionGate.charge = 0;
  assert.equal(boostMeterLabel(race), 'CLEAN LINE');
  race.elapsed = 18;
  assert.equal(boostMeterLabel(race), 'BOOST ACTIVE');
  race.boosting = false;
  assert.equal(boostMeterLabel(race), 'BOOST');
});

test('delivery cue gives an approaching player a steering correction and the release moment', () => {
  const aim = { meters: 340, target: { lateral: -0.5 }, aligned: false, ready: false };
  assert.match(deliveryCue(aim, 0), /LEFT/);
  assert.match(deliveryCue({ ...aim, correction: 0.35 }, 0), /RIGHT/);
  assert.match(deliveryCue({ ...aim, target: { lateral: 0.5 } }, 0), /RIGHT/);
  assert.match(deliveryCue({ ...aim, aligned: true, ready: true }, 0), /DROP PRESENT/);
  assert.equal(deliveryCue({ ...aim, meters: 950 }, 0), '');
});

test('a first clear shows the medal, time and earned reward together', () => {
  const html = resultsPanel(
    {
      time: 210.25,
      medal: 'silver',
      reward: 180,
      baseReward: 120,
      deliveryReward: 20,
      delivered: 1,
      medalReward: 40,
      splits: [],
    },
    null,
  );
  assert.match(html, /SILVER/);
  assert.match(html, /PERSONAL BEST/);
  assert.match(html, /3:30.25/);
  assert.match(html, /\+180/);
  assert.equal(formatTime(59.999), '0:59.99');
});
