import * as T from '/santa-racer/vendor/three.module.js';
import { GLTFLoader } from '/santa-racer/vendor/GLTFLoader.js';
import { clone as cloneRig } from '/santa-racer/vendor/SkeletonUtils.js';
import { TEAM_LAYOUT, teamPose } from './team-pose.js';
import { bindHarness, positionSockets, buildHarness } from './team-harness.js';

const turnRotation = new T.Quaternion(),
  pitchRotation = new T.Quaternion();
function addLookJoint(object, name) {
  const bone = object.getObjectByName(name);
  const restInverse = bone.getWorldQuaternion(new T.Quaternion()).invert();
  return {
    bone,
    sampled: bone.quaternion.clone(),
    up: new T.Vector3(0, 1, 0).applyQuaternion(restInverse),
    across: new T.Vector3(1, 0, 0).applyQuaternion(restInverse),
  };
}
function poseLookJoint(joint, yaw, pitch) {
  const q = joint.bone.quaternion;
  joint.sampled.copy(q);
  turnRotation.setFromAxisAngle(joint.up, yaw);
  pitchRotation.setFromAxisAngle(joint.across, pitch);
  q.multiply(turnRotation).multiply(pitchRotation);
}

function animate(animal, state, delta) {
  const { object, layers, mixer, neck, poll, index } = animal;
  const pose = teamPose(state, index, animal.pose);
  // Remove the previous additive look before sampling. This also prevents pose
  // accumulation when an unchanged state is redrawn by either camera.
  neck.bone.quaternion.copy(neck.sampled);
  poll.bone.quaternion.copy(poll.sampled);
  const smoothing = animal.initialized ? 1 - Math.exp(-Math.min(0.12, Math.max(0, delta)) * 14) : 1;
  animal.initialized = true;
  for (const layer of layers) {
    const goal = layer.name === pose.gait ? 1 : 0;
    layer.weight += (goal - layer.weight) * smoothing;
    const action = layer.action;
    action.enabled = layer.weight > 0.0008;
    if (!action.enabled) continue;
    action.setEffectiveWeight(layer.weight);
    action.time = pose.phase * layer.duration;
  }
  mixer.update(0);
  poseLookJoint(neck, pose.headYaw * 0.54, pose.headPitch * 0.45);
  poseLookJoint(poll, pose.headYaw * 0.46, pose.headPitch * 0.55);
  object.position.set(pose.x, pose.y, pose.z);
  object.rotation.set(pose.pitch, pose.turn, pose.roll, 'YXZ');
  object.updateWorldMatrix(false, true);
}

function releaseSource(root) {
  const geometries = new Set(),
    materials = new Set(),
    textures = new Set();
  root.traverse((node) => {
    if (node.geometry) geometries.add(node.geometry);
    for (const mat of node.material ? [node.material].flat() : []) {
      materials.add(mat);
      for (const value of Object.values(mat)) if (value?.isTexture) textures.add(value);
    }
  });
  for (const geom of geometries) geom.dispose();
  for (const mat of materials) mat.dispose();
  for (const tex of textures) {
    tex.dispose();
    tex.source?.data?.close?.();
  }
}

// Every crew on the grid clones one decoded model. The source is released when
// the last team is disposed.
let sharedModel = null,
  sharedUsers = 0;

export function buildTeam() {
  const group = new T.Group();
  group.name = 'Winter reindeer team';
  const animals = [],
    harness = buildHarness(animals);
  const inverseHitch = new T.Matrix4();
  group.add(harness.group);
  let source,
    disposed = false;
  sharedUsers++;
  sharedModel ??= new GLTFLoader().loadAsync('/santa-racer/models/reindeer.glb');
  const model = sharedModel;
  const release = () => {
    if (--sharedUsers > 0) return;
    if (sharedModel === model) sharedModel = null;
    model.then((gltf) => releaseSource(gltf.scene)).catch(() => {});
  };
  const ready = model.then((gltf) => {
    source = gltf.scene;
    if (disposed) return;
    TEAM_LAYOUT.forEach((layout, index) => {
      const object = cloneRig(source);
      object.name = 'Reindeer ' + (index + 1);
      let coatMaterial;
      object.traverse((node) => {
        const variation = node.morphTargetDictionary?.AntlerFan;
        if (variation !== undefined) node.morphTargetInfluences[variation] = layout.antlers;
        if (node.isMesh && node.material.name === 'Winter coat') {
          coatMaterial = node.material.clone();
          coatMaterial.color.setHex(layout.coat);
          node.material = coatMaterial;
        }
      });
      object.updateMatrixWorld(true);
      const sockets = bindHarness(object, harness),
        neck = addLookJoint(object, 'Neck'),
        poll = addLookJoint(object, 'Poll');
      const mixer = new T.AnimationMixer(object);
      const layers = gltf.animations.map((clip) => {
        const action = mixer.clipAction(clip).play();
        action.paused = true;
        return { action, name: clip.name, duration: clip.duration, weight: 0 };
      });
      object.scale.setScalar(layout.scale);
      object.position.set(layout.x, 0, layout.z);
      group.add(object);
      animals.push({
        index,
        object,
        mixer,
        layers,
        coatMaterial,
        neck,
        poll,
        sockets,
        pose: {},
        initialized: false,
      });
    });
  });
  return {
    group,
    ready,
    update(state, delta, driverControls = state) {
      if (disposed || animals.length !== TEAM_LAYOUT.length) return;
      group.updateWorldMatrix(true, false);
      inverseHitch.copy(group.matrixWorld).invert();
      for (const animal of animals) {
        animate(animal, state, delta);
        positionSockets(animal.sockets, inverseHitch);
      }
      harness.update(driverControls);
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
        for (const skin of skeletons) skin.dispose();
      }
      release();
      harness.dispose();
      group.clear();
    },
  };
}
