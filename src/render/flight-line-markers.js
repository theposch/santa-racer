import { grazeSpray } from './line-contact.js';
import * as T from '/santa-racer/vendor/three.module.js';
import { buildLineMarkers, nearbyLines, postBands } from './line-marker-layout.js';

function geometryWriter() {
  const positions = [],
    colors = [];
  const palette = new Map();
  function colorFor(color) {
    if (!palette.has(color)) palette.set(color, new T.Color(color));
    return palette.get(color);
  }
  function triangle(a, b, c, color) {
    const tint = colorFor(color);
    for (const p of [a, b, c]) {
      positions.push(p[0], p[1], -p[2]);
      colors.push(tint.r, tint.g, tint.b);
    }
  }
  function quad(a, b, c, d, color) {
    triangle(a, b, c, color);
    triangle(a, c, d, color);
  }
  function finish(material) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    return new T.Mesh(geo, material);
  }
  return { triangle, quad, finish };
}
function cylinder(writer, x, y0, y1, d, r0, r1, color) {
  const facets = 10;
  for (let j = 0; j < facets; j++) {
    const a = (j * Math.PI * 2) / facets,
      b = ((j + 1) * Math.PI * 2) / facets;
    const lower = [x + r0 * Math.cos(a), y0, d + r0 * Math.sin(a)];
    const next = [x + r0 * Math.cos(b), y0, d + r0 * Math.sin(b)];
    const upper = [x + r1 * Math.cos(b), y1, d + r1 * Math.sin(b)];
    writer.quad(lower, next, upper, [x + r1 * Math.cos(a), y1, d + r1 * Math.sin(a)], color);
    writer.triangle([x, y1, d], upper, [x + r1 * Math.cos(a), y1, d + r1 * Math.sin(a)], color);
  }
}
function buildPylon(solid, lit, post, style) {
  const { x, side, baseY, topY, height, distance: d } = post;
  if (post.anchor) {
    const [ax, ay, ad] = post.anchor;
    cylinder(solid, ax, -0.16, ay, ad, 1.15, 0.86, '#343f46');
    cylinder(solid, ax, ay, ay + 0.21, ad, 0.86, 0.57, style.shell);
    cylinder(lit, ax, ay + 0.18, ay + 0.23, ad, 0.62, 0.61, style.led);
    const end = [ax, ay + 0.28, ad];
    solid.quad(
      [x - 0.027, baseY, d],
      [x + 0.027, baseY, d],
      [end[0] + 0.031, end[1], end[2]],
      [end[0] - 0.031, end[1], end[2]],
      '#47515b',
    );
  }
  for (const [v0, v1, r0, r1, key] of postBands) {
    cylinder(
      key === 'led' ? lit : solid,
      x,
      baseY + v0 * height,
      baseY + v1 * height,
      d,
      r0,
      r1,
      style[key],
    );
  }
  // This continuous guard defines the exact inside edge used by the graze solver.
  const edgeX = post.insideX,
    insideRail = edgeX + side * 0.048;
  lit.quad([edgeX, baseY, d], [insideRail, baseY, d], [insideRail, topY, d], [edgeX, topY, d], style.led);
  for (const v of [0.1, 0.49, 0.94]) {
    const y = baseY + v * height;
    solid.quad([edgeX, y, d], [x, y, d], [x, y + 0.072, d], [edgeX, y + 0.072, d], style.trim);
  }
  const [a, b, c, e, f] = post.flag;
  solid.triangle(a, b, c, style.flag);
  solid.triangle(a, c, e, style.shell);
  solid.triangle(a, e, f, style.flag);
  const p = post.stripe;
  lit.quad(p[0], p[1], p[2], p[3], style.stripe);
  lit.quad(p[3], p[4], p[5], p[6], style.stripe);
  lit.triangle(p[0], p[3], p[6], style.stripe);
  // A seam separates the pennant from its slim spreading arm at the upper eyelet.
  const edge = a.map((v, i) => (i === 1 ? v + 0.09 : v)),
    tip = b.map((v, i) => (i === 1 ? v + 0.09 : v));
  solid.quad(a, edge, tip, b, '#46515a');
}
function guidance(lit, points, color) {
  for (let i = 0; i < 2; i++) {
    const [a, b] = points.slice(i, i + 2);
    const edge = (v, dy) => [v[0], v[1] + dy, v[2]];
    lit.quad(edge(a, -0.1), edge(a, 0.1), edge(b, 0.1), edge(b, -0.1), color);
    // Give the projected chevron thickness from above in chase view.
    lit.quad(a, [a[0], a[1], a[2] - 0.18], [b[0], b[1], b[2] - 0.18], b, color);
  }
}
export function createFlightLineMarkers(scene, lines) {
  const markers = lines.map(buildLineMarkers),
    objects = new Map();
  const fabric = new T.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    metalness: 0.21,
    roughness: 0.52,
    side: T.DoubleSide,
  });
  const lamps = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: T.DoubleSide });
  const haloCanvas = document.createElement('canvas');
  haloCanvas.width = haloCanvas.height = 48;
  const ctx = haloCanvas.getContext('2d'),
    gradient = ctx.createRadialGradient(24, 24, 0, 24, 24, 24);
  gradient.addColorStop(0, 'rgba(255,255,255,.95)');
  gradient.addColorStop(0.19, 'rgba(255,255,255,.72)');
  gradient.addColorStop(0.52, 'rgba(255,255,255,.14)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 48, 48);
  const haloMap = new T.CanvasTexture(haloCanvas);
  const beacons = {};
  for (const key of ['fast', 'wide'])
    beacons[key] = new T.SpriteMaterial({
      map: haloMap,
      color: key === 'fast' ? 0xffca68 : 0x90d9df,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    });
  for (const marker of markers) {
    const group = new T.Group(),
      solid = geometryWriter(),
      lit = geometryWriter();
    for (const lane of marker.lanes) {
      lane.posts.forEach((post) => {
        buildPylon(solid, lit, post, lane.style);
        const lamp = new T.Sprite(beacons[lane.key]);
        lamp.position.set(post.x, post.topY, -post.distance);
        lamp.scale.setScalar(lane.key === 'fast' ? 2.65 : 2);
        group.add(lamp);
      });
      lane.chevrons.forEach((points) => guidance(lit, points, lane.style.led));
    }
    group.add(solid.finish(fabric), lit.finish(lamps));
    group.name = 'Timing pylons · ' + marker.name;
    group.visible = false;
    scene.add(group);
    objects.set(marker.id, group);
  }
  const spray = grazeSpray(lines);
  const sparksGeo = new T.BufferGeometry(),
    sparkPositions = new Float32Array(9 * 6);
  const positionsAttr = new T.BufferAttribute(sparkPositions, 3).setUsage(T.DynamicDrawUsage);
  sparksGeo.setAttribute('position', positionsAttr);
  sparksGeo.setDrawRange(0, 0);
  const sparks = new T.LineSegments(
    sparksGeo,
    new T.LineBasicMaterial({
      color: 0xffd196,
      toneMapped: false,
      transparent: true,
      opacity: 0.92,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  sparks.frustumCulled = false;
  scene.add(sparks);
  let visible = [];
  return {
    update(state) {
      const distance = state.distance,
        rays = spray(state);
      let index = 0;
      for (const pair of rays)
        for (const [x, y, d] of pair) {
          sparkPositions[index++] = x;
          sparkPositions[index++] = y;
          sparkPositions[index++] = -d;
        }
      sparks.visible = rays.length > 0;
      if (sparks.visible) {
        positionsAttr.needsUpdate = true;
        sparksGeo.setDrawRange(0, rays.length * 2);
      }
      const active = nearbyLines(markers, distance);
      for (const old of visible) if (!active.includes(old)) objects.get(old.id).visible = false;
      for (const entry of active) objects.get(entry.id).visible = true;
      visible = active;
    },
  };
}
