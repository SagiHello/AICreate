// Exercise the shipped spans, collision ramp and arm loads together.
'use strict';
const assert=require('node:assert/strict'),T=require('three'),{createCanvas}=require('@napi-rs/canvas');
const fixture=require('./trail-fixture.cjs'),grip=require('../game/grip.js'),hiker=require('../game/hiker.js');
const ridgeMesh=require('../ridge-mesh.js');
require('../game/paving.js');
(async()=>{
 const {road,earth,profile}=await fixture();
 const scene=new T.Scene(),cloth=createCanvas(32,32),stone=new T.CanvasTexture(cloth);
 global.document={createElement:()=>createCanvas(16,16)};
 window.huashanBrassLock=()=>{};
 const grips=road.grips=grip.create(),pave=window.HuaPaving(T,scene,road,stone,earth.height);
 scene.add(ridgeMesh(T,require('../game/ridge.js').create(profile),stone,grips));
 const sounds=[],h=hiker.create(road,()=>{},(...args)=>sounds.push(args)),save=h.save();
 assert(!h.grasp());
 const start=(e,s,lateral=0)=>{
  const a=e.at(s),p={x:a.x+lateral*a.rx,z:a.z+lateral*a.rz};
  assert(h.restore({...save,...p,yaw:Math.atan2(a.rz,-a.rx),goal:e.b}));
 };
 for(const [index,id] of [[110,'huixin-qianchi'],[117,'qianchi-baichi'],[163,'ridge']]){
  const {edge:e,s}=road.log[index];
  assert.equal(e.id,id);
  const a=e.at(s);pave(a.x,a.z);
  const from=e.points.find(p=>p.s>=(index===110?1.3:index===117?4.5:0)&&(!p.stairs?e.original:true));
  const last=e.points.find(p=>p.s>from.s&&!p.stairs&&!e.original)||e.points.at(-1);
  let count=0,chains=0;
  for(const b of e.points){
   if(b.s<from.s||b.s>=last.s)continue;
   for(const side of [-1,1]){
    start(e,b.s);
    const g=h.available(side);
    assert(g,id+' missing '+side+' at '+b.s);
    const k=id==='ridge'&&(side===1||b.s<49||b.s>64.4);
    if(k)assert.equal(g.kind,'rail');
    if(g.kind==='chain'){
     assert(g.seg.binding);
     chains++;
    }
    assert(grips.point(g).distanceTo(new T.Vector3(b.x,b.y+1.32,b.z))<1.1);
    count++;
   }
  }
  for(const lateral of [0,-.2,.2])for(const side of [-1,1]){
   start(e,s,lateral);
   const origin=h.pos;
   sounds.length=0;assert(h.grasp(side));
   const active=h.pull,{seg}=active.grip,pt=grips.point(active.grip);
   const b=seg.binding;
   const slice=()=>b.pos.array.slice(3*b.first,3*b.first+b.base.length);
   h.tick(.11);assert(Math.abs(h.pos.y-origin.y)<.001);
   for(let i=0;i<7;i++){h.tick(.032);grips.update(.032,h.pull)}
   const delta=grips.point(active.grip).distanceTo(pt);
   if(b){assert(delta>.003&&delta<.1);assert.notDeepEqual(slice(),b.base)}
   else assert.equal(delta,0);
   h.tick(.4);assert(!h.pull);
   assert(h.pos.y-origin.y>.15&&h.pos.y-origin.y<.27);
   assert(h.energy<1&&h.energy>.96);
   assert.deepEqual(sounds.map(a=>a[1]),['catch','load','release']);
   assert(sounds.every(a=>a[2]===side));
   const planted=h.pos.s;
   for(let i=0;i<18;i++){h.tick(.085);grips.update(.085,h.pull)}
   if(b)assert.deepEqual(slice(),b.base);
   assert.equal(planted,h.pos.s);
   h.look(Math.PI,0);assert(!h.grasp());
  }
  start(e,from.s);
  let stalled=0,steps=0,prior=0;
  for(let i=0;i<35000&&h.pos.s<last.s-.001;i++){
   const s0=h.pos.s,dt=[.13,.046,.032,.1,.017][i%5],before=h.pull;
   h.tick(dt,{pull:2});
   if(before!==h.pull&&h.pull){
    assert.notEqual(h.pull.side,prior);
    prior=h.pull.side;steps++;
   }
   assert(h.pos.s>=s0-.001&&h.pos.s-s0<.34&&h.pos.edge===e);
   stalled=h.pos.s-s0<.00001?stalled+1:0;
   assert(stalled<50,id+' stuck at '+h.pos.s);
  }
  assert(Math.abs(h.pos.s-last.s)<.002);
  console.log(id,count,'hand placements including',chains,'chain,',steps,'continuous pulls, ascent',h.uphill.toFixed(2));
 }
 pave.dispose();console.log('Manual reach, load, side, release, rebound and stamina checks passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
