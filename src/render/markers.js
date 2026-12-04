import * as T from '/santa-racer/vendor/three.module.js';
import { FLIGHT_LINES } from '../domain/flight-lines.js';
import { createFlightLineMarkers } from './flight-line-markers.js';
import { STAGE } from '../domain/stage.js';
import { PRECISION_RADIUS } from '../domain/line-gates.js';
import { gateOpening, roofGeometry, parcelLanding, stageGates } from './course.js';

const markerMaterial = (color) => new T.MeshBasicMaterial({ color, toneMapped: false });
function precisionBrackets() {
  const positions = [];
  const point = (angle) =>
    positions.push(Math.cos(angle) * PRECISION_RADIUS, Math.sin(angle) * PRECISION_RADIUS, 0);
  for (let corner = 0; corner < 4; corner++) {
    const center = Math.PI * (corner / 2 + 0.25);
    for (let step = 0; step < 4; step++) {
      const a = center + (step - 2) * 0.105;
      point(a);
      point(a + 0.105);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  return new T.LineSegments(geometry, new T.LineBasicMaterial({ color: 0xfff1c2, toneMapped: false }));
}
function gate(distance, split, brackets) {
  const opening = gateOpening(distance, split),
    g = new T.Group();
  g.position.set(opening.x, opening.y, -distance);
  const ring = new T.Mesh(
    new T.TorusGeometry(1, split ? 0.011 : 0.015, 6, 96, Math.PI * 1.87),
    markerMaterial(split ? '#fff0b7' : '#ffdc8f'),
  );
  ring.rotation.z = -Math.PI * 0.42;
  g.add(ring);
  g.scale.set(opening.radiusX, opening.radiusY, 1);
  const haze = new T.Mesh(
    new T.TorusGeometry(1, 0.045, 7, 96, Math.PI * 1.83),
    new T.MeshBasicMaterial({
      color: 0xffa93b,
      blending: T.AdditiveBlending,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }),
  );
  haze.rotation.copy(ring.rotation);
  g.add(haze);
  if (split) {
    const ticks = new T.InstancedMesh(new T.BoxGeometry(0.012, 0.055, 0.06), markerMaterial('#ffcd73'), 40);
    const ob = new T.Object3D();
    for (let j = 0; j < 40; j++) {
      const a = (j / 40) * Math.PI * 2;
      ob.position.set(Math.cos(a) * 1.035, Math.sin(a) * 1.035, 0);
      ob.rotation.z = a - Math.PI / 2;
      ob.updateMatrix();
      ticks.setMatrixAt(j, ob.matrix);
    }
    g.add(ticks);
  } else g.add(brackets.clone());
  return g;
}
function pad(target) {
  const roof = roofGeometry(target),
    g = new T.Group(),
    y = roof.y;
  g.position.set(roof.x, y, -roof.distance);
  const face = new T.TextureLoader().load('/santa-racer/textures/london-facades.webp');
  face.colorSpace = T.SRGBColorSpace;
  const house = new T.Mesh(
    new T.BoxGeometry(roof.halfWidth * 2 - 0.7, y - 2, roof.halfLength * 2 - 0.7),
    new T.MeshBasicMaterial({ map: face, color: 0xcccbd2 }),
  );
  house.position.y = -(y - 2) / 2;
  g.add(house);
  const ledge = new T.Mesh(
    new T.BoxGeometry(roof.halfWidth * 2, 0.4, roof.halfLength * 2),
    new T.MeshStandardMaterial({ color: 0xb4c2d0 }),
  );
  g.add(ledge);
  const ring = new T.Mesh(new T.RingGeometry(4.95, 5.25, 48), markerMaterial('#ffc16b'));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.27;
  g.add(ring);
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const bulb = new T.Mesh(new T.SphereGeometry(0.38, 8, 6), markerMaterial('#ffe7b4'));
      bulb.position.set(x * 8, 0.55, z * 7);
      g.add(bulb);
    }
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 128;
  const c = cv.getContext('2d');
  c.translate(64, 64);
  c.rotate(Math.PI / 4);
  c.fillStyle = 'rgba(60,40,27,.8)';
  c.fillRect(-35, -35, 70, 70);
  c.strokeStyle = '#ffcf86';
  c.lineWidth = 3;
  c.strokeRect(-35, -35, 70, 70);
  c.rotate(-Math.PI / 4);
  c.strokeStyle = '#fff2d8';
  c.lineWidth = 4;
  c.strokeRect(-15, -5, 30, 24);
  c.strokeRect(-18, -10, 36, 7);
  c.beginPath();
  c.moveTo(0, -9);
  c.lineTo(0, 18);
  c.moveTo(0, -9);
  c.bezierCurveTo(-30, -12, -14, -34, 0, -9);
  c.bezierCurveTo(12, -34, 30, -12, 0, -9);
  c.stroke();
  const tx = new T.CanvasTexture(cv);
  tx.colorSpace = T.SRGBColorSpace;
  const sprite = new T.Sprite(new T.SpriteMaterial({ map: tx, transparent: true, depthWrite: false }));
  sprite.position.y = 9;
  sprite.scale.setScalar(8);
  g.add(sprite);
  return { g, sprite, ring };
}
export function courseMarkers(scene) {
  const challenge = createFlightLineMarkers(scene, FLIGHT_LINES);
  const brackets = precisionBrackets();
  const gates = stageGates().map(({ d, split }) => gate(d, split, brackets));
  gates.forEach((x) => scene.add(x));
  const pads = STAGE.targets.map(pad);
  pads.forEach((p) => scene.add(p.g));
  const parcel = new T.Group(),
    pack = new T.Mesh(new T.BoxGeometry(0.63, 0.55, 0.62), new T.MeshStandardMaterial({ color: 0xa92e36 }));
  parcel.add(pack);
  for (const dims of [
    [0.085, 0.56, 0.64],
    [0.64, 0.56, 0.085],
  ])
    parcel.add(new T.Mesh(new T.BoxGeometry(...dims), new T.MeshStandardMaterial({ color: 0xe9ba76 })));
  scene.add(parcel);
  const reticle = new T.Mesh(new T.RingGeometry(2.8, 3.25, 36), markerMaterial('#aee6de'));
  reticle.rotation.x = -Math.PI / 2;
  scene.add(reticle);
  return {
    update(state) {
      challenge.update(state);
      for (const g of gates) {
        const delta = -g.position.z - state.distance;
        g.visible = delta > -14 && delta < 1150;
      }
      pads.forEach((p, i) => {
        const st = state.targets[i],
          ahead = st.distance - state.distance;
        p.g.visible = ahead < 780 && ahead > -75;
        p.sprite.visible = st.status === 'pending';
        p.sprite.scale.setScalar(Math.max(5, Math.min(25, ahead / 12)));
        p.ring.material.color.set(st.status === 'hit' ? '#a4e5b9' : '#ffc16b');
      });
      const aim = state.aim;
      reticle.visible = Boolean(aim && aim.meters < 480 && aim.meters > 0);
      if (reticle.visible) {
        reticle.position.set(aim.impactX, aim.endY + 0.4, -aim.impactDistance);
        reticle.material.color.set(aim.ready ? '#88ffbb' : '#bcdff6');
      }
      const drop = state.lastDrop;
      parcel.visible = !!drop && state.elapsed < drop.arrival;
      if (parcel.visible) {
        const f = (state.elapsed - drop.time) / Math.max(0.01, drop.arrival - drop.time),
          point = parcelLanding(drop, f);
        parcel.position.set(point.x, point.y, -point.distance);
        parcel.rotation.set(f * 3, f * 2, 0);
      }
    },
  };
}
