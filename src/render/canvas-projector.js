// Project the installed Three.js geometry into a Canvas2D surface. The workshop
// redraws on orbit; CPU race mode rasterizes each requested view once per build.
import * as T from '/santa-racer/vendor/three.module.js';
import {faceColors} from './canvas-material.js';
const light = new T.Vector3(-.4,1,.56).normalize();

export function projectSleigh(ctx, model, camera, shadesByMesh=new WeakMap()) {
  const halfW=ctx.canvas.width/2,halfH=ctx.canvas.height/2;
  const point=new T.Vector3(),matrix=new T.Matrix4();
  const cameraMatrix=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  const faces=[];
  model.updateMatrixWorld(true);
  model.traverseVisible(mesh=>{
    if(!mesh.isMesh||!mesh.geometry.index)return;
    const geometry=mesh.geometry,positions=geometry.attributes.position,indices=geometry.index.array;
    if(!shadesByMesh.has(mesh))shadesByMesh.set(mesh,faceColors(mesh,light));
    const colors=shadesByMesh.get(mesh),xy=new Float32Array(positions.count*3);
    matrix.multiplyMatrices(cameraMatrix,mesh.matrixWorld);
    for(let i=0;i<positions.count;i++){
      point.fromBufferAttribute(positions,i).applyMatrix4(matrix);
      xy[i*3]=halfW+point.x*halfW;
      xy[i*3+1]=halfH-point.y*halfH;
      xy[i*3+2]=point.z;
    }
    for(let i=0;i<indices.length;i+=3){
      const rgb=colors[i/3];
      if(!rgb)continue;
      const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3;
      const az=xy[a+2],bz=xy[b+2],cz=xy[c+2];
      // A cockpit camera can sit inside the body; reject surfaces behind the lens.
      if(Math.min(az,bz,cz)<-1||Math.max(az,bz,cz)>1)continue;
      const ax=xy[a],ay=xy[a+1],bx=xy[b],by=xy[b+1],cx=xy[c],cy=xy[c+1];
      if((bx-ax)*(cy-ay)-(by-ay)*(cx-ax)>=-.09)continue;
      if(Math.max(ax,bx,cx)<0||Math.min(ax,bx,cx)>halfW*2||Math.max(ay,by,cy)<0||Math.min(ay,by,cy)>halfH*2)continue;
      faces.push({z:az+bz+cz,ax,ay,bx,by,cx,cy,rgb});
    }
  });
  faces.sort((a,b)=>b.z-a.z);
  for(const f of faces){
    ctx.beginPath();ctx.moveTo(f.ax,f.ay);ctx.lineTo(f.bx,f.by);ctx.lineTo(f.cx,f.cy);
    ctx.closePath();ctx.fillStyle=f.rgb;ctx.fill();
  }
}
