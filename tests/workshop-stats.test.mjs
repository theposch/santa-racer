import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultProfile, resolveStats } from '../src/domain/index.js';
import { statGauges } from '../src/garage/stats.js';

test('workshop compares preview to the fitted vehicle using the real simulation values', () => {
  const stock = defaultProfile(),
    fitted = resolveStats(stock);
  const preview = resolveStats({ ...stock, equipped: { ...stock.equipped, drive: 'quickstart' } });
  const rows = statGauges(fitted, preview, 'drive');
  const acceleration = rows.find((row) => row.name === 'Acceleration');
  assert.equal(acceleration.unit, 'm/s²');
  assert.equal(acceleration.value, (preview.acceleration / 3.6).toFixed(1));
  assert.equal(acceleration.delta, '+' + ((preview.acceleration - fitted.acceleration) / 3.6).toFixed(1));
  assert.ok(acceleration.fraction > 0.5 && acceleration.fraction < 1);
  assert.equal(rows.find((row) => row.name === 'Top speed').delta, '');
});

test('delivery gear shows a shorter release delay as an improvement', () => {
  const stock = defaultProfile(),
    fitted = resolveStats(stock);
  const preview = resolveStats({ ...stock, equipped: { ...stock.equipped, gear: 'quickrack' } });
  const row = statGauges(fitted, preview, 'gear').find((row) => row.name === 'Release delay');
  assert.equal(row.value, '0.08');
  assert.equal(row.improved, true);
});
