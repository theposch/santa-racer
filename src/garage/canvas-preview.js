// A CPU projection of the same workshop meshes keeps part previews available without WebGL.
import * as T from '/santa-racer/vendor/three.module.js';
import {projectSleigh} from '../render/canvas-projector.js';
import {workshopOrbit} from './orbit.js';
import { buildSleigh } from '../render/sleigh.js';

export function fallbackPreview(host, profile) {
  const canvas = document.createElement('canvas'),
    context = canvas.getContext('2d');
  canvas.setAttribute('aria-label', 'Drag to rotate the sleigh preview');
  host.append(canvas);
  const cam = new T.PerspectiveCamera(31, 1, 0.1, 30);
  const p = new T.Vector3();
  let model,frame=0,colors=new WeakMap();
  function draw() {
    frame = 0;
    if (!model || !context) return;
    const w = canvas.width,
      h = canvas.height,
      cx = w * 0.5,
      cy = h * 0.5;
    orbit.apply(cam,w,h);
    context.clearRect(0, 0, w, h);
    const projShadow = p.set(0, 0, 0).project(cam);
    const bottom = cy - projShadow.y * cy;
    context.save();
    context.translate(cx, bottom);
    context.scale(h * 0.48, h * 0.085);
    const grad = context.createRadialGradient(0, 0, 0.05, 0, 0, 1);
    grad.addColorStop(0, 'rgba(0,0,0,.7)');
    grad.addColorStop(1, 'transparent');
    context.fillStyle = grad;
    context.fillRect(-1, -1, 2, 2);
    context.restore();
    projectSleigh(context,model,cam,colors);
  }
  const redraw = () => {
    if (!frame) frame = requestAnimationFrame(draw);
  };
  const textureReady=()=>{colors=new WeakMap();redraw();};
  document.addEventListener('sleigh-material-ready',textureReady);
  const orbit=workshopOrbit(canvas,redraw);
  const resize = () => {
    canvas.width = Math.max(1, host.clientWidth);
    canvas.height = Math.max(1, host.clientHeight);
    redraw();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  const disposeMesh = () =>
    model?.traverse((m) => {
      m.geometry?.dispose();
      m.material?.dispose();
    });
  const update = (state) => {
    disposeMesh();
    model = buildSleigh(state, { driver: false });
    redraw();
  };
  update(profile);
  resize();
  return {
    update,
    zoom:orbit.zoom,
    rotate:orbit.rotate,
    dispose() {
      observer.disconnect();orbit.dispose();document.removeEventListener('sleigh-material-ready',textureReady);
      cancelAnimationFrame(frame);
      disposeMesh();
      canvas.remove();
    },
  };
}
