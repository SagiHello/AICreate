// Verify the reference clock, geometry, old saves and timed walk together.
'use strict';
const assert=require('node:assert/strict'),fixture=require('./trail-fixture.cjs');
const {create}=require('../game/hiker.js'),{dist,peaks}=require('../game/trail.js');
const {rows,legs,duration}=require('../game/transect.js'),journal=require('../game/journal.js');
(async()=>{
 const {road,earth,profile,places}=await fixture();
 const {log,reference,nodes}=road,edge=id=>road.edges.find(e=>e.id===id);
 const events=[],h=create(road,(type,id)=>events.push([type,id])),start=h.save();
 const near=(a,b,d=.01)=>assert(Math.abs(a-b)<=d,a+' vs '+b);
 assert.equal(rows.length,264);
 assert.equal(duration,7896);assert.equal(legs.at(-1).end,duration);
 assert.equal(log.length,rows.length);
 assert.equal(journal.csv(road).trim().split('\r\n').length,265);
 const errors=[];
 let last='start';
 for(const l of legs){
  const e=edge(l.id),a=l.sign===1?e.a:e.b,b=l.sign===1?e.b:e.a;
  assert.equal(a,last);last=b;
  let t0=l.start,s0=0;
  for(const [time,s] of [...l.ties,[l.end,e.length]]){
   assert(time>t0&&s>s0,l.id+' tie '+time);
   const q=reference.at(time);
   assert.equal(q.edge,e);
   near(q.s,l.sign===1?s:e.length-s,.0001);
   t0=time;s0=s;
  }
 }
 assert.equal(last,'west');
 for(const [i,r] of log.entries()){
  assert.equal(r.index,i);assert.equal(r.time,i*30);
  assert.equal(rows[i][0],r.time);
  assert(r.note.length>9&&Number.isFinite(r.alt+r.slope+r.level+r.grade+r.width+r.km));
  if(i){
   const prev=log[i-1];
   assert(r.km>=prev.km&&r.distance>prev.distance);
   assert(r.distance3-prev.distance3+.00001>=Math.hypot(r.distance-prev.distance,r.level-prev.level));
  }
  const p=r.edge.at(r.s),q=road.ground(p.x,p.z);
  near(r.level,q.y,.16);near(p.y,r.level);assert(r.width>1);
  errors.push(Math.abs(r.level-r.alt));
 }
 near(log[0].distance3,0);near(reference.length3,9927.59,.25);
 assert(reference.length3>=log.at(-1).distance3&&reference.length3-log.at(-1).distance3<1.2);
 errors.sort((a,b)=>a-b);
 const median=(errors[131]+errors[132])/2;
 assert(median<4&&errors[237]<10&&errors.at(-1)<26);
 near(log[189].level,1947,3);
 near(places.jinsuoGate.y,earth.height(nodes.jinsuo.x,nodes.jinsuo.z));
 for(const [i,p] of edge('ridge').points.entries())near(p.y,profile.ramp[i][1]);
 // Tread height applies to fitted flights, not the original rock meshes.
 let spans=0,lanes=0,creeks=0,steps=0;
 for(const e of road.edges){
  for(let i=0;i<e.points.length-1;i++){
   const p=e.points[i],q=e.points[i+1],previous=e.points[i-1],dy=q.y-p.y;
   if(p.floor==='span'){
    near(dy,0,.002);
    if(previous?.floor!=='span')spans++;
   }
   if(p.floor==='cobble'&&p.lane&&!previous?.lane)lanes++;
   if(p.stairs||p.lane){assert(Math.abs(dy)<=.19101,e.id+' riser');steps++}
   if(['yuquan-gate','gate-wuli','wuli-shaluo','shaluo-maonv'].includes(e.id))assert(dy>=-.00001);
   if(e.creek?.(p.s)){
    if(!previous||!e.creek(previous.s))creeks++;
    assert(e.water(p)<p.y-1.38&&e.water(q)>=e.water(p)-.0001);
   }
  }
 }
 assert.deepEqual([spans,lanes,creeks],[5,6,7]);assert(steps>8000);
 assert.equal(log[189].lane,-1);assert.equal(log[189].floor,'stone');
 const bend=edge('maonv-qingke');
 near(bend.at(281).y-bend.at(357).y,19,.3);
 assert(log[82].grade<0&&log[81].level>log[83].level);
 assert.equal(log[74].floor,'span');assert.equal(log[211].floor,'wood');
 // Positions saved in the old straight and on the old wide outside shoulder.
 for(const [id,x,z] of [['maonv-qingke',-467.440176,-1255.742426],['shaluo-maonv',-364.309304,-1859.871171],
  ['caier-canglong',112.691618,-1151.039836]]){
  assert(!road.ground(x,z)&&h.restore({...start,x,z,metres:4219}));
  assert.equal(h.pos.edge.id,id);assert.equal(h.metres,4219);assert(dist(h.pos,{x,z})<10);
 }
 assert(!h.restore({...start,x:55555,z:22222}));
 const leave=(e,s,offset=0,sign=1)=>{
  const p=e.at(s),x=p.x+p.rx*offset,z=p.z+p.rz*offset;
  assert(h.restore({...start,x,z,goal:sign>0?e.b:e.a,targeted:true,yaw:Math.atan2(p.rz*sign,-p.rx*sign)}));
 };
 // Walk into every usable bay, stop against its outer limit, save on
 // the actual apron, then rejoin the route automatically in both directions.
 let visits=0;
 for(const e of road.edges)for(const b of e.bays)if(b.enter){
  for(const sign of [-1,1])for(const u of [-.7,0,.7]){
   const p=e.at(b.s+u);
   leave(e,p.s,0,sign);
   for(let i=0;i<43;i++)h.tick(.05,{right:sign*b.side});
   assert(h.pos.bay===b,'Recess entry '+e.id+' '+b.s+' '+u);
   assert(h.pos.offset>p.w+.41);
   const save={...h.save(),energy:.3};
   assert(h.restore(save)&&h.pos.bay===b);
   h.tick(.5);near(h.energy,.46);
   h.auto=true;
   for(let i=0;i<52&&!h.pos.sideStep&&h.auto&&e===h.pos.edge&&sign*(h.pos.s-b.s)<3;i++)h.tick(.09);
   assert(!h.pos.bay&&h.auto,'Rejoin '+e.id+' '+b.s+' '+u);
   visits++;
  }
 }
 console.log(visits,'recess entries, recoveries and departures passed.');
 const lane=edge('gate-wuli'),begin=lane.points.find(p=>p.lane===-1).s;
 const end=lane.points[lane.points.findLastIndex(p=>p.lane===-1)+1].s;
 for(const [offset,right] of [[0,-1],[-1.4,1]]){
  leave(lane,1212,offset);
  for(let i=0;i<45;i++)h.tick(.05,{right});
  assert.equal(h.pos.sideStep,offset<0);assert(Math.abs(h.pos.lateral+h.pos.w-1.091)>=.205);
 }
 for(const sign of [-1,1])for(const at of [begin,end,1212])for(const off of [-1.5,-1.1,-.85,-.43,0]){
  leave(lane,at,off,sign);h.cycle();h.cycle();h.cycle();h.auto=true;
  for(let i=0;i<160&&h.auto&&sign*(h.pos.s-at)<98;i++){
   const p=h.pos;h.tick(.068);
   if(p.lane===-1&&h.pos.lane===-1)assert.equal(h.pos.sideStep,p.sideStep);
  }
  assert(sign*(h.pos.s-at)>92&&(h.auto||h.checkpoint===(sign>0?lane.b:lane.a)),
   'Guide from '+at+' at offset '+off+' stopped at '+h.pos.s);
 }
 const gate=edge('wuyun-jinsuo');
 for(const sign of [-1,1])for(const left of [false,true]){
  // Start on each side and press into the chain. Guidance should stay
  // in this lane, then merge before the gate or the approach landing.
  leave(gate,225,left?-1.2:0,sign);
  for(let i=0;i<40;i++)h.tick(.04,{right:sign*(left?1:-1)});
  assert.equal(h.pos.sideStep,left);
  h.auto=true;
  for(let i=0;i<750&&h.pos.lane===-1;i++){
   assert.equal(h.pos.sideStep,left);h.tick(.067);
  }
  assert(h.auto&&h.pos.lane===0&&sign*(h.pos.s-225)>10,'Blocked on the Jinsuo stairs');
 }
 leave(edge('start-yuquan'),3);h.tick(.2,{forward:1});const flat=h.metres;
 leave(edge('huixin-qianchi'),18);h.tick(.2,{forward:1});const up=h.metres;
 leave(edge('huixin-qianchi'),18,0,-1);h.tick(.2,{forward:1});
 assert(flat>up*3&&h.metres>up&&h.metres<flat&&h.wave>0);
 console.log(log.length,'readings, median |height difference|',median.toFixed(2),'m, maximum',errors.at(-1).toFixed(2),'m.');
 console.log(steps,'fitted steps,',spans,'bridges,',lanes,'side flights,',creeks,'stream reaches. Old saves, speeds and dividers passed.');
 // Play at several frame intervals. Check the actual controller at every
 // 30-second reference instead of teleporting the test to the next sample.
 for(const [pace,dt] of [[1,.113],[4,.041],[24,.125]]){
  h.reset();events.length=0;assert(h.sync(0));h.auto=true;
  while(h.pace!==pace)h.cycle();
  let t=0;
  for(const r of [...log,reference.at(duration)]){
   while(t<r.time){
    const step=Math.min(dt,(r.time-t)/pace);
    const before=h.yaw;
    h.tick(step);t=Math.min(r.time,t+step*pace);
    const delta=h.yaw-before;
    assert(Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)))<=step*1.53*Math.sqrt(pace)+1e-7);
    assert(h.auto||t>=duration-.001,'Stopped at '+t);
   }
   near(dist(h.pos,r.edge.at(r.s)),0,.005);
   if(r.time<duration)near(h.videoTime,r.time);
   const target=reference.view(r.time);
   if(pace===1&&target?.weight===1){
    near(Math.cos(h.yaw-target.yaw),1,.003);
    near(h.pitch,target.pitch,.036);
   }
  }
  if(h.auto)h.tick(.00001);
  assert(h.won&&!h.auto&&h.checkpoint==='west'&&h.videoTime===null);
  assert.deepEqual(events.filter(([k,id])=>k==='visit'&&peaks.includes(id)).map(e=>e[1]),peaks);
  assert.equal(events.at(-1)[0],'endRecord');
  near(h.metres,reference.at(duration).distance,.26);
  console.log('Followed',pace+'×',h.metres.toFixed(2),'m, ascent',h.uphill.toFixed(2),'m, elapsed',h.elapsed.toFixed(2),'s.');
 }
 h.reset();assert(!h.sync(3600));assert(h.sync(0));h.auto=true;h.tick(.1);
 h.auto=false;const t=h.videoTime;h.tick(.1);assert.equal(h.videoTime,t);
 h.auto=true;h.tick(.1,{forward:1});assert(!h.auto&&h.videoTime===null);
})().catch(e=>{console.error(e.stack);process.exitCode=1});
