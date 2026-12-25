// Conservative ground collider for the route game. Keep complete source
// triangles, with no interpolation, decimation or extra faces at the borders
// of material patches. Top surfaces of stairs and bridges stay independent.
'use strict';
const assert=require('node:assert/strict');
module.exports=function corridor(bytes,model,track,sites,ridge,writeGLB){
 const width=6,siteRadius=15;
 const base=28+bytes.readUInt32LE(12);
 function data(i){
  const a=model.accessors[i],b=model.bufferViews[a.bufferView];
  const Type={5126:Float32Array,5123:Uint16Array,5125:Uint32Array}[a.componentType];
  assert(Type&&!b.byteStride);
  return new Type(bytes.buffer,bytes.byteOffset+base+(a.byteOffset||0)+(b.byteOffset||0),a.count*(a.type==='VEC3'?3:1));
 }
 const terrain=model.meshes.find(m=>m.name==='华山岩体');
 const source=model.nodes.find(n=>n.mesh===model.meshes.indexOf(terrain));
 assert(source&&!source.translation&&!source.scale&&!source.rotation&&!source.matrix);
 const buckets=new Map(),cell=x=>Math.floor(x/16),key=(i,j)=>i+j*65536;
 function mark(x0,z0,x1,z1){
  const box=[x0,z0,x1,z1];
  for(let j=cell(z0);j<=cell(z1);j++)for(let i=cell(x0);i<=cell(x1);i++){
   const k=key(i,j);
   if(!buckets.has(k))buckets.set(k,[]);
   buckets.get(k).push(box);
  }
 }
 function strip(points){
  for(let i=1;i<points.length;i++){
   const [x,,z]=points[i-1],[u,,v]=points[i];
   mark(Math.min(x,u)-width,Math.min(z,v)-width,Math.max(x,u)+width,Math.max(z,v)+width);
  }
 }
 for(const trail of track.trails)strip(trail.positions);
 for(const entry of sites.approaches)strip(entry.centres);
 strip(ridge.ramp);
 for(const {x,z} of sites.sites)mark(x-siteRadius,z-siteRadius,x+siteRadius,z+siteRadius);
 function inArea(x0,z0,x1,z1){
  for(let j=cell(z0);j<=cell(z1);j++)for(let i=cell(x0);i<=cell(x1);i++){
   const list=buckets.get(key(i,j));
   if(list)for(const box of list){
    if(box[0]<=x1&&box[2]>=x0&&box[1]<=z1&&box[3]>=z0)return true;
   }
  }
  return false;
 }
 const points=[],indices=[],weld=new Map(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 function add(x,y,z){
  const k=x+','+z;
  if(weld.has(k)){
   const index=weld.get(k);assert.equal(points[index*3+1],y,'Material seam heights differ');return index;
  }
  const i=points.length/3;weld.set(k,i);points.push(x,y,z);
  for(let j=0;j<3;j++){
   min[j]=Math.min(min[j],points[i*3+j]);max[j]=Math.max(max[j],points[i*3+j]);
  }
  return i;
 }
 let initial=0;
 for(const part of terrain.primitives){
  const xyz=data(part.attributes.POSITION),tri=data(part.indices);initial+=tri.length/3;
  for(let t=0;t<tri.length;t+=3){
   const a=tri[t]*3,b=tri[t+1]*3,c=tri[t+2]*3;
   const x=xyz[a],z=xyz[a+2],u=xyz[b],v=xyz[b+2],s=xyz[c],r=xyz[c+2];
   if(!inArea(Math.min(x,u,s),Math.min(z,v,r),Math.max(x,u,s),Math.max(z,v,r)))continue;
   assert((v-z)*(s-x)-(u-x)*(r-z)>0);
   indices.push(add(x,xyz[a+1],z),add(u,xyz[b+1],v),add(s,xyz[c+1],r));
  }
 }
 const pos=new Float32Array(points),short=weld.size<65536;
 const tri=short?new Uint16Array(indices):new Uint32Array(indices);
 const padding=Buffer.alloc((-tri.byteLength)&3);
 const name='Ground_Trail_Collision',count=weld.size;
 const output={asset:{version:'2.0',generator:'Huashan exact terrain subset',copyright:model.asset.copyright},
  scene:0,scenes:[{name:'沿线地形碰撞',nodes:[0]}],
  nodes:[{name,mesh:0,extras:{role:'collision',surface:'terrain',sourceMesh:terrain.name,
   units:'metres',minimumHalfWidth:width,siteHalfExtent:siteRadius,segmentIds:track.trails.map(t=>t.id),
   siteIds:sites.sites.map(s=>s.id),note:'Ground only. Use separate ramp colliders for the elevated stair surfaces.'}}],
  meshes:[{name,primitives:[{attributes:{POSITION:0},indices:1,material:0}]}],
  buffers:[{byteLength:pos.byteLength+tri.byteLength+padding.length}],
  bufferViews:[{buffer:0,byteLength:pos.byteLength,target:34962},
   {buffer:0,byteOffset:pos.byteLength,byteLength:tri.byteLength,target:34963}],
  accessors:[{bufferView:0,componentType:5126,type:'VEC3',count,min,max},
   {bufferView:1,componentType:short?5123:5125,type:'SCALAR',count:tri.length}],
  materials:[{name:'地形碰撞 · 开发预览',doubleSided:true,alphaMode:'BLEND',
   pbrMetallicRoughness:{baseColorFactor:[.08,.42,.90,.48],metallicFactor:0,roughnessFactor:1}}]};
 writeGLB('game/沿线地形碰撞.glb',output,[Buffer.from(pos.buffer),Buffer.from(tri.buffer),padding]);
 console.log('Ground collider:',count,'welded vertices,',tri.length/3,'of',initial,'terrain triangles');
};

