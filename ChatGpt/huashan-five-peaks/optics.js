// Close-range screen-space contact shadows and edge-aware photographic finish.
// The far terrain already has a baked horizon solution. No external composer
// or network-loaded LUT is required. All lengths in the depth pass are metres.
function huashanOptics(T,renderer,scene,camera,light){
 const usable=renderer.capabilities.isWebGL2;
 let target,enabled=usable;
 const uniforms={colour:{value:null},depth:{value:null},size:{value:new T.Vector2()},
   lens:{value:new T.Vector2()},planes:{value:new T.Vector2()},quality:{value:1}};
 const vertexShader=`
 varying vec2 uv0;
 void main(){uv0=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
 const fragmentShader=`
 varying vec2 uv0;
 uniform highp sampler2D colour,depth;
 uniform vec2 size,lens,planes;
 uniform float quality;
 float zAt(vec2 uv){
  float t=texture2D(depth,uv).r;
  return planes.x/(1.-t*(1.-planes.x/planes.y));
 }
 vec3 pos(vec2 uv){return vec3((2.*uv-1.)*lens,-1.)*zAt(uv);}
 float microShadow(vec3 p){
  if(-p.z>340.||-p.z<.1)return 1.;
  vec2 step0=1./size;
  vec3 dx=pos(uv0+vec2(step0.x,0.))-p;
  vec3 dy=pos(uv0+vec2(0.,step0.y))-p;
  vec3 rx=p-pos(uv0-vec2(step0.x,0.));
  vec3 ry=p-pos(uv0-vec2(0.,step0.y));
  dx=abs(rx.z)<abs(dx.z)?rx:dx;dy=abs(ry.z)<abs(dy.z)?ry:dy;
  vec3 N=normalize(cross(dx,dy));
  float radius=clamp(.19-p.z*.039,.29,3.8);
  float unit=-2.*p.z*lens.y/size.y;
  float span=clamp(radius/unit,5.,size.y*.12);
  float phase=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  vec2 axis=vec2(cos(phase*6.283),sin(phase*6.283));
  float amount=0.;
  float taps=quality>.5?24.:12.;
  for(int j=0;j<24;j++){
    if(float(j)>=taps)break;
    float f=(float(j)+.32+phase*.28)/taps;
    float r=2.+span*f*f;
    axis=mat2(-.73737,.67549,-.67549,-.73737)*axis;
    vec2 uv=uv0+axis*r*step0;
    vec3 dp=pos(uv)-p;
    float d2=dot(dp,dp)+.000001;
    float angle=dot(N,dp)*inversesqrt(d2);
    float signal=max(0.,angle-.089);
    amount+=signal*(1.-smoothstep(.018,1.94,d2/(radius*radius)));
  }
  float visibility=1.-clamp(amount*2.15/taps,0.,.49);
  return mix(visibility,1.,smoothstep(100.,340.,-p.z));
 }
 void main(){
  vec3 base=texture2D(colour,uv0).rgb;
  vec3 p=pos(uv0);
  float vis=microShadow(p);
  vec2 d=1./size;
  vec3 mean=(texture2D(colour,uv0+vec2(d.x,0.)).rgb+texture2D(colour,uv0-vec2(d.x,0.)).rgb+
             texture2D(colour,uv0+vec2(0.,d.y)).rgb+texture2D(colour,uv0-vec2(0.,d.y)).rgb)*.25;
  vec3 rgb=base+clamp(base-mean,vec3(-.072),vec3(.072))*.171;
  rgb*=vis;
  // Filmic shoulder and lifted blue shadows. Avoid crushing the stone blacks.
  float y=dot(rgb,vec3(.2126,.7152,.0722));
  rgb=mix(vec3(y),rgb,.949);
  rgb=rgb*(1.106-.032*y)-.0252+vec3(.008,.013,.022)*(1.-smoothstep(.0,.43,y));
  rgb+=vec3(.006,.003,-.003)*smoothstep(.42,.85,y);
  vec2 q=uv0-.5;
  float vignette=1.-.264*dot(q,q);
  float fine=fract(52.982*fract(dot(gl_FragCoord.yx,vec2(.06711056,.00583715))))-.5;
  gl_FragColor=vec4(rgb*vignette+fine*.009,1.);
  #ifdef HUA_PRINT
    vec3 ink=clamp(gl_FragColor.rgb,0.,1.);
    gl_FragColor=vec4(.25*ink*ink,1.);
  #endif
 }`;
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
 const quad=new T.Mesh(g,new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,depthWrite:false,depthTest:false}));
 quad.frustumCulled=false;
 const screen=new T.Scene();screen.add(quad);
 const cam=new T.OrthographicCamera(-1,1,1,-1,0,1);
 function ensureMaterials(){
  // Terrain, trees and sky already supply display-referred colours. Keep
  // physically shaded structures in the same space when rendering offscreen.
  const seen=new Set();
  scene.traverse(o=>{
   if(!o.material||seen.has(o.material)||o.material.isShaderMaterial)return;
   seen.add(o.material);
   if(o.material.userData.outputReady)return;
   o.material.userData.outputReady=true;
   const material=o.material,previous=material.onBeforeCompile;
   const useAir=material.isMeshStandardMaterial||material.isMeshLambertMaterial;
   // Preserve the two-sided pine and stone material code when switching
   // between the off-screen and the direct path. Cache them independently.
   const key=material.customProgramCacheKey()+'|mountain-air-'+Number(useAir);
   material.customProgramCacheKey=()=>key;
   material.onBeforeCompile=function(shader,renderer){
     previous.call(this,shader,renderer);
     let finish='gl_FragColor=sRGBTransferOETF(gl_FragColor);';
     if(useAir){
       shader.uniforms.huashanWeights=light.weights;
       shader.uniforms.huashanSun=light.sun;
       shader.fragmentShader='uniform vec3 huashanWeights,huashanSun;\n'+shader.fragmentShader;
       finish+=`
        float rangeM=length(vViewPosition);
        vec3 rayDir=-normalize(vViewPosition);
        float brightAir=pow(max(0.,dot(rayDir,mat3(viewMatrix)*huashanSun)),4.);
        vec3 aerial=mix(vec3(.411,.541,.697),vec3(.44,.627,.812),huashanWeights.y);
        aerial=mix(aerial,vec3(.612,.534,.596),huashanWeights.z);
        aerial=mix(aerial,vec3(.975,.861,.746),brightAir*.76);
        float cloudLayer=.000119*(1.-.32*huashanWeights.y+.16*huashanWeights.z);
        gl_FragColor.rgb=mix(aerial,gl_FragColor.rgb,exp(-max(0.,rangeM-65.)*cloudLayer));`;
     }
     shader.fragmentShader=shader.fragmentShader.replace('#include <colorspace_fragment>',finish);
   };
   o.material.needsUpdate=true;
  });
 }
 // Use the same rotated sampling pattern and quadratic colour response as
 // tools/print.cjs, but accumulate uncompressed colours in GPU memory.
 const canPrint=usable&&(renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float'));
 const regular=quad.material;
 const add=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,defines:{HUA_PRINT:1},
  transparent:true,blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor,
  depthWrite:false,depthTest:false});
 const finish=new T.ShaderMaterial({vertexShader,depthWrite:false,depthTest:false,
  uniforms:{sum:{value:null},size:uniforms.size},
  fragmentShader:`
   varying vec2 uv0;
   uniform highp sampler2D sum;
   uniform vec2 size;
   vec3 readInk(vec2 uv){return sqrt(max(texture2D(sum,uv).rgb,vec3(0.)));}
   void main(){
    vec2 d=1./size;
    vec3 a=readInk(uv0);
    vec3 nearMean=(readInk(uv0+vec2(d.x,0.))+readInk(uv0-vec2(d.x,0.))+
                   readInk(uv0+vec2(0.,d.y))+readInk(uv0-vec2(0.,d.y)))*.25;
    gl_FragColor=vec4(a+.14*clamp(a-nearMean,vec3(-.094),vec3(.094)),1.);
   }`});
 function draw(use,high=false,print=null,first=true){
  ensureMaterials();
  if(!use||!enabled){renderer.render(scene,camera);return {...renderer.info.render}}
  const size=renderer.getDrawingBufferSize(uniforms.size.value),w=size.x,h=size.y;
  const samples=w*h<=3720000?Math.min(4,renderer.capabilities.maxSamples):0;
  if(!target||target.width!==w||target.height!==h||target.samples!==samples){
    if(target)target.dispose();
    const depthTexture=new T.DepthTexture(w,h,T.UnsignedIntType);
    depthTexture.minFilter=depthTexture.magFilter=T.NearestFilter;
    target=new T.WebGLRenderTarget(w,h,{depthTexture,depthBuffer:true,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
    target.samples=samples;
    uniforms.colour.value=target.texture;uniforms.depth.value=depthTexture;
  }
  try{
   renderer.setRenderTarget(target);renderer.render(scene,camera);
   const metrics={...renderer.info.render};
   uniforms.lens.value.set(1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5]);
   uniforms.planes.value.set(camera.near,camera.far);
   uniforms.quality.value=high?1:0;
   renderer.setRenderTarget(print);
   const clear=renderer.autoClear;
   try{
    if(print){renderer.autoClear=first;quad.material=add}
    renderer.render(screen,cam);
   }finally{renderer.autoClear=clear;quad.material=regular}
   return metrics;
  }catch(error){
   renderer.setRenderTarget(null);
   if(print)throw error;
   enabled=false;target.dispose();target=null;
   console.warn('Using direct lighting',error);renderer.render(scene,camera);return {...renderer.info.render};
  }
 }
 function renderPrint(w,h){
  if(!canPrint||!enabled)throw Error('No floating-point print surface');
  const acc=new T.WebGLRenderTarget(w,h,{depthBuffer:false,stencilBuffer:false,type:T.HalfFloatType,
   magFilter:T.NearestFilter,minFilter:T.NearestFilter,generateMipmaps:false});
  const offsets=[[-.375,.125],[-.125,-.375],[.125,.375],[.375,-.125]];
  try{
   renderer.setRenderTarget(acc);
   const gl=renderer.getContext();
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('No space for print surface');
   for(let i=0;i<offsets.length;i++){
    const [x,y]=offsets[i];
    camera.setViewOffset(w,h,x,y,w,h);
    draw(true,true,acc,i===0);
   }
   renderer.setRenderTarget(null);
   finish.uniforms.sum.value=acc.texture;quad.material=finish;
   renderer.render(screen,cam);
  }finally{
   renderer.setRenderTarget(null);camera.clearViewOffset();quad.material=regular;
   finish.uniforms.sum.value=null;acc.dispose();
  }
 }
 return {draw,renderPrint,get canPrint(){return canPrint&&enabled},get active(){return enabled},set active(v){enabled=!!v&&usable}};
}
