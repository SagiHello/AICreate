// End-to-end test of the actual distributable, outside its source directory.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const out=fs.mkdtempSync(path.join(os.tmpdir(),'huashan-offline-'));
const dst=path.join(out,'华山五峰·离线漫游.html');
fs.copyFileSync(path.basename(dst),dst);
console.log('Temporary copy:',out);
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{
  const c=await browser.newContext({offline:true,viewport:{width:1600,height:1000},acceptDownloads:true});
  const p=await c.newPage(),errors=[],requests=[];
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  p.on('pageerror',e=>errors.push(String(e.stack)));
  p.on('request',req=>{if(!/^(data:|blob:)/.test(req.url()))requests.push(req.url())});
  p.setDefaultNavigationTimeout(120000);
  await p.goto(pathToFileURL(dst).href);
  await p.waitForFunction(()=>window.world?.ready,null,{timeout:120000});
  const wait=async()=>await p.waitForFunction(()=>!world.state.moving&&world.metrics?.triangles>0);
  const draw=async()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  await draw();
  const shot=async n=>p.screenshot({path:out+'/'+n+'.jpg',quality:94});
  assert.equal(await p.locator('.pin button:visible').count(),5);
  assert.equal(await p.locator('#views button').count(),6);
  assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector('#views button'),':before').backgroundImage.startsWith('url("data:image/jpeg;base64,')),true);
  assert(await p.evaluate(()=>world.routes.peaks.every(q=>Math.abs(world.nodes[q.id].y-q.elevation)<.12)));
  const align=await p.evaluate(()=>{
   const w=world;
   let worst=0,trees=0,blocked=0;
   for(let m=.16;m<w.course.length;m+=.65){
    const [x,y,z]=w.course.point(m);
    worst=Math.max(worst,Math.abs(y-w.field.height(x,z)));
   }
   const inside=HuashanSurface.corridor(w.routes.trails,HUAS.local);
   const nearStairs=HuashanSurface.stairClearance(Object.values(w.approaches).map(g=>({
    centres:Array.from({length:g.steps+1},(_,i)=>g.at(i).position)
   })));
   for(const g of w.scene.children){
    if(g.name!=='松林')continue;
    const a=g.geometry.attributes.base;
    trees+=a.count;
    const crown=g.geometry.attributes.crown;
    for(let i=0;i<a.count;i++){
     const x=a.getX(i),z=a.getZ(i);
     if(inside(x,z)||nearStairs(x,z,crown.getY(i)))blocked++;
    }
   }
   return {worst,trees,blocked};
  });
  console.log('Runtime route alignment:',align);
  assert(align.worst<.006&&align.trees>5000&&align.blocked===0);
  await shot('main');
  const presetList=require('../game/framing.js');
  assert.equal(await p.locator('#framing option').count(),presetList.length+1);
  for(const item of presetList){
   await p.click('#layers');
   await p.selectOption('#framing',item.id);await draw();await wait();
   const snapshot=await p.evaluate(()=>({index:world.state.index,light:world.state.light,cam:world.cam,
    labels:world.state.labels,name:document.querySelector('#framing').value}));
   assert.equal(snapshot.light,item.light);assert.equal(snapshot.name,item.id);
   assert.equal(snapshot.index,item.peak);assert.equal(snapshot.labels,false);
   if(item.frame)assert.deepEqual(snapshot.cam,item.frame);
   if(item.id==='haze'||item.id==='pine')await shot('camera-'+item.id);
  }
  await p.evaluate(()=>location.hash='view=photo-pine');
  await p.waitForFunction(()=>world.state.index===4&&world.state.light===2);await draw();
  await p.evaluate(()=>world.select(0,true));await draw();await wait();
  assert.equal(await p.locator('.pin button:visible').count(),5);
  assert(await p.isChecked('#labels'));
  await p.locator('#marks button').filter({hasText:'西峰'}).click();await draw();await wait();
  assert.equal(await p.evaluate(()=>world.state.index),5);
  await p.click('#closer');await draw();await wait();await shot('west');
  await p.click('#layers');
  const t0=Date.now();
  const [download]=await Promise.all([p.waitForEvent('download',{timeout:120000}),p.click('#save',{timeout:60000})]);
  console.log('Saved 4K-class image in',(Date.now()-t0)/1000,'s');
  assert.equal(await download.failure(),null);
  const bytes=fs.readFileSync(await download.path());
  assert(bytes.length>250000&&bytes[0]===255&&bytes[1]===216);
  const size=await require('sharp')(bytes).metadata();assert(size.width>3500&&size.height>2100&&size.format==='jpeg');
  assert.notEqual(await p.getAttribute('#save','aria-busy'),'true');
  fs.writeFileSync(out+'/saved.jpg',bytes);
  await p.click('#layers');
  if(await p.isVisible('#printChoice')){
   await p.check('#finePrint');await shot('fine-menu');
   const start=Date.now();
   const [fine]=await Promise.all([p.waitForEvent('download',{timeout:180000}),p.click('#save',{timeout:90000})]);
   assert.equal(await fine.failure(),null);
   assert(fine.suggestedFilename().endsWith('·精细.jpg'));
   const raw=fs.readFileSync(await fine.path()),sharp=require('sharp');
   fs.writeFileSync(out+'/refined.jpg',raw);
   const entry=await sharp(raw).metadata();
   assert.deepEqual([entry.format,entry.width,entry.height],['jpeg',size.width,size.height]);
   const scaled=buf=>sharp(buf).resize(240,150).removeAlpha().raw().toBuffer();
   const [a,b]=await Promise.all([scaled(bytes),scaled(raw)]);
   let mae=0;
   for(let i=0;i<a.length;i++)mae+=Math.abs(a[i]-b[i]);
   mae/=a.length;
   console.log('4x photo in',(Date.now()-start)/1000,'s. Mean thumbnail difference:',mae.toFixed(3));
   assert(!raw.equals(bytes)&&mae<5,'Refined photo lost its framing or colour');
   assert.notEqual(await p.getAttribute('#save','aria-busy'),'true');
   assert.equal(await p.evaluate(()=>world.camera.view?.enabled),false);
  }else{
   assert.equal(await p.evaluate(()=>world.optics.canPrint),false);
   console.log('Half float not supported. Regular photo only.');
   await p.click('#layers');
  }
  await p.click('#overview');await draw();await wait();
  for(let i=1;i<=5;i++){
   await p.keyboard.press(String(i));await draw();await wait();
   assert.equal(await p.evaluate(()=>world.state.index),i);
   await shot('peak'+i);
  }
  await p.click('#light');await p.click('[data-light="1"]');await draw();
  assert.equal(await p.evaluate(()=>world.state.light),1);
  await p.click('#route');await draw();await wait();
  assert.equal(await p.locator('#station option').count(),16);
  await shot('route');
  await p.click('#walkStart');await draw();await wait();
  await p.locator('#stepRange').fill('265');await draw();await wait();
  await shot('walk');
  const save=await p.evaluate(()=>world.walk.save());
  await p.click('#stepUp');await draw();assert((await p.evaluate(()=>world.walk.current.step))>265);
  await p.evaluate(s=>world.walk.restore(s),save);
  assert.equal(await p.evaluate(()=>world.walk.current.step),265);
  await p.click('#leaveWalk');await draw();
  assert.equal(await p.evaluate(()=>world.course.sample(world.state.track).segmentId),'canglong-jinsuo');
  await p.selectOption('#station',{value:'9'});await draw();await wait();
  assert(await p.evaluate(()=>world.cam[5]<32 && world.course.sample(world.state.track+.001).from==='jinsuo'));
  await shot('pass');
  await p.selectOption('#station',{value:'11'});await draw();await wait();
  assert.equal(await p.evaluate(()=>world.course.sample(world.state.track+.001).from),'east');
  await p.click('#play');await p.waitForTimeout(1700);await p.click('#play');
  assert(await p.evaluate(()=>world.state.track>world.path.stops[11].distance));
  await p.click('#alltrip');await draw();await wait();
  await p.setViewportSize({width:390,height:844});await draw();await shot('mobile');
  for(const [width,height] of [[390,844],[375,667],[320,568],[667,375],[844,390],[768,1024],[1366,768],[1600,1000]]){
   await p.setViewportSize({width,height});await draw();await wait();
   const fit=await p.evaluate(()=>{
    let minX=1e5,minY=1e5,maxX=-1,maxY=-1;
    for(const {p} of world.path.points){
     const u=p.clone().project(world.camera),x=(u.x+1)*innerWidth/2,y=(1-u.y)*innerHeight/2;
     minX=Math.min(minX,x);maxX=Math.max(maxX,x);
     minY=Math.min(minY,y);maxY=Math.max(maxY,y);
    }
    const nav=document.querySelector('nav').getBoundingClientRect(),trip=document.querySelector('#trip').getBoundingClientRect();
    const buttons=['#route','#overview','#light','#plus','#minus','#reset','#play','#walkStart','#alltrip','#station'];
    const overlaps=[];
    for(let i=0;i<buttons.length;i++){
     const a=document.querySelector(buttons[i]).getBoundingClientRect();
     if(a.width<1||a.left<-.01||a.right>innerWidth+.01)overlaps.push(buttons[i]+' outside');
     for(let j=0;j<i;j++){
      const b=document.querySelector(buttons[j]).getBoundingClientRect();
      if(a.right>b.left&&a.left<b.right&&a.top<b.bottom&&a.bottom>b.top)overlaps.push([buttons[i],buttons[j]]);
     }
    }
    return {minX,maxX,minY,maxY,top:nav.bottom,bottom:trip.top,overlaps};
   });
   console.log(width,height,'route margins',Math.floor(fit.minY-fit.top),Math.floor(fit.bottom-fit.maxY));
   assert(fit.minX>=0&&fit.maxX<=width&&fit.minY>fit.top&&fit.maxY<fit.bottom);
   assert.deepEqual(fit.overlaps,[]);
  }
  await p.click('#help');await p.locator('#instructions summary').first().click();await p.keyboard.press('Escape');
  assert.deepEqual(errors,[]);
  assert.deepEqual(requests,[pathToFileURL(dst).href]);
  // Only refresh the documented interface after all offline checks pass.
  fs.mkdirSync('previews',{recursive:true});
  for(const [src,file] of [['main','五峰漫游界面'],['route','登山路线界面']])
   fs.copyFileSync(path.join(out,src+'.jpg'),path.join('previews',file+'.jpg'));
  console.log('Offline copy passed: embedded assets, five peak views, close-up, photo download, light, route, playback, resize and credits.');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
