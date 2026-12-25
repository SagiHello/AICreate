// Check a welded, partial ground mesh against the actual glTF triangles, not
// the original heightmap. Verify continuity at UV seams and around switchbacks.
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const track=require('../game/track.json'),sites=require('../game/landmarks.json'),ridge=require('../game/ridge.json');
function load(path){
 const b=fs.readFileSync(path),end=20+b.readUInt32LE(12);
 const j=JSON.parse(b.subarray(20,end));
 const get=i=>{
  const a=j.accessors[i],v=j.bufferViews[a.bufferView];
  const Type={5126:Float32Array,5123:Uint16Array,5125:Uint32Array}[a.componentType];
  assert(Type&&!v.byteStride);
  return new Type(b.buffer,b.byteOffset+end+8+(v.byteOffset||0)+(a.byteOffset||0),a.count*(a.type==='VEC3'?3:1));
 };
 return {j,get};
}
const model=load('华山五峰.glb'),ground=load('game/沿线地形碰撞.glb');
const n=ground.j.nodes[0],meta=n.extras,part=ground.j.meshes[n.mesh].primitives[0];
assert.equal(meta.role,'collision');assert.equal(meta.surface,'terrain');
assert.equal(meta.minimumHalfWidth,6);assert.equal(meta.siteHalfExtent,15);
assert.deepEqual(meta.segmentIds,track.trails.map(t=>t.id));
assert.deepEqual(meta.siteIds,sites.sites.map(s=>s.id));
assert(!n.translation&&!n.scale&&!n.rotation&&!n.matrix);
const xyz=ground.get(part.attributes.POSITION),tri=ground.get(part.indices);
const grid=new Map(),edges=new Map(),faces=new Set(),cells=new Map();
const cell=v=>Math.floor(v/6),key=(x,z)=>cell(x)+cell(z)*65536;
for(let i=0;i<xyz.length;i+=3){
 const x=xyz[i],z=xyz[i+2];
 if(!grid.has(x))grid.set(x,new Map());
 assert(!grid.get(x).has(z),'Unwelded terrain patch seam');
 grid.get(x).set(z,i/3);
}
const vertices=xyz.length/3,face=(a,b,c)=>(a*vertices+b)*vertices+c;
assert(Number.isSafeInteger(vertices**3));
function edge(a,b){
 const k=Math.min(a,b)*vertices+Math.max(a,b);
 if(edges.has(k)){assert.equal(edges.get(k),b,'Non-manifold or inconsistent edge');edges.set(k,-1)}
 else edges.set(k,a);
}
for(let t=0;t<tri.length;t+=3){
 const i=tri[t],j=tri[t+1],k=tri[t+2];
 assert(!faces.has(face(i,j,k)));faces.add(face(i,j,k));
 edge(i,j);edge(j,k);edge(k,i);
 const x=xyz[3*i],z=xyz[3*i+2],x1=xyz[3*j],z1=xyz[3*j+2],x2=xyz[3*k],z2=xyz[3*k+2];
 const a=x1-x,b=z1-z,c=x2-x,d=z2-z,det=a*d-b*c;
 assert(det<0,'Inverted ground normal');
 const y=xyz[3*i+1],dy=xyz[3*j+1]-y,dY=xyz[3*k+1]-y;
 const rec=[x,z,a,b,c,d,det,y,dy,dY];
 for(let u=cell(Math.min(x,x1,x2));u<=cell(Math.max(x,x1,x2));u++)
 for(let v=cell(Math.min(z,z1,z2));v<=cell(Math.max(z,z1,z2));v++){
  const ix=u+v*65536;
  if(!cells.has(ix))cells.set(ix,[]);
  cells.get(ix).push(rec);
 }
}
const source=model.j.meshes.find(m=>m.name===meta.sourceMesh);let full=0;
for(const p of source.primitives){
 const v=model.get(p.attributes.POSITION),list=model.get(p.indices),indices=new Int32Array(v.length/3).fill(-1);
 full+=list.length/3;
 for(let i=0;i<v.length;i+=3){
  const k=grid.get(v[i])?.get(v[i+2]);
  if(k===undefined)continue;
  assert.equal(v[i+1],xyz[k*3+1]);indices[i/3]=k;
 }
 for(let i=0;i<list.length;i+=3){
  const a=indices[list[i]],b=indices[list[i+1]],c=indices[list[i+2]];
  if(a>=0&&b>=0&&c>=0)faces.delete(face(a,b,c));
 }
}
assert.equal(faces.size,0,'Unexpected triangle outside the source mesh');
assert(tri.length/3<full*.06,'Ground mesh exceeds the intended physics budget');
let probes=0,lo=Infinity,hi=-Infinity;
function sample(x,z){
 probes++;
 for(const [x0,z0,a,b,c,d,det,y,dy,dY] of cells.get(key(x,z))||[]){
  const u=((x-x0)*d-(z-z0)*c)/det,v=(a*(z-z0)-b*(x-x0))/det;
  if(u>=-1e-8&&v>=-1e-8&&u+v<=1.00000001)return y+u*dy+v*dY;
 }
 throw Error('Ground gap at '+x+', '+z);
}
function visit(points,elevated){
 let min=Infinity,max=-Infinity,at=-1;
 for(let i=0;i<points.length;i++){
  const [x,y,z]=points[i],end=points[Math.min(i+1,points.length-1)];
  const dx=end[0]-x,dz=end[2]-z,n=Math.max(1,Math.ceil(Math.hypot(dx,dz)));
  for(let j=0;j<n;j++){
   const mx=x+dx*j/n,mz=z+dz*j/n,gap=(y+(end[1]-y)*j/n)-sample(mx,mz);
   if(!elevated)assert(Math.abs(gap)<.001,'Ground vs course height mismatch');
   else{
    lo=Math.min(lo,gap);hi=Math.max(hi,gap);
    min=Math.min(min,gap);if(gap>max){max=gap;at=i}
   }
   for(let k=0;k<8;k++)sample(mx+6*Math.cos(k*Math.PI/4),mz+6*Math.sin(k*Math.PI/4));
  }
 }
 if(elevated){
  assert(min>0,'Ramp below the ground at '+elevated);
  if(process.argv.includes('--gaps'))console.log(elevated,min.toFixed(3),max.toFixed(3),'at station',at);
 }
}
for(const t of track.trails)visit(t.positions,false);
for(const a of sites.approaches)visit(a.centres,a.site);
visit(ridge.ramp,'canglong');
for(const s of sites.sites)for(let i=-15;i<=15;i+=1.5)for(let j=-15;j<=15;j+=1.5)sample(s.x+i,s.z+j);
console.log('Ground collider:',tri.length/3,'original triangles,',vertices,'welded vertices,',probes,'vertical probes,',
 (100*tri.length/3/full).toFixed(2)+'% of terrain. Stair centres above terrain (m)',lo.toFixed(3),'to',hi.toFixed(3));
