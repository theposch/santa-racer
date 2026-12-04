// Test the actual authored landmark meshes without a GPU or browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { flightX, flightY } from '../src/domain/course.js';
import { routeCenter } from '../src/domain/stage.js';

registerHooks({
  resolve(id, context, next) {
    if (id.startsWith('/vendor/')) return next(new URL('../public' + id, import.meta.url).href, context);
    return next(id, context);
  },
});
const THREE = await import('/vendor/three.module.js');
const { buildLandmarks } = await import('../src/render/landmarks.js');

function pointOnLine(point, distance, lateralOffset, heightOffset) {
  return point.set(
    flightX(distance, routeCenter(distance)) + lateralOffset,
    flightY(distance, 0.42) + heightOffset,
    -distance,
  );
}

test('swept sleigh and team envelope clears every landmark along the recommended line', (t) => {
  t.mock.method(THREE.TextureLoader.prototype, 'load', () => new THREE.Texture());
  const context = {
    createImageData: (w,h) => ({data:new Uint8ClampedArray(w*h*4)}),
    putImageData() {}
  };
  globalThis.document={createElement:()=>({getContext:()=>context})};
  t.after(()=>delete globalThis.document);
  const scene = new THREE.Scene();
  buildLandmarks(scene);
  scene.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  const start = new THREE.Vector3(),
    end = new THREE.Vector3();
  for (const landmark of scene.children) {
    const center = -landmark.position.z;
    for (let distance = center - 130; distance <= center + 130; distance += 4) {
      for (const x of [-1.5, 0, 1.5])
        for (const y of [0.1, 1.5, 2.7]) {
          pointOnLine(start, distance, x, y);
          pointOnLine(end, distance + 4, x, y);
          const direction = end.sub(start);
          ray.far = direction.length();
          ray.set(start, direction.normalize());
          assert.equal(
            ray.intersectObject(landmark, true).length,
            0,
            'Landmark at ' + center + ' crosses course near ' + distance + 'm',
          );
        }
    }
  }
});
