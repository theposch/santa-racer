// Authoring export. Run with node assets-src/sleigh/export.mjs [output-directory].
import {registerHooks} from 'node:module';
import {spawnSync} from 'node:child_process';
import {writeFileSync,mkdtempSync,mkdirSync,rmSync,renameSync} from 'node:fs';
import {join,dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const assets=dirname(fileURLToPath(import.meta.url));
registerHooks({resolve(spec,context,next) {
  return next(spec.startsWith('/vendor/')?new URL('../../public'+spec,import.meta.url).href:spec,context);
}});
const T=await import('../../public/vendor/three.module.js');
const {SLOTS,PARTS}=await import('../../src/domain/catalog.js');
const {KIT_SOCKETS}=await import('../../src/render/sleigh-kits.js');
const {buildSleigh}=await import('../../src/render/sleigh.js');

const blender=({x,y,z})=>[x,-z,y];
function ancestor(obj,property) {
  for(let parent=obj;parent;parent=parent.parent)if(parent.userData[property])return parent.userData[property];
  return null;
}
function exportMesh(obj) {
  const geom=obj.geometry;
  const position=geom.getAttribute('position'),normal=geom.getAttribute('normal'),uv=geom.getAttribute('uv');
  const verts=[],normals=[],triangles=[],uvs=[],p=new T.Vector3(),n=new T.Vector3();
  const basis=new T.Matrix3().getNormalMatrix(obj.matrixWorld);
  for(let i=0;i<position.count;i++){
    p.fromBufferAttribute(position,i).applyMatrix4(obj.matrixWorld);
    n.fromBufferAttribute(normal,i).applyNormalMatrix(basis);
    verts.push(blender(p));normals.push(blender(n));
    if(geom.userData.authoredUV&&uv)uvs.push([uv.getX(i),uv.getY(i)]);
    else if(Math.abs(n.y)>Math.abs(n.x)&&Math.abs(n.y)>Math.abs(n.z))uvs.push([p.z*.9,p.x*.9]);
    else if(Math.abs(n.z)>Math.abs(n.x))uvs.push([p.x*.9,p.y*.9]);
    else uvs.push([p.z*.9,p.y*.9]);
  }
  const idx=geom.getIndex(),count=idx?.count??position.count;
  for(let i=0;i<count;i+=3)triangles.push([idx?.getX(i)??i,idx?.getX(i+1)??i+1,idx?.getX(i+2)??i+2]);
  const m=obj.material;
  return {
    name:obj.name||geom.type.replace('Geometry',''),group:obj.parent.name,slot:ancestor(obj,'slot'),
    partId:ancestor(obj,'partId'),verts,normals,triangles,uvs,
    mat:{orm:m.userData.ormName??null,normal:m.userData.normalTextureName??null,normalScale:m.normalScale?.x??1,coatRoughness:m.clearcoatRoughness??0,
      color:m.color.toArray(),roughness:m.roughness,metalness:m.metalness,coat:m.clearcoat||0,
      emissive:m.emissive.toArray(),strength:m.emissiveIntensity,alpha:m.userData.alpha===true,
      texture:m.userData.textureName||(m.isMeshPhysicalMaterial?'lacquer':m.roughness===.63?'leather':null)},
  };
}
const pieces=[];
for(let tier=0;tier<3;tier++){
  const equipped=Object.fromEntries(SLOTS.map(slot=>[slot,PARTS.filter(p=>p.slot===slot)[tier].id]));
  const model=buildSleigh({equipped},{driver:false,batch:false});
  model.updateMatrixWorld(true);
  model.traverse(obj=>{if(obj.isMesh&&(tier===0||ancestor(obj,'partId')))pieces.push(exportMesh(obj));});
}

const output=resolve(process.argv[2]??assets);
mkdirSync(output,{recursive:true});
const temp=mkdtempSync(join(output,'.kit-build-'));
function runBlender(args) {
  const result=spawnSync('blender',['--background','--threads','2','--python-exit-code','1',...args],{stdio:'inherit'});
  if(result.error)throw result.error;
  if(result.status!==0)throw new Error('Blender returned '+result.status);
}
try{
  const json=join(temp,'geometry.json');
  const mounts=Object.fromEntries(SLOTS.map(slot=>{
    const {origin,feet}=KIT_SOCKETS[slot],convert=arr=>blender(new T.Vector3(...arr));
    return [slot,{origin:convert(origin),feet:feet.map(convert)}];
  }));
  writeFileSync(json,JSON.stringify({mounts,parts:PARTS.map(({slot,id,name})=>({slot,id,name})),pieces}));
  const blend=join(temp,'Alpine-S01.blend');
  runBlender(['--factory-startup','--python',join(assets,'save_blend.py'),'--',json,blend,resolve(assets,'../../public/textures')]);
  runBlender([blend,'--python',join(assets,'check_kit.py')]);
  renameSync(blend,join(output,'Alpine-S01.blend'));
}finally{rmSync(temp,{recursive:true,force:true});}
