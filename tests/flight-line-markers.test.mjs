import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLineMarkers, nearbyLines } from '../src/render/line-marker-layout.js';

const opening = (x, y, halfWidth, halfHeight) => ({
  x,
  y,
  halfWidth,
  halfHeight,
  lateral: 0,
  altitude: 0.5,
});
const line = {
  id: 'training',
  name: 'Training',
  distance: 675,
  fast: opening(-9, 28, 5.4, 4.4),
  wide: opening(15, 30, 9.5, 7.8),
};
test('both pylon pairs span the precise scoring planes and keep gate flags outside the apertures', () => {
  const view = buildLineMarkers(line);
  assert.equal(view.distance, 675);
  assert.deepEqual(
    view.lanes.map((l) => l.key),
    ['fast', 'wide'],
  );
  for (const lane of view.lanes) {
    const a = line[lane.key];
    assert.deepEqual(
      lane.posts.map((p) => p.x),
      [a.x - a.halfWidth, a.x + a.halfWidth],
    );
    assert.ok(lane.posts.every((p) => p.baseY === a.y - a.halfHeight && p.topY === a.y + a.halfHeight));
    assert.ok(
      lane.posts.every(
        (p) => p.distance === line.distance && p.flag.every(([x]) => (x - p.x) * p.side >= 0),
      ),
    );
    assert.ok(lane.chevrons.every((c) => c[0][2] < line.distance));
  }
});
test('renders upcoming lines in depth order and culls immediately after passing a pylon', () => {
  const list = [120, 480, 660, 940].map((distance) => buildLineMarkers({ ...line, distance }));
  assert.deepEqual(
    nearbyLines(list, 130).map((x) => x.distance),
    [660, 480],
  );
  assert.deepEqual(
    nearbyLines(list, 940).map((x) => x.distance),
    [940],
  );
  assert.deepEqual(nearbyLines(list, 950), []);
});

test('a graze emits a short-lived physical spray from the struck post, while a clear pass emits none', async () => {
  const { grazeSpray } = await import('../src/render/line-contact.js');
  const sample = grazeSpray([line]),
    state = {
      distance: 677,
      elapsed: 9.03,
      altitude: 0.42,
      speed: 182,
      lastFlightLine: { id: line.id, time: 9, result: 'graze', postX: -14.4 },
    };
  const trails = sample(state);
  assert.ok(trails.length > 2 && trails.every((s) => Math.abs(s[0][0] + 14.4) < 0.4));
  assert.deepEqual(sample({ ...state, elapsed: 10 }), []);
  assert.deepEqual(sample({ ...state, lastFlightLine: { id: line.id, time: 9, result: 'wide' } }), []);
});

test('all authored approaches preserve timing-edge radius and a readable opening at phone resolution',async()=>{
  const {FLIGHT_LINES,FLIGHT_POST_RADIUS}=await import('../src/domain/flight-lines.js');
  for(const line of FLIGHT_LINES){
    const marker=buildLineMarkers(line);
    for(const lane of marker.lanes){
      const [left,right]=lane.posts;
      assert.equal(left.insideX,left.x+FLIGHT_POST_RADIUS);
      assert.equal(right.insideX,right.x-FLIGHT_POST_RADIUS);
      const lens=320/(2*Math.tan(70*Math.PI/360));
      assert.ok((right.insideX-left.insideX)*lens/180>12,line.name);
      assert.ok((right.topY-right.baseY)*lens/180>9,line.name);
    }
  }
});
