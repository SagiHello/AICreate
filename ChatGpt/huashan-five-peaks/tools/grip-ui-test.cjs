// Exercise real keyboard, touch, pointer capture, audio and the game camera
// under a test clock. Only the renderer RAF is driven by the test.
'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({offline:true,viewport:{width:1220,height:732}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.stack));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  await page.addInitScript(()=>{
   const normal=window.requestAnimationFrame.bind(window);
   let frame,time;
   window.requestAnimationFrame=f=>f.name==='frame'? (frame=f,1):normal(f);
   window.advance=(n,seconds)=>{
    time??=performance.now()+200;
    for(let i=0;i<n;i++)frame(time+=1000*seconds);
   };
   const start=OscillatorNode.prototype.start;
   window.tones=0;
   OscillatorNode.prototype.start=function(...args){window.tones++;return start.apply(this,args)};
  });
  await page.goto(pathToFileURL(process.argv[2]||'climb.html').href+'#t=3300',{timeout:110000});
  await page.waitForFunction(()=>window.world?.game&&world.state.walking,null,{timeout:80000});
  const step=(n=1,d=.08)=>page.evaluate(([n,d])=>advance(n,d),[n,d]);
  const state=()=>page.evaluate(()=>{
   const {hiker:h,arms}=world.game;
   return {s:h.pos.s,y:h.pos.y,edge:h.pos.edge.id,energy:h.energy,hand:h.pull?.side,kind:h.pull?.kind,
    phase:h.pull?.phase,progress:h.pull?.progress,clock:h.videoTime,auto:h.auto,blend:arms.blend,
    visible:world.scene.children.filter(x=>x.name.includes('攀登手套')&&x.visible).length,
    tones,shown:!document.querySelector('#clasp').hidden,
    cam:world.camera.position.toArray(),saved:localStorage.getItem('huashan.trail.v1')};
  });
  const go=async time=>{
   await page.keyboard.press('j');await page.locator('[data-start="'+time+'"]').click();await step(2);
   const x=await state();assert.equal(x.clock,time);assert(x.shown);return x;
  };
  const pick=side=>page.evaluate(side=>{
   const {hiker:h,road}=world.game;
   const range=road.grips;
   for(let ahead=1;ahead<2;ahead+=.094){
    const p=h.pos.edge.at(h.pos.s+ahead-.53),g=range.find({...h.pos,...p},side);
    if(!g)continue;
    const v=range.point(g).project(world.camera),x=(1+v.x)*innerWidth/2,y=(1-v.y)*innerHeight/2;
    if(y>innerHeight*.33&&y<innerHeight*.78&&x>25&&x<innerWidth-25&&
      document.elementFromPoint(x,y)?.id==='mountain')return {x,y};
   }
  },side);
  await step(2);
  const origin=await state();assert(origin.shown);assert.equal(origin.clock,3300);
  await page.keyboard.press('z');await step(3);
  const l=await state();assert.equal(l.kind,'chain');assert.equal(l.hand,-1);
  assert(l.visible===1&&l.tones>0&&l.clock===null);
  await page.keyboard.press('x');await step(7);
  const r=await state();assert.equal(r.hand,1);assert.equal(r.visible,2);
  assert(r.s>origin.s+.15&&r.energy<1);
  await step(16);
  const planted=await state();assert(!planted.hand);assert(planted.y-origin.y>.35&&planted.y-origin.y<.4);
  await step(10,.125);assert.equal((await state()).visible,0);
  assert.equal((await state()).s,planted.s);
  const gorge=await go(3510),pt=await pick(-1);
  assert(pt,'visible chain');
  await page.mouse.move(pt.x,pt.y);await page.mouse.down();await page.mouse.move(pt.x,pt.y+44,{steps:4});await step(7);
  const half=await state();assert.equal(half.hand,-1);assert(half.y>gorge.y&&half.y<gorge.y+.17);
  await step(2);assert(Math.abs((await state()).s-half.s)<.0001);
  await page.mouse.move(pt.x,pt.y+136);await step(6);await page.mouse.up();
  assert((await state()).s>half.s);assert(!(await state()).hand);
  await page.keyboard.down('Space');await step(26);
  const repeat=await state();assert(repeat.s>gorge.s+.48);
  await page.keyboard.press('Escape');await page.keyboard.up('Space');await step(2);
  assert.equal((await state()).s,repeat.s);
  await page.keyboard.press('Escape');await step(3);
  assert.equal((await state()).s,repeat.s);
  const ridge=await go(4890);
  assert((await page.innerText('#rightGrip')).includes('右扶手'));
  await page.keyboard.press('x');await step(3);
  assert.equal((await state()).kind,'rail');
  await step(8);assert((await state()).y>ridge.y+.19);
  await page.keyboard.press('h');assert(!(await page.isVisible('#clasp')));await page.keyboard.press('h');
  await go(4890);await page.keyboard.press('f');await step(8);
  const walking=await state();assert(walking.auto&&walking.clock>4890&&walking.blend>0);
  await page.keyboard.press('t');await step(12,.122);
  assert.equal((await state()).visible,0);await page.keyboard.press('f');
  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({reducedMotion:'reduce'});
  const mobile=await go(4890);assert.equal(mobile.saved,origin.saved);
  const session=await page.context().newCDPSession(page);
  await session.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2});
  for(const [id,kind] of [['leftGrip','chain'],['rightGrip','rail']]){
   const box=await page.locator('#'+id).boundingBox();assert(box.y>0&&box.x>0&&box.x+box.width<=390);
   const point={x:box.x+box.width/2,y:box.y+box.height/2,id:1};
   const finger=(type,points)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:points});
   await finger('touchStart',[point]);await step(2);await finger('touchMove',[{...point,y:point.y+67}]);await step(2);
   assert.equal((await state()).kind,kind);await finger('touchEnd',[]);await step(9);
   assert(!(await state()).hand);
  }
  await page.locator('#restoreTrip').click();await step(2);
  const back=await state();assert(!back.shown&&back.edge==='start-yuquan'&&!back.visible);
  assert.deepEqual(errors,[]);
  console.log('Three shortcuts, queued hands, planted hold, direct drag, audio, auto, pause, replay, touch, return and save isolation passed.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
