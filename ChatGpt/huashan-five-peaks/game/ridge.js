// A playable, one-dimensional route section with a continuous collision ramp.
// Stair count and grades are level-design parameters, not a site measurement.
(function(root){
 'use strict';
 const project=([lon,lat])=>[(lon-110.08)*91860,(34.4815-lat)*110940];
 const len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const lerp=(a,b,f)=>a+(b-a)*f;
 const clamp=(n,m)=>Math.max(0,Math.min(m,n));
 function profile(routes){
  const segmentId='canglong-jinsuo',leg=routes.trails.find(t=>t.id===segmentId);
  const control=leg.coordinates.slice(1,8).map(project);
  const lead=len(project(leg.coordinates[0]),control[0]);
  const distances=[0],count=530;
  let length=0;
  for(let i=1;i<control.length;i++){
   length+=len(control[i-1],control[i]);distances.push(length);
  }
  function line(m){
   let i=1;
   while(i<distances.length-1&&distances[i]<m)i++;
   const t=(m-distances[i-1])/(distances[i]-distances[i-1]);
   return control[i].map((p,j)=>lerp(control[i-1][j],p,t));
  }
  // Soften the joins of the simplified map polyline, leaving both ends fixed.
  function curve(m){
   let x=0,z=0;
   for(let i=-6;i<=6;i++){
    const [u,v]=line(m+i*.65);
    const w=(7-Math.abs(i))/49;
    x+=u*w;z+=v*w;
   }
   return [x,z];
  }
  const ramp=[];
  for(let i=0;i<=count;i++){
   const k=i/count,d=length*k,[x,z]=curve(d);
   const y=1686.4+122.1*k+1.4*Math.sin(k*2*Math.PI)-.47*Math.sin(k*6*Math.PI);
   ramp.push([x,y,z].map(n=>Math.round(n*1e5)/1e5));
  }
  return {version:1,segmentId,firstVertex:1,lastVertex:7,steps:count,lead,length,
   halfWidth:.83,railOffset:.71,collisionHalfWidth:.6,ramp};
 }
 function create(data){
  const {ramp,steps,length,lead}=data,dist=[0];
  if(data.version!==1||ramp.length!==steps+1)throw Error('Invalid ridge profile');
  for(let i=1;i<=steps;i++){
   const [x,y,z]=ramp[i].map((p,j)=>p-ramp[i-1][j]);
   dist.push(dist[i-1]+Math.hypot(x,y,z));
  }
  function sample(step){
   if(!Number.isFinite(step))throw RangeError('Invalid step');
   step=clamp(step,steps);
   const i=Math.min(steps-1,Math.floor(step)),t=step-i;
   const a=ramp[i],b=ramp[i+1],position=a.map((n,j)=>lerp(n,b[j],t));
   const u=Math.max(i-1,0),v=Math.min(i+2,steps);
   const dx=ramp[v][0]-ramp[u][0],dz=ramp[v][2]-ramp[u][2],h=Math.hypot(dx,dz);
   return {step,position,forward:[dx/h,0,dz/h],right:[-dz/h,0,dx/h],
    yaw:Math.atan2(dx,dz),grade:(ramp[v][1]-ramp[u][1])/h,
    metres:lerp(dist[i],dist[i+1],t),legMetres:lead+step/steps*length,finished:step===steps};
  }
  function walker(snapshot){
   let step=0;
   function seek(n){step=sample(n).step;return sample(step)}
   function restore(s){
    if(s.version!==1||s.segmentId!==data.segmentId||s.kind!=='stairs')throw Error('Invalid walk save');
    return seek(s.step);
   }
   if(snapshot)restore(snapshot);
   return {seek,restore,
    get current(){return sample(step)},
    move(stepsToMove){return seek(step+stepsToMove)},
    save(){return {version:1,kind:'stairs',segmentId:data.segmentId,step}}};
  }
  return {data,sample,walker,length:dist.at(-1),steps};
 }
 const api={profile,create};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else root.HuashanRidge=api;
})(globalThis);
