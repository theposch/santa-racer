import * as T from '/santa-racer/vendor/three.module.js';

const vertex = `
  varying vec2 uvScreen;
  void main(){
    uvScreen=position.xy*.5+.5;
    gl_Position=vec4(position.xy,0.,1.);
  }`;

const extract = `
  uniform sampler2D sceneColor;
  uniform vec2 sourcePixel;
  varying vec2 uvScreen;
  vec3 bright(vec2 uv) {
    vec3 c=texture2D(sceneColor,uv).rgb;
    float peak=max(max(c.r,c.g),c.b);
    float warm=smoothstep(.045,.31,c.r-c.b);
    // Neon tubes, nitro plumes and light trails are saturated and over-range.
    float low=min(min(c.r,c.g),c.b);
    float neon=smoothstep(.3,.75,(peak-low)/max(peak,.001))*smoothstep(.95,1.7,peak);
    float weight=smoothstep(.42,1.08,peak)*max(warm,neon);
    return min(c,vec3(3.))*weight;
  }
  void main() {
    vec2 d=sourcePixel*1.1;
    vec3 glow=bright(uvScreen+vec2(d.x,d.y))+bright(uvScreen+vec2(-d.x,d.y));
    glow+=bright(uvScreen+vec2(d.x,-d.y))+bright(uvScreen-d);
    gl_FragColor=vec4(glow*.25,1.);
  }`;

const blur = `
  uniform sampler2D inputGlow;
  uniform vec2 axis;
  varying vec2 uvScreen;
  void main() {
    vec3 radiance=texture2D(inputGlow,uvScreen).rgb*.22703;
    radiance+=(texture2D(inputGlow,uvScreen+1.38462*axis).rgb+
               texture2D(inputGlow,uvScreen-1.38462*axis).rgb)*.31622;
    radiance+=(texture2D(inputGlow,uvScreen+3.23077*axis).rgb+
               texture2D(inputGlow,uvScreen-3.23077*axis).rgb)*.07027;
    gl_FragColor=vec4(radiance,1.);
  }`;

const grade = `
  uniform sampler2D sceneColor;
  uniform sampler2D glowColor;
  uniform float rush,burn;
  uniform vec3 tint;
  varying vec2 uvScreen;
  void main() {
    vec2 radius=uvScreen*2.-1.;
    float edge=dot(radius,radius);
    // Speed smears the periphery toward the vanishing point and leaves the
    // sleigh and the next gate sharp in the middle of the frame.
    float smear=(rush*.022+burn*.034)*smoothstep(.06,1.25,edge);
    vec3 c=vec3(0.);
    float total=0.;
    for(int i=0;i<7;i++){
      float t=float(i)/6.;
      float w=1.-.65*t;
      c+=texture2D(sceneColor,uvScreen-radius*smear*t).rgb*w;
      total+=w;
    }
    c/=total;
    float split=burn*.0045*edge;
    c.r=mix(c.r,texture2D(sceneColor,uvScreen-radius*(smear*.5+split)).r,.7*burn);
    c.b=mix(c.b,texture2D(sceneColor,uvScreen+radius*split).b,.7*burn);
    float luma=dot(c,vec3(.2126,.7152,.0722));
    float shadow=1.-smoothstep(.03,.32,luma);
    c*=mix(vec3(1.),vec3(.965,1.008,1.045),shadow);
    c+=texture2D(glowColor,uvScreen).rgb*vec3(.5,.43,.38)*(1.+.5*burn);
    c+=tint*burn*.07*smoothstep(.45,1.7,edge);
    // Gentle highlight shoulder keeps lamp cores bright and slate and snow distinct.
    c=c/(vec3(1.)+max(c-.72,0.)*.72);
    c*=1.-(.055+.2*rush+.1*burn)*smoothstep(.55,1.85,edge);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`;

function screenMaterial(fragmentShader, uniforms) {
  return new T.ShaderMaterial({
    vertexShader:vertex, fragmentShader, uniforms,
    depthTest:false, depthWrite:false, toneMapped:false, blending:T.NoBlending
  });
}

export function createFinishPass(renderer,enabled) {
  if (!enabled) return {draw:(scene,camera)=>renderer.render(scene,camera),dispose(){}};
  const fxTint=new T.Color('#58d0ff');

  const highRange = renderer.extensions.has('EXT_color_buffer_float');
  const frame = new T.WebGLRenderTarget(1,1,{
    type: highRange ? T.HalfFloatType : T.UnsignedByteType,
    samples: Math.min(2, renderer.capabilities.maxSamples),
    depthBuffer:true, stencilBuffer:false
  });
  const makeGlow = () => new T.WebGLRenderTarget(1,1,{depthBuffer:false,stencilBuffer:false});
  const glowA=makeGlow(), glowB=makeGlow();
  const size=new T.Vector2(), sourcePixel=new T.Vector2(), axis=new T.Vector2();
  const brightMaterial=screenMaterial(extract,{sceneColor:{value:frame.texture},sourcePixel:{value:sourcePixel}});
  const blurMaterial=screenMaterial(blur,{inputGlow:{value:null},axis:{value:axis}});
  const finalMaterial=screenMaterial(grade,{sceneColor:{value:frame.texture},glowColor:{value:glowA.texture},
    rush:{value:0},burn:{value:0},tint:{value:fxTint}});
  const screen=new T.Scene(), camera=new T.Camera(), geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const triangle=new T.Mesh(geometry,brightMaterial);
  triangle.frustumCulled=false;
  screen.add(triangle);
  function pass(material,target) {
    triangle.material=material;
    renderer.setRenderTarget(target);
    renderer.render(screen,camera);
  }
  return {
    draw(scene, viewCamera, fx) {
      finalMaterial.uniforms.rush.value=fx?.rush ?? 0;
      finalMaterial.uniforms.burn.value=fx?.burn ?? 0;
      if (fx?.tint) fxTint.set(fx.tint);
      renderer.getDrawingBufferSize(size);
      const w=Math.max(1,size.x),h=Math.max(1,size.y);
      if (frame.width!==w || frame.height!==h) {
        frame.setSize(w,h);
        const glowWidth=Math.max(1,Math.ceil(w/4)), glowHeight=Math.max(1,Math.ceil(h/4));
        glowA.setSize(glowWidth,glowHeight);
        glowB.setSize(glowWidth,glowHeight);
        sourcePixel.set(1/w,1/h);
      }
      const original=renderer.getRenderTarget();
      renderer.setRenderTarget(frame);
      renderer.render(scene,viewCamera);
      pass(brightMaterial,glowA);
      blurMaterial.uniforms.inputGlow.value=glowA.texture;
      axis.set(1/glowA.width,0);
      pass(blurMaterial,glowB);
      blurMaterial.uniforms.inputGlow.value=glowB.texture;
      axis.set(0,1/glowB.height);
      pass(blurMaterial,glowA);
      pass(finalMaterial,original);
    },
    dispose() {
      for(const object of [frame,glowA,glowB,brightMaterial,blurMaterial,finalMaterial,geometry]) object.dispose();
    }
  };
}
