// Exercise the browser's real, seeded forest and the cut shader's input data
// without a GPU. Run with node tools/forest-test.cjs.
'use strict';
const assert=require('node:assert/strict'),T=require('three'),fixture=require('./trail-fixture.cjs');
const surface=require('../game/surface.js'),ridge=require('../game/ridge.js');
require('../game/cuttings.js');

(async()=>{
 const {earth,road,field,routes,guides,profile}=await fixture();
 const scene=new T.Scene(),ground=new T.ShaderMaterial(),forest=new T.ShaderMaterial({uniforms:{
  detailCenter:{value:new T.Vector3()},middleCenter:{value:new T.Vector3()},weights:{value:new T.Vector3(0,1,0)},
  sprig:{value:new T.Texture()},bough:{value:new T.Texture()}
 }});
 field.terrain(scene,earth,ground);
 const nodes=Object.fromEntries(routes.nodes.map(n=>[n.id,earth.point(n.lon,n.lat)]));
 const refresh=field.forest(scene,earth,forest,nodes,surface.corridor(routes.trails,field.local),
  ridge.create(profile),surface.stairClearance(guides));
 const woods=scene.children.filter(m=>m.name==='松林').map(m=>m.geometry.attributes);
 const original=woods.map(w=>w.base.clone());
 const cut=window.HuaCuttings(T,{scene,mat:{ground},field:earth},road),models=earth.pineModels();
 const leg=road.edges.find(e=>e.id==='wuli-shaluo'),p=leg.at(leg.length-53);
 // A wide crown can reach this tread even when the stem's grid cell has
 // no walkable samples. The same crown hanging far below must survive.
 const x=p.x+p.rx*(p.w+7),z=p.z+p.rz*(p.w+7);
 assert(road.overlaps(x,z,7.01,p.y-.1,p.y+.1));
 assert(!road.overlaps(x,z,7.01,p.y-12,p.y-7));
 let total=0,hidden=0,cliff=0,probes=0;
 for(const [j,{base,crown}] of woods.entries()){
  const before=original[j];
  for(let i=0;i<base.count;i++){
   const x=before.getX(i),y=before.getY(i),z=before.getZ(i),gone=base.getY(i)<-1000;
   const w=crown.getY(i),h=crown.getX(i);
   total++;if(gone)hidden++;
   // All variants fit within this loose cylinder, including buried roots.
   if(!road.overlaps(x,z,.8*w,-Infinity,Infinity)){assert(!gone);continue}
   if(!road.overlaps(x,z,.8*w,y-.24*h-3.2,y+1.3*h+.5)){assert(!gone);cliff++;continue}
   if(gone)continue;
   // Rotate and scale the actual vertices of both LODs. Probe the normal
   // gameplay grid at each vertex, independently of the clearance bands.
   const angle=crown.getW(i)*6.283185,c=Math.cos(angle)*w,s=Math.sin(angle)*w;
   for(const g of models[crown.getZ(i)]){
    const v=g.attributes.position;
    for(let k=0;k<v.count;k++){
     const q=road.ground(x+c*v.getX(k)+s*v.getZ(k),z+c*v.getZ(k)-s*v.getX(k),.32);
     probes++;
     if(!q||q.offset>q.w)continue;
     const dy=y+h*v.getY(k)-q.y;
     assert(dy<-.5||dy>3.2,'Tree in '+q.edge.id+' at '+q.s);
    }
   }
  }
 }
 assert(hidden>0&&hidden<.01*total&&cliff>0&&probes>0);
 const cam=new T.PerspectiveCamera(67,1,.1,1000),ahead=leg.at(p.s+8);
 cam.position.set(p.x,p.y+1.63,p.z);cam.lookAt(ahead.x,ahead.y+1.63,ahead.z);cam.updateMatrixWorld();
 refresh(cam,false,1,1);
 for(const name of ['近景华山松','山腰松林 · 中景']){
  const group=scene.getObjectByName(name);
  assert(group.children.some(m=>m.count>0));
  for(const m of group.children)for(let i=0;i<m.count;i++)assert(m.instanceMatrix.array[16*i+13]>-1000);
 }
 console.log('Forest:',total-hidden,'of',total,'retained,',cliff,'trees clear vertically,',probes,'vertices checked');

 const pass=road.edges.find(e=>e.id==='baichi-laojun'),view=pass.at(17);
 cut(view.x,view.z);
 const mask=ground.uniforms.walkCut.value,origin=ground.uniforms.cutOrigin.value;
 assert.equal(mask.magFilter,T.LinearFilter);
 const {width,data}=mask.image;
 for(const m of scene.children.filter(o=>o.name==='步道边坡')){
  for(const id of ['normal','cover','weather','rootPatch','irradiance','profile'])
   assert(m.geometry.attributes[id].array.every(Number.isFinite));
 }
 // Bracket the bilinear cut edge along the right bank. It must stay under
 // the shoulder's raised lip, well before the bank returns below the DEM.
 for(let s=3;s<31;s+=.025){
  const t=pass.at(s);
  for(const d of [.4,.67]){
   const x=(t.x+(t.w+d)*t.rx-origin.x)*5-.5,z=(t.z+(t.w+d)*t.rz-origin.y)*5-.5;
   const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j,n=j*width+i;
   const value=(1-u)*((1-v)*data[n]+v*data[n+width])+u*((1-v)*data[n+1]+v*data[n+1+width]);
   assert.equal(value>127.5,d===.4,'Exposed terrain cut at '+s);
  }
 }
 console.log('Baichi bank: interpolated terrain attributes and cut overlap passed');
})().catch(e=>{console.error(e.stack);process.exitCode=1});
