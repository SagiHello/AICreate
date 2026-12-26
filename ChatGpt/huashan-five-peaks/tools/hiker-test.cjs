'use strict';
const assert=require('node:assert/strict');
const fixture=require('./trail-fixture.cjs');
const {create}=require('../game/hiker.js');
const {dist}=require('../game/trail.js');

(async()=>{
 const {road}=await fixture(),h=create(road),initial=h.save();
 h.look(.4,-.3);h.aim();
 assert(Math.abs(h.pitch-initial.pitch)<1e-6&&h.pitch>0,'Keep the gate in view');
 const ridge=road.edges.find(e=>e.id==='ridge'),{x,z}=ridge.at(ridge.length/2);
 assert(h.restore({...initial,x,z}));
 assert(h.select(ridge.b)&&h.pitch>0);
 assert(h.select(ridge.a)&&h.pitch<0);

 h.reset();
 for(let i=0;i<125&&!h.rest;i++)h.tick(.1,{forward:1,sprint:true});
 assert(h.rest&&h.energy===0);
 h.tick(.5);
 const tired=h.save();
 assert(h.restore(tired)&&h.rest&&h.energy>0);
 assert(!h.revisit('west'));
 assert.deepEqual(h.save(),tired);
 assert(h.revisit('start')&&h.rest&&h.checkpoint==='start');
 assert(dist(h.pos,road.nodes.start)<.001);
 for(const key of ['energy','elapsed','metres','uphill','marks','goal'])assert.deepEqual(h.save()[key],tired[key]);
 h.tick(1);
 assert(!h.rest&&h.energy>.25);

 // A sudden narrowing rules out both the original diagonal step and the
 // parallel slide. A shorter lead should let the walker ease back inside.
 const lane=road.edges.find(e=>e.a==='start'),p=lane.at(1.99);
 const narrow=create({...road,ground(x,z){
  const q=road.ground(x,z);
  return q?.edge===lane&&q.s>2&&q.offset>1.1?null:q;
 }});
 assert(narrow.restore({...initial,x:p.x+1.8*p.rx,z:p.z+1.8*p.rz,targeted:true}));
 narrow.auto=true;narrow.tick(.06);
 assert(narrow.auto&&narrow.pos.offset<1.7&&narrow.metres<=.06*2.55+.00001);
 for(let i=0;i<100&&narrow.auto;i++)narrow.tick(.06);
 assert.equal(narrow.checkpoint,'yuquan');

 // Start just inside both rails at each section's sharpest bend, then
 // follow both directions all the way to the selected endpoint.
 let runs=0;
 for(const e of road.edges){
  let bend=-1,p;
  for(let i=1;i<e.points.length-1;i++){
   const l=e.points[i-1],r=e.points[i+1],d=Math.hypot(r.rx-l.rx,r.rz-l.rz);
   if(d>bend){p=e.points[i];bend=d}
  }
  for(const sign of [-1,1])for(const goal of [e.a,e.b]){
   const w=(p.w-road.inset)*.99*sign;
   assert(h.restore({...initial,x:p.x+p.rx*w,z:p.z+p.rz*w,goal,targeted:true,pace:24}));
   h.auto=true;
   for(let i=0;i<1000&&h.auto;i++)h.tick(.061);
   assert(!h.auto&&h.checkpoint===goal&&dist(h.pos,road.nodes[goal])<1.3,e.id+' to '+goal);
   runs++;
  }
 }
 console.log('Camera, fatigue, revisits, narrowing and',runs,'off-centre departures passed.');
})().catch(e=>{console.error(e.stack);process.exitCode=1});
