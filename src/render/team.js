import * as T from '/vendor/three.module.js';
import { GLTFLoader } from '/vendor/GLTFLoader.js';
import { clone as cloneRig } from '/vendor/SkeletonUtils.js';

const teamLayout = [
  { x: -0.66, z: -3.85, scale: 1.025, phase: 0.04, antlers: 0.86, coat: 0xefdfcf },
  { x: 0.66, z: -3.85, scale: 0.975, phase: 0.46, antlers: 0.05, coat: 0xffffff },
  { x: -0.69, z: -6.8, scale: 1.01, phase: 0.29, antlers: 0.58, coat: 0xe6c3aa },
  { x: 0.69, z: -6.8, scale: 0.96, phase: 0.78, antlers: 0.25, coat: 0xf9e8d2 },
];

function gait(state, phase) {
  if (state.elapsed < 0.03) return 'Idle';
  if (state.elapsed < 1.7) return 'Launch';
  if (state.boosting) return 'Boost';
  if (state.speed < state.stats.topSpeed * 0.68) return 'Brake';
  if (state.bank > 0.42) return 'BankRight';
  if (state.bank < -0.42) return 'BankLeft';
  return (state.elapsed + phase * 0.22) % 7 < 4.25 ? 'Stride' : 'Glide';
}

function animate(animal, state, seconds) {
  const { layout, object, actions, mixer } = animal;
  const next = gait(state, layout.phase);
  const action = actions.get(next);
  if (animal.action !== action) {
    action.reset();
    action.time = layout.phase * action.getClip().duration;
    action.play();
    if (animal.action) action.crossFadeFrom(animal.action, 0.3, false);
    animal.action = action;
  }
  const cadence = next === 'Boost' ? 1.14 : 1;
  mixer.update(seconds * cadence);
  const beat = (action.time / action.getClip().duration) * Math.PI * 2;
  const reach = next === 'Stride' || next === 'Boost' ? 0.052 : 0.018;
  object.position.y = reach * Math.sin(beat);
  object.position.x = layout.x + state.bank * (layout.z < -5 ? 0.18 : 0.08);
  object.rotation.z = -0.15 * state.bank;
  object.rotation.y = -0.035 * state.bank;
}

// Each rein is a thin, two-sided length of leather. Its sag varies with load.
function buildTraces(pairs) {
  const segments = 5;
  const animalAnchor = new T.Vector3();
  const backAnchor = new T.Vector3();
  const straps = [];
  for (let i = 0; i < teamLayout.length; i++) {
    for (const side of [-1, 1]) straps.push({ i, side });
  }
  const geometry = new T.BufferGeometry();
  const points = new T.BufferAttribute(new Float32Array(straps.length * (segments + 1) * 2 * 3), 3);
  points.setUsage(T.DynamicDrawUsage);
  const indices = [];
  for (let i = 0; i < straps.length; i++) {
    for (let j = 0; j < segments; j++) {
      const a = (i * (segments + 1) + j) * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  geometry.setIndex(indices);
  geometry.setAttribute('position', points);
  const material = new T.MeshBasicMaterial({ color: 0x603724, side: T.DoubleSide });
  const mesh = new T.Mesh(geometry, material);
  mesh.name = 'Leather traces';
  mesh.frustumCulled = false;
  mesh.visible = false;

  function anchor(target, index, x, y, z) {
    const animal = pairs[index].object;
    return target
      .set(x, y, z)
      .multiplyScalar(animal.scale.y)
      .applyEuler(animal.rotation)
      .add(animal.position);
  }

  function update(state) {
    if (!pairs.length) return;
    mesh.visible = true;
    let cursor = 0;
    for (const { i, side } of straps) {
      const layout = teamLayout[i];
      anchor(animalAnchor, i, side * 0.278, 1.065, 0.18);
      if (i < 2) {
        backAnchor.set(Math.sign(layout.x) * 0.62 + side * 0.12, 0.85, -1.1);
      } else {
        anchor(backAnchor, i - 2, side * 0.244, 1.14, -0.44);
      }
      for (let j = 0; j <= segments; j++) {
        const t = j / segments;
        const x = T.MathUtils.lerp(animalAnchor.x, backAnchor.x, t);
        const sag = 4 * t * (1 - t) * (state.boosting ? 0.022 : 0.065);
        const y = T.MathUtils.lerp(animalAnchor.y, backAnchor.y, t) - sag;
        const z = T.MathUtils.lerp(animalAnchor.z, backAnchor.z, t);
        points.setXYZ(cursor++, x, y - 0.011, z);
        points.setXYZ(cursor++, x + 0.005, y + 0.011, z);
      }
    }
    points.needsUpdate = true;
  }
  return {
    mesh,
    update,
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}

function releaseSource(root) {
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  root.traverse((node) => {
    if (node.geometry) geometries.add(node.geometry);
    if (node.material) {
      for (const mat of [node.material].flat()) {
        materials.add(mat);
        for (const value of Object.values(mat)) if (value?.isTexture) textures.add(value);
      }
    }
  });
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
  for (const texture of textures) {
    texture.dispose();
    texture.source?.data?.close?.();
  }
}

export function buildTeam() {
  const group = new T.Group();
  group.name = 'Winter reindeer team';
  const animals = [];
  const traces = buildTraces(animals);
  group.add(traces.mesh);
  let source,
    disposed = false;
  const ready = new GLTFLoader().loadAsync('/models/reindeer.glb').then((gltf) => {
    source = gltf.scene;
    if (disposed) {
      releaseSource(source);
      return;
    }
    for (const layout of teamLayout) {
      const object = cloneRig(source);
      let coatMaterial;
      object.traverse((node) => {
        const fan = node.morphTargetDictionary?.AntlerFan;
        if (fan !== undefined) node.morphTargetInfluences[fan] = layout.antlers;
        if (node.isMesh && node.material.name === 'Winter coat') {
          coatMaterial = node.material.clone();
          coatMaterial.color.setHex(layout.coat);
          node.material = coatMaterial;
        }
      });
      object.scale.setScalar(layout.scale);
      object.position.set(layout.x, 0, layout.z);
      group.add(object);
      const mixer = new T.AnimationMixer(object);
      const actions = new Map(gltf.animations.map((clip) => [clip.name, mixer.clipAction(clip)]));
      const idle = actions.get('Idle').play();
      idle.time = layout.phase * idle.getClip().duration;
      animals.push({ layout, object, mixer, actions, coatMaterial, action: idle });
    }
  });
  return {
    group,
    ready,
    update(state, delta) {
      if (!animals.length || disposed) return;
      for (const animal of animals) animate(animal, state, Math.min(0.1, delta));
      traces.update(state);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const { mixer, object, coatMaterial } of animals) {
        coatMaterial?.dispose();
        mixer.stopAllAction();
        mixer.uncacheRoot(object);
        const skeletons = new Set();
        object.traverse((node) => {
          if (node.skeleton) skeletons.add(node.skeleton);
        });
        for (const skeleton of skeletons) skeleton.dispose();
      }
      if (source) releaseSource(source);
      traces.dispose();
      group.clear();
    },
  };
}
