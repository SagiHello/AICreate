// Probe the generated meshes at three positions across every tread, including
// the approaches to the original stairs. The original sites are checked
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
 const paving=window.HuaPaving(T,scene,road,texture,earth.height);
 for(const e of road.edges){
  for(let i=1;i<e.points.length;i++){
   const a=e.points[i-1],b=e.points[i];
   for(const fraction of [.1,.5,.9]){
    const {x,y,z,s,rx,rz}=e.at(a.s+fraction*(b.s-a.s));
    for(const side of [-.35,0,.35]){
     const p={x:x+rx*side,y,z:z+rz*side,id:e.id,s,supported:e.original};
     const k=key(Math.floor(p.x),Math.floor(p.z));
     if(!tiles.has(k))tiles.set(k,[]);
     tiles.get(k).push(p);checks.push(p);
    }
   }
  }
 }
 function scan(mesh,id){
  const g=mesh.geometry,n=g.attributes.position.count,indices=g.index?.array;
  if(indices)assert(indices.every(i=>i<n));
  Object.values(g.attributes).forEach(v=>assert(v.array.every(Number.isFinite),mesh.name));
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
     if(y<.22&&y>-.25&&id===p.id)p.supported=true;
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
 window.HuaGorges(T,extras,road,texture,texture);
 const ground={fragmentShader:'',uniforms:{}};
 window.HuaCuttings(T,{scene:extras,mat:{ground},field:earth},road);
 extras.updateMatrixWorld(true);
 extras.traverse(obj=>{if(obj.isMesh)scan(obj,null)});
 for(const p of checks)if(!p.supported)throw Error('Missing tread on '+p.id+' at '+p.s+' m');
 console.log('Mesh clearance:',seen.size,'chunks and',checks.length,'probes passed');
})().catch(e=>{console.error(e.stack);process.exitCode=1});
