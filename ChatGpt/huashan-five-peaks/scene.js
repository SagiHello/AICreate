'use strict';
const T=THREE,$=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
const {clamp,lerp,degToRad:rad}=T.MathUtils;
const v3=(...args)=>new T.Vector3(...args);
const viewport=$('#mountain');
const opts={overview:[-36,1836,-396,-150,5.45,2320],
 north:[0,-25,0,-40,19,407],middle:[0,-9,0,19,16,152],east:[0,-23,0,72,13,362],
 south:[0,-40,0,55,17,615],west:[0,-29,0,-48,14,480]};
async function start(){
 const renderer=new T.WebGLRenderer({canvas:viewport,antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,1.5,34000);
 const [field,mat]=await Promise.all([HUAS.load(mountainData),huashanMaterials(mountainData.images)]);
 const {routes}=mountainData;
 const ridgeProfile=HuashanRidge.profile(routes);
 if(window.HuaTrail)HuaTransect.anchors(field,routes,ridgeProfile);
 const nodes=Object.fromEntries(routes.nodes.map(n=>[n.id,field.point(n.lon,n.lat)]));
 const sites=routes.nodes.filter(p=>p.id==='jinsuo'||p.alias);
 sites.forEach((p,k)=>mat.uniforms.lookouts.value[k].set(nodes[p.id].x,nodes[p.id].z,k%3,Math.floor(k/3)));
 const ids=['overview','north','east','middle','south','west'];
 const sky=new T.Mesh(new T.SphereGeometry(1,48,20),mat.sky);sky.frustumCulled=false;sky.renderOrder=-2;scene.add(sky);
 const routeCorridor=HuashanSurface.corridor(routes.trails,HUAS.local);
 const ridge=HuashanRidge.create(ridgeProfile);
 const path=HUAS.route(field,routes);
 const course=HuashanCourse.create({trails:path.segments.map(leg=>({
  ...leg,positions:path.points.slice(leg.first,leg.last+1).map(s=>s.p.toArray())
 }))});
 const key=new T.DirectionalLight(0xffe6be,3.04),ambient=new T.HemisphereLight(0xc9e0ff,0xd7b594,1.17);
 scene.add(key,ambient,key.target);
 renderer.shadowMap.enabled=true;
 renderer.shadowMap.type=T.PCFSoftShadowMap;
 key.castShadow=true;
 key.shadow.mapSize.set(2048,2048);
 key.shadow.bias=-.00015;key.shadow.normalBias=.021;
 Object.assign(key.shadow.camera,{left:-57,right:57,bottom:-57,top:57,near:1,far:340});
 key.shadow.camera.updateProjectionMatrix();
 const makeGrain=finish=>window.weatheredGranite(mat.uniforms.stone.value.image,mat.uniforms.cliff_diff.value.image,
   finish,mat.uniforms.rock_04.value.image,mat.uniforms.rock_surface.value.image);
 window.huashanMasonry=makeGrain(true);
 window.huashanNeedles=mat.uniforms.sprig.value;
 const places=HuashanSites.locate(nodes,field.height);
 HuashanSites.extraCharts.forEach((id,i)=>{
  const {x,z}=places[id];mat.uniforms.lookouts.value[i+6].set(x,z,i%3,2+Math.floor(i/3));
 });
 const granite=makeGrain(false);
 const approaches={},guides=[];
 const crests=HuashanSites.forms.map(p=>{
  const group=window.makeHuashanCrest(p,places[p.id],field.height,granite);
  const guide=group.userData.treadGuide;
  if(guide){
   const section=HuashanApproach.place(p.id,places[p.id],group.rotation.y,guide);
   guides.push(section);approaches[p.id]=HuashanApproach.tour(section);
  }
  HuashanSites.shade(p.id,group,window.HuashanOcclusion);
  group.userData=places[p.id];group.position.copy(places[p.id]);return group;
 });
 // Climb mode needs the graded trail before fitting the gate rail and
 // scattering debris. The original viewer only uses its mapped corridor.
 const road=window.HuaTrail?.create(routes,field.height,guides,ridge.data.ramp);
 if(road)window.fitHuashanBanks(field,road,places);
 const lod=HUAS.terrain(scene,field,mat.ground);
 const buildings=HuashanSites.buildings.map(p=>{
  const exit=road&&p.id==='jinsuoGate'?HuaPaving.gateRail(road,places[p.id]):null;
  const model=window.makeHuashanLandmark(p.kind,exit);
  HuashanSites.shade(p.id,model,window.HuashanOcclusion);
  model.name=p.name;model.userData=places[p.id];model.position.copy(places[p.id]);model.rotation.y=p.yaw;
  scene.add(model);return model;
 });
 if(road&&window.HuaGrip)road.grips=HuaGrip.create();
 const stairs=window.makeHuashanRidge(T,ridge,granite,road?.grips);
 const ridgeMiddle=v3(...ridge.sample(ridge.steps/2).position);
 scene.add(stairs);
 const cover=[...sites.map(p=>p.id),'ridge'].map(id=>{
  const c=id==='ridge'?stairs.position:nodes[id];
  const g=window.huashanGroundCover(T,id,c,field.height,routeCorridor,ridge,granite,road?.ground);
  scene.add(g);return g;
 });
 scene.add(...crests);
 const forest=HUAS.forest(scene,field,mat.forest,nodes,routeCorridor,ridge,HuashanSurface.stairClearance(guides));
 const optics=huashanOptics(T,renderer,scene,camera,mat.uniforms);
 const referencePane=window.parent!==window&&new URLSearchParams(location.hash.slice(1)).get("compare")==="1";
 const state={referencePane,index:0,route:false,moving:false,playing:false,walking:false,labels:true,light:0,track:0};
 let cam=[],tween,dirty=true,last=performance.now(),control=null,still=0,scale=1,orbitFov=36;
 function size(){
  camera.aspect=innerWidth/innerHeight;
  camera.fov=THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(rad(18))*Math.max(1,(referencePane?16/9:1.37)/camera.aspect)));
  camera.fov=orbitFov=Math.min(camera.fov,85);
  scale=Math.min(2,window.devicePixelRatio,Math.sqrt(3500000/(innerWidth*innerHeight)));
  renderer.setPixelRatio(scale);
  renderer.setSize(innerWidth,innerHeight,false);
  dirty=true;
 }
 function updateCam(){
  if(state.walking){
   camera.fov=referencePane?
    Math.min(96,THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(rad(34))*Math.max(1,(16/9)/camera.aspect)))):
    camera.aspect>1?68:83;
   camera.near=.093;camera.updateProjectionMatrix();
   control.walk.view(camera);
   camera.updateMatrixWorld();return;
  }
  camera.fov=orbitFov;
  const [x,y,z,az,el,r]=cam,a=rad(az),e=rad(el),h=Math.cos(e)*r;
  const px=x+h*Math.sin(a),pz=z+h*Math.cos(a);
  camera.position.set(px,Math.max(y+r*Math.sin(e),field.height(px,pz)+Math.min(18,r*.075)),pz);
  camera.near=clamp(r*.001,.18,4);camera.updateProjectionMatrix();camera.lookAt(x,y,z);camera.updateMatrixWorld();
 }
 function move(next,instant=false,duration=1280){
  if(instant||!cam.length){cam=next.slice();tween=null}
  else{
   const end=next.slice();end[3]=cam[3]+(((end[3]-cam[3])%360+540)%360-180);
   tween={from:cam.slice(),end,start:performance.now(),duration};
   state.moving=true;
  }
  dirty=true;
 }
 function select(index,instant=false){
  if(!Number.isInteger(index)||!ids[index])throw new RangeError('Peak view must be between 0 and 5');
  if(state.walking)control.walk.leave(false);
  state.index=index;state.playing=false;state.route=false;
  const id=ids[index],pos=nodes[id]||v3(),next=opts[id].slice();
  next[0]+=pos.x;next[1]+=pos.y;next[2]+=pos.z;
  if(!referencePane&&innerWidth<680)next[5]*=1.18;
  move(next,instant);
  control?.sync();
 }
 // Still rendering is independent of the interactive pixel budget. Keep the
 // current view and crop symmetrically to the requested output aspect.
 function renderStill(width,height,subpixel=null,asBlob=false,fine=false){
  const aspect=camera.aspect,fov=camera.fov,ratio=renderer.getPixelRatio();
  const motion=mat.uniforms.inFlight.value;
  try{
   renderer.setPixelRatio(1);
   renderer.setSize(width,height,false);
   mat.uniforms.inFlight.value=-1;
   camera.aspect=width/height;
   if(camera.aspect<aspect)camera.fov=T.MathUtils.radToDeg(2*Math.atan(Math.tan(rad(fov*.5))*aspect/camera.aspect));
   if(subpixel)camera.setViewOffset(width,height,subpixel[0],subpixel[1],width,height);
   camera.updateProjectionMatrix();lod(camera,false,true);forest(camera,false,state.walking?1:cam[5],state.light,true);
   if(fine)optics.renderPrint(width,height);
   else optics.draw(true,true);
   if(asBlob)return new Promise((resolve,reject)=>viewport.toBlob(b=>{
    if(b&&b.size>0)resolve(b);else reject(Error('JPEG encoding failed'));
   },'image/jpeg',.965));
   return viewport.toDataURL('image/jpeg',subpixel?.993:.965);
  }finally{
   if(subpixel)camera.clearViewOffset();
   camera.aspect=aspect;camera.fov=fov;camera.updateProjectionMatrix();
   renderer.setSize(innerWidth,innerHeight,false);renderer.setPixelRatio(ratio);
   mat.uniforms.inFlight.value=motion;dirty=true;
  }
 }
 function frame(now){
  // The first RAF timestamp can predate the synchronous loading frame.
  const dt=clamp((now-last)/1000,0,.13);last=now;
  if(state.walking)control.walk.tick(dt);
  if(tween){
   const {from,end,start,duration}=tween,t=clamp((now-start)/duration,0,1),k=t*t*(3-2*t);
   cam=end.map((x,i)=>lerp(from[i],x,k));
   cam[1]+=Math.sin(Math.PI*k)*Math.min(270,Math.hypot(end[0]-from[0],end[2]-from[2])*.17);
   if(t===1)tween=null;
   dirty=true;
  }
  if(state.playing&&!tween)control.playFrame(dt);
  const moving=!!tween||state.playing||now<still;
  if(dirty||state.moving!==moving){
   state.moving=moving;
   mat.uniforms.inFlight.value=world.filmQuality?-1:+moving;
   const nextScale=moving?Math.min(scale,Math.sqrt(830000/(innerWidth*innerHeight))):scale;
   if(renderer.getPixelRatio()!==nextScale)renderer.setPixelRatio(nextScale);
   updateCam();lod(camera,moving,world.filmQuality);forest(camera,moving,state.walking?1:cam[5],state.light,world.filmQuality);
   if(state.walking)key.target.position.copy(camera.position);
   else key.target.position.set(cam[0],cam[1],cam[2]);
   // In a continuous dolly the shadow projection must not switch size halfway
   // through a take. Keep the light-space grid stable to a whole depth texel.
   const take=world.filmQuality&&world.take;
   const vista=take?take.vista:(!state.walking&&cam[5]>=25&&cam[5]<60&&cam[4]<=-5);
   const span=state.walking?16:(vista?346:clamp((take?take.radius:cam[5])*.53,13,428));
   if(vista)key.target.position.addScaledVector(camera.getWorldDirection(v3()),292);
   if(take){
    const sun=mat.uniforms.sun.value,axis=v3(0,1,0).cross(sun).normalize();
    const unit=2*span/key.shadow.mapSize.x;
    for(const basis of [axis,v3().crossVectors(sun,axis).normalize()]){
     const x=key.target.position.dot(basis);
     key.target.position.addScaledVector(basis,Math.round(x/unit)*unit-x);
    }
   }
   if(key.shadow.camera.right!==span){
    Object.assign(key.shadow.camera,{left:-span,right:span,bottom:-span,top:span,far:Math.max(340,span*4.7)});
    key.shadow.normalBias=Math.max(.022,span/1600);
    key.shadow.camera.updateProjectionMatrix();
   }
   stairs.visible=camera.position.distanceTo(ridgeMiddle)<680;
   for(const g of cover){
    g.visible=camera.position.distanceTo(g.position)<(take?485:415);
    for(const obj of g.children)if(obj.name==='岩缝草木')obj.visible=mat.forest.visible;
   }
   key.position.copy(key.target.position).addScaledVector(mat.uniforms.sun.value,Math.max(170,span*2.35));
   for(const g of crests)g.visible=camera.position.distanceTo(g.position)<1640;
   for(const g of buildings)g.visible=camera.position.distanceTo(g.position)<3800;
   control?.draw(camera,cam);
   world.metrics=optics.draw(!moving||world.filmQuality,world.filmQuality||!state.walking);dirty=false;
  }
  requestAnimationFrame(frame);
 }
 const world=window.world={select,scene,camera,field,mat,path,course,ridge,state,nodes,routes,road,ids,key,ambient,move,renderStill,places,optics,approaches,
  get cam(){return cam},refresh(){dirty=true},touch(){still=performance.now()+150;dirty=true;tween=null},
  capture(){return viewport.toDataURL('image/jpeg',.97)},filmQuality:false,ready:false};
 world.startWalker=()=>{tween=null;state.walking=true;dirty=true};
 world.stopWalker=()=>{state.walking=false;camera.fov=orbitFov;camera.updateProjectionMatrix();dirty=true};
 addEventListener('resize',size);size();
 if(window.setupUI)control=window.setupUI(world);
 select(0,true);
 function deepLink(){
  const params=new URLSearchParams(location.hash.slice(1));
  if(params.get('view'))control?.openView(params.get('view'),Number(params.get('light')??NaN),Number(params.get('step')??0));
 }
 deepLink();addEventListener('hashchange',deepLink);
 if(referencePane){
  // The local file viewer can be in an opaque origin. Accept only its direct
  // parent and the three fixed, non-persistent display controls. No file names
  // or image contents are exchanged between the two pages.
  document.body.classList.add('clean-view');
  addEventListener('message',e=>{
   if(e.source!==window.parent||e.data?.scope!=='huashan-photo')return;
   if(location.protocol!=='file:'&&e.origin!==location.origin)return;
   const {action,view,step,light}=e.data;
   if(![0,1,2].includes(light))return;
   if(action==='light')document.querySelector('[data-light="'+light+'"]').click();
   else if(action==='view'&&typeof view==='string'&&/^(?:[0-9]{1,2}|climb|return|(?:peak|walk)-[a-zA-Z]+)$/.test(view)&&Number.isFinite(step)){
    control.openView(view,light,step);
   }
  });
  window.parent.postMessage({scope:'huashan-photo',action:'ready'},'*');
 }
 frame(performance.now());world.ready=true;
 $('#splash').hidden=true;
}
start().catch(e=>{console.error(e.stack);$('#splash').textContent='场景未能加载，请在支持 WebGL 2 的最新 Chrome 或 Safari 中打开。 '+e.message});
