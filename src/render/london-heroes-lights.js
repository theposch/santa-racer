import * as T from '/santa-racer/vendor/three.module.js';

// Baked wall-washer falloff. One batch paints local light onto a landmark without shadow maps.
export function wallWashers(group, placements) {
  const canvas=document.createElement('canvas');
  canvas.width=64; canvas.height=128;
  const context=canvas.getContext('2d'), pixels=context.createImageData(64,128);
  for(let y=0;y<128;y++)for(let x=0;x<64;x++){
    const height=1-y/127, horizontal=(x-31.5)/31.5;
    const width=.052+.80*height;
    const lateral=Math.exp(-2.7*(horizontal/width)**2);
    const falloff=Math.pow(1-height,1.1)*Math.min(1,height*48);
    const index=4*(x+y*64);
    pixels.data[index]=255;pixels.data[index+1]=176;pixels.data[index+2]=97;
    pixels.data[index+3]=Math.round(255*lateral*falloff);
  }
  context.putImageData(pixels,0,0);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  const material=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.66});
  const instances=new T.InstancedMesh(new T.PlaneGeometry(1,1),material,placements.length);
  const transform=new T.Object3D();
  placements.forEach(([x,base,z,yaw,w,h],index)=>{
    transform.position.set(x,base+h/2,z);transform.rotation.y=yaw;transform.scale.set(w,h,1);transform.updateMatrix();
    instances.setMatrixAt(index,transform.matrix);
  });
  instances.name='Architectural uplighting';group.add(instances);
  return group;
}
