import {buildBattersea, buildTowerBridge} from './london-heroes.js';
import * as T from '/santa-racer/vendor/three.module.js';
import {river,width,gateX} from './course.js';

const units={box:new T.BoxGeometry(1,1,1),round:new T.CylinderGeometry(.5,.5,1,20),cone:new T.ConeGeometry(.5,1,16),spire:new T.ConeGeometry(.5,1,4,1,false,Math.PI/4),sphere:new T.SphereGeometry(.5,24,16)};
const colors={pale:'#a19c97',stone:'#7d7b83',snow:'#c5d3e4',slate:'#293845',dark:'#202a37',brick:'#783f35',river:'#497c97',gold:'#b99a73',glass:'#41586b',amber:'#f5c881',lamp:'#ffdf9a',cool:'#c0e7fe',blue:'#86a8c5'};
class Structure{
 constructor(scene,x,d){this.group=new T.Group();this.group.position.set(x,0,-d);this.pos=d;this.parts=new Map();this.work=new T.Object3D();scene.add(this.group);}
 push(type,key,x,y,z,w,h,l,rx=0,ry=0,rz=0){
  const id=type+'|'+key;if(!this.parts.has(id))this.parts.set(id,[]);
  this.work.position.set(x,y,z);this.work.rotation.set(rx,ry,rz);this.work.scale.set(w,h,l);this.work.updateMatrix();this.parts.get(id).push(this.work.matrix.clone());
 }
 box(...p){this.push('box',...p);}
 cyl(k,x,y,z,r,h){this.push('round',k,x,y,z,r,h,r);}
 spire(k,x,base,z,r,h){this.push('spire',k,x,base+h/2,z,r,h,r);}
 cone(k,x,base,z,r,h){this.push('cone',k,x,base+h/2,z,r,h,r);}
 beam(k,a,b,w){const v=new T.Vector3().fromArray(a),end=new T.Vector3().fromArray(b),dir=end.clone().sub(v);
  const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.clone().normalize()),eu=new T.Euler().setFromQuaternion(q);
  const mid=v.lerp(end,.5);this.push('round',k,mid.x,mid.y,mid.z,w,dir.length(),w,eu.x,eu.y,eu.z);
 }
 finish(mats){for(const [id,ms] of this.parts){const [type,key]=id.split('|');const m=new T.InstancedMesh(units[type],mats[key],ms.length);ms.forEach((v,i)=>m.setMatrixAt(i,v));this.group.add(m);}this.parts.clear();}
}
function windows(p,x,y,z,cols,rows,spacing,ystore,w=.95,h=2.3){
 for(let i=0;i<cols;i++)for(let j=0;j<rows;j++)p.box((i+j)%4?'amber':'dark',x+(i-(cols-1)/2)*spacing,y+j*ystore,z,w,h,.23);
}
function crenels(p,x,y,z,w,l){
 for(let n=-w/2;n<=w/2;n+=2.2){for(const s of [-1,1])p.box('pale',x+n,y,z+s*l/2,1.1,1.3,.9);}
}
function clockTower(p){
 p.box('stone',0,23,0,10,46,10);p.box('pale',0,46,0,12.5,2,12.5);
 for(let x of [-4.4,-3,3,4.4])for(let z of [-5.1,5.1])p.box('gold',x,24,z,.45,41,.45);
 p.box('gold',0,53,0,12.4,13,12.4);
 for(const side of [-1,1]){
  for(const angle of [0,Math.PI/2]){
   const x=side*Math.sin(angle)*6.29,z=side*Math.cos(angle)*6.29;
   p.push('round','lamp',x,53,z,9.0,.32,9.0,Math.PI/2,0,-angle);
   const hx=x+Math.sin(angle)*side*.22,hz=z+Math.cos(angle)*side*.22;
   p.box('dark',hx,54.25,hz,.27,2.65,.36);
   p.beam('dark',[hx,53,hz],[hx+Math.cos(angle)*2.35,53.48,hz-Math.sin(angle)*2.35],.29);
  }
 }
 p.box('pale',0,61,0,13,2,13);p.spire('slate',0,62,0,16,8);
 p.box('gold',0,72,0,5,6,5);p.spire('slate',0,75,0,8,11);p.spire('gold',0,86,0,1.3,5);
 for(const z of [-6,6])for(const x of [-6,6])p.spire('gold',x,61,z,2.3,7);
 p.box('stone',-55,13.0,0,96,20,16);windows(p,-55,12,8.1,27,2,3.25,5.2,1.3,3.5);
 p.box('slate',-55,24.8,0,98,4.5,17);crenels(p,-55,28,0,96,16);
 for(let x=-102;x<-10;x+=12){p.spire('gold',x,25,8,1.8,7);p.box('pale',x,15,8.1,.8,20,.8);}
}
function cathedral(p){
 p.box('pale',0,13,0,37,22,80);p.box('slate',0,25,0,36,3,79);
 p.box('pale',0,18,0,73,17,28);for(let i=-28;i<=28;i+=5.4)p.cyl('pale',i,18,15.5,1.6,19);
 p.cyl('stone',0,34,0,39,17);p.cyl('snow',0,43.5,0,41,2.7);
 for(let i=0;i<32;i++){const t=i/32*Math.PI*2;p.cyl('pale',Math.sin(t)*19,36.6,Math.cos(t)*19,1.1,12.2);}
 p.push('sphere','slate',0,44,0,37.8,54,37.8);
 for(let i=0;i<16;i++){const a=i*Math.PI/8;let prev=[18.9*Math.sin(a),45,18.9*Math.cos(a)];for(let j=1;j<=6;j++){const t=j*Math.PI/12,r=Math.cos(t)*18.9,y=44+Math.sin(t)*27;const q=[r*Math.sin(a),y,r*Math.cos(a)];p.beam('pale',prev,q,.32);prev=q;}}
 p.cyl('gold',0,73,0,6,8);p.cone('slate',0,77,0,8,5);p.box('gold',0,83,0,.42,3,.42);p.box('gold',0,83.9,0,2,.4,.4);
 for(const x of [-15,15]){p.box('stone',x,23,34,9,22,9);p.cyl('pale',x,38,34,6.7,9);p.spire('slate',x,42,34,9,13);}
}
function eye(p){
 const r=51,cy=58;let prev=[r,cy,0];
 for(let i=1;i<=72;i++){const a=i*Math.PI/36,q=[Math.cos(a)*r,cy+Math.sin(a)*r,0];
  p.beam('cool',prev,q,.64);p.beam('blue',[prev[0]*.96,cy+(prev[1]-cy)*.96,0],[q[0]*.96,cy+(q[1]-cy)*.96,0],.36);
  if(i%2===0){p.beam('stone',[0,cy,-1.3],q,.16);p.push('sphere','cool',q[0],q[1],0,3.4,2.0,1.9);}
  prev=q;
 }p.beam('pale',[0,cy,-1],[-20,3,-10],2);p.beam('pale',[0,cy,-1],[22,3,-10],2);
}
function bridge(p){
 p.box('stone',0,8.0,0,320,3.5,13);for(let x=-133;x<=133;x+=38)p.box('pale',x,3.6,0,6.5,8,14.5);
 for(const z of [-6,6]){p.box('dark',0,10.5,z,320,.4,.33);
  for(let x=-147;x<154;x+=14){p.box('dark',x,12.2,z,.22,6,.22);p.push('sphere','lamp',x,15.2,z,1,1.25,1);}}
}
export function buildLandmarks(scene){
 const gs=[],mats={};
 for(const [key,col] of Object.entries(colors)){mats[key]=new T.MeshStandardMaterial({color:col,roughness:.65,metalness:.08});if(['cool','lamp','amber'].includes(key)){mats[key].emissive.set(col);mats[key].emissiveIntensity=.8;}}
 const place=(fn,d,x,angle=0)=>{const p=new Structure(scene,x,d);p.group.rotation.y=angle;fn(p);p.finish(mats);gs.push(p);};
 const placeHero=(builder,d,x,yaw)=>{
   const group=builder();group.position.set(x,0,-d);group.rotation.y=yaw;scene.add(group);
   gs.push({group,pos:d});
 };
 placeHero(buildBattersea,870,river(870)-width(870)-28,.13);
 place(clockTower,3400,river(3400)-width(3400)-22,-.3);
 place(eye,4030,river(4030)+width(4030)+18,.9);
 place(cathedral,7370,river(7370)-width(7370)-78,.05);
 placeHero(buildTowerBridge,11200,gateX(11200),-.08);
 for(const d of [870,2730,4000,5580,8130,9820,12750])place(bridge,d,river(d),.15*Math.cos(d));
 return {update(d){gs.forEach(p=>{p.group.visible=Math.abs(p.pos-d)<2250;if(p.group.visible)p.group.userData.updateRoute?.(d);});}};
}
