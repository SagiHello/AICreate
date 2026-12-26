// Extra offline checks for the HUD, map, return trips and procedural sound.
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({offline:true,viewport:{width:1015,height:806}}),errors=[];
  p.setDefaultTimeout(120000);
  p.on('pageerror',e=>errors.push(e.stack));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  await p.addInitScript(()=>{
   // Observe actual scheduled sources without replacing the audio engine.
   window.starts={buffers:0,tones:0};
   for(const [type,key] of [[AudioBufferSourceNode,'buffers'],[OscillatorNode,'tones']]){
    const start=type.prototype.start;
    type.prototype.start=function(...args){starts[key]++;return start.apply(this,args)};
   }
   // Record painted label centres in canvas units, independent of zoom and DPI.
   window.labels={};
   const draw=CanvasRenderingContext2D.prototype.fillText;
   CanvasRenderingContext2D.prototype.fillText=function(text,x,y,...args){
    if(this.canvas.id==='bigmap')labels[text]=[x,y];
    return draw.call(this,text,x,y,...args);
   };
  });
  const ready=()=>p.waitForFunction(()=>window.world?.game&&world.state.walking&&world.metrics?.triangles>0);
  const press=k=>p.keyboard.press(k);
  const state=()=>p.evaluate(()=>world.game.hiker.save());
  const focus=async()=>assert.equal(await p.evaluate(()=>document.activeElement.id),'mountain');
  await p.goto(pathToFileURL(path.resolve(process.argv[2]||'climb.html')).href);await ready();
  assert.equal((await state()).energy,1);
  assert.deepEqual(await p.evaluate(()=>starts),{buffers:0,tones:0});
  await press('h');await p.click('#recoverHud');await focus();
  await press('h');await press('Escape');
  assert(await p.isVisible('#hud')&&!await p.isVisible('#menu'));
  await p.click('#orient');await focus();assert((await state()).pitch>.14);
  await p.click('#follow');await focus();await press('Space');
  assert(!await p.evaluate(()=>world.game.hiker.auto));
  await p.click('#pace');await focus();await press('Space');
  assert.equal((await state()).pace,4);
  const sources=await p.evaluate(()=>{
   const g=world.game,h=g.hiker;h.reset();g.update();
   for(let i=0;i<8;i++){h.tick(.1,{forward:1});g.update()}
   const normal=starts.buffers;
   h.cycle();h.auto=true;
   for(let i=0;i<10;i++){h.tick(.1);g.update()}
   h.auto=false;return {normal,...starts};
  });
  assert(sources.normal>1&&sources.normal===sources.buffers&&sources.tones>=4);
  assert((await state()).marks.includes('yuquan'));
  const before=await state();
  await press('m');
  // Click the dot itself, then the text of a different stop at mobile size.
  const pin=await p.evaluate(()=>{
   const c=document.querySelector('#bigmap'),r=c.getBoundingClientRect(),n=world.road.nodes.wuli;
   const s=c.height/6120;
   return [r.left+r.width*(.5+(n.x+130)*s/c.width),r.top+r.height*(.5+(n.z+2250)*s/c.height)];
  });
  await p.mouse.move(...pin);
  assert.equal(await p.locator('#bigmap').evaluate(c=>c.style.cursor),'pointer');
  await p.mouse.click(...pin);
  assert.equal(await p.getAttribute('#stops .active','data-id'),'wuli');
  assert(!await p.isVisible('#revisit'));
  await p.setViewportSize({width:390,height:844});await p.click('[data-map="1"]');
  assert(await p.evaluate(()=>labels['下棋亭'][1]-labels['东峰山门'][1]>=40));
  const label=await p.evaluate(()=>{
   const c=document.querySelector('#bigmap'),r=c.getBoundingClientRect(),[x,y]=labels['下棋亭'];
   return [r.left+x*r.width/c.width,r.top+y*r.height/c.height];
  });
  await p.mouse.click(...label);
  assert.equal(await p.getAttribute('#stops .active','data-id'),'chess');
  assert((await p.textContent('#selection div')).length>5);
  await p.click('#navigate');
  const selected=await state();assert.equal(selected.goal,'chess');
  for(const key of ['x','z','metres'])assert.equal(selected[key],before[key]);
  await press('m');await p.click('#stops [data-id="start"]');await p.click('#revisit');
  const back=await state();assert.equal(back.checkpoint,'start');
  assert.notEqual(back.z,before.z);
  for(const key of ['metres','uphill','marks','elapsed','energy'])assert.deepEqual(back[key],before[key]);
  await press('Escape');await p.click('#sound');
  assert.equal(await p.getAttribute('#sound','aria-pressed'),'false');
  await p.reload();await ready();await press('Escape');
  assert.equal(await p.getAttribute('#sound','aria-pressed'),'false');
  assert.deepEqual(await p.evaluate(()=>starts),{buffers:0,tones:0});
  await p.click('#sound');await p.click('#resume');
  assert(await p.evaluate(()=>starts.buffers===1));
  assert(await p.evaluate(()=>{
   const g=world.game,h=g.hiker;h.reset();
   for(let i=0;i<120&&!h.rest;i++)h.tick(.1,{forward:1,sprint:true});
   g.update();
   const tired=document.querySelector('#energy').classList.contains('resting')&&!document.querySelector('#rest').hidden;
   h.tick(1.5);g.update();
   return tired&&document.querySelector('#rest').hidden;
  }));
  const journey=await p.evaluate(()=>{
   const g=world.game,h=g.hiker;
   h.reset();h.auto=true;
   while(h.pace!==24)h.cycle();
   const stamps=[];
   for(const id of HuaTrail.peaks){
    for(let i=0;i<3000&&h.auto&&!h.marks.has(id);i++)h.tick(.1);
    g.update();
    stamps.push([h.marks.has(id),h.auto,document.querySelectorAll('#badges .active.stamped').length]);
   }
   return {stamps,finish:document.querySelector('#lastPeak').textContent,tones:starts.tones};
  });
  assert(journey.stamps.every(([marked,auto,n],i)=>marked&&auto===(i<4)&&n===i+1));
  assert(journey.finish.includes('西峰')&&journey.tones>=1+4*6+15);
  // Isolate unsupported and rejected audio on blank pages, without WebGL.
  for(const mode of ['missing','blocked']){
   await p.goto('about:blank');
   await p.setContent('<button id="sound"></button>');
   await p.addScriptTag({path:'game/sound.js'});
   await p.evaluate(mode=>{
    window.webkitAudioContext=undefined;
    window.AudioContext=mode==='missing'?undefined:class extends AudioContext{
     get state(){return 'suspended'}
     resume(){return Promise.reject(new Error('Playback denied'))}
    };
    window.soundscape=HuaSound(document.querySelector('#sound'));
   },mode);
   await press('q');
   await p.evaluate(()=>{soundscape.walk({pos:{y:1800},wave:2});soundscape.chime('finish')});
   assert.equal(await p.isDisabled('#sound'),mode==='missing');
  }
  assert.deepEqual(errors,[]);
  console.log('Offline HUD focus, recovery, energy, sound, map hit targets, navigation and revisits passed.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
