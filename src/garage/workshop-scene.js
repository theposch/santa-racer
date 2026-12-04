import * as T from '/santa-racer/vendor/three.module.js';
import { ShopMesh, shopMaterials } from './shop-mesh.js';
import { buildRoom } from './shop-architecture.js';
import { servicePlatform,shopFloorMirror } from './shop-floor.js';

function lightPools(scene){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=96;
  const ctx=canvas.getContext('2d'),gradient=ctx.createRadialGradient(48,48,1,48,48,48);
  gradient.addColorStop(0,'rgba(255,255,255,.42)');gradient.addColorStop(.29,'rgba(255,255,255,.27)');
  gradient.addColorStop(.67,'rgba(255,255,255,.08)');gradient.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,96,96);
  const map=new T.CanvasTexture(canvas);
  const group=new T.Group();
  for(const [x,z,w,d,c] of [[3.2,-3.7,4.8,5.6,0xcb7f45],[-3.2,-3.7,4.8,5.6,0xcd8c4b],[-5.9,0,2.8,6.1,0x7ea3d0],[1,-5.55,5.1,2.5,0x91a9c3],[3.2,3.8,4.2,4.7,0xa36d44]]){
    const mat=new T.MeshBasicMaterial({map,color:c,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
    const glow=new T.Mesh(new T.PlaneGeometry(w,d),mat);
    glow.rotation.x=-Math.PI/2;glow.position.set(x,-.06,z);group.add(glow);
  }
  scene.add(group);return {group,map};
}

export function buildWorkshopScene(scene,renderer) {
  let disposed=false,refresh=true;
  const {material,textures}=shopMaterials(()=>{if(!disposed){refresh=true;mirror.dirty();}});
  const builder=new ShopMesh(material);
  buildRoom(builder);servicePlatform(builder);
  const room=builder.finish();
  const previousBackground=scene.background;scene.background=new T.Color('#193042');
  scene.add(room);
  const lighting=new T.Group();
  for(const [c,p,r,x,y,z] of [
    [0xffbc7e,29,11,3.2,3.61,-3.65],[0xffdbad,26,11,-3.2,3.61,1.1],
    [0x9bc8ff,18,10,-6.05,2.81,-.55],[0xffd3a0,20,10,3.2,3.61,4.12],
  ]){
    const lamp=new T.PointLight(c,p,r,2);lamp.position.set(x,y,z);lighting.add(lamp);
  }
  const key=new T.SpotLight(0xffdfac,35,12,.69,.64,2);
  key.position.set(1.75,4.45,1.30);key.target.position.set(0,.45,-.24);
  lighting.add(key,key.target);
  scene.add(lighting);
  const pool=lightPools(scene),gl=renderer.getContext();
  const info=gl.getExtension('WEBGL_debug_renderer_info');
  const gpu=info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  const software=/swiftshader|llvmpipe|softpipe|software/i.test(gpu);
  const mirror=software ? {dirty(){},update(){},dispose(){}} : shopFloorMirror(scene,renderer,material);
  const previousEnvironment=scene.environment;
  // Baked from the actual bay dimensions, window positions, wall art, and lamp layout.
  // Six live cube renders at garage entry would delay the first orbit on a phone.
  const radiance=new T.TextureLoader().load('/santa-racer/textures/workshop/room-radiance.webp',()=>{
    if(!disposed){refresh=true;mirror.dirty();}
  });
  radiance.mapping=T.EquirectangularReflectionMapping;
  radiance.colorSpace=T.SRGBColorSpace;
  scene.environment=radiance;scene.environmentIntensity=.92;
  return {
    needsRender(){return refresh;},
    update(camera,now){refresh=false;mirror.update(camera,now);},
    markDirty(){mirror.dirty();},
    dispose(){
      disposed=true;scene.environment=previousEnvironment;scene.background=previousBackground;
      room.removeFromParent();lighting.removeFromParent();pool.group.removeFromParent();
      room.children.forEach(o=>o.geometry.dispose());
      Object.values(material).forEach(m=>m.dispose());textures.forEach(t=>t.dispose());
      pool.group.children.forEach(o=>{o.geometry.dispose();o.material.dispose();});pool.map.dispose();
      mirror.dispose();radiance.dispose();
    },
  };
}
