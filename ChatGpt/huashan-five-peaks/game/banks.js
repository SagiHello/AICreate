// Locally grade the climb scene's own height field *before* building its
// normals, LODs, pine roots and road cuttings. Summit models and the other
// viewers retain the source DEM. X and Z are not a regularly spaced grid.
(function(root,make){
 if(typeof module==='object'&&module.exports)module.exports=make;
 else root.fitHuashanBanks=make;
})(globalThis,function fitHuashanBanks(field,road,places){
 'use strict';
 const {X,Z,Y,height}=field,{abs,min,max,sqrt,round}=Math,W=X.length;
 const smooth=x=>(x=max(0,min(1,x)),x*x*(3-2*x));
 const below=(arr,value)=>{
  let l=0,h=arr.length-1;
  while(h-l>1){const m=(l+h)>>1;if(arr[m]>value)h=m;else l=m}
  return l;
 };
 const bridges={
  'wuli-shaluo':[[189,205,4.6]],
  'maonv-qingke':[[42,54,4.8],[163,182,7.8],[349,368,6.2],[610,632,6.5]]
 };
 const samples=[],pins=[];
 for(const e of road.edges){
  if(e.original){
   for(let s=0;s<e.length+1;s++)pins.push({...e.at(s),r:4.1});
   continue;
  }
  const shaped=e.points[0].floor||e.id==='court-eastGate';
  // Include both sides of a junction. A legacy spur converges back to
  // its existing surface once clear of the common landing.
  for(let s=0;s<e.length+1.2;s+=1.2){
   const p=e.at(s),natural=height(p.x,p.z);
   let bed=p.y-.28;
   if(!shaped&&e.id==='court-chessBase'&&p.s<23)bed+=smooth((p.s-20)/3)*(natural-bed);
   else if(!shaped){
    if(e.id!=='tower-fork'||p.s<e.length-48)bed=natural;
    else bed=natural+(bed-natural)*smooth((p.s-e.length+48)/24);
   }
   for(const [a,b,d] of bridges[e.id]||[]){
    const f=min(p.s-a,b-p.s);
    bed-=d*smooth((f+3.5)/((b-a)*.39+3.5));
   }
   samples.push({x:p.x,z:p.z,dy:bed-natural,bed,solve:shaped||bed!==natural});
  }
  // Under the ridge gate the hill falls sharply away to the right. Fit
  // the two masonry wings as well as the tread so turf cannot emerge
  // through the red doorway. Keep the exposed spine beyond it pinned.
  if(e.id==='canglong-cfoot'){
   for(let s=12;s<=23;s+=.72){
    const p=e.at(s),bed=p.y-.44;
    for(const v of [-3.7,-2.4,-1.34,1.34,2.4,3.7]){
     const x=p.x+v*p.rx,z=p.z+v*p.rz;
     samples.push({x,z,dy:bed-height(x,z),bed,solve:true});
    }
   }
  }
  // Grade the footprint and approach as one landing. Otherwise the old
  // hillside can protrude through the back half of a newly placed shelter.
  for(const bay of e.bays)if(bay.kind!=='bin'){
   const {rx,rz,side,half,depth}=bay;
   for(let u=-half-.72;u<=half+1;u+=1.25)for(let v=-depth;v<=depth+1;v+=1.25){
    const x=bay.x+u*rz+v*rx*side,z=bay.z-u*rx+v*rz*side;
    const q=road.ground(x,z,1.1);
    if(q)continue;
    const bed=bay.y-.32;
    samples.push({x,z,dy:bed-height(x,z),bed,solve:true});
   }
  }
 }
 for(const p of Object.values(places))pins.push({...p,r:p.kind==='gold'?11.8:p.kind?8:6});
 // Work on a small rectangle covering the walk, not the entire mountain.
 const bounds=(c,arr)=>{
  const values=samples.map(p=>p[c]);
  return [below(arr,min(...values)-90),min(arr.length-1,below(arr,max(...values)+90)+1)];
 };
 const [l,r]=bounds('x',X),[t,b]=bounds('z',Z),stride=r-l+1,count=stride*(b-t+1);
 const A=()=>new Float32Array(count);
 const delta=A(),weight=A(),fade=A(),free=A().fill(1);
 const at=(i,j)=>(j-t)*stride+i-l;
 for(const {x,z,r:radius} of pins){
  const extent=radius+9;
  for(let j=max(t,below(Z,z-extent));j<=b&&Z[j]<=z+extent;j++){
   for(let i=max(l,below(X,x-extent));i<=r&&X[i]<=x+extent;i++){
    const k=at(i,j),d=sqrt((x-X[i])**2+(z-Z[j])**2);
    free[k]=min(free[k],smooth((d-radius)/9));
   }
  }
 }
 for(const p of samples){
  const {x,z,dy}=p,i0=below(X,x),j0=below(Z,z);
  const cell=max(Z[j0+1]-Z[j0],X[i0+1]-X[i0]);
  const radius=min(85,max(31+abs(dy)*.87,1.53*cell)),core=max(6,cell*.6);
  const iStart=max(l,below(X,x-radius)+1),jStart=max(t,below(Z,z-radius)+1);
  for(let j=jStart;j<=b&&Z[j]<z+radius;j++){
   const dz2=(Z[j]-z)**2;
   for(let i=iStart;i<=r&&X[i]<x+radius;i++){
    const d2=dz2+(X[i]-x)**2;
    if(d2>=radius*radius)continue;
    const k=at(i,j),q=(1-d2/(radius*radius))/(d2+6);
    const w=q*sqrt(q);
    weight[k]+=w;delta[k]+=w*dy;
    fade[k]=max(fade[k],smooth((radius-sqrt(d2))/(radius-core)));
   }
  }
  // Keep the same two triangles and diagonal as field.height().
  const a=(x-X[i0])/(X[i0+1]-X[i0]),c=(z-Z[j0])/(Z[j0+1]-Z[j0]),k=at(i0,j0);
  p.tri=a+c<=1?[[k,1-a-c],[k+1,a],[k+stride,c]]:
   [[k+stride+1,a+c-1],[k+stride,1-a],[k+1,1-c]];
 }
 const active=[];
 for(let k=0;k<count;k++)if(weight[k]){
  delta[k]*=free[k]*fade[k]/weight[k];
  const idx=(t+Math.floor(k/stride))*W+l+k%stride;
  active.push({k,idx,source:Y[idx]});
 }
 // Solve the remaining *interpolated* error. This is important in the
 // approach valley where some rows are more than 50 metres apart.
 const corr=A();
 for(let pass=0;pass<=6;pass++){
  for(const {k,idx,source} of active)Y[idx]=source+round(10*delta[k]);
  if(pass===6)break;
  corr.fill(0);weight.fill(0);
  for(const p of samples)if(p.solve){
   const residual=max(-4,min(4,p.bed-height(p.x,p.z)));
   for(const [k,f] of p.tri){weight[k]+=f;corr[k]+=residual*f}
  }
  for(const {k} of active)if(weight[k])delta[k]+=free[k]*corr[k]/(.12+weight[k]);
 }
 // Near-path groves belong to the walking scene. Feed these roots into
 // the existing pine instancer so scale, contact shade, wind, LOD and the
 // full crown envelope test remain identical to the surrounding forest.
 const groves={
  'yuquan-gate':[[61,113],[132,205],[231,392],[424,458]],
  'gate-wuli':[[20,138],[219,467],[487,641],[737,840],[991,1079],[1142,1304]],
  'wuli-shaluo':[[17,180],[221,362],[403,613],[660,706],[775,871],[1010,1178]],
  'shaluo-maonv':[[27,470],[568,716],[736,851],[883,951]],
  'maonv-qingke':[[8,39],[74,157],[190,279],[291,344],[391,452],[475,584]],
  'qingke-huixin':[[31,186]],'baichi-laojun':[[22,137],[150,249]],
  'laojun-north':[[62,118],[197,252]],'caier-canglong':[[113,170],[365,415]],
  'ridge':[[67,98],[118,134]],'ctop-wuyun':[[15,64],[89,120],[158,225]],
  'wuyun-jinsuo':[[8,153],[163,202]],'jinsuo-fork':[[22,108]],
  'fork-mBase':[[10,173]],'mBase-eBase':[[34,154],[165,205]],
  'eBase-court':[[15,104]],'eFoot-southFork':[[42,97],[131,268],[282,345]],
  'southFork-sth':[[37,196],[291,328]],'sth-blade':[[39,126],[163,219],[244,317]]
 };
 let state=16379;
 const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
 const trees=field.pathPines=[];
 for(const e of road.edges)for(const [from,to] of groves[e.id]||[]){
  const high=e.id==='eBase-court'||e.id==='ridge';
  for(let s=from;s<to;s+=high?3+rand()*3:5.5+rand()*8.1){
   const p=e.at(s),side=rand()>.48?1:-1;
   const distance=side*(p.w+(high?.96:1.43)+rand()*2.61);
   const x=p.x+p.rx*distance,z=p.z+p.rz*distance,y=height(x,z);
   if(road.ground(x,z,.79)||abs(y-p.y)>5||e.bays.some(b=>Math.hypot(b.x-x,b.z-z)<b.half+1.6))continue;
   const size=6.4+rand()*5.3,width=(high?.71:.79)*size*(.86+.57*rand());
   trees.push({x,z,y:y-.29,size,width,variant:[1,3,5,7][Math.floor(rand()*4)],tint:rand()});
  }
 }
});
