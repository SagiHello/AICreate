// Cross-check landmark meshes and cameras in the exported GLB, and intersect
// each local tread centre with the true triangles of its exported site.
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const lib=require('../game/sites.js'),catalog=require('../game/landmarks.json');
const refs=require('../data/references.json'),links=require('../data/photo-links.json');
const bin=fs.readFileSync('华山五峰.glb'),end=20+bin.readUInt32LE(12);
const doc=JSON.parse(bin.subarray(20,end)),base=end+8;
const nodes=doc.nodes.filter(n=>n.extras?.siteId),materials=doc.materials;
assert.equal(nodes.length,21);assert.equal(catalog.sites.length,21);
assert.equal(doc.cameras.length,36);assert.equal(catalog.views.length,27);
assert.equal(catalog.approaches.length,8);
assert.deepEqual(Object.fromEntries(catalog.approaches.map(x=>[x.site,x.centres.length])),
 {middle:109,east:80,west:70,blade:566,chessRock:362,northRidge:396,eastRidge:334,southPass:164});
for(const item of links.filter(v=>Number.isFinite(v.step))){
 const a=catalog.approaches.find(s=>s.site===item.view.slice(5));
 assert(a&&item.step>=0&&item.step<a.centres.length,item.name+' step out of range');
}
const labels=new Map(refs.map(r=>[r.id,r]));
assert.equal(refs.length,146);assert.equal(new Set(refs.map(r=>r.sha256)).size,145);
assert.equal(labels.get('02-16').sha256,labels.get('05-13').sha256);
assert.equal(links.length,42);
assert.equal(new Set(links.flatMap(v=>v.images)).size,91);
assert.equal(new Set(links.map(v=>v.view)).size,42);
const primary=new Map();
for(const link of links)for(const id of link.primary||[]){
 assert(!primary.has(id)&&link.images.includes(id));primary.set(id,link.view);
}
assert.equal(primary.get('06-33'),26);
assert.deepEqual(links.find(v=>v.view===25).images,['03-05']);
assert(doc.materials.some(m=>m.name?.includes('迎客松 · 水平针簇')&&m.alphaMode==='MASK'));
assert.equal(primary.get('05-14'),21);
assert.equal(primary.get('03-15'),21);
const close=(p,q,eps=.0002)=>assert(Math.abs(p-q)<eps,'Mismatched position '+p+' vs '+q);
const equal3=(a,b)=>{for(let j=0;j<3;j++)close(a[j],b[j])};
const data=i=>{
 const a=doc.accessors[i],v=doc.bufferViews[a.bufferView];
 const C=({5126:Float32Array,5123:Uint16Array,5125:Uint32Array,5121:Uint8Array})[a.componentType];
 assert(C&&!v.byteStride);
 return new C(bin.buffer,bin.byteOffset+base+v.byteOffset+(a.byteOffset||0),a.count*({SCALAR:1,VEC2:2,VEC3:3,VEC4:4})[a.type]);
};
// Each painted glyph must land on one surface only. A rear cap which
// reuses the front chart would display a second, reversed inscription.
const calligraphy={
 '华山论剑':Array.from({length:4},(_,i)=>[.532,.232+.178*i]),
 '斧劈石 · 刻字':Array.from({length:3},(_,i)=>[.626-.145*i,.431+.096*i]),
 '摩崖题刻 · 人間天上与華頂青松':[[.399,.316,.079],[.661,.19,.057]].flatMap(([s,t,r])=>Array.from({length:4},(_,i)=>[s-r*.816*i,t-.003*i]))
};
let glyphs=0;
function ink(primitive){
 const name=materials[primitive.material].name,points=calligraphy[name];
 if(!points)return;
 const tri=data(primitive.indices),uv=data(primitive.attributes.TEXCOORD_0);
 for(const [x,y] of points){
  let hits=0;
  for(let i=0;i<tri.length;i+=3){
   const a=tri[i]*2,b=tri[i+1]*2,c=tri[i+2]*2;
   const u=uv[b]-uv[a],v=uv[b+1]-uv[a+1],s=uv[c]-uv[a],t=uv[c+1]-uv[a+1];
   const determinant=u*t-v*s;if(Math.abs(determinant)<1e-14)continue;
   const m=((x-uv[a])*t-(y-uv[a+1])*s)/determinant,n=(u*(y-uv[a+1])-v*(x-uv[a]))/determinant;
   if(m>=0&&n>=0&&m+n<=1)hits++;
  }
  assert.equal(hits,1,name+' glyph at '+x+', '+y+' covers '+hits+' faces');
  glyphs++;
 }
}
for(const loc of catalog.sites){
 const n=nodes.find(q=>q.extras.siteId===loc.id);
 equal3(n.translation,[loc.x,loc.y,loc.z]);
 assert.deepEqual(n.extras.photoRefs,loc.refs);
 for(const id of loc.refs)assert(labels.has(id)&&!'除疑重'.includes(labels.get(id).status));
 const mesh=doc.meshes[n.mesh];
 for(const p of mesh.primitives)ink(p);
 assert(mesh.primitives.every(p=>materials[p.material]&&p.attributes.NORMAL!=null));
 if(loc.id==='southGate'){
  assert(mesh.primitives.some(p=>materials[p.material].name==='南天門'));
  assert.equal(n.extras.positionQuality,'mapped-centre');
 }
 if(loc.id==='jinsuoGate')assert.equal(mesh.primitives.filter(p=>materials[p.material].name==='金鎖關').length,2);
 if(loc.id==='chess'){
  assert(mesh.primitives.some(p=>doc.accessors[p.indices].count>20000));
  const top=Math.max(...mesh.primitives.map(p=>doc.accessors[p.attributes.POSITION].max[1]));
  close(top-.63,4.5);
 }
}
assert.equal(glyphs,19);
console.log(glyphs,'carved-stone characters mapped only to the intended face.');
for(const [i,view] of catalog.views.entries()){
 const n=doc.nodes.find(o=>o.camera===view.glbCamera);
 assert.equal(view.site,lib.views[i].site);assert.equal(n.name,view.name);
 equal3(n.translation,view.eye);
 const [x,y,z,w]=n.rotation;
 const d=[-2*(x*z+w*y),-2*(y*z-w*x),2*(x*x+y*y)-1];
 const v=view.target.map((t,k)=>t-view.eye[k]);
 equal3(d,v.map(q=>q/Math.hypot(...v)));
}
let total=0,maxRise=0,maxVerticalError=0;
for(const approach of catalog.approaches){
 const n=nodes.find(q=>q.extras.siteId===approach.site),prims=doc.meshes[n.mesh].primitives;
 const local=n.extras.treadGuide.localCentres;
 assert.equal(approach.centres.length,local.length);
 const rotation=2*Math.atan2(n.rotation[1],n.rotation[3]),s=Math.sin(rotation),c=Math.cos(rotation);
 const chunks=prims.map(p=>[data(p.attributes.POSITION),data(p.indices)]);
 for(const [j,[x,y,z]] of local.entries()){
  equal3(approach.centres[j],[n.translation[0]+c*x+s*z,n.translation[1]+y,n.translation[2]-s*x+c*z]);
  if(j)maxRise=Math.max(maxRise,Math.abs(y-local[j-1][1]));
  let error=Infinity;
  for(const [xyz,tri] of chunks){
   for(let i=0;i<tri.length;i+=3){
    const a=tri[i]*3;
    if(Math.abs(xyz[a+1]-y)>.002||Math.abs(xyz[a]-x)>2.4||Math.abs(xyz[a+2]-z)>2.4)continue;
    const b=tri[i+1]*3,d=tri[i+2]*3,dx=x-xyz[a],dz=z-xyz[a+2];
    const ux=xyz[b]-xyz[a],uz=xyz[b+2]-xyz[a+2],vx=xyz[d]-xyz[a],vz=xyz[d+2]-xyz[a+2],det=ux*vz-uz*vx;
    if(Math.abs(det)<1e-8)continue;
    const u=(dx*vz-dz*vx)/det,v=(dz*ux-dx*uz)/det;
    if(u<-.00001||v<-.00001||u+v>1.00001)continue;
    error=Math.min(error,Math.abs(y-(xyz[a+1]*(1-u-v)+xyz[b+1]*u+xyz[d+1]*v)));
    if(error<.00005)break;
   }
   if(error<.00005)break;
  }
  assert(error<.0005,'No tread at '+approach.site+' '+j);
  maxVerticalError=Math.max(error,maxVerticalError);total++;
 }
}
assert(maxRise<.201&&total>1900);
console.log('Verified',nodes.length,'sites,',doc.cameras.length,'cameras,',total,'additional tread centres, largest adjoining riser',maxRise.toFixed(3),'m, worst height mismatch',maxVerticalError.toFixed(6),'m.');

