import * as T from '/santa-racer/vendor/three.module.js';
import { NEON } from '../domain/catalog.js';

export const neonColor = (id, fallback = null) => NEON[id] ?? fallback;

let halo;
function haloMap() {
  if (halo) return halo;
  const n = 64,
    bytes = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const r = Math.hypot(((x + 0.5) / n) * 2 - 1, ((y + 0.5) / n) * 2 - 1);
      const i = (y * n + x) * 4;
      bytes[i] = bytes[i + 1] = bytes[i + 2] = 255;
      bytes[i + 3] = Math.round(255 * Math.max(0, Math.exp(-5.5 * r * r) - 0.004) * Math.max(0, 1 - r));
    }
  halo = new T.DataTexture(bytes, n, n, T.RGBAFormat);
  halo.magFilter = halo.minFilter = T.LinearFilter;
  halo.needsUpdate = true;
  return halo;
}

function glowMaterial(color, opacity) {
  return new T.SpriteMaterial({
    color,
    map: haloMap(),
    transparent: true,
    opacity,
    depthWrite: false,
    blending: T.AdditiveBlending,
    toneMapped: false,
  });
}

// Neon tubes are slung under the floor between the runners. The pool of light
// lands on the workshop turntable and reads as a halo once the sleigh is airborne.
export function addUnderglow(sleigh, finishes = {}, { aura: withAura = true } = {}) {
  const color = neonColor(finishes.underglow);
  if (!color) return null;
  const group = new T.Group();
  group.name = 'Neon underglow';
  const hot = new T.Color(color).multiplyScalar(2.6);
  const tubeMaterial = new T.MeshBasicMaterial({ color: hot, toneMapped: false });
  const tube = new T.CylinderGeometry(0.022, 0.022, 2.5, 8);
  tube.rotateX(Math.PI / 2);
  for (const side of [-1, 1]) {
    const neon = new T.Mesh(tube, tubeMaterial);
    neon.position.set(side * 0.5, 0.43, 0.02);
    group.add(neon);
  }
  const cross = new T.CylinderGeometry(0.018, 0.018, 0.9, 8);
  cross.rotateZ(Math.PI / 2);
  for (const z of [-0.95, 0.9]) {
    const neon = new T.Mesh(cross, tubeMaterial);
    neon.position.set(0, 0.43, z);
    group.add(neon);
  }
  const pool = new T.Mesh(
    new T.PlaneGeometry(3.3, 5.2),
    new T.MeshBasicMaterial({
      color,
      map: haloMap(),
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      toneMapped: false,
    }),
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.09;
  pool.renderOrder = 3;
  group.add(pool);
  // The airborne halo is a camera-facing sprite. On the workshop stand the
  // floor pool does that job, and the sprite would distort the model bounds.
  if (withAura) {
    const aura = new T.Sprite(glowMaterial(color, 0.42));
    aura.position.set(0, 0.3, 0.1);
    aura.scale.set(4.4, 1.9, 1);
    group.add(aura);
  }
  sleigh.add(group);
  return group;
}

// Twin afterburners: a white-hot core inside a tinted plume, with a flare at
// each nozzle. The plume stretches on ignition and collapses when the tank vents.
export function buildNitro(profile = {}) {
  const group = new T.Group();
  group.name = 'Nitro plumes';
  const color = neonColor(profile.finishes?.nitro, NEON.ice);
  const outlet = { flashpair: 1.57, afterglow: 1.72 }[profile.equipped?.booster] ?? 1.34;
  const cone = (radius, length, tint, opacity) => {
    const geometry = new T.ConeGeometry(radius, length, 14, 1, true);
    geometry.rotateX(Math.PI / 2);
    geometry.translate(0, 0, length / 2);
    return new T.Mesh(
      geometry,
      new T.MeshBasicMaterial({
        color: tint,
        transparent: true,
        opacity,
        blending: T.AdditiveBlending,
        depthWrite: false,
        side: T.DoubleSide,
        toneMapped: false,
      }),
    );
  };
  const plumes = [],
    flares = [];
  const hot = new T.Color(color).multiplyScalar(1.8);
  for (const side of [-1, 1]) {
    const jet = new T.Group();
    jet.position.set(side * 0.59, 0.65, outlet);
    jet.add(cone(0.2, 3.4, hot, 0.5), cone(0.12, 2.3, hot, 0.7), cone(0.06, 1.3, '#ffffff', 0.95));
    const flare = new T.Sprite(glowMaterial(color, 0.9));
    flare.scale.set(1.5, 1.5, 1);
    jet.add(flare);
    group.add(jet);
    plumes.push(jet);
    flares.push(flare);
  }
  let power = 0;
  return {
    group,
    color,
    update(state, delta = 1 / 60) {
      const target = state.boosting ? 1 : 0;
      power += (target - power) * (1 - Math.exp(-delta * (target ? 16 : 9)));
      group.visible = power > 0.02;
      if (!group.visible) return;
      const t = state.elapsed ?? 0;
      plumes.forEach((jet, i) => {
        const flicker = 0.86 + 0.14 * Math.sin(t * 61 + i * 2.1) + 0.07 * Math.sin(t * 137 + i);
        jet.scale.set(0.7 + 0.3 * power, 0.7 + 0.3 * power, power * flicker);
        flares[i].scale.setScalar((1.1 + 0.5 * flicker) * power);
      });
    },
  };
}

// Tail-light ribbons hang in the air behind each runner, as in a long exposure.
// They are stored in world space, so a banked turn draws a visible spiral.
export function buildTrail(scene, color, { samples = 44, reach = 0.9, gain = 1 } = {}) {
  const tint = new T.Color(color);
  const position = new Float32Array(samples * 4 * 3),
    shade = new Float32Array(samples * 4 * 3);
  const index = [];
  for (let side = 0; side < 2; side++) {
    const base = side * samples * 2;
    for (let i = 0; i < samples - 1; i++) {
      const a = base + i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geometry = new T.BufferGeometry();
  const positionAttribute = new T.BufferAttribute(position, 3).setUsage(T.DynamicDrawUsage),
    shadeAttribute = new T.BufferAttribute(shade, 3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position', positionAttribute);
  geometry.setAttribute('color', shadeAttribute);
  geometry.setIndex(index);
  const ribbon = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
      toneMapped: false,
    }),
  );
  ribbon.frustumCulled = false;
  ribbon.renderOrder = 4;
  scene.add(ribbon);
  // history[0] is the newest point; each entry stores both edges of both ribbons.
  const history = [];
  const corner = new T.Vector3(),
    last = new T.Vector3();
  let live = false;
  function sample(hull, halfWidth, out) {
    let n = 0;
    for (const side of [-1, 1])
      for (const edge of [-1, 1]) {
        corner.set(side * 0.64 + edge * halfWidth, 0.2, 1.52).applyMatrix4(hull.matrixWorld);
        out[n++] = corner.x;
        out[n++] = corner.y;
        out[n++] = corner.z;
      }
    return out;
  }
  return {
    reset() {
      history.length = 0;
      live = false;
      ribbon.visible = false;
    },
    update(hull, state, visible = true) {
      ribbon.visible = visible;
      if (!visible) {
        history.length = 0;
        live = false;
        return;
      }
      const pace = Math.min(1.3, Math.max(0, (state.speed ?? 0) / 300));
      const halfWidth = state.boosting ? 0.085 : 0.03 + 0.03 * pace;
      corner.setFromMatrixPosition(hull.matrixWorld);
      const moved = corner.distanceTo(last);
      if (!live || moved > 40) {
        history.length = 0;
        live = true;
        last.copy(corner);
        history.push({ p: sample(hull, halfWidth, new Float32Array(12)), heat: 0 });
      }
      const heat = gain * (0.25 + 0.6 * pace) * (state.boosting ? 2.2 : 1);
      if (moved > reach || history.length < 2) {
        last.copy(corner);
        const entry = history.length >= samples ? history.pop() : { p: new Float32Array(12), heat };
        history.unshift(entry);
      }
      sample(hull, halfWidth, history[0].p);
      history[0].heat = heat;
      for (let i = 0; i < samples; i++) {
        const entry = history[Math.min(i, history.length - 1)];
        const fade = i >= history.length ? 0 : entry.heat * (1 - i / samples) ** 2.2;
        for (let side = 0; side < 2; side++) {
          const o = (side * samples * 2 + i * 2) * 3;
          for (let k = 0; k < 6; k++) position[o + k] = entry.p[side * 6 + k];
          for (let k = 0; k < 6; k += 3) {
            shade[o + k] = tint.r * fade;
            shade[o + k + 1] = tint.g * fade;
            shade[o + k + 2] = tint.b * fade;
          }
        }
      }
      positionAttribute.needsUpdate = true;
      shadeAttribute.needsUpdate = true;
    },
  };
}

// Sparks and ice shavings fly off the runners in a powerslide.
export function buildSparks(scene, count = 90) {
  const position = new Float32Array(count * 6),
    velocity = new Float32Array(count * 3),
    life = new Float32Array(count);
  const geometry = new T.BufferGeometry();
  const attribute = new T.BufferAttribute(position, 3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position', attribute);
  const material = new T.LineBasicMaterial({
    color: '#ffd9a0',
    transparent: true,
    opacity: 0.9,
    blending: T.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const lines = new T.LineSegments(geometry, material);
  lines.frustumCulled = false;
  scene.add(lines);
  const origin = new T.Vector3(),
    push = new T.Vector3();
  let cursor = 0,
    seed = 9;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  return {
    update(hull, state, delta) {
      const slide = Math.abs(state.drift ?? 0);
      if (state.drifting && slide > 0.3) {
        const side = Math.sign(state.drift);
        for (let n = 0; n < 3; n++) {
          const i = cursor++ % count;
          origin.set(-side * 0.64 + rand() * 0.1, 0.12, 1.2 + rand() * 0.4).applyMatrix4(hull.matrixWorld);
          push.set(-side * (3 + rand() * 2), 1.5 + rand() * 2, 9 + rand() * 4).transformDirection(hull.matrixWorld);
          position.set([origin.x, origin.y, origin.z], i * 6);
          velocity.set([push.x * 5, push.y * 5, push.z * 5], i * 3);
          life[i] = 0.35 + 0.2 * Math.abs(rand());
        }
      }
      let alive = false;
      for (let i = 0; i < count; i++) {
        const o = i * 6;
        if (life[i] <= 0) {
          position[o + 3] = position[o];
          position[o + 4] = position[o + 1];
          position[o + 5] = position[o + 2];
          continue;
        }
        alive = true;
        life[i] -= delta;
        velocity[i * 3 + 1] -= 9 * delta;
        for (let k = 0; k < 3; k++) {
          position[o + 3 + k] = position[o + k];
          position[o + k] += velocity[i * 3 + k] * delta;
        }
        if (life[i] <= 0) for (let k = 0; k < 3; k++) position[o + k] = position[o + 3 + k];
      }
      lines.visible = alive;
      if (alive) attribute.needsUpdate = true;
    },
  };
}

function nameTag(text, color) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.font = 'italic 800 34px "Barlow Condensed", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(6,10,14,.85)';
  ctx.strokeText(text.toUpperCase(), 128, 26);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text.toUpperCase(), 128, 26);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(116, 48);
  ctx.lineTo(140, 48);
  ctx.lineTo(128, 62);
  ctx.fill();
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  const sprite = new T.Sprite(
    new T.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, depthTest: false, toneMapped: false }),
  );
  sprite.renderOrder = 20;
  return sprite;
}

