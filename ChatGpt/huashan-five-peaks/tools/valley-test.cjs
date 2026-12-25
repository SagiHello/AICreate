// Independent test for the optional glTF valley layer. Compute terrain heights
// directly from exported triangles, without relying on the source DEM.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {stairClearance,corridor}=require('../game/surface.js');
const local=stairClearance(require('../game/landmarks.json').approaches);
const route=corridor(require('../data/routes.json').trails,
 (lon,lat)=>[(lon-110.08)*91860,(34.4815-lat)*110940],16);
const file=fs.readFileSync('华山五峰.glb'),end=20+file.readUInt32LE(12),doc=JSON.parse(file.subarray(20,end));
function read(id){
 const a=doc.accessors[id],v=doc.bufferViews[a.bufferView];
 const Type={5126:Float32Array,5123:Uint16Array,5125:Uint32Array}[a.componentType];
 assert(!v.byteStride&&!a.byteOffset&&Type);
 return new Type(file.buffer,file.byteOffset+end+8+v.byteOffset,v.byteLength/Type.BYTES_PER_ELEMENT);
}
const terrain=doc.meshes.find(m=>m.name==='华山岩体').primitives;
function axis(index){
 const vals=new Set();
 for(const p of terrain){
  const a=read(p.attributes.POSITION);
  for(let i=index;i<a.length;i+=3)vals.add(a[i]);
 }
 const points=[...vals].sort((a,b)=>a-b),size=points.length;
 const indexOf=new Map(points.map((x,i)=>[x,i]));
 const lower=x=>{
  let i=0,j=size-1;
  assert(x>=points[i]&&x<=points[j]);
  while(i+1<j){const m=(i+j)>>1;if(points[m]>x)j=m;else i=m}
  return i;
 };
 return {points,indexOf,size,lower};
}
const X=axis(0),Z=axis(2),W=X.size,levels=new Float32Array(W*Z.size).fill(NaN);
const tris=new Uint8Array(levels.length);
for(const p of terrain){
 const a=read(p.attributes.POSITION),b=read(p.indices),idx=new Uint32Array(a.length/3);
 for(let i=0;i<a.length;i+=3){
  const k=X.indexOf.get(a[i])+Z.indexOf.get(a[i+2])*W;
  idx[i/3]=k;levels[k]=a[i+1];
 }
 for(let i=0;i<b.length;i+=3){
  const x=idx[b[i]],y=idx[b[i+1]],z=idx[b[i+2]];
  const lo=Math.min(x,y,z),hi=Math.max(x,y,z);
  assert.equal(hi-lo,W,'Unexpected grid diagonal');
  const mid=x+y+z-lo-hi;
  assert(mid===lo+1||mid===hi-1);
  const first=mid===lo+1;
  tris[first?lo:lo-1]|=first?1:2;
 }
}
function height(x,z){
 const i=X.lower(x),j=Z.lower(z),k=i+j*W;
 assert.equal(tris[k],3,'No ground below the tree');
 const u=(x-X.points[i])/(X.points[i+1]-X.points[i]);
 const v=(z-Z.points[j])/(Z.points[j+1]-Z.points[j]);
 return u+v<=1 ? levels[k]*(1-u-v)+levels[k+1]*u+levels[k+W]*v:
  levels[k+W+1]*(u+v-1)+levels[k+1]*(1-v)+levels[k+W]*(1-u);
}
const layer=doc.nodes.find(n=>n.extras?.role==='forest-layer');
let n=0,worst=0;const ids=new Set();
for(const i of layer.children){
 const obj=doc.nodes[i],key=obj.extras.east+','+obj.extras.south;
 assert.equal(obj.extras.role,'valley-canopy');assert(!ids.has(key));ids.add(key);
 const p=doc.meshes[obj.mesh].primitives[0],pos=read(p.attributes.POSITION),[tx,ty,tz]=obj.translation;
 assert.equal(doc.accessors[p.indices].componentType,5123);
 assert(pos.length/3<=65535);assert.equal(pos.length,24*obj.extras.crowns);
 assert.equal(doc.accessors[p.indices].count,12*obj.extras.crowns);
 assert.equal(doc.materials[p.material].alphaMode,'MASK');
 assert(p.attributes.COLOR_0!==undefined&&p.attributes.TEXCOORD_0!==undefined);
 for(let v=0;v<pos.length;v+=24){
  const x=(pos[v]+pos[v+3])*.5+tx,z=(pos[v+2]+pos[v+5])*.5+tz;
  const y=pos[v+1]+ty,h=pos[v+7]-pos[v+1];
  assert(h>0&&Math.abs(x-tx)<=192.001&&Math.abs(z-tz)<=192.001);
  let extent=0;
  for(let j=0;j<24;j+=3)extent=Math.max(extent,Math.hypot(pos[v+j]+tx-x,pos[v+j+2]+tz-z));
  assert(!route(x,z,extent+1.27),'Crown crosses the main track');
  assert(!local(x,z,extent/.73),'Crown crosses a local stairway');
  const error=Math.abs(height(x,z)-y-.169-.052*h);
  worst=Math.max(worst,error);n++;
 }
}
assert.equal(n,64000);assert.equal(n,layer.extras.crowns);assert(worst<.002);
assert.equal(doc.images[0].extras.rootingCount,8406+n);
console.log('Valley forest:',n,'crowns,',ids.size,'cullable cells. Maximum planting error',worst.toFixed(6),'m. All trails clear.');
