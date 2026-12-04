import * as T from '/vendor/three.module.js';
import { TEAM_LAYOUT, traceSag } from './team-pose.js';
import { driverReinEndpoint } from './driver-pose.js';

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

  const curves = [];
  const V = () => new T.Vector3();
  function line(a, b, width, thickness, pigment) {
    curves.push({ a, b, width, thickness, pigment: new T.Color(pigment), tension: 0.6 });
    return curves.length - 1;
  }
  const crossbars = TEAM_LAYOUT.map(() => ({ center: V(), left: V(), right: V() }));
  const middle = V(),
    rearMount = new T.Vector3(0, 0.88, -1.21);
  const straps = [],
    reins = [];
  const handEnds = [V(), V()];
  const starts = TEAM_LAYOUT.map(() => [V(), V()]);
  const bridles = TEAM_LAYOUT.map(() => ({ bit: V(), guide: V() }));
  for (let i = 0; i < 4; i++) {
    const bar = crossbars[i],
      side = i % 2 === 0 ? -1 : 1;
    straps[i] = [
      line(starts[i][0], bar.left, 0.013, 0.004, 0x6e472f),
      line(starts[i][1], bar.right, 0.013, 0.004, 0x6e472f),
      line(bar.center, i < 2 ? new T.Vector3(side * 0.62, 0.85, -1.1) : middle, 0.013, 0.004, 0x5d422f),
    ];
    const previous = i < 2 ? new T.Vector3(side * 0.47, 1.2, -1.32) : bridles[i - 2].guide;
    reins[i] = [
      line(previous, bridles[i].guide, 0.0085, 0.0036, 0x7a5137),
      line(bridles[i].guide, bridles[i].bit, 0.0085, 0.0036, 0x765139),
    ];
    if (i < 2) {
      // A fairlead on the cowl lifts the hand-to-team rein above the panel.
      const fairlead = new T.Mesh(rings, brass);
      fairlead.position.copy(previous);
      group.add(fairlead);
      reins[i].push(line(handEnds[i], previous, 0.01, 0.0043, 0x765139));
    }
  }
  const centerline = line(middle, rearMount, 0.01, 0.005, 0x4d4233);
  const segments = 7,
    sides = 4,
    verts = (segments + 1) * sides;
  const geometry = new T.BufferGeometry(),
    indices = [];
  const pos = new Float32Array(curves.length * verts * 3),
    norm = new Float32Array(pos.length),
    colors = new Float32Array(pos.length);
  for (let k = 0; k < curves.length; k++) {
    for (let j = 0; j <= segments; j++)
      for (let s = 0; s < sides; s++) {
        const idx = k * verts + j * sides + s,
          next = k * verts + j * sides + ((s + 1) % sides);
        if (j < segments) indices.push(idx, idx + sides, next, next, idx + sides, next + sides);
        curves[k].pigment.toArray(colors, idx * 3);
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
  function setBar(i, animal) {
    const bar = crossbars[i],
      p = animal.pose;
    const x = p.x + 1.49 * Math.sin(p.turn),
      y = p.y + 1.008 - 0.077 * (1 - p.tension),
      z = p.z + 1.49 * Math.cos(p.turn);
    bar.center.set(x, y, z);
    axis.set(Math.cos(p.turn), Math.sin(p.roll) * 0.5, -Math.sin(p.turn)).normalize();
    bar.left.copy(bar.center).addScaledVector(axis, -0.325);
    bar.right.copy(bar.center).addScaledVector(axis, 0.325);
    item.position.copy(bar.center);
    item.quaternion.setFromUnitVectors(T.Object3D.DEFAULT_UP, axis);
    item.updateMatrix();
    bars.setMatrixAt(i, item.matrix);
    for (let n = 0; n < fittingKeys.length; n++) {
      item.position.copy(bar[fittingKeys[n]]);
      item.updateMatrix();
      fittings.setMatrixAt(i * 3 + n, item.matrix);
    }
    const sockets = animal.sockets,
      s = i % 2 === 0 ? 'Left' : 'Right';
    starts[i][0].copy(sockets.traceLeft.point);
    starts[i][1].copy(sockets.traceRight.point);
    bridles[i].bit.copy(sockets['bit' + s].point);
    bridles[i].guide.copy(sockets['guide' + s].point);
    for (const idx of straps[i]) curves[idx].tension = p.tension;
    for (const idx of reins[i]) curves[idx].tension = i % 2 === 0 ? p.tensionLeft : p.tensionRight;
  }

  function update(state) {
    if (animals.length !== 4) return;
    group.visible = true;
    driverReinEndpoint(state, -1, handEnds[0]);
    driverReinEndpoint(state, 1, handEnds[1]);
    for (let i = 0; i < 4; i++) setBar(i, animals[i]);
    middle.copy(crossbars[2].center).lerp(crossbars[3].center, 0.5);
    middle.z += 0.55;
    middle.y -= 0.065;
    curves[centerline].tension = animals[2].pose.tension;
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
