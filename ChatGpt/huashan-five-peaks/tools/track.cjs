// Extract the route from the delivered GLB for engines that omit glTF extras.
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const b=fs.readFileSync('华山五峰.glb');
assert.equal(b.readUInt32LE(8),b.length);
const json=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)));
const route=json.nodes.find(n=>n.extras?.trails);
const stops=route.children.map(i=>({...json.nodes[i].extras,position:json.nodes[i].translation}));
const find=(id)=>stops.find(g=>g.id===id);
const data={...route.extras,nodes:stops};
for(const trail of data.trails){
 const {positions:p}=trail;
 assert.deepEqual(p[0],find(trail.from).position);assert.deepEqual(p[p.length-1],find(trail.to).position);
 if(!trail.approximateEdges)continue;
 // Locate the exact resampled endpoints, with a tolerance for GLB rounding.
 let first=0;const marks=[];
 for(let i=1;i<trail.coordinates.length;i++){
  const [lon,lat]=trail.coordinates[i],x=(lon-data.originWGS84[0])*data.metresPerDegree[0],
   z=(data.originWGS84[1]-lat)*data.metresPerDegree[1];
  let last=first+1;
  while(last<p.length&&Math.hypot(p[last][0]-x,p[last][2]-z)>.0002)last++;
  assert(last<p.length,'Missing sampled edge '+trail.id);
  if(trail.approximateEdges.includes(i-1))marks.push([first,last]);
  first=last;
 }
 assert.deepEqual(trail.approximateSamples,marks);
}
const course=require('../game/course.js').create(data);
data.sampledHorizontalMetres=course.length;data.sampledModelMetres=course.modelLength;
fs.writeFileSync('game/track.json',JSON.stringify(data)+'\n');
console.log(data.nodes.length,'nodes,',data.trails.length,'segments,',data.trails.reduce((n,t)=>n+t.positions.length,0),'samples');
console.log(course.length.toFixed(2),'horizontal metres,',course.modelLength.toFixed(2),'model metres');


// Secondary editable centerline object. It shares the terrain origin exactly.
// An engine can turn the polyline into its own spline, NavMesh or stair guide.
const header={
 asset:{version:'2.0',generator:'Huashan course',copyright:json.asset.copyright},
 extensionsUsed:['KHR_materials_unlit'],
 scene:0,scenes:[{name:'华山登山中心线',nodes:[]}],
 nodes:[],meshes:[],bufferViews:[],accessors:[],buffers:[{byteLength:0}],
 materials:[{name:'步道',pbrMetallicRoughness:{baseColorFactor:[1,.64,.19,1],metallicFactor:0,roughnessFactor:1},extensions:{KHR_materials_unlit:{}}}]
};
const binary=[];
for(const [i,t] of data.trails.entries()){
 const xyz=new Float32Array(t.positions.flat()),name=String(i+1).padStart(2,'0')+' '+t.name;
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 xyz.forEach((v,j)=>{min[j%3]=Math.min(v,min[j%3]);max[j%3]=Math.max(v,max[j%3])});
 const buffer=header.buffers[0];
 header.bufferViews.push({buffer:0,byteOffset:buffer.byteLength,byteLength:xyz.byteLength,target:34962});
 header.accessors.push({bufferView:i,componentType:5126,type:'VEC3',count:t.positions.length,min,max});
 header.meshes.push({name,primitives:[{mode:3,attributes:{POSITION:i},material:0}]});
 header.nodes.push({name,mesh:i,extras:{segmentId:t.id,from:t.from,to:t.to,approximateSamples:t.approximateSamples}});
 header.scenes[0].nodes.push(i);
 buffer.byteLength+=xyz.byteLength;binary.push(Buffer.from(xyz.buffer));
}
function writeGLB(file,header,binary){
const raw=Buffer.from(JSON.stringify(header)),padded=Buffer.concat([raw,Buffer.alloc((-raw.length)&3,32)]);
const prefix=Buffer.alloc(20),chunk=Buffer.alloc(8);
prefix.write('glTF');prefix.writeUInt32LE(2,4);
prefix.writeUInt32LE(28+padded.length+header.buffers[0].byteLength,8);
prefix.writeUInt32LE(padded.length,12);prefix.write('JSON',16);
chunk.writeUInt32LE(header.buffers[0].byteLength);chunk.write('BIN\0',4);
fs.writeFileSync(file,Buffer.concat([prefix,padded,chunk,...binary]));
}
writeGLB('game/登山路径.glb',header,binary);

