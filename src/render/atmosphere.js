import * as T from '/santa-racer/vendor/three.module.js';
import {londonSkyline} from './skyline.js';
import {random} from './course.js';

export function atmosphere(scene,renderer){
 const skyMap=new T.TextureLoader().load('/santa-racer/textures/london-horizon.webp');
 skyMap.colorSpace=T.SRGBColorSpace;skyMap.wrapS=T.RepeatWrapping;
 const dome=new T.Mesh(new T.SphereGeometry(1700,48,20),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:{sky:{value:skyMap}},
  vertexShader:`varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform sampler2D sky;varying vec3 dir;void main(){vec3 n=normalize(dir);vec2 uv=vec2(atan(n.x,-n.z)*.45+.43,clamp(.168+asin(n.y)*.99,.002,.995));vec3 col=texture2D(sky,uv).rgb;gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
  }`
 }));
 dome.renderOrder=-1000;scene.add(dome);
 const skyline=londonSkyline(scene);
 const hemi=new T.HemisphereLight(0xc8ddff,0x675343,1.55);scene.add(hemi);
 const moon=new T.DirectionalLight(0xd5e4ff,2.35);moon.position.set(-55,90,26);scene.add(moon);
 const rim=new T.DirectionalLight(0xffc88f,1.7);rim.position.set(35,17,-60);scene.add(rim);
 const surface=new T.Mesh(new T.PlaneGeometry(4200,4800),new T.ShaderMaterial({
  uniforms:{uTime:{value:0},uSky:{value:skyMap},uCity:{value:skyline.texture},uCityYaw:{value:0}},depthWrite:true,
  vertexShader:`varying vec3 p;void main(){vec4 world=modelMatrix*vec4(position,1.);p=world.xyz;gl_Position=projectionMatrix*viewMatrix*world;}`,
  fragmentShader:`uniform float uTime,uCityYaw;
  uniform sampler2D uSky,uCity;
  varying vec3 p;
  float river(float d){return 142.*sin(d/490.)+96.*sin(d/1190.)+34.*sin(d/245.);}
  float hash(vec2 q){return fract(sin(dot(q,vec2(153.7,92.9)))*43758.55);}
  float noise(vec2 q){
    vec2 a=floor(q),b=fract(q);b=b*b*(3.-2.*b);
    return mix(mix(hash(a),hash(a+vec2(1.,0.)),b.x),mix(hash(a+vec2(0.,1.)),hash(a+1.),b.x),b.y);
  }
  void main(){
    vec3 eye=normalize(cameraPosition-p);
    float d=-p.z;
    float close=1.-smoothstep(80.,850.,length(cameraPosition-p));
    vec2 drift=vec2(uTime*.23,-uTime*.16);
    float ripple=noise(p.xz*vec2(.51,1.38)+drift)-.5;
    float crosswave=noise(p.xz*vec2(1.23,.63)-drift*.75)-.5;
    float longwave=sin(p.z*.46+sin(p.x*.11+d*.06)*1.8+uTime*.43);
    vec3 normal=normalize(vec3(.068*ripple+.009*longwave,1.,.048*crosswave+.011*longwave));
    vec3 r=reflect(-eye,normal);
    vec2 skyUV=vec2(.43+atan(r.x,-r.z)*.45,.168+asin(clamp(r.y,-1.,1.))*.99);
    vec3 sky=texture2D(uSky,skyUV).rgb;
    float phi=atan(r.x,r.z)-uCityYaw;
    vec2 cityUV=vec2((fract(phi/6.2831853+1.)-.5)*3.4+.5,(1450.*max(0.,r.y)+180.)/470.);
    vec4 city=texture2D(uCity,cityUV);
    float cityMask=city.a*(1.-smoothstep(.93,1.,cityUV.y))*smoothstep(-.015,.01,r.y);
    vec3 reflection=mix(sky,city.rgb,cityMask);
    float fresnel=.31+.56*pow(1.-clamp(dot(normal,eye),0.,1.),3.);
    vec3 base=mix(vec3(.006,.014,.021),reflection,fresnel*.76);
    float w=77.+14.*sin(d/390.)+14.*cos(d/820.);
    float bank=abs(abs(p.x-river(d))-w);
    float lamp=pow(max(0.,cos((d+6.*ripple)*.243)),9.);
    float broad=noise(vec2(d*.057,bank*.05))*.35+.65;
    float glint=smoothstep(.06,.41,ripple+crosswave*.45);
    base+=vec3(.40,.18,.053)*lamp*glint*exp(-bank*.068)*broad*close;
    gl_FragColor=vec4(base,1.);
   #include <colorspace_fragment>
  }`
 }));
 surface.rotation.x=-Math.PI/2;surface.position.y=-.2;scene.add(surface);
 // A small local environment gives metallic trim highlights at every camera angle.
 const envCanvas=document.createElement('canvas');envCanvas.width=128;envCanvas.height=64;const ctx=envCanvas.getContext('2d');
 const brush=ctx.createLinearGradient(0,0,0,64);brush.addColorStop(0,'#405988');brush.addColorStop(.42,'#91afd5');brush.addColorStop(.50,'#d2bc9b');brush.addColorStop(.60,'#283747');brush.addColorStop(1,'#222630');ctx.fillStyle=brush;ctx.fillRect(0,0,128,64);
 ctx.fillStyle='#fff5d8';ctx.fillRect(23,23,17,6);ctx.fillStyle='#ffce81';ctx.fillRect(83,33,13,2);
 const env=new T.CanvasTexture(envCanvas);env.mapping=T.EquirectangularReflectionMapping;env.colorSpace=T.SRGBColorSpace;
 const pmrem=new T.PMREMGenerator(renderer);const target=pmrem.fromEquirectangular(env);scene.environment=target.texture;env.dispose();pmrem.dispose();
 const rng=random(244);const initial=Array.from({length:220*3},()=>rng());
 const pos=new Float32Array(initial.length);const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(pos,3));
 const flakes=new T.Points(geo,new T.PointsMaterial({color:0xc8d8e6,size:.032,opacity:.58,transparent:true,depthWrite:false}));flakes.frustumCulled=false;scene.add(flakes);
 return {update(camera,state){
  skyline.update(camera,state.distance);
  const t=state.elapsed;dome.position.copy(camera.position);surface.position.x=camera.position.x;surface.position.z=camera.position.z-1200;surface.material.uniforms.uTime.value=t;surface.material.uniforms.uCityYaw.value=-.16+.51*Math.sin(state.distance/5400);
  const span=51;for(let i=0;i<initial.length;i+=3){pos[i]=camera.position.x+(initial[i]-.5)*span+Math.sin(t+initial[i]*5)*.6;pos[i+1]=camera.position.y+((initial[i+1]*span-t*1.1)%span+span)%span-span*.5;pos[i+2]=camera.position.z-((initial[i+2]*span-state.distance)%span+span)%span;}
  geo.attributes.position.needsUpdate=true;
 },dispose(){skyline.dispose();target.dispose();skyMap.dispose();}};
}
