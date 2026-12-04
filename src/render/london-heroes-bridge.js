import * as T from '/santa-racer/vendor/three.module.js';
import {wallWashers} from './london-heroes-lights.js';
import { Architecture } from './london-heroes-mesh.js';

const ashlar='#ddd2b8', jamb='#ebdfc7', moulding='#e0d8c7', shade='#979586';
const slate='#4c6578', cyan='#5095b1', paleBlue='#a6c9da', navy='#314451', gold='#d7bc72';

function pointedWindow() {
  const shape=new T.Shape();
  shape.moveTo(-.5,0);shape.lineTo(.5,0);shape.lineTo(.5,.63);
  shape.quadraticCurveTo(.48,.81,0,1);shape.quadraticCurveTo(-.48,.81,-.5,.63);shape.closePath();
  return new T.ShapeGeometry(shape,4);
}
const lancet=pointedWindow();

function window(p,x,bottom,z,w,h,face) {
  const rot=[0,face>0?0:Math.PI,0];
  p.part('paint','#baad96',lancet,[x,bottom-.25,z],[w+.8,h+.8,1],rot);
  p.part('paint','#252f39',lancet,[x,bottom,z+face*.04],[w,h,1],rot);
  const inset=w*.37;
  for (const side of [-1,1]) {
    p.part('glass',side>0?'#d2c4a3':'#afc1c3',lancet,[x+side*inset*.60,bottom+.24,z+face*.08],[inset,h*.78,1],rot);
  }
  p.box('stone',jamb,x,bottom,z+face*.23,w+1,.35,.48);
  p.box('paint',shade,x,bottom+h*.33,z+face*.13,w*.88,.17,.24);
}

function roadPortal(p,x,face) {
  // Elliptic roadway arch, actual opening through the tower along the road axis.
  const shape=new T.Shape();
  shape.moveTo(-10.5,0);shape.lineTo(-6.4,0);shape.lineTo(-6.4,8.2);
  shape.bezierCurveTo(-6.4,13.0,-3.15,15.2,0,16.25);
  shape.bezierCurveTo(3.15,15.2,6.4,13,6.4,8.2);shape.lineTo(6.4,0);
  shape.lineTo(10.5,0);shape.lineTo(10.5,22.2);shape.lineTo(-10.5,22.2);shape.closePath();
  const shell=new T.ExtrudeGeometry(shape,{depth:1.65,bevelEnabled:false,curveSegments:6});
  p.part('stone',ashlar,shell,[x+face*7.5,10,0],[1,1,1],[0,face*Math.PI/2,0]);
  shell.dispose();
}

function cornerTurret(p,x,z) {
  p.column('stone',ashlar,x,8,z,2.56,2.95,35,8,Math.PI/8);
  p.column('stone',jamb,x,41.8,z,2.97,2.75,2.2,8,Math.PI/8);
  p.column('stone',ashlar,x,44,z,2.55,2.8,6.4,8,Math.PI/8);
  for(const y of [12.8,27,39.6,44.1,49,50.5])p.column('stone',moulding,x,y,z,2.89,2.86,.42,8,Math.PI/8);
  for(const side of [-1,1])p.box('paint','#324051',x+side*2.5,46.65,z,.35,3.15,.8);
  p.column('paint',slate,x,50.8,z,1.04,3.3,5.6,8,Math.PI/8);
  p.column('paint','#506579',x,56.4,z,.09,1.10,4.4,8,Math.PI/8);
  p.column('paint',gold,x,60.80,z,.07,.14,1.7,8);
  for(let i=0;i<8;i++) {
    const a=i*Math.PI/4+Math.PI/8;
    p.beam('paint','#a7a797',[x+3.0*Math.sin(a),50.8,z+3.0*Math.cos(a)],
      [x+.1*Math.sin(a),60.77,z+.1*Math.cos(a)],.105);
  }
}

