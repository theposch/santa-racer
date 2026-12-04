import * as T from '/santa-racer/vendor/three.module.js';

export function servicePlatform(p){
  const center=-.055;
  p.cylinder('paint','#30393c',0,center,0,2.28,2.31,.060,96);
  p.cylinder('steel','#6e6859',0,-.014,0,2.28,2.28,.019,96);
  p.cylinder('deck','#909698',0,-.0065,0,2.22,2.22,.015,96);
  const flat=[Math.PI/2,0,0];
  p.torus('steel','#c1bca6',0,-.002,0,2.15,.012,flat);
  p.torus('steel','#7e847f',0,-.0015,0,1.98,.006,flat);
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12,c=Math.cos(a),s=Math.sin(a);
    p.box('paint',i%3?'#686c69':'#bb9a63',2.096*c,.001,2.096*s,i%3?.032:.093,.005,.025,[0,-a,0]);
    p.cylinder('steel','#c2bdae',2.248*c,-.002,2.248*s,.022,.022,.009,6);
  }
  for(const side of [-1,1]){
    for(let j=0;j<5;j++)p.box('paint','#967e56',side*(2.56+j*.19),-.063,2.69,.087,.008,.43,[0,side*.62,0]);
    p.box('paint','#a89c78',side*2.57,-.063,.01,.032,.008,4.92);
    p.box('paint','#a89c78',0,-.063,side*2.48,5.16,.008,.033);
  }
}

const vertex=`
  varying vec4 reflectionPosition;
  varying vec2 ground;
  uniform mat4 mirroredProjection;
  void main(){
    vec4 world=modelMatrix*vec4(position,1.);
    reflectionPosition=mirroredProjection*world;
    ground=world.xz;
    gl_Position=projectionMatrix*viewMatrix*world;
  }`;
const fragment=`
  varying vec4 reflectionPosition;
  varying vec2 ground;
  uniform sampler2D reflection, wear;
  void main(){
    vec2 uv=(reflectionPosition.xy/reflectionPosition.w)*.5+.5;
    if(uv.x<=0.||uv.x>=1.||uv.y<=0.||uv.y>=1.)discard;
    float stain=texture2D(wear,ground*.26).r;
    float radius=.0018+.0038*stain;
    vec3 color=texture2D(reflection,uv).rgb*.28;
    color+=(texture2D(reflection,uv+vec2(radius,0.)).rgb+texture2D(reflection,uv-vec2(radius,0.)).rgb)*.18;
    color+=(texture2D(reflection,uv+vec2(0.,radius)).rgb+texture2D(reflection,uv-vec2(0.,radius)).rgb)*.18;
    float strength=.12+(1.-stain)*.19;
    gl_FragColor=vec4(color,strength);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function shopFloorMirror(scene,renderer,materials){
  const type=renderer.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType;
  const rt=new T.WebGLRenderTarget(384,256,{type,depthBuffer:true});
  const camera=new T.PerspectiveCamera(),projection=new T.Matrix4();
  const floorMat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,vertexShader:vertex,fragmentShader:fragment,
    uniforms:{reflection:{value:rt.texture},wear:{value:materials.floor.roughnessMap},mirroredProjection:{value:projection}},
  });
  const mirror=new T.Mesh(new T.PlaneGeometry(14.2,14.2),floorMat);
  mirror.rotation.x=-Math.PI/2;mirror.position.y=-.063;scene.add(mirror);
  const flip=new T.Vector3(0,1,0),direction=new T.Vector3(),lastPos=new T.Vector3(Infinity,Infinity,Infinity);
  let lastTime=-Infinity,lastZoom=0,dirty=true;
  return {
    dirty(){dirty=true;},
    update(cam,now){
      if(!dirty && (now-lastTime<75 || (cam.position.distanceToSquared(lastPos)<.00028 && lastZoom===cam.projectionMatrix.elements[0])))return;
      dirty=false;lastTime=now;lastPos.copy(cam.position);lastZoom=cam.projectionMatrix.elements[0];
      cam.updateMatrixWorld();
      camera.position.copy(cam.position);
      camera.position.y=2*mirror.position.y-cam.position.y;
      cam.getWorldDirection(direction).reflect(flip);
      camera.up.copy(cam.up).reflect(flip);
      camera.lookAt(direction.add(camera.position));
      camera.projectionMatrix.copy(cam.projectionMatrix);
      camera.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
      camera.updateMatrixWorld();
      projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      const previous=renderer.getRenderTarget();
      const autoShadow=renderer.shadowMap.autoUpdate, pendingShadow=renderer.shadowMap.needsUpdate;
      mirror.visible=false;
      // Only the top of the opaque floor is rendered. The mirror camera is below it.
      materials.floor.visible=false;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false;
      try{renderer.setRenderTarget(rt);renderer.render(scene,camera);}
      finally{renderer.setRenderTarget(previous);renderer.shadowMap.autoUpdate=autoShadow;renderer.shadowMap.needsUpdate=pendingShadow;materials.floor.visible=true;mirror.visible=true;}
    },
    dispose(){mirror.removeFromParent();mirror.geometry.dispose();floorMat.dispose();rt.dispose();},
  };
}