// Each rival owns a full sleigh, tow team, afterburners and light trail. The
// builders are injected so this module stays free of the heavy model imports.
export function buildRivals(scene, specs, { buildSleigh, buildTeam, placeHull, updateDriverControls }) {
  const crews = specs.map((spec) => {
    const rig = new T.Group();
    rig.name = 'Rival ' + spec.name;
    const look = { equipped: spec.equipped, paint: spec.paint, finishes: spec.finishes };
    const sleigh = buildSleigh(look, { animatedDriver: false }),
      team = buildTeam(),
      nitro = buildNitro(look);
    const color = neonColor(spec.finishes?.underglow, spec.paint);
    const tag = nameTag(spec.name, color);
    tag.position.set(0, 3.6, 0);
    rig.add(sleigh, team.group, nitro.group, tag);
    rig.visible = false;
    scene.add(rig);
    return { spec, rig, team, nitro, tag, trail: buildTrail(scene, color, { samples: 22, gain: 0.7 }), controls: { bank: 0, brakePressure: 0 } };
  });
  return {
    ready: Promise.all(crews.map((crew) => crew.team.ready)),
    update(rivals, player, camera, delta) {
      crews.forEach((crew, i) => {
        const state = rivals?.[i]?.race;
        const gap = state ? state.distance - player.distance : Infinity;
        const visible = gap > -45 && gap < 650;
        crew.rig.visible = visible;
        if (!visible) {
          crew.trail.update(crew.rig, {}, false);
          return;
        }
        placeHull(crew.rig, state);
        updateDriverControls(state, delta, crew.controls);
        crew.team.update(state, delta, crew.controls);
        crew.nitro.update(state, delta);
        crew.trail.update(crew.rig, state, true);
        const range = camera.position.distanceTo(crew.rig.position);
        const size = Math.min(26, Math.max(1.6, range * 0.05));
        crew.tag.scale.set(size * 2.6, size * 0.65, 1);
        crew.tag.position.y = 3.2 + size * 0.45;
        crew.tag.material.opacity = Math.min(1, Math.max(0, (range - 9) / 14));
      });
    },
    dispose() {
      for (const crew of crews) {
        crew.team.group.removeFromParent();
        crew.team.dispose();
      }
    },
  };
}