function tower(p,x) {
  // River piers have cutwaters facing upstream and downstream.
  p.column('stone','#9a9181',x,-2.2,0,1,1,1,8);
  p.part('stone','#aeaa9c',new T.CylinderGeometry(1,1,1,8,1,false,Math.PI/8),[x,1.0,0],[16,6.5,20]);
  p.box('stone','#c6bca7',x,7.0,0,24.3,6.8,28.5);
  p.box('stone',moulding,x,10.3,0,25,.65,29.35);
  for(const face of [-1,1]) {
    roadPortal(p,x,face);
    // The longitudinal side walls sit beside the opening and retain their depth behind the windows.
    p.box('stone',ashlar,x,29,face*8.65,18.2,37.4,4.0);
  }
  p.box('stone',ashlar,x,38.5,0,18.3,19,19.6);
  for(const y of [11.2,22.8,32.2,40.3,44.7,47.7]) {
    for(const face of [-1,1])p.box('stone',moulding,x,y,face*10.72,18.8,.54,.76);
  }
  for(const face of [-1,1]) {
    const z=face*10.72;
    for(let j=-1;j<=1;j++) {
      window(p,x+j*4.02,14.35,z+face*.04,2.0,5.2,face);
      window(p,x+j*4.02,32.95,z+face*.04,2.45,6.2,face);
      window(p,x+j*4.02,41.15,z+face*.04,2.14,3.2,face);
    }
    window(p,x,24,z+face*.04,4.7,6.26,face);
    for(const sx of [-1,1]) {
      p.box('stone',jamb,x+sx*5.65,27.35,z+face*.12,.91,25.75,1.07);
      p.box('light','#d3aa79',x+sx*5.65,14.1,z+face*.83,.41,.27,.28);
      for(const y of [19.4,24.4,29.4,34.4,39.4])p.box('stone',moulding,x+sx*5.65,y,z+face*.44,1.05,.28,1.32);
    }
    for(let n=-4;n<=4;n++)p.box('stone',moulding,x+n*1.75,48.6,z+face*.25,1.16,1.6,1.3);
    // Main gable and its pierced lancet sit proud of the dark pyramidal slate roof.
    const gable=new T.Shape();
    gable.moveTo(-6,0);gable.lineTo(6,0);gable.lineTo(0,8.7);gable.closePath();
    const faceMesh=new T.ExtrudeGeometry(gable,{depth:.95,bevelEnabled:false});
    p.part('stone',jamb,faceMesh,[x,46.9,face*9.1],[1,1,1],[0,face>0?0:Math.PI,0]);
    faceMesh.dispose();
    window(p,x,48.2,face*10.14,3.2,4.6,face);
    p.beam('stone',moulding,[x-6,47,face*10.18],[x,55.9,face*10.18],.46);
    p.beam('stone',moulding,[x,55.9,face*10.18],[x+6,47,face*10.18],.46);
  }
  for(const sx of [-1,1])for(const sz of [-1,1])cornerTurret(p,x+sx*7.95,sz*9.35);
  p.part('paint',slate,new T.CylinderGeometry(.06,1,1,4,1,false,Math.PI/4),[x,56.15,0],[12.75,16.4,15.3]);
  p.column('paint',gold,x,64.3,0,.08,.13,2.8,8);
  p.box('paint','#a83b43',x+.75,66.11,0,1.5,.65,.06);
}

function suspension(p,sign) {
  const start=sign*55;
  for (const z of [-7.2,7.2]) {
    // Paired curved girders and their diagonals are confined to the two outer side spans.
    const point=(i,h)=>[start+sign*(i/18)*85,12.4+23.5*(1-i/18)**2+h,z];
    for(let i=0;i<18;i++) {
      const bottom=point(i,0),next=point(i+1,0),upper=point(i,1.35),upNext=point(i+1,1.35);
      p.beam('paint',cyan,bottom,next,.54,.85);p.beam('paint',paleBlue,upper,upNext,.37,.78);
      p.beam('paint','#c1d8df',i%2?bottom:upper,i%2?upNext:next,.22,.32);
      p.beam('whiteLight','#b0cbd7',upper,upNext,.08,.12);
      p.beam('paint',cyan,bottom,[bottom[0],10.4,z],.23,.32);
    }
    p.box('stone',moulding,sign*139,11.9,z,4.3,5.2,4.5);
    p.column('stone',ashlar,sign*139,14.2,z,1.5,2.43,2.8,8);
  }
}

