import { Vector3 } from '/santa-racer/vendor/three.module.js';
import { driverReinEndpoint } from './driver-pose.js';

const collarDraw = 1.69,
  halfBar = 0.325;
const vector = () => new Vector3();

// One route for every strap in both renderers. Socket position comes from the
// animated skeleton in WebGL or the matching baked skeleton frame in Canvas.
export function createTraceLayout() {
  const runs = [],
    axle = vector(),
    across = vector(),
    collar = vector();
  const junction = vector(),
    poleEye = new Vector3(0, 0.88, -1.21);
  const rearEyes = [new Vector3(-0.62, 0.85, -1.1), new Vector3(0.62, 0.85, -1.1)];
  const fairleads = [new Vector3(-0.47, 1.2, -1.32), new Vector3(0.47, 1.2, -1.32)];
  const hands = [vector(), vector()];
  const collars = Array.from({ length: 4 }, () => ({
    left: vector(),
    right: vector(),
    guide: vector(),
    bit: vector(),
  }));
  const crossbars = collars.map(() => ({ center: vector(), left: vector(), right: vector() }));
  function run(a, b, width, thickness, color, index, rein = false) {
    runs.push({ a, b, width, thickness, color, tension: 0.6, index, rein });
  }
  for (let i = 0; i < 4; i++) {
    const points = collars[i],
      bar = crossbars[i];
    run(points.left, bar.left, 0.013, 0.004, 0x6e472f, i);
    run(points.right, bar.right, 0.013, 0.004, 0x6e472f, i);
    run(bar.center, i < 2 ? rearEyes[i] : junction, 0.013, 0.004, 0x5d422f, i);
    run(i < 2 ? fairleads[i] : collars[i - 2].guide, points.guide, 0.0085, 0.0036, 0x7a5137, i, true);
    run(points.guide, points.bit, 0.0085, 0.0036, 0x765139, i, true);
    if (i < 2) run(hands[i], fairleads[i], 0.01, 0.0043, 0x765139, i, true);
  }
  run(collars[0].right, junction, 0.01, 0.0038, 0x6e472f, 0);
  run(collars[1].left, junction, 0.01, 0.0038, 0x6e472f, 1);
  run(junction, poleEye, 0.01, 0.005, 0x4d4233, 2);
  function update(animals, controls) {
    for (let i = 0; i < 4; i++) {
      const { sockets } = animals[i],
        points = collars[i],
        side = i % 2 === 0 ? 'Left' : 'Right';
      points.left.copy(sockets.traceLeft.point);
      points.right.copy(sockets.traceRight.point);
      points.bit.copy(sockets['bit' + side].point);
      points.guide.copy(sockets['guide' + side].point);
    }
    // The leaders load the pole at the wheel pair. This joint follows the wheel
    // collars as they enter the turn, keeping the centre trace around the corner.
    junction.copy(collars[0].right).lerp(collars[1].left, 0.5);
    junction.y -= 0.045;
    for (let i = 0; i < 4; i++) {
      const points = collars[i],
        bar = crossbars[i],
        hitch = i < 2 ? rearEyes[i] : junction;
      collar.copy(points.left).lerp(points.right, 0.5);
      axle.subVectors(hitch, collar);
      const available = axle.length();
      axle.multiplyScalar(1 / Math.max(available, 0.001));
      bar.center.copy(collar).addScaledVector(axle, Math.min(collarDraw, available * 0.85));
      // The bar swings perpendicular to the actual pulling direction; banking
      // collars tilt it without turning a fixed-length trace into elastic leather.
      across.subVectors(points.right, points.left);
      across.addScaledVector(axle, -across.dot(axle)).normalize();
      bar.left.copy(bar.center).addScaledVector(across, -halfBar);
      bar.right.copy(bar.center).addScaledVector(across, halfBar);
    }
    driverReinEndpoint(controls, -1, hands[0]);
    driverReinEndpoint(controls, 1, hands[1]);
    for (const line of runs) {
      const p = animals[line.index].pose;
      line.tension = line.rein ? (line.index % 2 === 0 ? p.tensionLeft : p.tensionRight) : p.tension;
    }
  }
  return { runs, crossbars, update, fairleads, junction, rearEyes };
}
