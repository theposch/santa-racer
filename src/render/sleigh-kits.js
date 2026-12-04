import * as T from '/santa-racer/vendor/three.module.js';
import {PARTS,SLOTS} from '../domain/catalog.js';
import {addRunningGear} from './sleigh-chassis.js';
import {box,cyl,mat,mesh,sidePanel,tube} from './sleigh-mesh.js';

// Dimensions are metres in vehicle space. Y is up; the tow bar faces −Z.
// A paired slot uses one assembly datum so both runners or nozzles swap together.
export const KIT_SOCKETS = {
  drive:{origin:[0,.47,1.14],feet:[[-.23,.495,1.0],[.23,.495,1.0]]},
  runners:{origin:[0,.502,0],feet:[[-.64,.502,-.65],[.64,.502,-.65],[-.64,.502,.85],[.64,.502,.85]]},
  booster:{origin:[0,.65,1.31],feet:[[-.59,.755,1.10],[.59,.755,1.10]]},
  harness:{origin:[0,1.06,-1.17],feet:[[-.63,1.012,-1.12],[.63,1.012,-1.12]]},
  gear:{origin:[0,.73,.88],feet:[[-.53,.66,.88],[.53,.66,.88]]},
};
const variantParts = new Map(PARTS.map(part=>[part.id,part]));
const paired=[-1,1];

function drive(g,m,id) {
  const y=.397;
  box(g,m.steel,[0,.455,1.0],[.53,.043,.15],.008).name='Drive cradle crossmember';
  if(id==='stock-drive'){
    cyl(g,m.wood,[-.248,y,.99],[.248,y,.99],.059,.059,18).name='Ash transfer shaft';
    for(const s of paired){
      const x=s*.228;
      cyl(g,m.brass,[s*.210,y,.99],[s*.250,y,.99],.067,.067,20);
      box(g,m.steel,[x,.444,1.0],[.054,.087,.088],.009).name='Bolted pillow block';
      cyl(g,m.gold,[s*.248,y,.99],[s*.258,y,.99],.028,.027,12).name='Axle retainer cap';
      for(const z of [.967,1.031])
        cyl(g,m.brass,[x,.477,z],[x,.493,z],.009,.009,6);
    }
    return;
  }
  for(const s of paired){
    tube(g,m.brass,[[s*.228,.46,1],[s*.238,.412,1.08],[s*.2,y,1.14]],.022,7);
  }
  if(id==='quickstart') {
    // Twin low-inertia flywheels sit just aft of the stern, visible when tuned.
    for(const s of paired){
      const x=s*.168, z=1.48, centreY=.587;
      cyl(g,m.steel,[x,y,1.10],[x,centreY,z-.06],.052,.07,16);
      cyl(g,m.paint,[x,centreY,z-.06],[x,centreY,z],.143,.13,25);
      const wheel=mesh(g,new T.TorusGeometry(.106,.018,8,28),m.brass,[x,centreY,z+.012]);
      wheel.name='Lightened flywheel rim';
      for(let j=0;j<7;j++){
        const a=j*Math.PI*2/7;
        cyl(g,m.steel,[x,centreY,z+.024],[x+Math.sin(a)*.10,centreY+Math.cos(a)*.10,z+.012],.009);
      }
      cyl(g,m.gold,[x,centreY,z+.01],[x,centreY,z+.039],.032,.028,12);
    }
  } else {
    cyl(g,m.paint,[0,y,.82],[0,y,1.34],.101,.089,24).name='High ratio drive housing';
    for(let i=0;i<6;i++){
      const z=.87+i*.075;
      cyl(g,m.brass,[0,y,z],[0,y,z+.013],.11,.111,24);
    }
    cyl(g,m.steel,[0,y,1.28],[0,.585,1.46],.08,.14,20);
    cyl(g,m.paint,[0,.585,1.43],[0,.585,1.67],.16,.14,24).name='High geared tail cap';
    for(const z of [1.46,1.53,1.62]) cyl(g,m.brass,[0,.585,z],[0,.585,z+.019],.153,.15,24);
    cyl(g,m.steel,[0,.585,1.67],[0,.585,1.705],.075,.067,18);
  }
}

