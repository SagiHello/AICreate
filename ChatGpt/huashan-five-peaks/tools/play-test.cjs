'use strict';
// Run against the source tree or an exported game. No network or existing saves.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const entry=path.resolve(process.argv[2]||'climb.html');
async function test(){
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({offline:true,viewport:{width:1280,height:800}});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.stack));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500))});
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  p.setDefaultTimeout(120000);
  const ready=async()=>{
   await p.waitForFunction(()=>window.world?.game&&world.state.walking&&world.metrics?.triangles>0);
   await p.waitForFunction(()=>{
    const q=world.game.hiker.pos,c=world.camera.position;
    return Math.hypot(q.x-c.x,q.z-c.z)<.01&&c.y-q.y>1.5&&c.y-q.y<1.8;
   });
   assert.deepEqual(errors,[]);
  };
  const state=()=>p.evaluate(()=>({...world.game.hiker.save(),auto:world.game.hiker.auto,
   offset:world.game.hiker.pos.offset,paused:world.game.paused,light:world.state.light}));
  const press=key=>p.keyboard.press(key);
  await p.goto(pathToFileURL(entry).href);
  await ready();
  const start=await state();
  assert.equal(start.checkpoint,'start');
  assert.equal(start.metres,0);
  await press('w');
  const ahead=await state();
  assert(ahead.metres>0);
  await press('d');
  const side=await state();
  assert(side.offset>ahead.offset+.04,'D must move across the trail');
  await press('a');
  assert((await state()).offset<side.offset);
  await press('s');
  assert((await state()).metres>side.metres);
  await p.mouse.move(615,410);
  await p.mouse.down();
  await p.mouse.move(722,356,{steps:3});
  await p.mouse.up();
  const turn=await state();
  assert(Math.abs(turn.yaw-start.yaw)>.2&&Math.abs(turn.pitch-start.pitch)>.1);
  await press('q');
  await press('m');
  await p.locator('#atlas').waitFor();
  assert((await state()).paused);
  await p.click('#stops [data-id="west"]');
  await p.click('#navigate');
  const chosen=await state();
  assert.equal(chosen.goal,'west');
  assert(!chosen.auto&&!chosen.paused);
  for(const k of ['x','z','metres'])assert.equal(chosen[k],turn[k],'Goal selection must preserve '+k);
  await press('f');
  await press('t');
  await p.waitForFunction(()=>world.game.hiker.metres>4);
  assert.equal((await state()).pace,4);
  await press('a');
  assert(!(await state()).auto,'Manual movement must take over from guidance');
  await press('Escape');
  await p.click('[data-light="2"]');
  const saved=await state();
  assert(saved.paused&&saved.light===2);
  await p.reload();
  await ready();
  const restored=await state();
  for(const k of ['light','metres','x','z','goal','marks','checkpoint','pace'])assert.deepEqual(restored[k],saved[k],k);
  assert(!restored.auto&&!restored.paused);
  await press('r');
  const back=await state();
  assert.equal(back.checkpoint,saved.checkpoint);
  assert.equal(back.metres,saved.metres);
  assert(await p.evaluate(()=>{
   const {road,hiker}=world.game,n=road.nodes[hiker.checkpoint];
   return Math.hypot(hiker.pos.x-n.x,hiker.pos.z-n.z)<.01;
  }));
  console.log('Offline WebGL camera, movement, map, lighting, save and return passed.');

  // Drive the touch handlers with a real browser pointer and a narrow viewport.
  await p.setViewportSize({width:390,height:844});
  const stick=await p.locator('#stick').boundingBox();
  assert(stick&&stick.x>=0&&stick.y+stick.height<=844);
  const x=stick.x+stick.width*.5,y=stick.y+stick.height*.5;
  const cdp=await p.context().newCDPSession(p);
  await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true});
  const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  await touch('touchStart',[{x,y}]);
  await touch('touchMove',[{x,y:y-stick.height*.35}]);
  await p.waitForFunction(m=>world.game.hiker.metres>m+.25,back.metres,{timeout:15000});
  await touch('touchEnd',[]);
  await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:false});
  await cdp.detach();
  await p.click('#chart');
  await p.click('#atlas .x');
  await p.click('#pause');
  await p.click('#newGame');
  assert.equal((await state()).paused,true);
  await p.click('#newGame');
  assert.equal((await state()).metres,0);
  console.log('Touch joystick and new game confirmation passed.');

  // Accelerate the real walker between rendered checkpoints. Never change
  // coordinates or insert summit marks. All arrivals pass through game events.
  await p.setViewportSize({width:1280,height:800});
  await press('f');
  for(let i=0;i<3;i++)await press('t');
  assert.equal((await state()).pace,24);
  for(const target of ['north','middle','east','south','west']){
   const result=await p.evaluate(id=>{
    const g=world.game,h=g.hiker;
    let ticks=0;
    while(!h.marks.has(id)&&h.auto&&ticks++<3000)h.tick(.1);
    g.update(true);world.refresh();
    return {arrived:h.marks.has(id),goal:h.goal,checkpoint:h.checkpoint,metres:Math.round(h.metres)};
   },target);
   assert(result.arrived,target+' '+JSON.stringify(result));
   await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   console.log(target,result.metres+' m');
  }
  const won=await state();
  assert(won.won&&won.paused&&!won.auto&&won.metres>8000);
  assert(await p.locator('#finish').isVisible());
  assert.equal(await p.locator('#badges .active').count(),5);
  assert((await p.locator('#summary').textContent()).includes('km'));
  await p.click('#explore');
  assert(!(await state()).paused);
  await ready();
  assert.deepEqual(errors,[]);
  console.log(path.basename(entry),'Five summits, finish dialog and continued exploration passed.');
 }finally{await browser.close()}
}
test().catch(error=>{console.error(error);process.exitCode=1});
