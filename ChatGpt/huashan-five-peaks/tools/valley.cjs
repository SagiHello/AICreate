// The browser has a much larger, camera-dependent forest. Use a smaller
// deterministic sample for glTF, grouped into independently cullable cells.
// The original five summit groves and their detailed pines are kept intact.
'use strict';
module.exports=function valley({X,Z,Y,W,trees,xs,zs,bracket,surface,route,sites,peaks,anchors,
 nearStairs,keep,scatter,random,noise,count=64000}){
 const tiles=new Map(),S=384;
 const rnd=random(8641322),clamp=x=>Math.max(0,Math.min(1,x));
 let n=0;
 // Sample more densely in the core and the basin behind each peak. The
 // larger outer cells frame the approach from the north.
 for(let i=0;i<1500000&&n<count;i++){
  const pick=rnd();
  let x,z;
  if(pick<.32){
   const p=peaks[Math.floor(rnd()*peaks.length)];
   const a=6.283185*rnd(),d=90+492*Math.sqrt(rnd());
   x=p[0]+d*Math.cos(a);z=p[1]+d*Math.sin(a);
  }else if(pick<.78){
   x=2510*(rnd()-.5);z=-2060+3240*rnd();
  }else{
   x=(X[xs[0]]+18)+(X[xs.at(-1)]-X[xs[0]]-36)*rnd();
   z=(Z[zs[0]]+18)+(Z[zs.at(-1)]-Z[zs[0]]-36)*rnd();
  }
  if(sites.some(p=>(p.x-x)**2+(p.z-z)**2<92*92)||
     anchors.some(p=>(p[0]-x)**2+(p[1]-z)**2<31*31))continue;
  const [a,b]=bracket(xs,X,x),[c,d]=bracket(zs,Z,z);
  const u=(x-X[a])/(X[b]-X[a]),v=(z-Z[c])/(Z[d]-Z[c]),k=c*W+a;
  const mix=(a,b,t)=>a+(b-a)*t;
  const cover=mix(mix(trees[k],trees[c*W+b],u),mix(trees[d*W+a],trees[d*W+b],u),v)/255;
  if(cover<.194||rnd()>cover*1.21-.115)continue;
  const xEdge=(u+v<=1?c:d)*W,zEdge=u+v<=1?a:b;
  const dx=.1*(Y[xEdge+b]-Y[xEdge+a])/(X[b]-X[a]);
  const dz=.1*(Y[d*W+zEdge]-Y[c*W+zEdge])/(Z[d]-Z[c]);
  const grade=Math.hypot(dx,dz);
  if(grade>2.91||rnd()<.69*(grade-1.49))continue;
  const tuft=clamp((grade-.78)*.68),shrub=tuft>.46||rnd()<.215;
  const h=(4.7+6.33*rnd())*(.737+.386*cover)*(1-.41*tuft)*(shrub?.73:1);
  const w=h*(.976+.361*rnd())*(shrub?1.26:1);
  // Allow for the lean of both sheets, including the outer transparent
  // texels. This makes the clearance check independent of the alpha cutoff.
  const radius=w*.558;
  if(route(x,z,radius+1.28)||nearStairs(x,z,radius/.73)||!keep(x,z,w))continue;
  const y=surface(x,z)[1]-.169-.052*h;
  const index=shrub?[2,4,6][Math.floor(3*rnd())]:Math.floor(8*rnd());
  const angle=rnd()*Math.PI,lean=.101+.09*rnd();
  const tint=.88+noise(.013*x,.011*z)*.294+rnd()*.149;
  const east=Math.floor(x/S),south=Math.floor(z/S);
  const key=east+','+south;
  if(!tiles.has(key))tiles.set(key,{east,south,items:[]});
  tiles.get(key).items.push({x,y,z,w,h,index,angle,lean,tint});
  scatter(x,z,w,shrub);n++;
 }
 if(n!==count)throw Error('Insufficient valid planting sites in valleys');
 return Array.from(tiles.values(),({east,south,items})=>{
  const center=[S*(east+.5),Math.round(items.reduce((s,t)=>s+t.y,0)/items.length),S*(south+.5)];
  const size=items.length;
  if(size*8>65535)throw Error('Valley cell exceeds 16-bit indexing');
  const position=new Float32Array(24*size),normal=new Float32Array(24*size);
  const uv=new Uint16Array(16*size),indices=new Uint16Array(12*size),color=new Uint8Array(32*size);
  let q=0;
  for(const t of items)for(let card=0;card<2;card++){
   const a=t.angle+card*Math.PI/2,c=Math.cos(a),s=Math.sin(a),i=q*4;
   for(let j=0;j<4;j++){
    const side=j===0||j===3?-1:1,v=j>1?1:0,k=i+j;
    const across=.5*side*t.w,along=t.lean*t.w*v;
    position[3*k]=t.x-center[0]+across*c-along*s;
    position[3*k+1]=t.y-center[1]+v*t.h;
    position[3*k+2]=t.z-center[2]+across*s+along*c;
    normal[3*k]=c*side*.53;normal[3*k+1]=Math.sqrt(1-.53**2);normal[3*k+2]=s*side*.53;
    const l=t.tint*(v?.982:.502);
    color[4*k]=Math.round(255*clamp(l*(.88+.017*t.index)));
    color[4*k+1]=Math.round(255*clamp(l));
    color[4*k+2]=Math.round(255*clamp(l*(1.03-.012*t.index)));
    color[4*k+3]=255;
    const u=card?(1-side)/2:(1+side)/2;
    uv[2*k]=Math.round(65535*((t.index%4)+.002+.996*u)/4);
    uv[2*k+1]=Math.round(65535*(Math.floor(t.index/4)+.002+.996*(1-v))/2);
   }
   indices.set([i,i+1,i+2,i,i+2,i+3],6*q++);
  }
  return {center,size,position,normal,color,uv,indices,east,south};
 });
};
