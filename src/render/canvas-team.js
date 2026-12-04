import { Vector3, Euler, Quaternion } from '/santa-racer/vendor/three.module.js';
import { TEAM_LAYOUT, teamPose, traceSag } from './team-pose.js';
import { createTraceLayout } from './tow-harness-layout.js';
import { SOCKET_FRAMES, SOCKET_NAMES } from './reindeer-socket-frames.js';

function loaded(image) {
  return image && (image instanceof HTMLCanvasElement || (image.complete && image.naturalWidth));
}

// Signed azimuth between the animal's back and the eye, independent of gaze.
// The actual Blender turn views preserve the head, shoulder and antler silhouette.
export function spriteFacing(pose, eye, out = {}) {
  const bearing = Math.atan2(pose.x - eye.x, eye.z - pose.z);
  const relative = -pose.turn - bearing;
  const incidence = Math.atan2(Math.sin(relative), Math.cos(relative));
  const degrees = (Math.abs(incidence) * 180) / Math.PI;
  out.angle = degrees > 36 ? 48 : degrees > 12 ? 24 : 0;
  out.flip = incidence < 0;
  return out;
}

function canvasAnimal() {
  const sockets = Object.fromEntries(SOCKET_NAMES.map((name) => [name, { point: new Vector3() }]));
  return { pose: {}, sockets, center: new Vector3(), up: new Vector3(), facing: {}, frame: 0 };
}

export function buildCanvasTeam() {
  const animals = TEAM_LAYOUT.map(canvasAnimal),
    layout = createTraceLayout();
  const eye = new Vector3(),
    rotation = new Quaternion(),
    angles = new Euler(0, 0, 0, 'YXZ'),
    origin = new Vector3();
  const mid = new Vector3();
  function draw(ctx, images, pilot, state, first, width, height) {
    const local = (x, y, z) => pilot.localPoint(x, y, z, width, height);
    const scaleAt = (x, y, z) => pilot.localScale(x, y, z, width, height);
    const { deer, chase, cabin } = images;
    pilot.hull.worldToLocal(eye.copy(pilot.camera.position));
    for (let i = 0; i < animals.length; i++) {
      const animal = animals[i],
        p = teamPose(state, i, animal.pose);
      spriteFacing(p, eye, animal.facing);
      animal.frame = Math.min(7, Math.floor(p.phase * 8));
      const sample = SOCKET_FRAMES[p.gaitRow][animal.frame];
      origin.set(p.x, p.y, p.z);
      rotation.setFromEuler(angles.set(p.pitch, p.turn, p.roll, 'YXZ'));
      for (let n = 0; n < SOCKET_NAMES.length; n++)
        animal.sockets[SOCKET_NAMES[n]].point
          .fromArray(sample, n * 3)
          .multiplyScalar(0.001 * p.scale)
          .applyQuaternion(rotation)
          .add(origin);
      animal.center
        .set(0, 1.2 * p.scale, -0.06 * p.scale)
        .applyQuaternion(rotation)
        .add(origin);
      animal.up.set(0, 1, 0).applyQuaternion(rotation).add(animal.center);
    }
    layout.update(animals, state);
    for (const line of layout.runs) {
      const { a, b } = line,
        start = local(a.x, a.y, a.z),
        end = local(b.x, b.y, b.z);
      mid.copy(a).lerp(b, 0.5);
      mid.y -= 2 * traceSag(line.tension, a.distanceTo(b));
      const m = local(mid.x, mid.y, mid.z);
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.quadraticCurveTo(m.x, m.y, end.x, end.y);
      ctx.strokeStyle = line.rein ? '#856044' : '#624935';
      ctx.lineWidth = Math.min(2.4, Math.max(0.55, scaleAt(mid.x, mid.y, mid.z) * 2 * line.width));
      ctx.stroke();
    }
    for (const bar of layout.crossbars) {
      const { left, right, center } = bar,
        a = local(left.x, left.y, left.z),
        b = local(right.x, right.y, right.z);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = '#8e6946';
      ctx.lineWidth = Math.max(0.85, scaleAt(center.x, center.y, center.z) * 0.042);
      ctx.stroke();
    }
    for (let i = animals.length - 1; i >= 0; i--) {
      const animal = animals[i],
        p = animal.pose,
        { angle, flip } = animal.facing;
      const requested = angle === 48 ? images.deer48 : angle === 24 ? images.deer24 : deer;
      const atlas = loaded(requested) ? requested : deer;
      if (!loaded(atlas)) continue;
      const c = animal.center,
        u = animal.up,
        center = local(c.x, c.y, c.z),
        up = local(u.x, u.y, u.z);
      const tileW = atlas.naturalWidth / 8,
        tileH = atlas.naturalHeight / 8;
      const bodyHeight = 2.75 * p.scale * scaleAt(c.x, c.y, c.z),
        bodyWidth = (bodyHeight * tileW) / tileH;
      const mirror = angle > 0 && flip && atlas !== deer;
      const row = mirror && p.gaitRow === 4 ? 5 : mirror && p.gaitRow === 5 ? 4 : p.gaitRow;
      ctx.save();
      ctx.translate(center.x, center.y);
      ctx.rotate(Math.atan2(up.x - center.x, center.y - up.y));
      if (mirror) ctx.scale(-1, 1);
      ctx.drawImage(
        atlas,
        animal.frame * tileW,
        row * tileH,
        tileW,
        tileH,
        -bodyWidth * 0.5,
        -bodyHeight * 0.5,
        bodyWidth,
        bodyHeight,
      );
      ctx.restore();
    }
    const image = first ? cabin : chase;
    if (!loaded(image)) return;
    const center = first ? local(0, 1.01, -1.04) : local(0, 1.0, 0);
    const up = first ? local(0, 1.2, -1.04) : local(0, 1.4, 0);
    const angle = Math.atan2(up.x - center.x, center.y - up.y);
    // The portrait lens is limited by phone width. Project the width of the
    // cockpit at the cowl instead of shrinking the driver's seat into a decal.
    const upright = Math.max(0, Math.min(1, (height / width - 0.75) / 0.75));
    const cockpitWidth = Math.max(
      Math.min(width, height * 2.45) * 0.93,
      upright * scaleAt(0, 1.01, -1.04) * 3.25,
    );
    const imageWidth = first ? cockpitWidth : scaleAt(0, 1, 0) * 4.8;
    const imageHeight =
      (imageWidth * (image.naturalHeight || image.height)) / (image.naturalWidth || image.width);
    ctx.save();
    ctx.translate(center.x, center.y);
    ctx.rotate(angle);
    if (first) {
      // The rail sits 165px below the top of the 900px-wide stock projection.
      // Extending the render down through the footwell preserves this anchor.
      ctx.drawImage(image, -imageWidth * 0.5, -imageWidth * (165 / 900), imageWidth, imageHeight);
    } else {
      const faceChange = Math.sin(state.heading ?? 0) * 0.22;
      ctx.transform(1, 0, faceChange, 1, 0, 0);
      ctx.drawImage(image, -imageWidth * 0.47, -imageHeight * 0.56, imageWidth, imageHeight);
    }
    ctx.restore();
  }
  return { draw };
}
