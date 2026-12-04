import * as T from '/santa-racer/vendor/three.module.js';
import { traceSag } from './team-pose.js';
import { createTraceLayout } from './tow-harness-layout.js';

const socketTransform = new T.Matrix4();

// Resolve each fitting against the rest-pose bone. At every rendered pose its
// anchor follows the same deformation matrix as the harness vertices beside it.
export function bindHarness(animal, { brass, rings }) {
  const withers = animal.getObjectByName('Withers'),
    poll = animal.getObjectByName('Poll');
  function socket(bone, x, y, z) {
    return { bone, local: bone.worldToLocal(new T.Vector3(x, y, z)), point: new T.Vector3() };
  }
  const sockets = {};
  animal.updateMatrixWorld(true);
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'Left' : 'Right';
    sockets['trace' + side] = socket(withers, s * 0.288, 1.041, -0.225);
    sockets['bit' + side] = socket(poll, s * 0.104, 1.517, -1.04);
    const loop = socket(withers, s * 0.242, 1.24, 0.175);
    sockets['guide' + side] = loop;
    const ring = new T.Mesh(rings, brass);
    ring.name = 'Brass rein terret';
    ring.position.copy(loop.local);
    ring.quaternion.copy(withers.getWorldQuaternion(new T.Quaternion()).invert());
    withers.add(ring);
  }
  return sockets;
}

export function positionSockets(sockets, worldToHitch) {
  for (const id in sockets) {
    const socket = sockets[id];
    socketTransform.multiplyMatrices(worldToHitch, socket.bone.matrixWorld);
    socket.point.copy(socket.local).applyMatrix4(socketTransform);
  }
}

// Four individual swingletrees collect shoulder load. The leaders' drawlines
// meet between the wheel pair, leaving the hindquarters and legs unobstructed.
export function buildHarness(animals) {
  const group = new T.Group();
  const rings = new T.TorusGeometry(0.027, 0.0055, 6, 12);
  group.name = 'Articulated traces and reins';
  const leather = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.6,
    metalness: 0.09,
    side: T.DoubleSide,
  });
  const brass = new T.MeshStandardMaterial({ color: 0xa58450, metalness: 0.62, roughness: 0.39 });
  const wood = new T.MeshStandardMaterial({ color: 0x643f27, roughness: 0.68 });
  const bars = new T.InstancedMesh(new T.CylinderGeometry(0.021, 0.024, 0.65, 10), wood, 4);
  const fittings = new T.InstancedMesh(new T.SphereGeometry(0.033, 8, 6), brass, 12);
  bars.frustumCulled = fittings.frustumCulled = false;
  group.add(bars, fittings);

  const layout = createTraceLayout();
  const { runs: curves, crossbars } = layout;
  for (const position of layout.fairleads) {
    const fairlead = new T.Mesh(rings, brass);
    fairlead.position.copy(position);
    group.add(fairlead);
  }
  const V = () => new T.Vector3();
  const segments = 7,
    sides = 4,
    verts = (segments + 1) * sides;
  const geometry = new T.BufferGeometry(),
    indices = [];
  const pos = new Float32Array(curves.length * verts * 3),
    norm = new Float32Array(pos.length),
    colors = new Float32Array(pos.length);
  for (let k = 0; k < curves.length; k++) {
    const pigment = new T.Color(curves[k].color);
    for (let j = 0; j <= segments; j++)
      for (let s = 0; s < sides; s++) {
        const idx = k * verts + j * sides + s,
          next = k * verts + j * sides + ((s + 1) % sides);
        if (j < segments) indices.push(idx, idx + sides, next, next, idx + sides, next + sides);
        pigment.toArray(colors, idx * 3);
      }
  }
  geometry.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage));
  geometry.setAttribute('normal', new T.BufferAttribute(norm, 3).setUsage(T.DynamicDrawUsage));
  geometry.setAttribute('color', new T.BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  const mesh = new T.Mesh(geometry, leather);
  mesh.name = 'Load-bearing harness leather';
  mesh.frustumCulled = false;
  group.add(mesh);
  group.visible = false;
  const along = V(),
    across = V(),
    up = V(),
    axis = V(),
    cross = V(),
    item = new T.Object3D();

  const fittingKeys = ['left', 'center', 'right'];
  function setBar(i) {
    const bar = crossbars[i];
    axis.subVectors(bar.right, bar.left).normalize();
    item.position.copy(bar.center);
    item.quaternion.setFromUnitVectors(T.Object3D.DEFAULT_UP, axis);
    item.updateMatrix();
    bars.setMatrixAt(i, item.matrix);
    for (let n = 0; n < fittingKeys.length; n++) {
      item.position.copy(bar[fittingKeys[n]]);
      item.updateMatrix();
      fittings.setMatrixAt(i * 3 + n, item.matrix);
    }
  }

  function update(state) {
    if (animals.length !== 4) return;
    group.visible = true;
    layout.update(animals, state);
    for (let i = 0; i < 4; i++) setBar(i);
    bars.instanceMatrix.needsUpdate = fittings.instanceMatrix.needsUpdate = true;
    let at = 0;
    for (const { a, b, width, thickness, tension } of curves) {
      along.subVectors(b, a);
      const slack = traceSag(tension, along.length());
      across.crossVectors(along, T.Object3D.DEFAULT_UP).normalize();
      up.crossVectors(across, along).normalize();
      for (let j = 0; j <= segments; j++) {
        const t = j / segments;
        const x = a.x + along.x * t,
          y = a.y + along.y * t - 4 * t * (1 - t) * slack,
          z = a.z + along.z * t;
        for (let s = 0; s < 4; s++) {
          const h = s === 0 ? 1 : s === 2 ? -1 : 0,
            v = s === 1 ? 1 : s === 3 ? -1 : 0;
          cross
            .copy(across)
            .multiplyScalar(thickness * h)
            .addScaledVector(up, width * v);
          pos[at] = x + cross.x;
          pos[at + 1] = y + cross.y;
          pos[at + 2] = z + cross.z;
          cross.copy(across).multiplyScalar(h).addScaledVector(up, v);
          cross.toArray(norm, at);
          at += 3;
        }
      }
    }
    geometry.attributes.position.needsUpdate = geometry.attributes.normal.needsUpdate = true;
  }
  return {
    group,
    brass,
    rings,
    update,
    dispose() {
      rings.dispose();
      geometry.dispose();
      bars.geometry.dispose();
      fittings.geometry.dispose();
      leather.dispose();
      brass.dispose();
      wood.dispose();
      bars.dispose();
      fittings.dispose();
    },
  };
}
