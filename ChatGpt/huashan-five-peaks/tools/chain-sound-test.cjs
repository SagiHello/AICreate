// Render the Web Audio graph into memory. No audio device or media assets.
'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const page=await browser.newPage({offline:true}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  for(const stereo of [true,false]){
   await page.goto('about:blank');
   await page.setContent('<button></button>');
   await page.addScriptTag({path:'game/sound.js'});
   const levels=await page.evaluate(async stereo=>{
    let seed=967,ctx,now=0,blocked=false;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const rate=48000,span=.4;
    window.AudioContext=class extends OfflineAudioContext{
     constructor(){
      super(2,rate*5,rate);ctx=this;
      if(!stereo)this.createStereoPanner=undefined;
     }
     get currentTime(){return now}
     get state(){return blocked?'suspended':'running'}
     createBufferSource(){
      const node=super.createBufferSource(),start=node.start.bind(node);
      // Isolate the transients by omitting only the continuous wind bed.
      node.start=(...args)=>{if(!node.loop)start(...args)};
      return node;
     }
    };
    const button=document.querySelector('button'),s=HuaSound(button);
    const load=(side=-1,power=1)=>s.grip('chain','load',side,power);
    load();
    if(ctx)throw Error('Audio opened without user interaction');
    window.dispatchEvent(new Event('keydown'));
    now=.06;
    s.pause(true);load();s.pause(false);
    blocked=true;load();blocked=false;
    Object.defineProperty(document,'hidden',{value:true,configurable:true});load();delete document.hidden;
    button.click();load();button.click();
    load(-1,0);load(-1,NaN);
    for(const kind of ['chain','rail']){
     for(const phase of ['catch','load','release']){
      now+=span;s.grip(kind,phase,kind==='chain'?-1:1,.9);
     }
    }
    now+=span;load(1,.15);
    const h={wave:0,pos:{y:1600,grade:.8,floor:'cut',stairs:true}};
    s.walk(h);
    for(const floor of ['cut','wood']){
     now+=span;h.pos.floor=floor;h.wave+=Math.PI;s.walk(h);
    }
    const rendered=await ctx.startRendering();
    return Array.from({length:10},(_,i)=>[0,1].map(c=>{
     const channel=rendered.getChannelData(c),start=Math.round(rate*(span*i+.06));
     let energy=0,tail=0,peak=0;
     for(let j=0;j<span*rate;j++){
      const v=channel[start+j];peak=Math.max(peak,Math.abs(v));
      energy+=v*v;if(j>rate*.065)tail+=v*v;
     }
     return {peak,rms:Math.sqrt(energy/(span*rate)),tail};
    }));
   },stereo);
   assert(levels[0].every(v=>v.peak===0));
   for(const [i,[left,right]] of levels.entries()){
    if(i===0)continue;
    for(const v of [left,right])assert(v.peak>0&&v.peak<.35&&Number.isFinite(v.rms));
    if(!stereo||i>7)assert.equal(left.rms,right.rms);
    else if(i<=3)assert(left.rms>right.rms*1.6);
    else assert(right.rms>left.rms*1.6);
   }
   assert(levels[3][0].tail>levels[6][1].tail*10,'Chain recoil must outlast a damped rail');
   assert(levels[2][0].rms>levels[7][1].rms*3,'A light pull should stay quiet');
   console.log(stereo?'Stereo':'Mono','peak amplitudes',levels.map(pair=>Math.max(...pair.map(v=>v.peak)).toFixed(4)).join(' '));
  }
  assert.deepEqual(errors,[]);
  console.log('Grip phases, gating, panning, force, chain recoil and footsteps passed.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
