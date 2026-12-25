// Verify the exported scene and its independent curve layer with the official
// glTF importer. Browser requests are intercepted in memory; no server or network.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require('playwright');
const sourceDir=path.resolve(path.dirname(require.resolve('three')),'..');
const files=new Map([
 ['/three.module.js',path.join(sourceDir,'build/three.module.js')],
 ['/loaders/GLTFLoader.js',path.join(sourceDir,'examples/jsm/loaders/GLTFLoader.js')],
 ['/utils/BufferGeometryUtils.js',path.join(sourceDir,'examples/jsm/utils/BufferGeometryUtils.js')],
 ['/massif.glb','华山五峰.glb'],['/path.glb','game/登山路径.glb'],
 ['/ground.glb','game/沿线地形碰撞.glb'],['/ramp.glb','game/苍龙岭碰撞.glb'],['/approaches.glb','game/地标石阶碰撞.glb']]);
const out=path.join(os.tmpdir(),'huashan-review');
fs.mkdirSync(out,{recursive:true});
// Keep each Playwright/CDP message small. The combined GLB is larger than
// the default WebSocket limit once encoded as a single base64 response.
const bytes=fs.readFileSync(files.get('/massif.glb')),chunk=8*1024*1024;
const parts=Math.ceil(bytes.length/chunk);
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({viewport:{width:1440,height:900}});
  p.on('crash',()=>console.error('GLB import page crashed'));
  await p.route('**/*',r=>{
   const name=new URL(r.request().url()).pathname;
   if(name==='/')return r.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><style>body{margin:0}</style><script type="importmap">{"imports":{"three":"/three.module.js"}}</script>'});
   const piece=name.match(/^\/massif-(\d+)\.part$/);
   if(piece){
    const off=Number(piece[1])*chunk;
    return r.fulfill({contentType:'application/octet-stream',body:bytes.subarray(off,off+chunk)});
   }
   if(!files.has(name))return r.abort();
   return r.fulfill({path:files.get(name),contentType:name.endsWith('glb')?'model/gltf-binary':'text/javascript'});
  });
  p.on('pageerror',err=>console.error(err.message));
  p.on('console',m=>{if(['warning','error'].includes(m.type()))console.log(m.text().slice(0,600))});
  await p.goto('https://huashan.test/');
  const stats=await p.evaluate(async({parts,size})=>{
   const T=await import('three'),{GLTFLoader}=await import('/loaders/GLTFLoader.js');
   const loader=new GLTFLoader();
   const modelData=new Uint8Array(size);
   let offset=0;
   for(let i=0;i<parts;i++){
    const data=await (await fetch('/massif-'+i+'.part')).arrayBuffer();
    modelData.set(new Uint8Array(data),offset);offset+=data.byteLength;
   }
   if(offset!==size)throw Error('Missing GLB bytes');
   const [model,lines,ramp,approaches,ground]=await Promise.all([loader.parseAsync(modelData.buffer,'/'),loader.loadAsync('/path.glb'),
    loader.loadAsync('/ramp.glb'),loader.loadAsync('/approaches.glb'),loader.loadAsync('/ground.glb')]);
   const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1.6,.15,25000);
   const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
   renderer.setSize(1440,900);
   document.body.appendChild(renderer.domElement);
   scene.background=new T.Color(0xd0e0e9);scene.fog=new T.FogExp2(0xc9dce6,.000162);
   scene.add(new T.HemisphereLight(0xe4f0ff,0xd3c0a3,1.75));
   const key=new T.DirectionalLight(0xffeed6,2.1);key.position.set(-1,1.1,-.25);scene.add(key);
   const anchors={};let meshes=0,tris=0,tracks,curves=0,untextured=0,mismatch=0,points=0,wallTris=0,stairs;
   model.scene.traverse(n=>{
    if(n.userData.id)anchors[n.userData.id]=n.position.toArray();
    if(n.userData.trails)tracks=n.userData.trails;
    if(n.userData.stairProfile)stairs=n.userData.stairProfile;
    if(n.isMesh){
     meshes++;tris+=n.geometry.index.count/3;
     if(!n.material.map&&!n.material.vertexColors)untextured++;
     if(n.geometry.attributes.uv1){
      const m=n.material;
      if(!n.geometry.attributes.tangent||m.map?.channel!==0||m.normalMap?.channel!==1||
         m.roughnessMap?.channel!==1||m.aoMap?.channel!==1)throw Error('Missing secondary rock shading');
      wallTris+=n.geometry.index.count/3;
     }
    }
   });
   lines.scene.traverse(n=>{
    if(!n.isLine)return;
    const a=tracks.find(t=>t.id===n.userData.segmentId),b=n.geometry.attributes.position;
    if(!a||a.positions.length!==b.count)throw Error('Missing line or samples');
    for(let i=0;i<b.count;i++){
     points++;
     if(new T.Vector3().fromBufferAttribute(b,i).distanceTo(new T.Vector3(...a.positions[i]))>.001)mismatch++;
    }
    curves++;n.material.depthTest=false;n.renderOrder=10;
   });
   if(wallTris<1000000||meshes<21||!anchors.west||untextured||mismatch||curves!==14||!stairs||model.cameras.length!==36)
    throw Error('Inconsistent imported model');
   if(model.cameras.some(c=>!c.isPerspectiveCamera||!c.position.toArray().every(Number.isFinite)))throw Error('Invalid camera');
   const collision=ramp.scene.children[0];
   if(!collision.isMesh||collision.userData.role!=='collision'||collision.geometry.index.count!==stairs.steps*6)
    throw Error('Missing collision triangles');
   const positions=collision.geometry.attributes.position;
   for(const [i,p] of stairs.ramp.entries()){
    const midpoint=new T.Vector3().fromBufferAttribute(positions,i*2)
     .lerp(new T.Vector3().fromBufferAttribute(positions,i*2+1),.5);
    if(midpoint.distanceTo(new T.Vector3(...p))>.0005)throw Error('Ramp registration mismatch at '+i);
   }
   let localStations=0;
   if(approaches.scene.children.length!==8)throw Error('Missing local ramp');
   for(const node of approaches.scene.children){
    const meta=node.userData;let site;
    model.scene.traverse(n=>{if(n.userData.siteId===meta.siteId)site=n});
    if(!site||meta.role!=='collision')throw Error('Incorrect local ramp '+meta.siteId);
    const p=site.userData.treadGuide.localCentres,g=node.geometry.attributes.position;
    if(g.count!==2*p.length||node.geometry.index.count!==6*(p.length-1))throw Error('Incorrect ramp length');
    for(let i=0;i<p.length;i++){
     const a=node.localToWorld(new T.Vector3().fromBufferAttribute(g,2*i));
     const b=node.localToWorld(new T.Vector3().fromBufferAttribute(g,2*i+1));
     const c=site.localToWorld(new T.Vector3(...p[i]));
     if(Math.abs(a.distanceTo(b)-meta.width)>.0005||a.lerp(b,.5).distanceTo(c)>.0005)throw Error('Misplaced ramp '+meta.siteId);
     localStations++;
    }
   }
   const floor=ground.scene.children[0];
   if(!floor.isMesh||floor.userData.surface!=='terrain'||floor.userData.segmentIds.length!==14)
    throw Error('Missing ground collider');
   const floorTris=floor.geometry.index.count/3;
   const caster=new T.Raycaster(),down=new T.Vector3(0,-1,0);
   for(const trail of tracks)for(const p of [trail.positions[0],trail.positions[Math.floor(trail.positions.length/2)],trail.positions.at(-1)]){
    caster.set(new T.Vector3(p[0],p[1]+10,p[2]),down);
    const hit=caster.intersectObject(floor,false)[0];
    if(!hit||Math.abs(hit.point.y-p[1])>.001)throw Error('Missing ground under '+trail.id);
   }
   scene.add(model.scene,lines.scene,ramp.scene);
   window.renderView=(id,az,el,r,dy,show=false)=>{
    const [x,y,z]=id==='stairs'?stairs.ramp[224]:anchors[id]||[0,1820,-300];
    const a=az*Math.PI/180,e=el*Math.PI/180;
    camera.position.set(x+r*Math.sin(a)*Math.cos(e),y+dy+r*Math.sin(e),z+r*Math.cos(a)*Math.cos(e));
    camera.lookAt(x,y+dy,z);lines.scene.visible=show&&id!=='stairs';
    ramp.scene.visible=id==='stairs'&&show;
    if(ramp.scene.visible){collision.material.depthTest=false;collision.renderOrder=10}
    renderer.render(scene,camera);
   };
   window.preset=(index)=>{
    const c=model.cameras[index];
    c.aspect=1.6;c.updateProjectionMatrix();ramp.scene.visible=lines.scene.visible=false;
    renderer.render(scene,c);
   };
   return {meshes,tris,wallTris,floorTris,curves,points,mismatch,untextured,anchors:Object.keys(anchors).length,rampStations:stairs.ramp.length,localStations,cameras:model.cameras.length};
  },{parts,size:bytes.length});
  console.log(stats);
  for(const [name,...opts] of [
   ['all','all',-126,20,2360,0,true],['west','west',-60,18,42,2],
   ['east','east',72,20,22,1.6],['gate','jinsuo',157,17,28,2.4],['shrine','middle',48,16,23,1.8],
   ['stairs','stairs',-87,19,10,.5],['collision','stairs',-87,19,10,.5,true]
  ]){
   await p.evaluate(args=>window.renderView(...args),opts);
   await p.screenshot({path:out+'/import-'+name+'.jpg',quality:94});
  }
  for(let i=0;i<stats.cameras;i++){
   await p.evaluate(i=>window.preset(i),i);
   await p.screenshot({path:out+'/import-camera'+i+'.jpg',quality:94});
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
