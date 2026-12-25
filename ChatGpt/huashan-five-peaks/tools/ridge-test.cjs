'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const api=require('../game/ridge.js'),profile=require('../game/ridge.json');
const ridge=api.create(profile),walker=ridge.walker();
const track=require('../game/track.json'),course=require('../game/course.js').create(track);
const corridor=require('../game/surface.js').corridor(track.trails,(u,v)=>[(u-110.08)*91860,(34.4815-v)*110940]);
assert.deepEqual(profile,api.profile(require('../data/routes.json')));
assert.equal(ridge.steps,530);
assert.equal(walker.current.metres,0);
const bytes=fs.readFileSync('华山五峰.glb'),end=20+bytes.readUInt32LE(12);
const doc=JSON.parse(bytes.subarray(20,end));
const stairs=doc.nodes.find(o=>o.extras?.stairProfile);
assert.deepEqual(stairs.extras.stairProfile,profile);
function data(idx){
 const a=doc.accessors[idx],view=doc.bufferViews[a.bufferView];
 const Type={5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType];
 return new Type(bytes.buffer,bytes.byteOffset+end+8+view.byteOffset,view.byteLength/Type.BYTES_PER_ELEMENT);
}
const stone=doc.meshes[stairs.mesh].primitives[0],xyz=data(stone.attributes.POSITION),tri=data(stone.indices);
const leg=course.legs.find(l=>l.id===profile.segmentId);
const maxErrors={stair:0,relative:0};
for(let i=0;i<=ridge.steps;i++){
 const current=walker.current;
 const {step,position,forward,right,legMetres}=current;
 assert.equal(step,i);
 assert(Math.abs(Math.hypot(...forward)-1)<1e-8);
 assert(Math.abs(forward[0]*right[0]+forward[2]*right[2])<1e-8);
 assert(current.grade>.6&&current.grade<1.15);
 const base=course.sample(leg.start+legMetres);
 const dx=position[0]-base.position[0],dz=position[2]-base.position[2];
 assert(Math.hypot(dx,dz)<.33);
 assert(position[1]>base.position[1]&&position[1]-base.position[1]<1.1);
 maxErrors.relative=Math.max(maxErrors.relative,Math.hypot(dx,dz));
 // Cast through the centre and both sides of each authored tread. The only
 // tolerance around the foot plant comes from the shallow bevel and wear.
 for(const lane of [-.54,0,.54]){
  const x=position[0]+right[0]*lane-stairs.translation[0];
  const z=position[2]+right[2]*lane-stairs.translation[2];
  let hit=-Infinity;
  for(let t=0;t<tri.length;t+=3){
   const a=3*tri[t];
   if(Math.abs(xyz[a+2]-z)>4)continue;
   const b=3*tri[t+1],c=3*tri[t+2];
   const tx=xyz[b]-xyz[a],tz=xyz[b+2]-xyz[a+2],qx=xyz[c]-xyz[a],qz=xyz[c+2]-xyz[a+2];
   const ux=x-xyz[a],uz=z-xyz[a+2],det=tx*qz-tz*qx;
   if(Math.abs(det)<1e-9)continue;
   const u=(ux*qz-uz*qx)/det,v=(tx*uz-tz*ux)/det;
   if(u<-.00001||v<-.00001||u+v>1.00001)continue;
   hit=Math.max(hit,stairs.translation[1]+(1-u-v)*xyz[a+1]+u*xyz[b+1]+v*xyz[c+1]);
  }
  assert(Math.abs(hit-position[1])<.016,'Foot plant misses stair '+i);
  maxErrors.stair=Math.max(maxErrors.stair,Math.abs(hit-position[1]));
 }
 if(i%17===0)assert.deepEqual(walker.current,ridge.walker(JSON.parse(JSON.stringify(walker.save()))).current);
 walker.move(1);
}
assert(walker.current.finished);
assert.equal(walker.move(-1e6).step,0);
assert.throws(()=>walker.restore({version:1,kind:'stairs',segmentId:'bad',step:0}));
assert.throws(()=>walker.move(NaN));
const nearStairs=require('../game/surface.js').stairClearance(require('../game/landmarks.json').approaches);
const checkedPines=new Set();
let n=0;
for(const node of doc.nodes){
 if(node.mesh===undefined||!doc.meshes[node.mesh].name.startsWith('华山松 '))continue;
 const [x,,z]=node.translation;
 assert(!corridor(x,z),'Tree trunk intersects trail');
 assert(!nearStairs(x,z,node.scale[0]),node.name+' crown intersects landmark approach');
 if(!checkedPines.has(node.mesh)){
  checkedPines.add(node.mesh);
  for(const p of doc.meshes[node.mesh].primitives){
   const pos=data(p.attributes.POSITION);
   for(let j=0;j<pos.length;j+=3)assert(Math.hypot(pos[j],pos[j+2])<=.73);
  }
 }
 n++;
}
const treeMesh=doc.meshes.find(m=>m.name==='松林'),points=data(treeMesh.primitives[0].attributes.POSITION);
let cards=0;
for(let i=0;i<points.length;i+=36){
 assert(!corridor((points[i]+points[i+3])*.5,(points[i+2]+points[i+5])*.5));
 const halfWidth=.5*Math.hypot(points[i]-points[i+3],points[i+2]-points[i+5]);
 assert(!nearStairs((points[i]+points[i+3])*.5,(points[i+2]+points[i+5])*.5,halfWidth/.73));
 cards++;
}
let mid=0;
for(const node of doc.nodes.filter(x=>x.name?.startsWith('山腰松林 · '))){
 const trees=node.extras.trees;
 assert.equal(node.extras.treeCount,trees.length);
 const [trunk,branches]=doc.meshes[node.mesh].primitives;
 assert.equal(doc.accessors[trunk.attributes.POSITION].count,trees.length*25);
 assert(doc.accessors[branches.attributes.POSITION].count>=trees.length*168);
 for(const [x,z,width] of trees){
  assert(!corridor(x,z),'Middle trunk overlaps main trail');
  assert(!nearStairs(x,z,width),'Middle crown overlaps landmark stairs');
  mid++;
 }
}
assert.equal(mid,3600);
assert(n>=100&&cards>=3000);
console.log('Stair stations:',ridge.steps+1,'max foot wear',maxErrors.stair.toFixed(5),'m, lateral rounding',maxErrors.relative.toFixed(4),'m');
console.log('Trail clearance:',n,'3D pines,',mid,'tiered trees and',cards,'distant canopies checked.');
// Every vertex of the loose rock and foliage layer is tested against the
// continuous stair centreline. The nearest point may be between two steps.
const patches=doc.nodes.filter(n=>n.name?.startsWith('岩缝草木与碎石 · '));
assert.equal(patches.length,7);
const patch=patches.find(n=>n.name.endsWith('ridge'));
assert(patch&&patch.children.length===2);
let clearance=Infinity,checked=0;
const path=profile.ramp;
for(const meshId of patch.children){
 const geo=doc.meshes[doc.nodes[meshId].mesh];
 const pos=data(geo.primitives[0].attributes.POSITION);
 for(let i=0;i<pos.length;i+=3){
  const x=pos[i]+patch.translation[0],z=pos[i+2]+patch.translation[2];
  let a=0,b=path.length-1;
  while(b-a>1){const m=(a+b)>>1;if(path[m][2]<z)a=m;else b=m}
  for(let k=Math.max(0,a-24);k<=Math.min(path.length-2,b+24);k++){
   const dx=path[k+1][0]-path[k][0],dz=path[k+1][2]-path[k][2];
   const xx=x-path[k][0],zz=z-path[k][2];
   const t=Math.max(0,Math.min(1,(xx*dx+zz*dz)/(dx*dx+dz*dz)));
   clearance=Math.min(clearance,Math.hypot(xx-t*dx,zz-t*dz));
  }
  checked++;
 }
}
console.log('Ground cover:',checked,'vertices checked, closest horizontal distance from ridge centre:',clearance.toFixed(3),'m');
assert(checked>1000&&clearance>profile.halfWidth,'Ground cover encroaches on a stair tread.');
