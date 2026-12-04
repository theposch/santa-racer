import * as T from '/santa-racer/vendor/three.module.js';

let halo;
function bloom() {
  if (halo) return halo;
  const n = 32,
    bytes = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const dx = ((x + 0.5) / n) * 2 - 1,
        dy = ((y + 0.5) / n) * 2 - 1,
        r = Math.hypot(dx, dy);
      const i = (y * n + x) * 4;
      bytes[i] = 255;
      bytes[i + 1] = 192;
      bytes[i + 2] = 94;
      bytes[i + 3] = Math.round(Math.max(0, Math.exp(-7 * r * r) - 0.003) * 170);
    }
  halo = new T.DataTexture(bytes, n, n, T.RGBAFormat);
  halo.magFilter = T.LinearFilter;
  halo.minFilter = T.LinearFilter;
  halo.needsUpdate = true;
  return halo;
}
export function lightLanterns(model) {
  const glow = new T.SpriteMaterial({
    color: 0xffd191,
    map: bloom(),
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    opacity: 0.53,
    toneMapped: false,
  });
  for (const s of [-1, 1]) {
    const lamp = new T.Sprite(glow);
    lamp.position.set(s * 0.635, 1.085, -1.11);
    lamp.scale.set(0.3, 0.37, 1);
    lamp.name = 'Lamplight';
    model.add(lamp);
  }
}
