import * as T from '/santa-racer/vendor/three.module.js';
import { batchStatic } from './batch-static.js';
import { mat, mesh, box, oval, tube, cyl, sidePanel } from './sleigh-mesh.js';
import { outerShell, sidePoint, textureFile } from './sleigh-surfaces.js';
import { addFloorAndBodyFrame } from './sleigh-frame.js';
import { addDashboard, addDashboardNeedles } from './sleigh-dashboard.js';
import { lightLanterns } from './lantern-bloom.js';
import { addCarvings, addLivery } from './sleigh-carvings.js';
import { addModularKit } from './sleigh-kits.js';
import { addStern, addCargo } from './sleigh-tail.js';
import { addDriver } from './sleigh-driver.js';
import { addCoachwork, addSeat, addLantern } from './sleigh-coachwork.js';
import { addUnderglow } from './street-fx.js';

function addBody(g, m) {
  addFloorAndBodyFrame(g, m);
  outerShell(g, m);
  addCarvings(g, m);
  addStern(g, m);
  addCargo(g, m);
  for (const side of [-1, 1]) addLantern(g, m, side * 0.635, -1.11);
  addSeat(g, m);
  addCoachwork(g, m);
  addDashboard(g, m);
}
export function buildSleigh(
  profile = {},
  { cockpit = false, driver = true, batch = true, animatedDriver = false, aura = true } = {},
) {
  const g = new T.Group();
  g.name = 'Alpine-S01';
  const eq = profile?.equipped || {};
  const finishes = profile?.finishes || {};
  const metal = { brass: '#c6a064', silver: '#c3cbd1', black: '#3e464e' }[finishes.trim] || '#c6a064';
  const leather =
    { oxblood: '#542d29', saddle: '#995f32', pine: '#304638' }[finishes.upholstery] || '#542d29';
  const m = {
    paint: new T.MeshPhysicalMaterial({
      color: profile?.paint || '#a72832',
      metalness: 0.31,
      roughness: 0.232,
      clearcoat: 1,
      clearcoatRoughness: 0.12,
      map: textureFile('lacquer'),
    }),
    brass: mat(metal, 0.79, 0.39, {
      roughnessMap: textureFile('brass-orm', false),
      normalMap: textureFile('brass-normal', false),
      normalScale: new T.Vector2(0.13, 0.13),
    }),
    gold: mat('#deb377', 0.77, 0.32, { roughnessMap: textureFile('brass-orm', false) }),
    wood: mat('#ead6b3', 0.12, 0.405, { map: textureFile('walnut') }),
    leather: mat(leather, 0.04, 0.69, {
      map: textureFile('leather'),
      roughnessMap: textureFile('hide-orm', false),
      normalMap: textureFile('hide-normal', false),
      normalScale: new T.Vector2(0.33, 0.33),
    }),
    stitch: mat('#ae9275'),
    ivory: mat('#fcddb0'),
    steel: mat('#445159', 0.76, 0.29),
    black: mat('#1c2225', 0.4, 0.41),
    glow: mat('#ffe7b1', 0, 0.35, { emissive: '#ffc061', emissiveIntensity: 1.15 }),
  };
  m.wood.userData.textureName = 'walnut';
  m.leather.userData.textureName = 'leather';
  m.leather.userData.normalTextureName = 'hide-normal';
  m.brass.userData.normalTextureName = 'brass-normal';
  m.brass.userData.ormName = 'brass-orm';
  m.gold.userData.ormName = 'brass-orm';
  m.leather.userData.ormName = 'hide-orm';
  addModularKit(g, m, eq);
  const body = new T.Group();
  body.name = 'Lacquered coachwork and cabin';
  g.add(body);
  addBody(body, m);
  addLivery(g, m, finishes.decal);
  const attachArms = driver ? addDriver(g, cockpit, animatedDriver) : null;
  const assembled = batch ? batchStatic(g) : g;
  attachArms?.(assembled);
  addDashboardNeedles(assembled);
  if (batch) lightLanterns(assembled);
  if (!cockpit) addUnderglow(assembled, finishes, { aura });
  return assembled;
}
