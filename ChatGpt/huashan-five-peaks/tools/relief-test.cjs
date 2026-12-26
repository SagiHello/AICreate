// Resource and registration checks for the 3.0 surface layers. Run after
// export. Uses PNG/JPEG metadata without expanding all the GLB images.
'use strict';
const fs=require('node:fs'),sharp=require('sharp'),assert=require('node:assert/strict');
(async()=>{
 const N=1537*1793;
 const paint=require('../game/roots.js').paint;
 const axis=Array.from({length:8},(_,i)=>i*2.4),ground=new Int16Array(64).fill(16120);
 const foot=new Uint8Array(128),root=3*8+3;
 ground[root+1]-=120;
 const stamp=paint(axis,axis,ground,foot);
 stamp(axis[3],1612,axis[3],7);
 assert.deepEqual([...foot.subarray(2*root,2*root+2)],[255,120]);
 assert(foot[2*(root-1)]>0);
 assert.equal(foot[2*(root+1)],0,'Shade crossed the cliff onto a lower step');
 stamp(axis[3],1612,axis[3],7,true);
 assert.equal(foot[2*root+1],255,'No low vegetation near the root');
 stamp(0,1612,0,4);
 assert.equal(foot[0],255);assert.equal(foot[14],0,'Root contact wrapped across tile boundary');
 assert.throws(()=>paint(axis,axis,ground,foot.subarray(2)));
 const layers=fs.readFileSync('data/weather.bin');
 assert.equal(layers.byteLength,N*4);
 const sum=[0,0,0,0],count=[0,0,0,0],between=[0,0,0];
 for(let i=0;i<N*4;i+=4){
  for(let k=0;k<4;k++){
   const q=layers[i+k];if(q)count[k]++;sum[k]+=q;
  }
  for(let k=0;k<3;k++)if(Math.abs(layers[i+k+1]-layers[i+(k+1)%3+1])>28)between[k]++;
 }
 for(let k=0;k<4;k++){
  assert(count[k]>N*.05&&count[k]<N*.86,'Runoff or canopy channel blank or saturated');
  assert(sum[k]>N*5&&sum[k]<N*193,'Invalid mean channel level');
 }
 assert(between.every(x=>x>N*.062),'Daylight profiles should have distinct occlusion');
 for(const [file,width,height] of [['runoff.jpg',2048,2048],['canopy.jpg',1536,1536],['daylight.jpg',4096,2048],
   ['cliff-detail.jpg',2048,2048],['cliff-arm.jpg',2048,2048],['bough.webp',1024,1024]]){
  const x=sharp('assets/'+file),m=await x.metadata();
  assert.equal(m.width,width,file);assert.equal(m.height,height,file);
  if(file==='bough.webp'){
   const alpha=await x.extractChannel('alpha').raw().toBuffer();
   for(let t=0;t<4;t++){
    let fill=0;
    for(let y=0;y<512;y++)for(let u=0;u<512;u++)
     fill+=alpha[(y+(t>>1)*512)*1024+u+(t&1)*512]>82;
    assert(fill>36000&&fill<180000,'Check bough alpha masks');
   }
  }
 }
 const bin=fs.readFileSync('华山五峰.glb'),end=20+bin.readUInt32LE(12);
 const doc=JSON.parse(bin.subarray(20,end)),main=doc.materials[0];
 assert.equal(doc.images[0].extras.rootingCount,72406);
 const image=async slot=>{
  const img=doc.images[doc.textures[slot.index].source],v=doc.bufferViews[img.bufferView];
  const offset=end+8+(v.byteOffset||0);
  const meta=await sharp(bin.subarray(offset,offset+v.byteLength)).metadata();
  return [meta.width,meta.height];
 };
 assert.deepEqual(await image(main.pbrMetallicRoughness.baseColorTexture),[8192,8192]);
 for(const slot of [main.normalTexture,main.occlusionTexture,main.pbrMetallicRoughness.metallicRoughnessTexture]){
  assert.equal(slot.texCoord,1);assert.deepEqual(await image(slot),[2048,2048]);
 }
 const mats=new Map(doc.materials.map(m=>[m.name,m]));
 assert.equal(mats.get('山腰松 · 侧枝').alphaMode,'MASK');
 assert.equal(mats.get('祈愿绸 · 风折').pbrMetallicRoughness.metallicFactor,0);
 assert(mats.get('铁索与同心锁').pbrMetallicRoughness.metallicFactor>0);
 assert.equal(mats.get('迎客松 · 水平针簇').alphaMode,'MASK');
 let lodCount=0;
 for(const node of doc.nodes.filter(t=>t.extras?.treeCount)){
  const mesh=doc.meshes[node.mesh];lodCount+=node.extras.treeCount;
  for(const p of mesh.primitives){
   const v=doc.accessors[p.attributes.POSITION];
   assert(v.count<65535&&doc.accessors[p.indices].componentType===5123);
   assert(p.attributes.NORMAL!==undefined);
  }
 }
 assert.equal(lodCount,3600);
 const shots=require('./shots.cjs');
 assert.equal(shots.length,31);assert.equal(shots.reduce((x,s)=>x+s[3]-10,10),90*24);
 const views=require('../game/framing.js');
 const ids=new Set(views.map(v=>v.id));
 assert.equal(views.length,8);assert.equal(ids.size,views.length);
 assert(ids.has('cuiyun')&&ids.has('jintian'));
 for(const v of views){
  if(v.frame)assert(v.frame.length===6&&v.frame.every(Number.isFinite));
  assert([0,1,2].includes(v.light));
 }
 console.log('Verified 8K terrain, normal and occlusion maps, 3 light profiles, bough masks,',lodCount,'batched crowns,',views.length,'presets and 2160 film frames.');
})().catch(e=>{console.error(e);process.exitCode=1});
