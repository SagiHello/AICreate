// Probe each tread at the centre, both shoulders, and near both walkable
// edges. Include the approaches to the original stairs. The sites are checked
// against their exported geometry separately by clearance.cjs --climb.
'use strict';
const assert=require('node:assert/strict'),T=require('three');
const fixture=require('./trail-fixture.cjs');
require('../game/paving.js');
require('../game/scenery.js');
require('../game/gorges.js');
require('../game/cuttings.js');
(async()=>{
 const {earth,road}=await fixture(),scene=new T.Scene(),tiles=new Map(),checks=[];
 const key=(x,z)=>x+z*32768,texture=window.huashanMasonry=new T.Texture();
 const grips=road.grips=require('../game/grip.js').create(),bind=grips.bind;
 const spans=new Map();
 grips.bind=(segment,...args)=>{
  if(segment.id==='huixin-qianchi'||segment.id==='qianchi-baichi')
   spans.set([segment.id,segment.side,segment.start].join('/'),segment);
  bind(segment,...args);
 };
 const paving=window.HuaPaving(T,scene,road,texture,earth.height);
 for(const e of road.edges){
  for(let i=1;i<e.points.length;i++){
   const a=e.points[i-1],b=e.points[i];
   for(const fraction of [.1,.5,.9]){
    const {x,y,z,s,w,rx,rz}=e.at(a.s+fraction*(b.s-a.s));
    const edge=w-road.inset-.003;
    for(const side of [-.35,0,.35,...[-1,1].flatMap(sign=>[.52,.81,1].map(f=>edge*sign*f))]){
     const p={x:x+rx*side,y,z:z+rz*side,id:e.id,s,supported:e.original};
     if(Math.abs(side)!==.35&&side!==0){
      // At a fork only the active surface owns the outside point. A
      // separating chain is an obstacle, not part of the passing lane.
      const q=road.ground(p.x,p.z);
      if(!q||q.edge!==e||q.lane===-1&&Math.abs(q.lateral+q.w-1.091)<.205)continue;
      p.y=q.y;
     }
     const k=key(Math.floor(p.x),Math.floor(p.z));
     if(!tiles.has(k))tiles.set(k,[]);
     tiles.get(k).push(p);checks.push(p);
    }
   }
  }
 }
 // A recess crosses the trim between two meshes. Check the whole throat
 // as well as the outer edge beside the furniture, regardless of owner.
 let bays=0;
 for(const e of road.edges)for(const b of e.bays)if(b.enter){
  bays++;
  for(const u of [-1.07,-.89,-.52,-.2,0,.2,.52,.89,1.07]){
   for(let v=b.kind==='rest'?.198:1.981;v<b.lip+1.1;v+=.036){
    const x=b.x+b.rz*u-b.side*b.rx*v,z=b.z-b.rx*u-b.side*b.rz*v;
    const q=road.ground(x,z);
    if(q?.bay!==b)continue;
    assert(earth.height(x,z)<q.y+.03,'Terrain through '+e.id+' platform '+b.s);
    const p={x,y:q.y,z,id:e.id,s:q.s,bay:true};
    const k=key(Math.floor(x),Math.floor(z));
    if(!tiles.has(k))tiles.set(k,[]);
    tiles.get(k).push(p);checks.push(p);
   }
  }
 }
 assert(bays>=25);
 function scan(mesh,id){
  const g=mesh.geometry,n=g.attributes.position.count,indices=g.index?.array;
  if(indices)assert(indices.every(i=>i<n));
  Object.values(g.attributes).forEach(v=>{
   assert.equal(v.count,n,mesh.name);
   assert(v.array.every(Number.isFinite),mesh.name);
  });
  const xyz=new T.BufferAttribute(new Float64Array(g.attributes.position.array),3).applyMatrix4(mesh.matrixWorld).array;
  for(let k=0;k<(indices?.length||n);k+=3){
   const a=(indices?indices[k]:k)*3,b=(indices?indices[k+1]:k+1)*3,c=(indices?indices[k+2]:k+2)*3;
   const x=xyz[a],z=xyz[a+2],u=xyz[b]-x,v=xyz[b+2]-z,t=xyz[c]-x,r=xyz[c+2]-z,D=u*r-v*t;
   if(Math.abs(D)<1e-8)continue;
   const xmin=Math.floor(Math.min(x,x+u,x+t)),xmax=Math.floor(Math.max(x,x+u,x+t));
   const zmin=Math.floor(Math.min(z,z+v,z+r)),zmax=Math.floor(Math.max(z,z+v,z+r));
   for(let i=xmin;i<=xmax;i++)for(let j=zmin;j<=zmax;j++){
    const probes=tiles.get(key(i,j));if(!probes)continue;
    for(const p of probes){
     const d=p.x-x,e=p.z-z,alpha=(d*r-e*t)/D,beta=(u*e-v*d)/D;
     if(alpha<-.00001||beta<-.00001||alpha+beta>1.00001)continue;
     const y=xyz[a+1]*(1-alpha-beta)+alpha*xyz[b+1]+beta*xyz[c+1]-p.y;
     if(y<.22&&y>-.25&&(id===p.id||p.bay))p.supported=true;
     if(y>.24&&y<2.35)throw Error(mesh.name+' in '+p.id+' at '+p.s+' m, height '+y);
    }
   }
  }
 }
 const seen=new Set();
 for(const e of road.edges){
  if(e.original)continue;
  for(const p of [...e.points.filter((_,i)=>i%145===0),e.points.at(-1)]){
   paving(p.x,p.z);
   for(const piece of paving.group.children){
    if(seen.has(piece.name)||!piece.visible||!piece.children.some(o=>o.castShadow))continue;
    seen.add(piece.name);piece.updateMatrixWorld(true);
    for(const mesh of piece.children)scan(mesh,piece.name.split(' · ')[0]);
   }
  }
 }
 assert.equal(seen.size,paving.stats().chunks);
 const extras=new T.Scene();
 window.HuaTrailScenery(T,extras,road.stops);
 window.HuaGorges(T,extras,road,texture,texture,earth.height);
 const ground={fragmentShader:'',uniforms:{}};
 window.HuaCuttings(T,{scene:extras,mat:{ground},field:earth},road);
 extras.updateMatrixWorld(true);
 extras.traverse(obj=>{if(obj.isMesh)scan(obj,null)});
 // Cast across the actual spans, including their low point. Shafts
 // project 48 cm beyond the original path edge. The shaft must go
 // into the rock, and a hand must still fit behind the free strand.
 const rock=extras.children.filter(o=>o.geometry?.attributes.weather),ray=new T.Raycaster();
 const anchors=new Set();
 for(const seg of spans.values()){
  const e=road.edges.find(e=>e.id===seg.id);
  for(const t of [0,.5,1]){
   const s=t===0?seg.start:t===1?seg.end:(seg.start+seg.end)*.5;
   const p=e.at(s),centre=grips.point({seg,t});
   const origin=new T.Vector3(p.x,centre.y,p.z),across=centre.sub(origin);
   const hand=across.length();
   ray.set(origin,across.normalize());ray.far=p.w+.47;
   const hit=ray.intersectObjects(rock,false)[0];
   const id=seg.id+' side '+seg.side+' at '+s.toFixed(3)+' m';
   if(t!==.5&&(seg.id==='huixin-qianchi'||seg.side>0&&s<48.6)){
    assert(hit,'Unseated chain eye on '+id);anchors.add(id);
   }
   if(hit)assert(hit.distance-hand>=.14,'Handhold obstructed on '+id);
  }
 }
 assert(spans.size>140&&anchors.size>100);
 console.log('Checked',spans.size,'hand chains and',anchors.size,'wall anchors.');
 for(const p of checks)if(!p.supported)throw Error('Missing tread on '+p.id+' at '+p.s+' m');
 console.log('Mesh clearance:',seen.size,'chunks,',bays,'accessible recesses and',checks.length,'probes passed');
})().catch(e=>{console.error(e.stack);process.exitCode=1});
