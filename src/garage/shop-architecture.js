import * as T from '/santa-racer/vendor/three.module.js';
import {workshopBench,toolWall,hose} from './shop-mesh.js';

const iron='#686c6b',dark='#414747',brass='#b29461';
function arcticWindow(p,x,bottom,width,height){
  const half=width/2,rise=Math.min(height*.25,width*.24),top=height-rise;
  const shape=new T.Shape();
  shape.moveTo(-half,0);shape.lineTo(half,0);shape.lineTo(half,top);
  shape.bezierCurveTo(half,top+rise*.63,half*.48,height,0,height);
  shape.bezierCurveTo(-half*.48,height,-half,top+rise*.63,-half,top);
  shape.closePath();
  const geo=new T.ShapeGeometry(shape,28);
  const pos=geo.attributes.position, uv=geo.attributes.uv;
  for(let i=0;i<pos.count;i++)uv.setXY(i,pos.getX(i)/width+.5,pos.getY(i)/height);
  p.part('outside','#8593a1',geo,[x,bottom,.16],[1,1,1]);geo.dispose();
  p.box('wood','#b7ada1',x,bottom-.055,.31,width+.24,.12,.50);
  for(const s of [-1,1]){
    p.box('steel',dark,x+s*(half+.015),bottom+top*.5,.245,.09,top,.20);
    for(let i=0;i<14;i++){
      const a=i*Math.PI/28,b=(i+1)*Math.PI/28;
      p.beam('steel',iron,[x+s*half*Math.cos(a),bottom+top+rise*Math.sin(a),.25],
        [x+s*half*Math.cos(b),bottom+top+rise*Math.sin(b),.25],.086,.16);
    }
  }
  const count=Math.max(3,Math.round(width/.78));
  for(let i=1;i<count;i++){
    const dx=-half+i*width/count,maxY=top+rise*Math.sqrt(1-(dx/half)**2);
    p.box('steel',dark,x+dx,bottom+maxY*.5,.24,.045,maxY,.13);
    p.box('steel','#a1a19b',x+dx-.012,bottom+maxY*.5,.312,.010,maxY,.013);
  }
  for(const y of [height*.26,height*.54,top])p.box('steel',iron,x,bottom+y,.245,width,.054,.15);
}

function roomShell(p) {
  // Four walls have separate physical layouts: inspection glazing, machining bay,
  // carriage doors, and an assembly wall of storage and timber panelling.
  for(const [x,z,yaw] of [[-7,0,Math.PI/2],[0,-7,0],[7,0,-Math.PI/2],[0,7,Math.PI]]){
    p.wall(x,z,yaw);
    p.box('brick','#a59588',0,2.84,-.12,14.14,5.8,.22);
    p.box('steel','#545d5b',0,.09,.04,14.1,.21,.16);
    for(let i=-2;i<=2;i++) {
      const xx=i*3.22;
      p.box('wood','#b69b7f',xx,2.76,.14,.22,5.6,.31);
      p.box('steel','#777b78',xx,.38,.17,.25,.60,.33);
      p.box('wood','#b8a88b',xx,5.49,.23,.39,.24,.41);
    }
    p.box('wood','#b0a08b',0,4.88,.12,14.08,.26,.26);
    for(const y of [4.55,4.68]) {
      p.cylinder('steel','#907d6f',0,y,.28,.035,.035,14,12,[0,0,Math.PI/2]);
      for(let i=-3;i<=3;i++)p.box('steel',dark,i*2.12,y,.28,.037,.09,.1);
    }
  }
  p.wall(0,0,0);
  p.box('floor','#c3bfad',0,-.16,0,14.3,.18,14.3);
  for(let i=-10;i<=10;i++) {
    const x=i*.43;
    p.box('steel','#424b50',x,-.058,5.0,.35,.015,.205);
    for(let j=-2;j<=2;j++)p.box('steel','#1d2529',x+j*.062,-.05,5,.017,.015,.171);
  }
  p.box('wood','#8f7e70',0,5.87,0,14.3,.18,14.3);
  for(let i=-3;i<=3;i++){
    const z=i*2.12;
    for(const s of [-1,1]){
      p.beam('wood','#a08a70',[s*6.85,4.85,z],[0,5.77,z],.21,.27);
      p.beam('steel',dark,[s*5.85,4.96,z],[s*4.1,5.25,z],.073,.12);
    }
    p.box('steel','#656d6e',0,4.97,z,13.75,.11,.16);
    for(let j=-2;j<=2;j++){
      const x=j*2.25,peak=5.7-Math.abs(x)*.105;
      p.beam('steel',iron,[x-1.06,5,z],[x,peak,z],.061,.077);
      p.beam('steel',iron,[x,peak,z],[x+1.06,5,z],.061,.077);
    }
  }
  for(const sx of [-1,1])for(const z of [-3.7,1.1,4.1]) pendant(p,sx*3.25,z,3.82);
}

