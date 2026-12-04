// Cache diffuse samples and lit face colours for the software orbit renderer.
const tiles=new WeakMap();
function sampleTile(image) {
  if(!image?.width||!image?.height)return null;
  if(tiles.has(image))return tiles.get(image);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0,128,128);
  const pixels=ctx.getImageData(0,0,128,128).data;tiles.set(image,pixels);return pixels;
}
export function faceColors(mesh,light) {
  const {uv,normal}=mesh.geometry.attributes,indices=mesh.geometry.index.array;
  const material=mesh.material,colors=new Array(indices.length/3),tile=sampleTile(material.map?.image);
  const color=material.color.clone().convertLinearToSRGB();
  const wrap=v=>v-Math.floor(v);
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2];
    let r=255,g=255,bl=255;
    if(tile&&uv){
      const x=Math.floor(128*wrap((uv.getX(a)+uv.getX(b)+uv.getX(c))/3));
      const y=Math.floor(128*wrap(1-(uv.getY(a)+uv.getY(b)+uv.getY(c))/3));
      const j=(y*128+x)*4;
      if(tile[j+3]<(material.alphaTest||0)*255)continue;
      r=tile[j];g=tile[j+1];bl=tile[j+2];
    }else if(material.userData.alpha)continue;
    const nx=normal.getX(a)+normal.getX(b)+normal.getX(c),ny=normal.getY(a)+normal.getY(b)+normal.getY(c),nz=normal.getZ(a)+normal.getZ(b)+normal.getZ(c);
    const slope=(nx*light.x+ny*light.y+nz*light.z)/3;
    const factor=Math.max(.37,.74+slope*.34),shine=material.metalness*Math.pow(Math.max(0,slope),7)*65;
    const channel=(p,t)=>Math.min(255,Math.round(p*t*factor+shine));
    colors[i/3]='rgb('+channel(r,color.r)+','+channel(g,color.g)+','+channel(bl,color.b)+')';
  }
  return colors;
}