// The simplified ramp for the Canglong flight is deliberately separate from
// all visible art. In an engine import it with an invisible collision layer.
const profile=json.nodes.find(n=>n.extras?.stairProfile).extras.stairProfile;
fs.writeFileSync('game/ridge.json',JSON.stringify(profile)+'\n');
const ridge=require('../game/ridge.js').create(profile);
const positions=[],normals=[],indices=[];
for(let i=0;i<=ridge.steps;i++){
 const {position,forward,right,grade}=ridge.sample(i);
 const inv=1/Math.sqrt(1+grade*grade);
 for(const side of [-1,1]){
  positions.push(...position.map((v,j)=>v+side*right[j]*profile.collisionHalfWidth));
  normals.push(-forward[0]*grade*inv,inv,-forward[2]*grade*inv);
 }
 const n=i*2;
 if(i<ridge.steps)indices.push(n,n+1,n+2,n+1,n+3,n+2);
}
const pos=new Float32Array(positions),normal=new Float32Array(normals),tri=new Uint16Array(indices);
const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
pos.forEach((v,j)=>{min[j%3]=Math.min(v,min[j%3]);max[j%3]=Math.max(v,max[j%3])});
const count=pos.length/3,bytes=pos.byteLength;
const collider={
 asset:{...header.asset,generator:'Huashan stair ramp'},scene:0,
 scenes:[{name:'苍龙岭 · 碰撞',nodes:[0]}],
 nodes:[{name:'Canglong_Ramp',mesh:0,extras:{role:'collision',segmentId:profile.segmentId,steps:ridge.steps}}],
 meshes:[{name:'连续坡面',primitives:[{attributes:{POSITION:0,NORMAL:1},indices:2,material:0}]}],
 buffers:[{byteLength:2*bytes+tri.byteLength}],
 bufferViews:[{buffer:0,byteLength:bytes,target:34962},{buffer:0,byteOffset:bytes,byteLength:bytes,target:34962},
  {buffer:0,byteOffset:2*bytes,byteLength:tri.byteLength,target:34963}],
 accessors:[{bufferView:0,componentType:5126,type:'VEC3',count,min,max},
  {bufferView:1,componentType:5126,type:'VEC3',count},
  {bufferView:2,componentType:5123,type:'SCALAR',count:tri.length}],
 materials:[{name:'碰撞面 · 仅供开发预览',doubleSided:true,alphaMode:'BLEND',
  pbrMetallicRoughness:{baseColorFactor:[.08,.82,.62,.48],metallicFactor:0,roughnessFactor:1}}]
};
writeGLB('game/苍龙岭碰撞.glb',collider,[pos,normal,tri].map(arr=>Buffer.from(arr.buffer)));
console.log(profile.steps,'steps,',ridge.length.toFixed(2),'ramp metres');

// Optional collision layer for the eight local approaches. One independently
// addressable ramp per site. The ramps deliberately stop at their end treads.
const local=require('../game/landmarks.json'),approach=require('../game/approach.js');
const extra={asset:{...header.asset,generator:'Huashan local stair ramps'},scene:0,
 scenes:[{name:'地标石阶碰撞',nodes:[]}],nodes:[],meshes:[],buffers:[{byteLength:0}],bufferViews:[],accessors:[],
 materials:collider.materials},chunks=[];
function addBuffer(a,itemSize){
 const block=extra.buffers[0],index=extra.accessors.length;
 extra.bufferViews.push({buffer:0,byteOffset:block.byteLength,byteLength:a.byteLength,target:itemSize===1?34963:34962});
 const acc={bufferView:index,componentType:itemSize===1?5123:5126,count:a.length/itemSize,type:itemSize===1?'SCALAR':'VEC3'};
 if(itemSize===3){
  acc.min=[Infinity,Infinity,Infinity];acc.max=[-Infinity,-Infinity,-Infinity];
  a.forEach((v,j)=>{acc.min[j%3]=Math.min(v,acc.min[j%3]);acc.max[j%3]=Math.max(v,acc.max[j%3])});
 }
 extra.accessors.push(acc);
 block.byteLength+=a.byteLength;chunks.push(Buffer.from(a.buffer));assert.equal(block.byteLength%4,0);
 return index;
}
for(const [index,entry] of local.approaches.entries()){
 const path=approach.create(entry),vertices=[],nrm=[],tris=[];
 for(let k=0;k<=path.steps;k++){
  const {position,forward,right,grade}=path.atStep(k),inv=1/Math.hypot(1,grade);
  for(const s of [-1,1]){
   vertices.push(...position.map((v,j)=>v+right[j]*s*.5*path.collisionWidth));
   nrm.push(-forward[0]*grade*inv,inv,-forward[2]*grade*inv);
  }
  const i=2*k;
  if(k<path.steps)tris.push(i,i+1,i+2,i+1,i+3,i+2);
 }
 const xyz=new Float32Array(vertices);
 for(let i=0;i<tris.length;i+=3){
  const a=3*tris[i],b=3*tris[i+1],c=3*tris[i+2];
  const y=(xyz[b+2]-xyz[a+2])*(xyz[c]-xyz[a])-(xyz[b]-xyz[a])*(xyz[c+2]-xyz[a+2]);
  assert(y>1e-4,'Folded ramp at '+path.site+' '+i/3);
 }
 const name=local.sites.find(s=>s.id===path.site).name+' · 连续坡面';
 extra.nodes.push({name,mesh:index,extras:{role:'collision',siteId:path.site,width:path.collisionWidth,stations:path.steps+1}});
 extra.scenes[0].nodes.push(index);
 extra.meshes.push({name,primitives:[{attributes:{POSITION:addBuffer(xyz,3),NORMAL:addBuffer(new Float32Array(nrm),3)},
  indices:addBuffer(new Uint16Array(tris),1),material:0}]});
}
writeGLB('game/地标石阶碰撞.glb',extra,chunks);
console.log(extra.nodes.length,'independent collision ramps,',extra.nodes.reduce((n,r)=>n+r.extras.stations,0),'stations');
require('./corridor.cjs')(b,json,data,local,profile,writeGLB);