function booster(g,m,id) {
  const stock=id==='stock-booster',long=id==='afterglow',radius=stock?.069:long?.141:.123;
  const aft=stock?1.34:long?1.72:1.57,y=.65;
  const plasma=stock?m.gold:mat(long?'#dab3ff':'#78e4ff',.08,.26,{
    emissive:long?'#a254db':'#00a4f4',emissiveIntensity:1.3});
  for(const s of paired){
    const x=s*.59;
    cyl(g,m.steel,[x,.722,1.1],[x,.754,1.1],.047).name='Nozzle mount clevis';
    cyl(g,stock?m.wood:m.steel,[x,y,1.00],[x,y,aft-.06],radius,radius*1.09,22);
    cyl(g,m.brass,[x,y,aft-.068],[x,y,aft],radius*1.08,radius*1.28,22);
    cyl(g,m.black,[x,y,aft],[x,y,aft+.002],radius*1.09,radius*1.09,22);
    const ring=mesh(g,new T.TorusGeometry(radius*.69,radius*.086,6,28),plasma,[x,y,aft+.006]);
    ring.name=stock?'Enchanted brass aperture':'Boost ignition ring';
    if(stock){
      cyl(g,m.brass,[x,y,aft+.002],[x,y,aft+.008],radius*.49,radius*.46,16).name='Enchanted vent plate';
      for(let i=0;i<5;i++){
        const a=i*Math.PI*2/5,dx=.018*Math.cos(a),dy=.018*Math.sin(a);
        cyl(g,m.black,[x+dx,y+dy,aft+.008],[x+dx,y+dy,aft+.009],.006,.006,8);
      }
    }else{
      for(const f of [.18,.41,.74]){
        const z=1+(aft-1)*f;
        cyl(g,m.brass,[x,y,z],[x,y,z+.022],radius*1.12,radius*1.12,20);
      }
      for(let i=0;i<(long?8:4);i++){
        const a=i*Math.PI*2/(long?8:4), dx=Math.cos(a)*radius,dy=Math.sin(a)*radius;
        cyl(g,m.paint,[x+dx,y+dy,1.1],[x+dx,y+dy,aft-.11],.013,.019,6);
      }
    }
  }
}

function harness(g,m,id) {
  const stock=id==='stock-harness',steady=id==='steadyline';
  for(const s of paired){
    const x=s*.625,y=1.011;
    tube(g,m.leather,[[x,y,-1.08],[x-s*.029,y+.035,-1.19],[x-s*.05,y+.051,-1.36]],stock?.013:.022,10);
    const loop=mesh(g,new T.TorusGeometry(steady?.064:.044,stock?.009:.013,8,18),steady?m.steel:m.brass,[x-s*.05,1.07,-1.37]);
    loop.rotation.y=s*.33;loop.name=steady?'Stabiliser cheek ring':'Trace eye';
    if(!stock){
      const p=[x,y+.047,-1.16],q=[x-s*.05,1.08,-1.34];
      cyl(g,steady?m.black:m.brass,p,q,steady?.037:.022,steady?.032:.019);
      for(let j=0;j<(steady?4:2);j++){
        const z=-1.17-j*.035;
        cyl(g,m.gold,[x-s*.012*j,1.061+j*.004,z],[x-s*.012*j,1.064+j*.004,z-.012],.039,.039,12);
      }
    }
  }
}
function giftGear(g,m,id) {
  const quick=id==='quickrack',glide=id==='glidewrap';
  if(quick) {
    cyl(g,m.brass,[-.53,1.14,1.19],[.53,1.14,1.19],.016,.016,14).name='Quick-release crossbar';
    for(const s of paired) cyl(g,m.black,[s*.16,1.14,1.19],[s*.34,1.14,1.19],.024,.024,12);
  }
  for(const s of paired){
    const x=s*.53;
    tube(g,quick?m.steel:m.leather,[[x,.642,.88],[x,.71,.89],[x,.89,1.04],[x,.97,1.13]],quick?.027:.018,10);
    box(g,m.brass,[x,.82,.983],[.065,.036,.04],.004).name='Cargo strap buckle';
    if(quick){
      tube(g,m.steel,[[x,.65,.88],[x,.78,.98],[x,.99,1.17],[x,1.14,1.19]],.02,10);
      cyl(g,m.brass,[x,.91,.61],[x,.91,1.23],.023);
      for(const z of [.67,.94,1.16]) cyl(g,m.steel,[x-.038,.922,z],[x+.038,.922,z],.041,.041,12);
    } else if(glide){
      sidePanel(g,m.paint,x,[[.65,.71],[.75,.714],[1.21,1.19],[1.11,1.34],[.89,.987]],.022);
      tube(g,m.gold,[[x,.714,.65],[x,.72,.75],[x,1.19,1.21],[x,1.34,1.11]],.011,9);
    }
  }
}

const builders={drive,booster,harness,gear:giftGear,runners:(g,m,id)=>addRunningGear(g,m,{runners:id})};
export function addModularKit(root,materials,equipped={}) {
  for(const slot of SLOTS) {
    const candidate=variantParts.get(equipped[slot]);
    const partId=candidate?.slot===slot?candidate.id:'stock-'+slot;
    const {origin,feet}=KIT_SOCKETS[slot];
    const socket=new T.Group(),part=new T.Group(),fixed=new T.Group();
    socket.name='Socket.'+slot;
    socket.position.fromArray(origin);
    socket.userData.slot=slot;
    part.name='Part.'+partId;
    part.userData={slot,partId};
    fixed.name='Receiver.'+slot;
    builders[slot](part,materials,partId);
    for(const [index,[x,y,z]] of feet.entries()) {
      const dims=[.095,.022,.111];
      box(fixed,materials.steel,[x,y+.011,z],dims).name='Receiver.'+slot+'.'+index;
      box(part,materials.brass,[x,y-.011,z],dims).name='Foot.'+slot+'.'+index;
      for(const offset of [-.032,.032]){
        cyl(part,materials.steel,[x,y-.022,z+offset],[x,y-.031,z+offset],.014,.014,6).name='Captive hex bolt';
      }
    }
    for (const group of [fixed,part]) {
      for (const child of group.children)child.position.sub(socket.position);
      socket.add(group);
    }
    root.add(socket);
  }
}
