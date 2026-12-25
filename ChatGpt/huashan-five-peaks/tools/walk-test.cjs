'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const out=path.join(require('node:os').tmpdir(),'huashan-review');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{
  const c=await b.newContext({offline:true,viewport:{width:1440,height:900}}),p=await c.newPage(),errors=[];
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)});
  p.setDefaultNavigationTimeout(120000);
  await p.goto(require('node:url').pathToFileURL(path.resolve(process.argv[2]||'index.html')).href);
  await p.waitForFunction(()=>window.world?.ready,null,{timeout:120000});
  const wait=async()=>{
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   await p.waitForFunction(()=>!world.state.moving&&world.metrics?.triangles>0);
  };
  const shot=async n=>{await wait();await p.screenshot({path:out+'/walk-'+n+'.jpg',quality:94})};
  const step=async()=>p.evaluate(()=>world.walk.current.step);
  await p.click('#route');await shot('route');
  await p.click('#walkStart');await shot('start');
  assert.equal(await step(),0);
  await p.keyboard.down('w');await p.waitForTimeout(1200);await p.keyboard.up('w');
  assert(await step()>0);
  const a=await step();
  await p.locator('#stepDown').hover();await p.mouse.down();await p.waitForTimeout(590);await p.mouse.up();
  assert(await step()<a);
  await p.locator('#stepRange').fill('265');await shot('middle');
  assert.equal(await step(),265);
  await p.click('#turnAround');await shot('back');
  await p.mouse.move(660,310);await p.mouse.down();await p.mouse.move(290,260,{steps:5});await p.mouse.up();await shot('side');
  await p.click('#turnAround');
  for(const light of [1,2]){
   await p.click('#light');await p.click('[data-light="'+light+'"]');
   await shot('light'+light);
  }
  await p.click('#light');await p.click('[data-light="0"]');
  await p.locator('#stepRange').fill('530');await shot('end');
  assert.equal(await p.evaluate(()=>world.walk.current.finished),true);
  await p.click('#turnAround');await shot('end-back');
  await p.keyboard.press('Escape');await shot('return');
  assert.equal(await p.evaluate(()=>world.state.route&&!world.state.walking&&world.course.sample(world.state.track).segmentId==='canglong-jinsuo'),true);
  await p.setViewportSize({width:390,height:844});await p.click('#alltrip');await shot('mobile-route');
  await p.click('#walkStart');await p.locator('#stepRange').fill('230');await shot('mobile');
  await p.click('#stepUp');assert(await step()>230);
  await p.click('#leaveWalk');await wait();
  assert(await p.locator('#trip').isVisible());
  await p.click('#walkStart');await p.click('#overview');await wait();
  assert(await p.locator('#views').isVisible());assert.equal(await p.evaluate(()=>world.state.walking),false);
  assert.deepEqual(errors,[]);
  if(process.argv[2]==='华山五峰·离线漫游.html'){
   fs.mkdirSync('previews',{recursive:true});
   fs.copyFileSync(path.join(out,'walk-middle.jpg'),path.join('previews','苍龙岭试走界面.jpg'));
  }
  console.log('Walk controls, elevation, first person camera, views, desktop and touch layout passed.',out);
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
