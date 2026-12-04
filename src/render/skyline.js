import * as T from '/santa-racer/vendor/three.module.js';

// The lit architectural midground sits beyond the modeled waterfront.
// Keeping its base below the banks lets the real roofs occlude it during low passes.
export function londonSkyline(scene) {
  const texture = new T.TextureLoader().load('/santa-racer/textures/skyline-glow.webp');
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = T.MirroredRepeatWrapping;
  texture.repeat.set(3.4, 1);
  texture.center.set(.5, .5);
  const material = new T.MeshBasicMaterial({
    map: texture, side: T.BackSide, alphaTest: .42,
    fog: false, toneMapped: false, depthWrite: true,
  });
  const belt = new T.Mesh(new T.CylinderGeometry(1450, 1450, 470, 88, 1, true), material);
  belt.renderOrder = -90;
  belt.position.y = 55;
  scene.add(belt);
  return {
    texture,
    update(camera, distance) {
      belt.position.x = camera.position.x * .57;
      belt.position.z = camera.position.z + Math.sin(distance / 2200) * 105;
      // The viewing bearing toward central London shifts gradually along the river.
      belt.rotation.y = -.16 + .51 * Math.sin(distance / 5400);
    },
    dispose() {
      scene.remove(belt);
      belt.geometry.dispose();
      material.dispose();
      texture.dispose();
    },
  };
}
