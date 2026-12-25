// Local, disjoint stair approaches. Coordinates match the exported GLB.
// The surroundings are visual only. Callers handle junctions.
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.HuashanApproach=api;
})(typeof window==='undefined'?globalThis:window,()=>{
 'use strict';
 function create(guide){
  const p=guide.centres,n=p.length,s=[0],plan=[0];
  const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
  if(n<2)throw new Error('Empty stair guide');
  for(let i=1;i<n;i++){
   const [x,y,z]=p[i].map((v,j)=>v-p[i-1][j]);
   const d=Math.hypot(x,z);
   if(!(d>.001&&Number.isFinite(y)))throw new Error('Invalid stair guide interval');
   plan.push(plan[i-1]+d);s.push(s[i-1]+Math.hypot(d,y));
  }
  function locate(a,m){
   let i=0,k=n-1;
   while(k-i>1){let j=(i+k)>>1;if(a[j]<=m)i=j;else k=j}
   return i;
  }
  function point(a,m){
   const i=locate(a,m),t=clamp((m-a[i])/(a[i+1]-a[i]),0,1);
   return p[i].map((v,j)=>v+(p[i+1][j]-v)*t);
  }
  // Estimate the tangent across a metric window. Short treads near a bend
  // would otherwise produce folded quads on the inside of a turn.
  function sample(metres){
   if(!Number.isFinite(metres))throw new TypeError('Expected metres along the guide');
   const m=clamp(metres,0,s[n-1]),i=locate(s,m),u=(m-s[i])/(s[i+1]-s[i]);
   const flat=plan[i]+u*(plan[i+1]-plan[i]);
   const a=point(plan,flat-.91),b=point(plan,flat+.91);
   const dx=b[0]-a[0],dz=b[2]-a[2],d=Math.hypot(dx,dz);
   return {site:guide.site,metres:m,step:i+u,position:point(s,m),horizontal:flat,
    forward:[dx/d,0,dz/d],right:[-dz/d,0,dx/d],grade:(b[1]-a[1])/d,
    start:m===0,finish:m===s[n-1]};
  }
  function atStep(step){
   if(!Number.isFinite(step))throw new TypeError('Expected a tread index');
   const t=clamp(step,0,n-1),k=Math.min(n-2,Math.floor(t));
   return sample(s[k]+(s[k+1]-s[k])*(t-k));
  }
  return {site:guide.site,steps:n-1,width:guide.width,collisionWidth:.90,
   length:s[n-1],horizontal:plan[n-1],sample,atStep};
 }
 // Build the same centreline from local stair geometry on the web and in GLB.
 function place(site,origin,yaw,guide){
  const c=Math.cos(yaw),s=Math.sin(yaw),{localCentres,width}=guide;
  const centres=localCentres.map(([x,y,z])=>
   [origin.x+c*x+s*z,origin.y+y,origin.z-s*x+c*z].map(v=>Math.round(v*1e5)/1e5));
  return {site,width,centres};
 }
 // Start at the foot of a stair for a tour towards the landmark. The chess
 // pavilion tour goes down to a saddle before ascending the isolated rock.
 // Save station numbers relative to the tour; keep raw step numbers available.
 const tours={
  northRidge:{name:'北峰南脊',reverse:false,view:1},
  east:{name:'朝阳台',reverse:true,view:3},
  chessRock:{name:'下棋亭',reverse:true,view:4},
  west:{name:'斧劈石',reverse:true,view:10},
  blade:{name:'屈岭',reverse:true,view:11},
  eastRidge:{name:'东峰山门',reverse:true,view:17},
  middle:{name:'玉女祠',reverse:true,view:6},
  southPass:{name:'南天门',reverse:false,view:20}
 };
 function tour(guide){
  const spec=tours[guide.site];
  if(!spec)throw new Error('Unrecognised local walk');
  const path=create(guide),n=path.steps,sign=spec.reverse?-1:1;
  function at(step){
   if(!Number.isFinite(step))throw new TypeError('Expected step number');
   const k=Math.max(0,Math.min(n,step)),src=sign>0?k:n-k;
   const s=path.atStep(src);
   const a=path.sample(s.metres-.94*sign).position,b=path.sample(s.metres+2.42*sign).position;
   const dx=b[0]-a[0],dz=b[2]-a[2];
   return {site:path.site,step:k,sourceStep:src,position:s.position,
     metres:sign>0?s.metres:path.length-s.metres,grade:(b[1]-a[1])/Math.hypot(dx,dz),
     yaw:Math.atan2(dx,dz),finished:k===n};
  }
  let state=at(0);
  function seek(step){return state=at(step)}
  function restore(record){
   if(record?.site!==path.site||record?.kind!=='approach-v1')throw new Error('Wrong walk record');
   return seek(record.step);
  }
  return {name:spec.name,site:path.site,length:path.length,steps:n,path,at,seek,
   get current(){return state},move:delta=>seek(state.step+delta),
   save:()=>({kind:'approach-v1',site:path.site,step:state.step}),restore};
 }
 return {create,place,tours,tour};
});
