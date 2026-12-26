// Check the full width of the Jinsuo exit, including the two chain joints.
'use strict';
const assert=require('node:assert/strict'),T=require('three');
const fixture=require('./trail-fixture.cjs'),scatter=require('../scrub.js');
const sites=require('../game/sites.js'),surface=require('../game/surface.js');
window.THREE=T;
require('../game/paving.js');
require('../landmarks.js');
(async()=>{
 const {road,earth}=await fixture(),{x,z}=road.nodes.jinsuo;
 const origin=new T.Vector3(x,earth.height(x,z),z);
 const {yaw}=sites.buildings.find(b=>b.id==='jinsuoGate');
 const fit=window.HuaPaving.gateRail(road,{x,z,y:origin.y,yaw});
 const gate=window.makeHuashanLandmark('gate',fit);
 gate.position.copy(origin);gate.rotation.y=yaw;gate.updateMatrixWorld();
 function vertices(mesh,check){
  const v=new T.Vector3(),a=mesh.geometry.attributes.position;
  for(let i=0;i<a.count;i++)check(v.fromBufferAttribute(a,i).applyMatrix4(mesh.matrixWorld));
 }
 const corridor=surface.corridor(window.mountainData.routes.trails,
  (lon,lat)=>[(lon-110.08)*91860,(34.4815-lat)*110940]);
 const cover=scatter(T,'jinsuo',origin,earth.height,corridor,null,null,road.ground);
 cover.updateMatrixWorld();
 for(const mesh of cover.children)vertices(mesh,v=>assert(!road.ground(v.x,v.z,.23),mesh.name+' on paving'));
 let checked=0;
 vertices(gate.children[0],v=>{
  if(v.z<z+1.8||v.y>origin.y+3)return;
  assert(!road.ground(v.x,v.z),'Gate decoration inside walking strip');
  checked++;
 });
 assert(checked>0);
 const paving=window.HuaPaving(T,new T.Scene(),road,new T.Texture(),earth.height);
 paving(x,z);paving.group.updateMatrixWorld();
 const rail=paving.group.getObjectByName('jinsuo-fork · 0').getObjectByName('山道护栏 · 立柱与铁索');
 for(const side of [-1,1]){
  const joint=gate.localToWorld(new T.Vector3(...fit(side,0)));
  let gap=Infinity;
  vertices(rail,v=>gap=Math.min(gap,v.distanceTo(joint)));
  assert(gap<.043,'Handrail misses gate post by '+gap+' m');
 }
 console.log('Jinsuo exit clear:',checked,'decoration vertices, ground cover and both handrails checked');
})().catch(e=>{console.error(e.stack);process.exitCode=1});
