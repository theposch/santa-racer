import * as T from '/santa-racer/vendor/three.module.js';

const unit = new T.BoxGeometry();
const face = new T.PlaneGeometry(1, 1);
const metal = '#737575', black = '#343836';
const s = '/santa-racer/textures/workshop/';
const configs = {
  floor: {map: 'shop-floor', roughnessMap:'shop-roughness', size: .26, roughness:.85,metalness:.22},
  deck: {map:'shop-deck',roughnessMap:'shop-roughness',size:.56,roughness:.90,metalness:.38},
  brick: {map:'shop-brick',size:.68,roughness:.96},
  wood: {map:'shop-timber',size:.42,roughness:.66,metalness:.04},
  steel: {map:'shop-steel',size:.50,roughness:.45,metalness:.52},
  paint: {roughness:.52,metalness:.26},
  toolboard: {map:'shop-tools',roughness:.58},
  shelf: {map:'shop-shelving',roughness:.60},
  outside: {map:'arctic-night',unlit:true},
  bulb: {unlit:true},
};

export function shopMaterials(onLoad) {
  const manager=new T.LoadingManager(onLoad);
  const loader=new T.TextureLoader(manager);
  const textures=[];
  const material={};
  function load(name,color) {
    const existing=textures.find(t=>t.name===name);if(existing)return existing;
    const t=loader.load(s+name+'.webp');t.name=name;
    if(color)t.colorSpace=T.SRGBColorSpace;
    t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;
    textures.push(t);return t;
  }
  for(const [key,{map,roughnessMap,size,unlit,...opt}] of Object.entries(configs)){
    const args={...opt,vertexColors:true};
    if(map)args.map=load(map,true);
    if(roughnessMap)args.roughnessMap=load(roughnessMap,false);
    material[key]=unlit?new T.MeshBasicMaterial(args):new T.MeshStandardMaterial(args);
  }
  return {material,textures};
}

// Build the room as batched surfaces. Texture planes keep their authored UVs;
// physical materials are projected in meters, including on bevels and beams.
export class ShopMesh {
  constructor(material) {
    this.material=material;this.batches=new Map();
    this.local=new T.Matrix4();this.transform=new T.Object3D();
    this.world=new T.Matrix4();this.nm=new T.Matrix3();
    this.p=new T.Vector3();this.n=new T.Vector3();this.tint=new T.Color();
    this.radials=new Map();
  }
  wall(x,z,yaw) {
    this.local.makeRotationY(yaw).setPosition(x,0,z);
  }
  part(surface,color,geometry,position,scale,rotation=[0,0,0]){
    const batch=this.batches.get(surface)??{p:[],n:[],c:[],uv:[],ix:[]};
    this.batches.set(surface,batch);
    const bs=batch.p.length/3,tr=this.transform;
    tr.position.fromArray(position);tr.scale.fromArray(scale);tr.rotation.set(...rotation);tr.updateMatrix();
    this.world.multiplyMatrices(this.local,tr.matrix);this.nm.getNormalMatrix(this.world);this.tint.set(color);
    const src=geometry.attributes,texScale=configs[surface].size;
    for(let i=0;i<src.position.count;i++){
      const p=this.p.fromBufferAttribute(src.position,i).applyMatrix4(this.world);
      const n=this.n.fromBufferAttribute(src.normal,i).applyNormalMatrix(this.nm);
      batch.p.push(p.x,p.y,p.z);batch.n.push(n.x,n.y,n.z);
      batch.c.push(this.tint.r,this.tint.g,this.tint.b);
      if(texScale){
        const ax=Math.abs(n.x),ay=Math.abs(n.y),az=Math.abs(n.z);
        const u=ay>ax&&ay>az?p.x:(ax>az?p.z:p.x);
        const v=ay>ax&&ay>az?p.z:p.y;
        batch.uv.push(u*texScale,v*texScale);
      } else batch.uv.push(src.uv?.getX(i)??0,src.uv?.getY(i)??0);
    }
    for(let i=0;i<(geometry.index?.count??src.position.count);i++)batch.ix.push(bs+(geometry.index?.getX(i)??i));
  }
  box(m,c,x,y,z,w,h,d,rotation=[0,0,0]) {this.part(m,c,unit,[x,y,z],[w,h,d],rotation);}
  panel(m,c,x,y,z,w,h,rotation=[0,0,0]) {this.part(m,c,face,[x,y,z],[w,h,1],rotation);}
  cylinder(m,c,x,y,z,rt,rb,h,sides=16,rotation=[0,0,0]){
    const key=[rt,rb,sides].join('/');
    if(!this.radials.has(key))this.radials.set(key,new T.CylinderGeometry(rt,rb,1,sides));
    this.part(m,c,this.radials.get(key),[x,y,z],[1,h,1],rotation);
  }
  beam(m,c,a,b,w,d=w){
    const start=new T.Vector3(...a),end=new T.Vector3(...b),dir=end.clone().sub(start);
    const q=new T.Quaternion().setFromUnitVectors(T.Object3D.DEFAULT_UP,dir.clone().normalize());
    const e=new T.Euler().setFromQuaternion(q);
    this.box(m,c,...start.lerp(end,.5).toArray(),w,dir.length(),d,[e.x,e.y,e.z]);
  }
  torus(m,c,x,y,z,radius,wire,rot=[0,0,0],arc=Math.PI*2){
    const shape=new T.TorusGeometry(radius,wire,6,40,arc);
    this.part(m,c,shape,[x,y,z],[1,1,1],rot);shape.dispose();
  }
  finish(){
    const g=new T.Group();g.name='North Pole flight workshop';
    for(const [surface,b] of this.batches){
      const geo=new T.BufferGeometry();
      for(const [key,source,sz] of [['position','p',3],['normal','n',3],['uv','uv',2],['color','c',3]]){
        geo.setAttribute(key,new T.Float32BufferAttribute(b[source],sz));
      }
      geo.setIndex(b.ix);geo.computeBoundingSphere();
      const mesh=new T.Mesh(geo,this.material[surface]);
      mesh.name=surface;
      mesh.receiveShadow=surface==='deck'||surface==='floor'||surface==='steel'||surface==='wood';
      g.add(mesh);
    }
    for(const geom of this.radials.values())geom.dispose();
    return g;
  }
}