function deck(p) {
  p.box('stone','#9c9c94',0,8.55,0,304,2.8,16.1);
  p.box('paint','#373d43',0,10.01,0,304,.22,12);
  p.box('paint','#a9b7bd',0,10.16,0,304,.05,.15);
  p.box('paint','#696c70',0,10.19,0,.24,.097,12);
  for(const z of [-7.6,7.6]) {
    p.box('stone',moulding,0,10.04,z,304,.53,2.53);
    p.box('paint',cyan,0,10.82,z,304,.30,.34);
    p.box('paint',paleBlue,0,11.89,z,304,.21,.35);
    for(let i=-74;i<=74;i++)p.box('paint',cyan,i*2.05,11.33,z,.11,1.06,.14);
    for(let i=-7;i<=7;i++){
      const x=i*18.7;
      p.column('paint',navy,x,10.36,z,.095,.14,3.2,8);
      p.column('paint',gold,x,13.55,z,.21,.147,.22,8);
      p.column('light','#ffcb80',x,13.77,z,.19,.29,.62,6);
      p.column('paint',navy,x,14.39,z,.03,.30,.27,6);
    }
  }
}

function walkways(p) {
  for(const z of [-4.8,4.8]) {
    p.box('paint',cyan,0,42.25,z,110,1.22,3.55);
    p.box('glass','#8fbed0',0,44.0,z,110,2.29,3.08);
    p.box('paint',paleBlue,0,45.35,z,110,.48,3.61);
    for(const face of [-1,1]){
      const zz=z+face*1.63;
      for(let j=0;j<28;j++) {
        const x=-55+.25+j*3.91;
        p.beam('paint','#c9d9df',[x,42.65,zz],[x+1.93,45.12,zz],.16);
        p.beam('paint','#c9d9df',[x+1.93,45.12,zz],[x+3.86,42.65,zz],.16);
        if(j%2===0)p.beam('paint',cyan,[x,42.4,zz],[x,45.17,zz],.19);
      }
      p.box('whiteLight','#bddeeb',0,45.54,zz,110,.10,.13);
    }
  }
}

function vehicle(bus,red) {
  const p=new Architecture(bus?'Double-deck bus':'Crossing vehicle');
  const body=red?'#a73136':'#274553';
  if(bus) {
    p.box('paint',body,0,1.85,0,8.35,3.6,2.22);
    p.box('paint','#c7bfa9',0,3.76,0,8.2,.18,2.17);
    for(const side of [-1,1])for(let i=0;i<8;i++)for(const y of [1.73,3.02]){
      p.box('paint',i%3===0?'#ca9a69':'#667b85',-3.46+i*.99,y,side*1.13,.85,.83,.06);
    }
  } else {
    p.box('paint',body,0,.52,0,3.81,.88,1.54);
    p.box('paint','#6e8492',.1,1.06,0,2.0,.52,1.38);
    p.box('paint',body,.14,1.35,0,1.83,.105,1.35);
  }
  for(const z of [-.61,.61])p.box('paint','#f1ddb4',bus?4.19:1.92,.58,z,.08,.22,.3);
  return p.finish();
}

export function buildTowerBridge() {
  const p=new Architecture('Tower Bridge');
  deck(p);walkways(p);
  for(const sign of [-1,1]){tower(p,sign*55);suspension(p,sign);}
  const lamps=[];
  for(const x of [-55,55])for(const side of [-1,1]){
    for(const dx of [-5.8,5.8]) lamps.push([x+dx,14.1,side*11.16,side>0?0:Math.PI,4.1,22]);
    for(const dx of [-7.95,7.95]) lamps.push([x+dx,10.75,side*12.00,side>0?0:Math.PI,4.4,25]);
  }
  const group=wallWashers(p.finish(),lamps),bus=vehicle(true,true),car=vehicle(false,false);
  group.add(bus,car);
  group.userData.updateRoute=d=>{
    bus.position.set((d*.11+60)%265-132,10.17,2.3);
    car.rotation.y=Math.PI;
    car.position.set(132-(d*.19+83)%265,10.17,-2.3);
  };
  group.userData.updateRoute(0);
  return group;
}
