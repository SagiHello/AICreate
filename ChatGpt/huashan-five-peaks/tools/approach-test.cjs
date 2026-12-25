// Compare every stair station with the exported game data, then exercise the
// local walks, including looking back, restoring a save and leaving the path.
'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const out=path.join(os.tmpdir(),'huashan-review');
const page=pathToFileURL(path.resolve(process.argv[2]||'华山五峰·离线漫游.html')).href;
const lib=require('../game/landmarks.json'),api=require('../game/approach.js');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{
  const c=await b.newContext({offline:true,viewport:{width:1376,height:774}});
  const p=await c.newPage(),errors=[];
  p.on('pageerror',e=>{errors.push(String(e.stack));console.error(e.stack)});
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  p.on('request',req=>{if(/^https?:/.test(req.url()))errors.push('Unexpected request '+req.url())});
  const wait=async()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  p.setDefaultNavigationTimeout(120000);
  await p.goto(page+'#view=walk-northRidge&light=1&step=151');
  await p.waitForFunction(()=>window.world?.ready,null,{timeout:120000});
  assert.equal(await p.evaluate(()=>world.walk.site),'northRidge');
  assert.equal(await p.evaluate(()=>world.walk.current.step),151);
  await p.click('#leaveWalk');await wait();
  let total=0,maxDelta=0;
  for(const g of lib.approaches){
   const {site}=g,spec=api.tours[site],tour=api.tour(g);
   const coords=await p.evaluate(site=>{
    const route=world.approaches[site];
    return Array.from({length:route.steps+1},(_,i)=>route.at(i).position);
   },site);
   assert.equal(coords.length,g.centres.length);
   for(const [j,point] of coords.entries()){
    const s=tour.at(j);
    const d=Math.hypot(...point.map((v,k)=>v-s.position[k]));
    assert(d<.003,'Discrepancy on '+site+' step '+j+' of '+d+' m');
    maxDelta=Math.max(maxDelta,d);total++;
   }
   await p.evaluate(id=>location.hash='view='+id+'&light=1',spec.view);
   await p.waitForFunction(()=>!world.state.walking&&!world.state.moving&&document.querySelector('#localWalk').offsetWidth>0);
   await wait();
   const cam=await p.evaluate(()=>world.cam);
   await p.click('#localWalk');await wait();
   assert.deepEqual(await p.evaluate(()=>[world.state.walking,world.state.route,world.walk.site]),[true,false,site]);
   assert.equal(await p.getAttribute('#stepRange','max'),String(tour.steps));
   assert(!await p.isVisible('#views'));assert(!await p.isVisible('#focus'));
   await p.keyboard.press('w');await p.keyboard.press('w');await p.keyboard.press('s');
   assert(await p.evaluate(()=>world.walk.current.step>0));
   await p.click('#stepUp');await p.click('#stepDown');
   for(const [i,t] of [0,.16,.5,.82,.955,1].entries()){
    const n=Math.round(tour.steps*t);
    await p.locator('#stepRange').fill(String(n));await wait();
    const [eye,image,k]=await p.evaluate(()=>[world.camera.position.toArray(),world.capture(),world.walk.current.step]);
    const d=tour.at(n).position;d[1]+=1.58;
    assert.equal(k,n);
    assert(Math.hypot(...d.map((v,j)=>v-eye[j]))<.003);
    fs.writeFileSync(path.join(out,'walk-'+site+'-'+i+'.jpg'),Buffer.from(image.split(',')[1],'base64'));
   }
   assert(await p.evaluate(()=>world.walk.current.finished));
   const facing=async()=>await p.evaluate(()=>world.camera.getWorldDirection(new THREE.Vector3()).toArray());
   const a=await facing();await p.click('#turnAround');await wait();const r=await facing();
   assert(a.reduce((sum,v,j)=>sum+v*r[j],0)<-.91);
   await p.click('#turnAround');await p.locator('#stepRange').fill(String(Math.floor(tour.steps*.61)));await wait();
   const stash=await p.evaluate(()=>world.walk.save());
   assert.equal(stash.site,site);assert.equal(stash.step,Math.floor(tour.steps*.61));
   if(['blade','chessRock','northRidge'].includes(site))await p.screenshot({path:path.join(out,'walk-'+site+'-ui.jpg'),quality:95});
   await p.keyboard.press('Escape');await wait();
   assert.deepEqual(await p.evaluate(()=>world.cam),cam);
   assert(await p.isVisible('#focus'));assert(await p.isVisible('#views'));
   await p.evaluate(saved=>world.walk.restore(saved),stash);
   await wait();assert.deepEqual(await p.evaluate(()=>world.walk.save()),stash);
   if(site==='blade'){
    await p.locator('#stepRange').fill(String(tour.steps));await wait();
    assert.equal(await p.textContent('#stepUp span'),'去斧劈石');
    const tip=await p.evaluate(()=>world.walk.current.position);
    await p.click('#stepUp');await wait();
    assert.deepEqual(await p.evaluate(()=>[world.walk.site,world.walk.current.step]),['west',0]);
    const start=await p.evaluate(()=>world.walk.current.position);
    assert(Math.hypot(...tip.map((v,q)=>v-start[q]))<.31);
   }
   await p.click('#leaveWalk');await wait();
   assert.deepEqual(errors,[]);
   console.log(site,coords.length,'treads, start, movement, reverse, final station, save and restore passed.');
  }
  await p.evaluate(()=>location.hash='view=walk-northRidge&light=2');
  await p.waitForFunction(()=>world.state.walking&&world.walk.site==='northRidge');
  for(const [width,height] of [[320,568],[390,844],[667,375]]){
   await p.setViewportSize({width,height});await wait();
   const ok=await p.evaluate(()=>{
    const rect=id=>document.getElementById(id).getBoundingClientRect();
    const a=rect('walkbar'),b=rect('walkMeter'),c=rect('leaveWalk');
    return a.left>=0&&a.right<=innerWidth+.01&&a.bottom<=innerHeight+.01&&b.right<=c.left&&rect('stepUp').right<a.right;
   });
   assert(ok,'Mobile controls overflow at '+width);
   await p.screenshot({path:path.join(out,'walk-compact-'+width+'.jpg'),quality:90});
  }
  await p.click('#route');await wait();
  assert(await p.evaluate(()=>world.state.route&&!world.state.walking));
  await p.click('#walkStart');await wait();
  assert.deepEqual(await p.evaluate(()=>[world.walk.site,document.querySelector('#stepRange').max]),['ridge','530']);
  assert.deepEqual(errors,[]);
  console.log(total,'treads matched. Maximum browser to GLB guide difference:',maxDelta.toFixed(5),'m');
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