function pendant(p,x,z,y){
  p.cylinder('steel','#575b57',x,(y+5.73)/2,z,.014,.014,5.73-y,7);
  p.cylinder('steel',dark,x,y+.24,z,.13,.14,.16);
  p.cylinder('steel','#8d8774',x,y+.097,z,.13,.36,.20,30);
  p.cylinder('steel',dark,x,y,z,.36,.375,.048,30);
  p.cylinder('bulb','#ffe1ad',x,y-.026,z,.318,.321,.015,32);
  p.cylinder('bulb','#fff1ca',x,y-.053,z,.079,.053,.065,14);
}

function cabinets(p,x,width){
  p.box('paint','#535f5b',x,.985,.51,width,1.9,.87);
  p.box('steel','#a59a7e',x,1.965,.51,width+.05,.078,.9);
  for(const side of [-1,1]){
    const xx=x+side*width*.245;
    p.box('paint','#818c7f',xx,.99,.961,width*.47,1.77,.065);
    p.box('steel','#beb8a3',x+side*.08,1.04,1.02,.045,.19,.063);
    for(let i=0;i<5;i++)p.box('paint','#454f4d',xx,1.66-i*.043,1.000,width*.23,.015,.018);
  }
}

function shelving(p,x,width) {
  toolWall(p,x,1.48,width,2.42,'shelf');
  for(let i=0;i<4;i++){
    const y=.34+i*.72;
    p.box('wood','#b2a18b',x,y,.36,width+.10,.074,.54);
    p.box('steel',dark,x,y-.037,.65,width+.1,.074,.05);
  }
  for(const s of [-1,1])p.box('steel',iron,x+s*width/2,1.55,.62,.064,3.10,.077);
}

function serviceDoors(p) {
  p.box('steel','#42484c',0,2.23,.15,6.15,4.48,.18);
  for(const side of [-1,1]) {
    const x=1.48*side;
    p.box('wood','#b2aa98',x,2.2,.315,2.92,4.28,.22);
    arcticWindow(p,x,2.60,2.25,1.45);
    // The night panes and framing project forward of the timber leaf.
    p.panel('outside','#8b98a3',x,3.38,.44,2.27,1.49);
    for(const offset of [-.75,0,.75])p.box('steel',dark,x+offset,3.37,.51,.045,1.53,.12);
    for(const y of [2.61,3.40,4.14])p.box('steel',dark,x,y,.51,2.31,.053,.1);
    for(const y of [.32,2.38])p.box('steel','#7b7666',x,y,.452,2.76,.11,.066);
    p.beam('wood','#b9a285',[x-1.24,.38,.47],[x+1.24,2.31,.47],.15,.10);
    p.box('steel',dark,side*.15,1.13,.5,.055,.34,.12);
    p.box('steel','#bdb49b',side*.16,1.28,.57,.21,.049,.04);
  }
  for(const s of [-1,1])p.box('steel',iron,s*3.11,2.18,.34,.21,4.45,.51);
  p.box('wood','#958371',0,4.42,.40,6.55,.27,.58);
}

function rollingChest(p,x){
  for(const s of [-1,1])for(const z of [.39,1.04])p.cylinder('paint','#373c3c',x+s*.49,.14,z,.115,.115,.08,14,[Math.PI/2,0,0]);
  p.box('paint','#973b32',x,.67,.65,1.31,.92,.86);
  p.box('wood','#bcaa8b',x,1.155,.65,1.36,.08,.90);
  for(let i=0;i<6;i++){
    p.box('paint','#b35544',x,.33+i*.142,1.094,1.18,.119,.055);
    p.box('steel','#bdbab0',x,.365+i*.142,1.13,.96,.021,.069);
  }
}

export function buildRoom(p){
  roomShell(p);
  p.wall(-7,0,Math.PI/2);
  arcticWindow(p,0,1.04,6.0,3.65);
  arcticWindow(p,-4.95,1.49,2.65,2.7);
  shelving(p,4.99,2.72);
  workshopBench(p,-3.90,3.3);
  rollingChest(p,3.05);
  p.wall(0,-7,0);
  toolWall(p,-3.44,2.17,3.6,1.83,'toolboard');
  workshopBench(p,-3.45,3.78);
  arcticWindow(p,1.38,1.37,4.31,2.94);
  shelving(p,5.13,2.4);
  cabinets(p,-6.02,1.3);
  hose(p,-.87,2.11);
  p.wall(7,0,-Math.PI/2);
  toolWall(p,.43,2.27,3.21,1.98,'toolboard');
  workshopBench(p,.46,3.68);
  shelving(p,-4.27,3.6);
  cabinets(p,3.50,1.77);
  hose(p,5.9,1.82);
  p.wall(0,7,Math.PI);
  serviceDoors(p); shelving(p,-5.06,2.76);rollingChest(p,4.32);hose(p,5.93,2.03);
  p.wall(0,0,0);
}