export function workshopBench(p,start,width=3.3){
  const x=start,w=width;
  p.box('steel','#655a54',x,.99,.64,w, .12,1.13);
  p.box('wood','#dcc8ac',x,1.065,.64,w+.07,.074,1.18);
  p.box('steel','#b7a182',x,1.059,1.24,w,.045,.032);
  for(const side of [-1,1])for(const z of [.16,1.12])p.box('steel',black,x+side*(w/2-.11),.47,z,.13,.95,.13);
  p.box('wood','#b2a18c',x,.23,.65,w-.15,.075,1);
  p.box('paint','#722d27',x-w*.23,.65,.68,w*.43,.66,.87);
  for(let i=0;i<4;i++){
    const y=.42+i*.15;
    p.box('paint','#a24b3b',x-w*.23,y,1.12,w*.4,.133,.11);
    p.box('steel','#dad1bc',x-w*.23,y+.033,1.19,w*.27,.026,.043);
  }
  // Industrial screw vise with twin jaws, lead screw handle and anchored base.
  const v=x+w*.28;
  p.cylinder('steel','#465c60',v,1.12,1.00,.10,.16,.09);
  p.box('paint','#597276',v,1.23,.99,.27,.16,.33);
  p.box('paint','#769195',v,1.33,.87,.29,.19,.11);
  p.box('paint','#526e74',v,1.33,1.11,.29,.19,.10);
  for(const z of [.89,1.09])p.box('steel','#b7b9b3',v,1.425,z,.302,.08,.05);
  p.cylinder('steel',metal,v,1.25,1.22,.035,.035,.30,12,[Math.PI/2,0,0]);
  p.beam('steel','#c5c0a9',[v-.10,1.17,1.37],[v+.10,1.32,1.37],.018);
  for(const [i,r] of [[0,.095],[1,.086],[2,.065]]){
    const xx=x-w*.24+i*.22,ht=.18+i*.055;
    p.cylinder('paint',['#a36849','#72816d','#b79564'][i],xx,1.106+ht/2,.48,r,r,ht,20);
    p.cylinder('steel','#b1ac9e',xx,1.115+ht,.48,r+.004,r+.004,.022,20);
  }
}

export function toolWall(p,x,y,width,height,category){
  p.box('wood','#8c7961',x,y,.19,width+.12,height+.13,.18);
  p.panel(category,'#b1a597',x,y,.294,width,height);
  for(const side of [-1,1]){
    p.box('steel',metal,x+side*width/2,y,.32,.045,height+.11,.045);
    p.box('steel',black,x,y+side*height/2,.32,width+.05,.05,.055);
  }
  p.box('steel',black,x,y+height/2+.11,.45,width+.15,.10,.30);
  p.box('bulb','#ffe2af',x,y+height/2+.05,.53,width-.07,.035,.075);
}

export function hose(p,x,y){
  p.box('steel',black,x,y,.34,.6,.16,.35);
  for(let i=0;i<4;i++)p.torus('paint',i%2?'#262626':'#706354',x+.012*i,y-.14-i*.007,.53+i*.024,.335-.006*i,.022);
  p.beam('paint',black,[x+.286,y-.2,.6],[x+.31,y-.85,.61],.04);
  p.cylinder('steel','#a58b67',x+.31,y-.89,.61,.031,.024,.13,12);
}
