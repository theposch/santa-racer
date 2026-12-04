import {wallWashers} from './london-heroes-lights.js';
import {Architecture} from './london-heroes-mesh.js';

const brick='#d59a7c', lightBrick='#edb08a', eave='#a37d6a', brickShade='#946454';
const roof='#657383',snow='#bac9cd',copper='#65605c',metal='#302f33';

// Monumental stepped wash towers carry fluted stacks above the turbine halls.
function washTower(p,x,z) {
  p.box('brick',brick,x,24,z,16.5,46,17.7);
  p.box('brick',lightBrick,x,46.4,z,15.9,10,16.4);
  p.box('brick',eave,x,50.6,z,17.1,1.0,17.6);
  for (const side of [-1,1]) {
    for (let i=-2;i<=2;i++) {
      p.box('brick',lightBrick,x+i*2.7,35,z+side*9.1,.76,26,.72);
      p.box('glass','#b79479',x+i*2.7,30,z+side*9.01,1.25,13,.56);
      p.box('brick',lightBrick,x+side*8.37,34,z+i*2.7,.8,27,.72);
    }
  }
  for(const [base,top,bottom,h] of [[50.7,7.9,8.5,2],[52.7,6.75,7.8,1.6],[54.3,5.65,6.6,1.4]]) {
    p.column('stone','#c8bdaa',x,base,z,top,bottom,h,32);
  }
  // Shaft narrows in four subtle steps, with changing band depth and narrow flutes.
  p.column('paint','#ddd6c4',x,55.7,z,2.35,4.22,35.8,36);
  for(let i=0;i<24;i++) {
    const a=i*Math.PI/12,c=Math.cos(a),s=Math.sin(a);
    p.beam('paint',i%2?'#eae3cc':'#d9d4bf',[x+4.05*c,56,z+4.05*s],[x+2.31*c,91.35,z+2.31*s],.185,.2);
  }
  for(const [h,r,t] of [[55.8,4.48,.40],[58.6,4.15,.2],[89.9,2.60,.25],[91.45,2.73,.53]]) {
    p.column('paint','#e8e0ca',x,h,z,r,r,t,32);
  }
  p.column('paint','#514a43',x,91.99,z,2.25,2.25,.12,28);
  for (const side of [-1,1])p.box('light','#e9bc84',x+side*5.9,52.6,z,.4,.3,3.0);
}

function frontHall(p,z,s) {
  p.box('brick',brick,0,17,z,87,30,3);
  p.box('stone','#b0a79d',0,5.6,z+s*1.4,87,3.0,1);
  for(let i=-5;i<=5;i++) {
    const x=i*6.64;
    p.box('brick',brickShade,x,19,z+s*1.54,5.73,24.8,.4);
    p.box('glass',i%3?'#b9cbd1':'#e1b996',x,19,z+s*1.78,4.77,21.4,.32);
    p.box('brick',lightBrick,x+3.07,18.7,z+s*1.85,.93,28.3,1.2);
    p.box('stone','#978c7c',x,8.1,z+s*2.02,5.2,.5,.72);
    for(let j=0;j<3;j++)p.box('paint',metal,x,10.3+j*6.6,z+s*2.02,4.85,.22,.24);
  }
  for(const [y,w,h] of [[31.2,87,.66],[32.4,85.6,.56],[33.1,83.9,.42]])p.box('brick',eave,0,y,z,w,h,4.0);
}

export function buildBattersea() {
  const p=new Architecture('Battersea Power Station');
  p.box('stone','#898a8b',0,2.8,0,92,5.5,115);
  p.box('brick',brick,0,19,0,86,31,109);
  p.box('paint',roof,0,34.55,0,85,.85,108.6);
  // The boiler house rises between the two distinctly lower, long turbine-hall roofs.
  p.box('brick',brick,0,22.8,0,45,41,101);
  p.box('paint',roof,0,43.6,0,45,1.1,100.9);
  p.box('paint',snow,0,44.2,0,44,.23,100.2);
  for (let i=-5;i<=5;i++) {
    const z=i*8.4;
    p.box('paint',roof,0,44.9,z,36,1.4,5.6);
    p.box('glass','#d6d6c4',0,45.68,z,35.6,.3,4.8,[-.08,0,0]);
    p.box('paint',metal,0,45.89,z,36,.22,.16);
  }
  for(const s of [-1,1]) {
    frontHall(p,s*54,s);
    const side=s*43;
    p.box('stone','#968574',side,5.1,0,1.8,3.8,107.9);
    for(let j=-6;j<=6;j++) {
      const z=j*7.45;
      p.box('brick',brickShade,side+s*.33,19.1,z,.84,23.1,6.32);
      p.box('glass',j%3?'#c3c6c6':'#eac198',side+s*.88,18.8,z,.42,21.5,5.43);
      p.box('brick',lightBrick,side+s*1.05,19.6,z+3.56,1.55,28,1.26);
      p.box('brick',eave,side+s*.86,8.1,z,1.86,.72,6.1);
      for(const yy of [13.2,21.1,27.4])p.box('paint',metal,side+s*1.16,yy,z,.24,.25,5.5);
      p.box('glass','#a9a8a2',s*22.81,37.9,z,.62,5.1,6.06);
      p.box('brick',lightBrick,s*23,37.1,z+3.56,1.10,10.2,.87);
    }
    for(const [y,w,h] of [[32.7,1.8,.6],[33.55,2.1,.38],[34.06,1.85,.3]])p.box('brick',eave,side,y,0,w,h,108.8);
    for(const z of [-46,46])washTower(p,s*34,z);
    for(let j=-4;j<=4;j++) {
      const x=j*4.6;
      p.box('glass','#d7c7ac',x,37.8,s*50.7,3.61,6.4,.65);
      p.box('brick',eave,x-2.22,38.2,s*50.9,.61,7.9,.8);
    }
  }
  // Brick plinth, arched glazed dock entrance and riverside lights beneath main façade.
  p.box('stone','#85796c',46,3.2,0,10,2.7,111.3);
  for(let n=-5;n<=5;n++) {
    const z=n*9.9;
    p.box('paint',copper,49.9,6.8,z,.18,5.15,.18);
    p.box('paint',metal,49.9,9.4,z,.61,.42,.61);
    p.box('light','#fce3ad',49.9,9.31,z,.49,.24,.49);
  }
  const lamps=[];
  for (const side of [-1,1]) {
    for (let j=-6;j<=6;j+=2) lamps.push([side*44.75,6.8,j*7.45,side*Math.PI/2,6.5,22]);
    for (let j=-4;j<=4;j+=2) lamps.push([j*6.64,7.1,side*56.3,side>0?0:Math.PI,6.0,20]);
    for (const z of [-46,46]) lamps.push([side*42.8,34,z,side*Math.PI/2,10.5,15]);
  }
  return wallWashers(p.finish(),lamps);
}
