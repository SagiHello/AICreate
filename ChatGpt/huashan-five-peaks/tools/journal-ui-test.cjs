// Exercise the notebook through the actual DOM on a fresh browser profile.
// Add --frames for an optional local set of aligned WebGL review images.
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const args=process.argv.slice(2),frames=args.includes('--frames');
const viewer=args.find(s=>s.endsWith('.html'))||'climb.html',output='previews/survey/route';
const url=pathToFileURL(viewer).href;
if(frames)fs.mkdirSync(output,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({offline:true,viewport:{width:frames?768:1080,height:frames?432:762}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,450))});
  async function open(){
   await page.goto(url,{timeout:120000});
   await page.waitForFunction(()=>window.world?.game&&world.metrics?.triangles&&world.state.walking,null,{timeout:110000});
  }
  await open();
  const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('huashan.trail.v1')));
  const saved=await page.evaluate(()=>{
   const g=world.game,h=g.hiker;
   h.auto=true;for(let i=0;i<105;i++)h.tick(.075);h.auto=false;
   g.update(true);g.save();world.refresh();
   return JSON.parse(localStorage.getItem('huashan.trail.v1'));
  });
  assert(saved.metres>9&&saved.marks.includes('yuquan'));
  await page.keyboard.press('j');
  assert.equal(await page.locator('#readings button').count(),264);
  await page.locator('#findLog').fill('00:37:00');
  assert.equal(await page.locator('#readings button:visible').count(),1);
  assert((await page.locator('#fieldNote').innerText()).includes('三角形'));
  assert.equal(await page.locator('#sourceFrame').getAttribute('href'),'https://www.bilibili.com/video/BV1V11vBBEqb?t=2220');
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#exportLog').click()]);
  const csv=fs.readFileSync(await download.path(),'utf8');
  assert.equal(csv.trim().split('\r\n').length,265);
  assert.equal(csv,await page.evaluate(()=>HuaJournal.csv(world.game.road)));
  await page.locator('#findLog').fill('未匹配地点');
  assert(await page.locator('#testWalk').isDisabled());
  await page.locator('#findLog').fill('00:00:00');
  await page.locator('#testWalk').click();
  for(let i=0;i<264;i++){
   const result=await page.evaluate(async({i,frames})=>{
    if(i)document.querySelector('#stepNext').click();
    const {hiker:h,road}=world.game,r=road.log[i],p=r.edge.at(r.s);
    const time=document.querySelector('#reviewAt').textContent;
    if(!time.endsWith(HuaJournal.clock(r.time)))throw Error('Clock at '+i);
    const delta=Math.hypot(h.pos.x-p.x,h.pos.z-p.z,h.pos.y-p.y);
    if(!Number.isFinite(h.yaw+h.pitch)||delta>.15||h.auto||h.metres!==0)throw Error('Preview at '+i+', '+delta);
    if(frames){
     await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
     return world.capture().split(',')[1];
    }
    return '';
   },{i,frames});
   if(frames)fs.writeFileSync(output+'/'+String(i).padStart(3,'0')+'.jpg',Buffer.from(result,'base64'));
   if(i%40===0)console.log('Checked',i+1,'of 264');
  }
  // Last six seconds are part of the motion even though the last regular
  // reading is at 02:11:30. Finish it without visiting the normal win dialog.
  await page.locator('#follow').click();
  await page.evaluate(()=>{
   const g=world.game,h=g.hiker;
   for(let i=0;i<80&&h.auto;i++)h.tick(.1);
   g.update(true);
   if(!h.won||h.auto||h.videoTime!==null||h.checkpoint!=='west'||g.paused)throw Error('Trial at West Summit');
  });
  await page.keyboard.press('j');
  await page.locator('#findLog').fill('00:36:30');
  await page.locator('#testWalk').click();
  await page.keyboard.press('f');
  const active=await page.evaluate(()=>{
   const g=world.game,h=g.hiker;
   for(let i=0;i<310;i++)h.tick(.1);
   g.update(true);
   return [h.videoTime,h.pos.edge.id,h.pos.s,document.querySelector('#reviewAt').textContent];
  });
  assert(active[0]>2220&&active[0]<2228&&active[1]==='maonv-qingke'&&active[2]>=49.5);
  assert(active[3].startsWith('跟走 · 00:37:'));
  await page.keyboard.press('f');
  const hold=await page.evaluate(()=>world.game.hiker.videoTime);
  await page.evaluate(()=>world.game.hiker.tick(.1));
  assert.equal(await page.evaluate(()=>world.game.hiker.videoTime),hold);
  await page.keyboard.press('t');
  await page.keyboard.press('w');
  assert(await page.evaluate(()=>!world.game.hiker.auto&&world.game.hiker.videoTime===null));
  await page.locator('#pause').click();
  await page.locator('#newGame').click();
  assert.equal(await page.evaluate(()=>world.game.hiker.videoTime),2220);
  await page.evaluate(()=>{
   const game=world.game;
   game.hiker.tick(.12,{forward:1});game.update(true);game.save();
   dispatchEvent(new Event('blur'));dispatchEvent(new Event('pagehide'));
  });
  assert.deepEqual(await read(),saved);
  await page.locator('#restoreTrip').click();
  assert.deepEqual(await read(),saved);
  assert.deepEqual(await page.evaluate(()=>({...world.game.hiker.save(),light:world.state.light})),saved);
  await page.setViewportSize({width:390,height:844});
  await page.locator('#notebook').click();
  await page.locator('#findLog').fill('千尺幢');
  assert(await page.locator('#readings button:visible').count()>2);
  assert(await page.locator('#journal').evaluate(d=>d.scrollWidth<=d.clientWidth+1));
  await page.locator('#testWalk').click();
  await page.locator('#stepNext').click();
  await page.locator('#stepBack').click();
  assert.deepEqual(await read(),saved);
  await open();
  assert.deepEqual(await read(),saved);
  assert(!await page.locator('#reviewBar').isVisible());
  assert.deepEqual(errors,[]);
  await page.goto(url+'#t=5670');await page.reload({timeout:120000});
  await page.locator('#reviewBar').waitFor({timeout:90000});
  assert.equal(await page.evaluate(()=>world.game.hiker.videoTime),5670);
  assert.deepEqual(await read(),saved);
  await page.locator('#restoreTrip').click();
  assert.deepEqual(await read(),saved);
  assert.deepEqual(errors,[]);
  console.log('264 previews, CSV, timed walking, manual takeover, HUD, mobile search, save isolation, deep link and reload passed.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
