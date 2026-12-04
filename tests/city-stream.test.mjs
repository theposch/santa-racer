import test from 'node:test';
import assert from 'node:assert/strict';
import { streamCity } from '../src/render/city-stream.js';

test('city streaming retains nearby chunks, prepares the upcoming chunk and evicts the previous sector', () => {
  const allocated = new Set();
  let nextChunk;
  const city = streamCity({
    viewDistance: 1050,
    load(start) {
      assert.ok(!allocated.has(start));
      allocated.add(start);
    },
    prepare(start) { nextChunk=start; },
    unload(start) {
      allocated.delete(start);
    },
  });
  city.update(0);
  assert.ok(allocated.has(0));
  assert.ok(allocated.has(800));
  assert.ok(!allocated.has(1200));
  assert.equal(nextChunk,1200);
  for (let d = 0; d <= 14000; d += 95) {
    city.update(d);
    assert.ok(allocated.size <= 7);
    const s = Math.floor(d / 400) * 400;
    assert.ok(allocated.has(s));
  }
  assert.ok(!allocated.has(0));
  city.update(550);
  assert.ok(allocated.has(400));
  city.dispose();
  assert.equal(allocated.size, 0);
});
