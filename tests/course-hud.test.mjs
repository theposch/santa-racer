import { test } from 'node:test';
import assert from 'node:assert/strict';
import { courseCall, fastLineRecord } from '../src/race/course-call.js';

const lines = [
  {
    id: 'demo',
    name: 'Wharf fork',
    distance: 1200,
    fast: { lateral: -0.64, altitude: 0.65 },
    wide: { lateral: 0.23, altitude: 0.35 },
  },
];
const stage = { elapsed: 10, distance: 700, speed: 300, flightLineIndex: 0, lastFlightLine: null };

test('a fork call gives the fast side and height plus the wide alternative before either opening', () => {
  const call = courseCall(stage, lines);
  assert.equal(call.kind, 'fork');
  assert.match(call.label, /500 M/);
  assert.match(call.text, /sprint.*left/i);
  assert.match(call.text, /high/i);
  assert.match(call.text, /wide.*right/i);
  assert.equal(courseCall({ ...stage, distance: 200 }, lines), null);
  assert.equal(courseCall({ ...stage, distance: 1400 }, lines), null);
});
test('stacked gates call out height without an arbitrary left or right', () => {
  const stacked = [
    { ...lines[0], fast: { lateral: 0, altitude: 0.2 }, wide: { lateral: 0, altitude: 0.75 } },
  ];
  const call = courseCall(stage, stacked);
  assert.match(call.text, /sprint low.*wide high/i);
  assert.doesNotMatch(call.text, /left|right/i);
});
test('earned line feedback shares the pace-note position, fades, and unpenalized misses are silent', () => {
  const event = { id: 'demo', time: 10, result: 'fast', charge: 11.1, speedChange: 15 };
  const state = { ...stage, elapsed: 10.35, flightLineIndex: 1, lastFlightLine: event };
  assert.equal(courseCall(state, lines).kind, 'fast');
  assert.match(courseCall(state, lines).text, /11%/);
  assert.equal(courseCall({ ...state, elapsed: 12.2 }, lines), null);
  assert.equal(courseCall({ ...state, lastFlightLine: { ...event, result: 'miss' } }, lines), null);
  assert.equal(courseCall({ ...state, lastFlightLine: { ...event, result: 'wide' } }, lines).kind, 'wide');
  assert.match(
    courseCall({ ...state, lastFlightLine: { ...event, result: 'graze', speedChange: -12 } }, lines).text,
    /12 KM.H/i,
  );
});
test('legacy stage results omit line stats and current results display a count', () => {
  assert.equal(fastLineRecord({}), null);
  assert.equal(fastLineRecord({ flightLines: { fast: 2, wide: 1, graze: 1, miss: 2 } }), '2 / 6');
});

test('a quick slalom transition brings up the next direction while there is still time to steer', () => {
  const lastFlightLine = { id: 'previous', time: 9.2, result: 'wide' };
  const call = courseCall({ ...stage, distance: 1020, elapsed: 10, lastFlightLine }, lines);
  assert.equal(call.kind, 'fork');
});

test('a timed bypass reports its actual sanction and keeps the next fork legible', () => {
  const lastFlightLine = { id: 'previous', time: 9.5, result: 'miss', timePenalty: 1.25 };
  const state = { ...stage, elapsed: 10, lastFlightLine, flightLineIndex: 1 };
  const call = courseCall(state, lines);
  assert.equal(call.label, 'BYPASSED');
  assert.equal(call.text, '+1.25 s');
  assert.equal(courseCall({ ...state, elapsed: 12 }, lines), null);
});
