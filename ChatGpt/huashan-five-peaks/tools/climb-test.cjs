// Exercise the shipped walking controller on the actual baked terrain.
'use strict';
const assert=require('node:assert/strict');
const fixture=require('./trail-fixture.cjs');
const {create}=require('../game/hiker.js');
const {itinerary,peaks,dist}=require('../game/trail.js');
(async()=>{
 const {road}=await fixture(),{nodes,edges}=road;
 assert.equal(edges.length,38);
 assert.equal(edges.filter(e=>e.original).length,9);
 assert.equal(new Set(edges.map(e=>e.id)).size,edges.length);
 const sum=edges.reduce((n,e)=>n+e.length,0);
 let samples=0;
 for(const e of edges){
  assert(e.length3>=e.length-.001);
  for(const [id,p] of [[e.a,e.points[0]],[e.b,e.points.at(-1)]]){
   assert(dist(nodes[id],p)<.02&&Math.abs(nodes[id].y-p.y)<.02,e.id+' seam '+id);
   assert(nodes[id].adj.includes(e));
  }
  for(const p of e.points){
   const q=road.ground(p.x,p.z);
   assert(q&&Math.abs(q.y-p.y)<.28,'centreline '+e.id+' '+p.s);
   samples++;
  }
 }
 const events=[],h=create(road,(k,id)=>events.push(k+' '+id)),initial=h.save();
 assert(!h.restore({...initial,x:1e6}));assert(!h.restore({...initial,checkpoint:'none'}));
 assert(!h.restore({...initial,goal:'__proto__'}));
 const start=h.pos;
 h.tick(.22,{right:1});assert(h.pos.offset>.4&&h.pos.s<.001);
 h.tick(.22,{right:-1});assert(dist(h.pos,start)<.001);
 h.tick(.22,{forward:1,sprint:true});assert(h.pos.s>.6&&h.energy<1);
 const s=h.pos.s;
 h.tick(.15,{forward:-1});assert(h.pos.s<s);
 for(let n=0;n<60;n++)h.tick(.06,{right:1});
 assert(h.pos.offset<h.pos.w&&h.pos.offset>1.9);
 h.tick(.1,{forward:1});assert(h.pos.s>.4);
 h.look(3.4,5);assert(h.pitch<1.4&&Math.abs(h.yaw)<=Math.PI);
 h.auto=true;h.tick(.01,{forward:1});assert(!h.auto);
 h.respawn();assert(dist(h.pos,start)<.001);
 const walk=(dest,limit,dt=.086)=>{
  const m=h.metres;
  h.auto=true;
  let idle=0;
  for(let i=0;h.auto&&i<limit;i++){
   const last=h.metres;
   h.tick(dt);
   assert(h.metres-last<=h.pace*dt*2.56,'speed');
   idle=h.metres-last<.00001?idle+1:0;
   assert(idle<6,'stalled approaching '+dest+' '+h.pos.edge.id+' '+h.pos.s);
  }
  assert(!h.auto&&h.checkpoint===dest&&dist(h.pos,nodes[dest])<1.3,
   'towards '+dest+' reached '+h.checkpoint+' at '+h.pos.edge.id+' '+h.pos.s.toFixed(2)+' walking '+(h.metres-m).toFixed(2)+' m');
 };
 function select(id){
  const p=h.pos;
  assert(h.select(id),'select '+id);assert.equal(h.pos,p);
 }
 // Input-driven steering around every turn, in both directions. Never assign
 // a player coordinate after the initial spawn at either end of a section.
 let runs=0;
 for(const e of edges)for(const f of [1,-1]){
  const from=f===1?e.a:e.b,to=f===1?e.b:e.a,q=nodes[from];
  assert(h.restore({...initial,x:q.x,z:q.z,marks:['start',from],checkpoint:from}));
  select(to);
  const start=h.metres;
  // At 20 Hz a steep carved stair now takes several ticks per tread.
  // Budget both axes, retaining the per-tick movement and drift checks.
  const rise=e.points.reduce((n,p,i)=>n+(i?Math.abs(p.y-e.points[i-1].y):0),0);
  for(let i=0;i<e.length*22+rise*79+60&&h.checkpoint!==to;i++){
   const guide=h.guide(),p=h.pos,a=guide.at(.31),d=dist(a,p);
   const bearing=Math.atan2(a.x-p.x,a.z-p.z);
   h.look(bearing-h.yaw,0);
   h.tick(.05,{forward:1});
   assert(d>1e-6&&h.metres-start<e.length*1.06+1,e.id+' drift');
  }
  assert(h.checkpoint===to,e.id+' from '+from+' -> '+to+' near '+h.pos.edge.id+' '+h.pos.s);
  runs++;
 }
 console.log('Bidirectional manual movement:',runs,'directions,',samples,'centreline samples,',sum.toFixed(1),'m network');
 h.reset();events.length=0;
 for(let n=0;n<3;n++)h.cycle();
 assert.equal(h.pace,24);
 h.auto=true;
 for(let i=0;i<300;i++)h.tick(.042);
 const saved=h.save();h.reset();assert(h.restore(JSON.parse(JSON.stringify(saved))));
 assert(!h.auto&&Math.abs(h.metres-saved.metres)<1e-6&&h.goal===saved.goal);
 walk('west',4000);
 assert(h.won&&itinerary.every(id=>h.marks.has(id)));
 const sequence=events.filter(e=>e.startsWith('visit ')).map(e=>e.slice(6)).filter(id=>peaks.includes(id));
 assert.deepEqual(sequence,peaks);assert.equal(events.filter(e=>e.startsWith('won ')).length,1);
 console.log('Five summits:',sequence.join(', '),h.metres.toFixed(1),'m travelled,',h.uphill.toFixed(1),'m climbed');
 for(const dest of ['tower','fork','jinsuo','middle','chess','southPass','start']){
  select(dest);walk(dest,4600,.062);
 }
 assert.equal(events.filter(e=>e.startsWith('won ')).length,1);
 h.reset();h.cycle();h.cycle();h.cycle();
 for(const id of ['west','south','east','middle']){
  // The west-first return via the tower includes several additional steep
  // descents. Allow 127 simulated minutes for this alternate route.
  select(id);walk(id,4900,.065);
 }
 assert(h.won);
 assert(!events.some(e=>e.startsWith('blocked')));
 console.log('Alternate summit order, mountain descent, branches, resume and boundaries passed');
})().catch(e=>{console.error(e.stack);process.exitCode=1});
