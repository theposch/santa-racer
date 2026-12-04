import * as T from '/santa-racer/vendor/three.module.js';

const unitBox = new T.BoxGeometry();
const tubeShapes = new Map();
const glassColor = new T.Color();
const spec = {
  brick: {map:'power-station-brick', scale: .23, roughness:.91},
  stone: {map:'bridge-portland-stone', scale:.15, roughness:.88},
  glass: {map:'turbine-hall-glass', scale:.103, roughness:.27, metalness:.21, emissive:'#433b30', emissiveIntensity:.4},
  paint: {roughness:.69, metalness:.15},
  light: {roughness:.52, emissive:'#ffba69',emissiveIntensity:1.16},
  whiteLight: {roughness:.5,emissive:'#bde8ff',emissiveIntensity:.9},
};

function texture(name) {
  const map=new T.TextureLoader().load('/santa-racer/textures/'+name+'.webp');
  map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=4;
  return map;
}

function radial(top, bottom, sides, start) {
  const key=[top,bottom,sides,start].join('/');
  if (!tubeShapes.has(key)) {
    tubeShapes.set(key,new T.CylinderGeometry(top,bottom,1,sides,1,false,start));
  }
  return tubeShapes.get(key);
}

// Batch by surface. Real-world planar UVs keep brick courses continuous across projecting piers.
export class Architecture {
  constructor(name) {
    this.group=new T.Group();
    this.group.name=name;
    this.layers=new Map();
    this.transform=new T.Object3D();
    this.nm=new T.Matrix3();
    this.pos=new T.Vector3();
    this.normal=new T.Vector3();
  }
  part(surface,color,geometry,position,size,rotation=[0,0,0]) {
    if (!this.layers.has(surface))this.layers.set(surface,{p:[],n:[],uv:[],c:[],ix:[]});
    const target=this.layers.get(surface),base=target.p.length/3;
    const t=this.transform;
    t.position.fromArray(position);t.scale.fromArray(size);t.rotation.set(...rotation);t.updateMatrix();
    this.nm.getNormalMatrix(t.matrix);
    glassColor.set(color);
    const source=geometry.attributes;
    const scale=spec[surface].scale??.15;
    for (let i=0;i<source.position.count;i++) {
      const p=this.pos.fromBufferAttribute(source.position,i).applyMatrix4(t.matrix);
      const n=this.normal.fromBufferAttribute(source.normal,i).applyNormalMatrix(this.nm);
      target.p.push(p.x,p.y,p.z);target.n.push(n.x,n.y,n.z);
      target.c.push(glassColor.r,glassColor.g,glassColor.b);
      const x=Math.abs(n.x),y=Math.abs(n.y),z=Math.abs(n.z);
      if (y>x && y>z)target.uv.push(p.x*scale,p.z*scale);
      else target.uv.push((z>x ? p.x : p.z)*scale,p.y*scale*(surface==='glass'?.5:1));
    }
    const index=geometry.index;
    for (let i=0;i<(index?.count??source.position.count);i++)target.ix.push(base+(index?.getX(i)??i));
  }
  box(surface,color,x,y,z,w,h,d,rotation=[0,0,0]) {
    this.part(surface,color,unitBox,[x,y,z],[w,h,d],rotation);
  }
  column(surface,color,x,base,z,topRadius,bottomRadius,height,sides=16,start=0) {
    this.part(surface,color,radial(topRadius,bottomRadius,sides,start),[x,base+height/2,z],[1,height,1]);
  }
  beam(surface,color,start,end,width,depth=width) {
    const a=new T.Vector3(...start),b=new T.Vector3(...end),span=b.clone().sub(a);
    const quaternion=new T.Quaternion().setFromUnitVectors(T.Object3D.DEFAULT_UP,span.clone().normalize());
    const euler=new T.Euler().setFromQuaternion(quaternion);
    this.part(surface,color,unitBox,a.lerp(b,.5).toArray(),[width,span.length(),depth],[euler.x,euler.y,euler.z]);
  }
  finish() {
    for (const [kind,data] of this.layers) {
      const geo=new T.BufferGeometry();
      for(const [name,field,count] of [['position','p',3],['normal','n',3],['uv','uv',2],['color','c',3]]) {
        geo.setAttribute(name,new T.Float32BufferAttribute(data[field],count));
      }
      geo.setIndex(data.ix);geo.computeBoundingSphere();
      const {map,scale,...material}=spec[kind];
      const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({...material,vertexColors:true,map:map?texture(map):null}));
      mesh.name=kind;this.group.add(mesh);
    }
    this.layers.clear();
    return this.group;
  }
}
