import { TEAM_LAYOUT, teamPose, traceSag } from './team-pose.js';

function loaded(image) {
  return image instanceof HTMLCanvasElement || (image.complete && image.naturalWidth);
}

export function buildCanvasTeam() {
  const animals = TEAM_LAYOUT.map(() => ({}));
  function draw(ctx, images, pilot, state, first, width, height) {
    const local = (x, y, z) => pilot.localPoint(x, y, z, width, height);
    const scaleAt = (x, y, z) => pilot.localScale(x, y, z, width, height);
    const { deer, chase, cabin } = images;
    for (let i = 0; i < animals.length; i++) teamPose(state, i, animals[i]);

    for (let i = animals.length - 1; i >= 0; i--) {
      const a = animals[i],
        rear = i >= 2 ? animals[i - 2] : null;
      const side = Math.sign(TEAM_LAYOUT[i].x);
      for (const strap of [-1, 1]) {
        const collar = { x: a.x + strap * 0.24 * a.scale, y: a.y + 0.99 * a.scale, z: a.z - 0.11 };
        const anchor = rear
          ? { x: rear.x + strap * 0.24 * rear.scale, y: rear.y + 0.99 * rear.scale, z: rear.z - 0.11 }
          : { x: side * 0.59 + strap * 0.087, y: 0.81, z: -1.1 };
        const length = Math.hypot(collar.x - anchor.x, collar.y - anchor.y, collar.z - anchor.z);
        const sag = traceSag(strap < 0 ? a.tensionLeft : a.tensionRight, length);
        const start = local(collar.x, collar.y, collar.z),
          end = local(anchor.x, anchor.y, anchor.z);
        const mid = local(
          (collar.x + anchor.x) * 0.5,
          (collar.y + anchor.y) * 0.5 - sag * 2,
          (collar.z + anchor.z) * 0.5,
        );
        ctx.beginPath();
        ctx.moveTo(start.x, start.y);
        ctx.quadraticCurveTo(mid.x, mid.y, end.x, end.y);
        ctx.strokeStyle = strap < 0 ? '#80563c' : '#533c30';
        ctx.lineWidth = Math.max(0.62, Math.min(2, scaleAt(a.x, a.y, a.z) * 0.024));
        ctx.stroke();
      }
      if (!loaded(deer)) continue;
      const anchorY = a.y + 1.2 * a.scale;
      const center = local(a.x, anchorY, a.z);
      const up = local(
        a.x - Math.sin(a.roll),
        anchorY + Math.cos(a.roll) * Math.cos(a.pitch),
        a.z + Math.sin(a.pitch),
      );
      const angle = Math.atan2(up.x - center.x, center.y - up.y);
      const tileW = deer.naturalWidth / 8,
        tileH = deer.naturalHeight / 8;
      const bodyHeight = 2.75 * a.scale * scaleAt(a.x, anchorY, a.z),
        bodyWidth = (bodyHeight * tileW) / tileH;
      ctx.save();
      ctx.translate(center.x, center.y);
      ctx.rotate(angle);
      // The rig faces away from the viewer. Turning changes the visible flank and
      // fore-aft silhouette in addition to the bank-specific baked gait.
      ctx.transform(1, 0, Math.sin(a.turn) * 0.16, Math.cos(a.pitch) * 0.96 + 0.04, 0, 0);
      ctx.drawImage(
        deer,
        Math.floor(a.phase * 8) * tileW,
        a.gaitRow * tileH,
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
    const imageWidth = first ? Math.min(width, height * 2.45) * 0.93 : scaleAt(0, 1, 0) * 4.8;
    const imageHeight =
      (imageWidth * (image.naturalHeight || image.height)) / (image.naturalWidth || image.width);
    ctx.save();
    ctx.translate(center.x, center.y);
    ctx.rotate(angle);
    if (first) {
      // The upper rail sits at the lower third of the cockpit image. It stays
      // attached to its hull, even when the horizon remains level in reduced motion.
      ctx.drawImage(image, -imageWidth * 0.5, -imageHeight * 0.42, imageWidth, imageHeight);
    } else {
      const faceChange = Math.sin(state.heading ?? 0) * 0.22;
      ctx.transform(1, 0, faceChange, 1, 0, 0);
      ctx.drawImage(image, -imageWidth * 0.47, -imageHeight * 0.56, imageWidth, imageHeight);
    }
    ctx.restore();
  }
  return { draw };
}
