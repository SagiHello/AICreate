// Test every new view on an offline copy, outside the project directory.
'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const out=path.join(os.tmpdir(),'huashan-review');
const lib=require('../game/sites.js');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:'chrome', args:['--enable-unsafe-swiftshader']});
 try{
  const c=await browser.newContext({offline:true,viewport:{width:1440,height:900}}),p=await c.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(String(e.stack)));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  p.on('request',req=>{if(!/^(file|data|blob):/.test(req.url()))errors.push('Network request');});
  const dst=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'huashan-sites-')),'场景.html');
  fs.copyFileSync('华山五峰·离线漫游.html',dst);
  const url=pathToFileURL(dst).href;
  p.setDefaultNavigationTimeout(120000);
  const match=async value=>{
   await p.click('#help');
   assert.equal(await p.getAttribute('#referenceLink','href'),'华山五峰·照片核对.html?live&v='+value);
   const expected=value;
   assert.equal(await p.getAttribute('#compareLink','href'),'华山五峰·前后对照.html#'+expected);
   assert.equal(await p.getAttribute('#filmLink','href'),'previews/华山五峰·场景短片.mp4');
   assert(await p.locator('#instructions').evaluate(d=>d.scrollWidth<=d.clientWidth+1&&d.scrollTop===0));
   await p.keyboard.press('Escape');
  };
  await p.goto(url+'#view=11&light=2');
  await p.waitForFunction(()=>window.world?.ready,null,{timeout:120000});
  const wait=async()=>await p.waitForFunction(()=>!world.state.moving&&world.metrics?.triangles>0);
  const shot=async n=>p.screenshot({path:out+'/focus-'+n+'.jpg',quality:94});
  await wait();
  assert.deepEqual(await p.evaluate(()=>[world.state.light,world.state.index,document.querySelector('#focus h2').textContent]),[2,5,'屈岭']);
  await match('11');
  await p.evaluate(()=>location.hash='view=14&light=0');
  await p.waitForFunction(()=>world.state.route&&world.cam.at(-1)===22&&world.state.light===0);
  await wait();assert(await p.isVisible('#gateFlip'));
  await match('14');
  await p.evaluate(()=>location.hash='view=return&light=0');
  await p.waitForFunction(()=>world.state.walking&&world.walk.current.step===440);
  await wait();
  await match('return');
  await p.evaluate(()=>location.hash='view=climb&light=1');
  await p.waitForFunction(()=>world.state.walking&&world.walk.current.step===265&&world.state.light===1);
  await wait();
  await match('climb');
  await p.evaluate(()=>location.hash='view=0&light=1');
  await p.waitForFunction(()=>!world.state.walking&&world.state.index===1);
  await wait();
  for(const [index,peak] of ['north','east','middle','south','west'].entries()){
   await p.evaluate(peak=>location.hash='view=peak-'+peak+'&light=1',peak);
   await p.waitForFunction(i=>world.state.index===i&&!world.state.walking&&!world.state.route&&world.state.light===1,index+1);
   await wait();
   assert(await p.isVisible('#focus'));assert(!(await p.isVisible('#localWalk')));
   await match('peak-'+peak);
  }
  for(let i=1;i<=5;i++){
   await p.keyboard.press(String(i));await wait();
   const id=await p.evaluate(()=>world.ids[world.state.index]);
   const views=lib.views.filter(v=>v.area===id);
   assert.equal(await p.locator('#sites button').count(),views.length-1);
   await p.click('#closer');await wait();
   for(const [j,view] of views.entries()){
    if(j){await p.locator('#sites button').nth(j).click();await wait()}
    assert.equal(await p.locator('#focus h2').textContent(),view.name);
    const xyz=await p.evaluate(()=>world.cam.slice(0,3));
    const {x,y,z}=await p.evaluate(s=>world.places[s],view.site);
    assert.deepEqual(xyz,[x+view.frame[0],y+view.frame[1],z+view.frame[2]]);
    if(!view.vista&&['northRidge','blade','west','chess','east','eastGate','eastRidge','southGate','southPass','middle','yunu'].includes(view.site))assert(await p.isVisible('#localWalk'));
    if(view.vista)assert(!(await p.isVisible('#localWalk')));
    if([1,4,6,9,10,11,17,18,19,20,21,22,23,24,25,26].includes(lib.views.indexOf(view)))await shot(lib.views.indexOf(view));
    if(view.id===25||view.id===26||lib.views.indexOf(view)>=25)await match(String(lib.views.indexOf(view)));
    if(view.frame[4]<-12){
     const before=await p.evaluate(()=>world.cam);
     await p.click('#plus');await wait();
     const after=await p.evaluate(()=>world.cam);
     assert.equal(after[4],before[4]);assert(after[5]<before[5]);
     await p.click('#minus');await wait();
    }
    assert.deepEqual(errors,[]);
   }
   if(id==='west'){
    await p.keyboard.press('h');assert(!await p.isVisible('#focus'));await p.keyboard.press('Escape');
    assert(await p.isVisible('#focus'));
    for(const [width,height] of [[390,844],[320,568],[667,375],[768,1024]]){
     await p.setViewportSize({width,height});await wait();
     const fit=await p.evaluate(()=>{
      const r=selector=>document.querySelector(selector).getBoundingClientRect();
      return {right:r('#spots').right,bottom:r('#spots').bottom,top:r('#views').top,controls:r('aside').left};
     });
     assert(fit.right<fit.controls&&fit.bottom<fit.top,JSON.stringify(fit));
     await shot('phone'+width);
    }
    await p.setViewportSize({width:1440,height:900});await wait();
   }
   await p.click('#closer');await wait();
  }
  await p.click('#route');await wait();await p.selectOption('#station',{value:'9'});await wait();
  await p.click('#gateFlip');await wait();await shot('back');
  assert.equal(await p.evaluate(()=>world.cam.at(-1)),lib.views.filter(v=>v.area==='jinsuo')[1].frame.at(-1));
  await p.click('#gateFlip');await wait();
  assert.equal(await p.evaluate(()=>world.cam.at(-1)),lib.views.filter(v=>v.area==='jinsuo')[0].frame.at(-1));
  await p.click('#walkStart');await wait();
  await p.locator('#stepRange').fill('265');await wait();await shot('climb');
  assert.deepEqual(errors,[]);
  console.log('Offline deep links, landmark views, gate reverse, uncluttered mode, walk and compact viewports passed.');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
