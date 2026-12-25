/* Lightweight distance-based course. No Three.js or DOM dependency.
 * Construct from the GLB node extras, track.json or the in-memory terrain path.
 * Coordinate order in metres: east, elevation, south.
 */
(function(root){
 'use strict';
 const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
 const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
 const wrap=(v,n)=>((v%n)+n)%n;
 function finite(value){
  if(!Number.isFinite(value))throw new TypeError('Expected a finite distance');
  return value;
 }
 // Index of the last entry <= target, clamped to a valid lower interval.
 function lower(array,target){
  let a=0,b=array.length-1;
  while(b-a>1){
   const i=(a+b)>>1;
   if(array[i]>target)b=i;else a=i;
  }
  return a;
 }
 function create(data){
  if(!data.trails?.length)throw new TypeError('Expected an ordered set of trails');
  const flat=[0],arc=[0],points=[],legs=[],ids=new Map(),edges=[];
  let length=0,modelLength=0,prev;
  for(const s of data.trails){
   if(ids.has(s.id)||!s.id||!s.from||!s.to||!Array.isArray(s.positions)||s.positions.length<2)
    throw new Error('Invalid segment '+s.id);
   if(legs.length&&legs[legs.length-1].to!==s.from)throw new Error('Broken node link '+s.from);
   const leg={id:s.id,from:s.from,to:s.to,start:length,modelStart:modelLength,first:Math.max(points.length-1,0)};
   const approx=s.approximateSamples||[];
   for(let j=0;j<s.positions.length;j++){
    const p=s.positions[j];
    if(!Array.isArray(p)||p.length!==3||!p.every(Number.isFinite))throw new Error('Invalid position '+s.id+' '+j);
    if(prev){
     const x=p[0]-prev[0],z=p[2]-prev[2],y=p[1]-prev[1];
     const d=Math.hypot(x,z);
     if(!j){
      if(Math.hypot(x,y,z)>.01)throw new Error('Discontinuous segment '+s.id);
      continue;
     }
     if(d<1e-6){
      if(Math.abs(y)>.01)throw new Error('Vertical segment needs a separate traversal '+s.id);
      continue;
     }
     length+=d;modelLength+=Math.hypot(d,y);
     flat.push(length);arc.push(modelLength);
     edges.push({grade:y/d,leg:legs.length,sketched:approx.some(([start,end])=>j>start&&j<=end)});
    }
    prev=p;points.push(p);
   }
   if(length===leg.start)throw new Error('Empty segment '+s.id);
   leg.end=length;leg.modelEnd=modelLength;leg.last=points.length-1;
   ids.set(s.id,legs.length);legs.push(leg);
  }
  const ends=legs.map(l=>l.start).concat(length);
  const gates=legs.map(l=>({id:l.from,metres:l.start})).concat({id:legs[legs.length-1].to,metres:length});
  function interpolate(m,from,to){
   m=clamp(finite(m),0,from[from.length-1]);
   const i=lower(from,m),t=(m-from[i])/(from[i+1]-from[i]);
   return to[i]+t*(to[i+1]-to[i]);
  }
  const toModel=m=>interpolate(m,flat,arc),toHorizontal=m=>interpolate(m,arc,flat);
  function point(m){
   m=clamp(finite(m),0,length);
   const i=lower(flat,m);
   return lerp(points[i],points[i+1],(m-flat[i])/(flat[i+1]-flat[i]));
  }
  function sample(m){
   m=clamp(finite(m),0,length);
   const i=lower(flat,m),segmentIndex=lower(ends,m),leg=legs[segmentIndex];
   const start=point(m-4),end=point(m+4);
   let dx=end[0]-start[0],dz=end[2]-start[2];
   if(Math.hypot(dx,dz)<.1){
    dx=points[i+1][0]-points[i][0];dz=points[i+1][2]-points[i][2];
   }
   const norm=Math.hypot(dx,dz),modelMetres=toModel(m);
   return {metres:m,modelMetres,position:point(m),segmentId:leg.id,segmentIndex,from:leg.from,to:leg.to,
    fraction:(m-leg.start)/(leg.end-leg.start),forward:[dx/norm,0,dz/norm],
    bearing:wrap(Math.atan2(dx,-dz)*180/Math.PI,360),
    grade:edges[i].grade,sketched:edges[i].sketched,finished:m===length};
  }
  // Progress is stable on an out-and-back and on both visits to Jinsuo Pass.
  // Normalized per-leg progress can be restored after changing the sample spacing.
  function trip(saved){
   let m=0;
   function restore(s){
    if(s.version!==1||!ids.has(s.segmentId))throw new Error('Unknown course save');
    const leg=legs[ids.get(s.segmentId)];
    m=leg.start+clamp(finite(s.fraction),0,1)*(leg.end-leg.start);
    return sample(m);
   }
   if(saved)restore(saved);
   return {
    get current(){return sample(m)},
    seek(value){m=clamp(finite(value),0,length);return sample(m)},
    save(){const {segmentId,fraction}=sample(m);return {version:1,segmentId,fraction}},
    restore,
    // Move by 3D model metres, allowing reverse travel and multiple checkpoints per tick.
    move(signedMetres){
     const old=m;
     m=toHorizontal(toModel(m)+finite(signedMetres));
     const passed=old<=m?gates.filter(e=>e.metres>old&&e.metres<=m):
      gates.filter(e=>e.metres>=m&&e.metres<old).reverse();
     return {state:sample(m),passed};
    }
   };
  }
  return {length,modelLength,legs,gates,point,sample,toModel,toHorizontal,trip};
 }
 if(typeof module!=='undefined'&&module.exports)module.exports={create};
 else root.HuashanCourse={create};
})(globalThis);