const approachAPI=require('../game/approach.js');
const rb=fs.readFileSync('game/地标石阶碰撞.glb'),stop=20+rb.readUInt32LE(12);
const ramps=JSON.parse(rb.subarray(20,stop)),start=stop+8;
assert.equal(ramps.nodes.length,catalog.approaches.length);
const raw=i=>{
 const a=ramps.accessors[i],b=ramps.bufferViews[a.bufferView];
 const C=a.componentType===5126?Float32Array:Uint16Array;
 return new C(rb.buffer,rb.byteOffset+start+(b.byteOffset||0),a.count*(a.type==='VEC3'?3:1));
};
let metres=0,numRamps=0;
for(const guide of catalog.approaches){
 const route=approachAPI.create(guide);
 const node=ramps.nodes.find(n=>n.extras.siteId===guide.site);
 assert(node&&node.extras.role==='collision'&&node.extras.stations===guide.centres.length);
 const prism=ramps.meshes[node.mesh].primitives[0],xyz=raw(prism.attributes.POSITION),tri=raw(prism.indices);
 assert.equal(tri.length,route.steps*6);assert.equal(xyz.length,guide.centres.length*6);
 assert(route.atStep(-1).start&&route.atStep(route.steps+1).finish);
 assert.throws(()=>route.sample(NaN),TypeError);
 for(let i=0;i<guide.centres.length;i++){
  const c=route.atStep(i),r=route.sample(c.metres);
  equal3(c.position,guide.centres[i]);close(r.step,i);
  const width=Math.hypot(...[0,1,2].map(j=>xyz[i*6+j+3]-xyz[i*6+j]));
  close(width,route.collisionWidth);
  equal3(c.position,[0,1,2].map(j=>(xyz[i*6+j]+xyz[i*6+j+3])*.5));
  if(i)assert(c.metres>route.atStep(i-1).metres);
 }
 for(let i=0;i<tri.length;i+=3){
  const a=tri[i]*3,b=tri[i+1]*3,c=tri[i+2]*3;
  assert((xyz[b+2]-xyz[a+2])*(xyz[c]-xyz[a])>(xyz[b]-xyz[a])*(xyz[c+2]-xyz[a+2]));
 }
 metres+=route.length;numRamps++;
}
console.log('Verified',numRamps,'disjoint collision ramps and arc-length controls,',metres.toFixed(2),'m combined');
