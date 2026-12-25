// Interpolate every crossing of a rectilinear triangular terrain. The diagonal
// of each cell connects (i+1,j) to (i,j+1). The X/Z grids may be nonuniform.
// A centreline made only from evenly spaced samples can cut through a ridge.
(function(root){
 'use strict';
 function lower(axis,q) {
  let a=0,b=axis.length-1;
  if(q<axis[a]||q>axis[b])throw RangeError('Route outside terrain');
  while(b-a>1){
   const m=(a+b)>>1;
   if(axis[m]<=q)a=m;else b=m;
  }
  return a;
 }
 function trace(X,Z,project,position,maxSpacing) {
  if(!(maxSpacing>0))throw RangeError('Invalid sample spacing');
  function crossings(a,b) {
   const [x,z]=a,dx=b[0]-x,dz=b[1]-z,d=Math.hypot(dx,dz);
   if(d<1e-6)return [1];
   const cuts=[0,1];
   const cross=(axis,p,q)=>{
    const l=lower(axis,Math.min(p,q)),r=lower(axis,Math.max(p,q));
    for(let i=l+1;i<=r;i++){
     const t=(axis[i]-p)/(q-p);
     if(t>0&&t<1)cuts.push(t);
    }
   };
   cross(X,x,b[0]);cross(Z,z,b[1]);
   cuts.sort((a,b)=>a-b);
   const inner=[];
   for(let i=1;i<cuts.length;i++){
    const t0=cuts[i-1],t1=cuts[i],mid=(t0+t1)/2;
    if(t1<=t0)continue;
    const c=lower(X,x+dx*mid),r=lower(Z,z+dz*mid);
    const sx=X[c+1]-X[c],sz=Z[r+1]-Z[r];
    const slope=dx/sx+dz/sz;
    if(Math.abs(slope)>1e-12){
     const t=(1-(x-X[c])/sx-(z-Z[r])/sz)/slope;
     if(t>t0&&t<t1)inner.push(t);
    }
    inner.push(t1);
   }
   const result=[];
   let last=0;
   // Cull duplicate intersections at a corner within sub-millimetre precision.
   for(const t of inner){
    if(t!==1 && (Math.min(t-last,1-t)*d<.00075))continue;
    const count=Math.ceil((t-last)*d/maxSpacing);
    for(let j=1;j<count;j++)result.push(last+(t-last)*j/count);
    result.push(t);last=t;
   }
   return result;
  }
  return function sampleLeg(leg) {
   const positions=[],approximateSamples=[];
   let a;
   for(const [i,pair] of leg.coordinates.entries()){
    const b=project(...pair);
    if(!a)positions.push(position(...b));
    else {
     const start=positions.length-1;
     for(const t of crossings(a,b)){
      const [x,z]=t===1?b:[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])];
      positions.push(position(x,z));
     }
     if(leg.approximateEdges?.includes(i-1))approximateSamples.push([start,positions.length-1]);
    }
    a=b;
   }
   return {...leg,positions,approximateSamples};
  };
 }
 // Query the horizontal distance to a route segment when placing scenery.
 // The same protected corridor is used in the GLB and the browser forest.
 function corridor(trails,project,radius=2.7){
  if(!(radius>0&&Number.isFinite(radius)))throw RangeError('Invalid corridor radius');
  const cells=new Map(),cell=x=>Math.floor(x/32),key=(i,j)=>i+j*65536;
  for(const trail of trails){
   let a;
   for(const pair of trail.coordinates){
    const b=project(...pair);
    if(a){
     const [x,z]=a,dx=b[0]-x,dz=b[1]-z,len=dx*dx+dz*dz;
     const edge={x,z,dx,dz,inv:len?1/len:0};
     const l=cell(Math.min(x,b[0])-radius),r=cell(Math.max(x,b[0])+radius);
     const t=cell(Math.min(z,b[1])-radius),d=cell(Math.max(z,b[1])+radius);
     for(let i=l;i<=r;i++)for(let j=t;j<=d;j++){
      const id=key(i,j);
      if(!cells.has(id))cells.set(id,[]);
      cells.get(id).push(edge);
     }
    }
    a=b;
   }
  }
  return function isInside(x,z,clearance=radius){
   if(clearance>radius)throw new RangeError('Outside the indexed clearance');
   const list=cells.get(key(cell(x),cell(z)));
   if(!list)return false;
   for(const e of list){
    const u=x-e.x,v=z-e.z,f=Math.max(0,Math.min(1,(u*e.dx+v*e.dz)*e.inv));
    if((u-f*e.dx)**2+(v-f*e.dz)**2<=clearance*clearance)return true;
   }
   return false;
  };
 }
 // Tree crowns extend well beyond their roots. The largest of the eight
 // generated meshes reaches 0.721 × its horizontal scale from the trunk.
 function stairClearance(guides){
  const paths=guides.map(g=>({coordinates:g.centres}));
  const inside=corridor(paths,(x,y,z)=>[x,z],32);
  return (x,z,scale)=>inside(x,z,.81+.73*scale);
 }
 if(typeof module!=='undefined'&&module.exports)module.exports={trace,corridor,stairClearance};
 else root.HuashanSurface={trace,corridor,stairClearance};
})(globalThis);
