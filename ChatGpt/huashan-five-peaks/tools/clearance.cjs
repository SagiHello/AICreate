// Check the open column above local tread centrelines against all site meshes.
// Use --routes to also inspect the separate, ungraded mountain surface trace.
'use strict';
const fs=require('node:fs');
const f=fs.readFileSync('华山五峰.glb'),end=20+f.readUInt32LE(12);
const doc=JSON.parse(f.subarray(20,end)),base=end+8;
const lib=JSON.parse(fs.readFileSync('game/landmarks.json'));
function data(attr){
 const a=doc.accessors[attr],v=doc.bufferViews[a.bufferView];
 const T=({5126:Float32Array,5123:Uint16Array,5125:Uint32Array,5121:Uint8Array})[a.componentType];
 return new T(f.buffer,f.byteOffset+base+v.byteOffset+(a.byteOffset||0),a.count*({SCALAR:1,VEC2:2,VEC3:3,VEC4:4})[a.type]);
}
const climb=process.argv.includes('--climb');
async function test(){
const game=climb?await require('./trail-fixture.cjs')():null;
const legs=climb ? game.road.edges.map(e=>({
 site:e.id,centres:e.points.map(({x,y,z})=>[x,y,z])
})): process.argv.includes('--routes')
 ?JSON.parse(fs.readFileSync('game/track.json')).trails.map(t=>({site:t.id,centres:t.positions}))
 :lib.approaches;
const samples=new Map(),reports={};let count=0;
function add(name,n,x,y,z){
 const k=Math.floor(z)*65536+Math.floor(x);
 if(!samples.has(k))samples.set(k,[]);
 samples.get(k).push([x,y,z,n,name]);count++;
}
for(const {site,centres} of legs){
 for(const [j,[x,y,z]] of centres.entries()){
  const [X,Y,Z]=centres[j+1]||[x,y,z],N=Math.max(1,Math.ceil(Math.hypot(X-x,Z-z)/.239));
  for(let i=0;i<N;i++){
   const u=i/N;
   const sx=x+(X-x)*u,sy=y+(Y-y)*u,sz=z+(Z-z)*u;
   add(site,j+u,sx,sy,sz);
   if(!process.argv.includes('--routes')){
    const [a,,b]=centres[Math.max(0,j-1)],d=Math.hypot(X-a,Z-b);
    if(d>.001)for(const side of (climb?[-.32,.32]:[-.45,-.235,.235,.45]))add(site,j+u,sx+side*(Z-b)/d,sy,sz-side*(X-a)/d);
   }
  }
 }
}
for(const n of doc.nodes.filter(n=>n.extras?.siteId)){
 const a=2*Math.atan2(n.rotation[1],n.rotation[3]),s=Math.sin(a),c=Math.cos(a);
 const [x0,baseY,z0]=n.translation;
 // The walking scene seats the same arch on the adjusted Wuyun saddle.
 const y0=climb&&n.extras.siteId==='jinsuoGate'?game.places.jinsuoGate.y:baseY;
 for(const p of doc.meshes[n.mesh].primitives){
  const tri=data(p.indices),v=data(p.attributes.POSITION),xyz=new Float64Array(v.length);
  for(let i=0;i<v.length;i+=3){
   xyz[i]=x0+c*v[i]+s*v[i+2];xyz[i+1]=y0+v[i+1];xyz[i+2]=z0-s*v[i]+c*v[i+2];
  }
  for(let t=0;t<tri.length;t+=3){
   const ia=3*tri[t],ib=3*tri[t+1],ic=3*tri[t+2];
   const ax=xyz[ia],az=xyz[ia+2],bx=xyz[ib],bz=xyz[ib+2],cx=xyz[ic],cz=xyz[ic+2];
   const x1=bx-ax,z1=bz-az,x2=cx-ax,z2=cz-az,det=x1*z2-z1*x2;
   if(Math.abs(det)<.0000001)continue;
   const xmin=Math.floor(Math.min(ax,bx,cx)),xmax=Math.floor(Math.max(ax,bx,cx)),zmin=Math.floor(Math.min(az,bz,cz)),zmax=Math.floor(Math.max(az,bz,cz));
   for(let j=zmin;j<=zmax;j++)for(let i=xmin;i<=xmax;i++){
    const points=samples.get(j*65536+i);if(!points)continue;
    for(const [x,y,z,k,id] of points){
     const u=((x-ax)*z2-(z-az)*x2)/det,v=(x1*(z-az)-z1*(x-ax))/det;
     if(u<-.00001||v<-.00001||u+v>1.00001)continue;
     const h=xyz[ia+1]*(1-u-v)+xyz[ib+1]*u+xyz[ic+1]*v-y;
     if(h<.255||h>1.94)continue;
     const key=id+' intersects '+n.extras.siteId;
     const r=reports[key]||(reports[key]={hits:new Set(),lo:Infinity,hi:-Infinity,max:0});
     r.hits.add(k);r.lo=Math.min(k,r.lo);r.hi=Math.max(k,r.hi);
     if(h>r.max){r.max=h;r.where=[x,y,z].map(w=>+w.toFixed(2))}
    }
   }
  }
 }
}
console.log('Vertical probes against',doc.nodes.filter(n=>n.extras?.siteId).length,'site meshes:',count);
for(const [key,r] of Object.entries(reports))console.log(key,r.hits.size,'from',r.lo.toFixed(1),'through',r.hi.toFixed(1),'max Y',r.max.toFixed(3),'at',r.where.join(' '));
if(!process.argv.includes('--routes')&&Object.keys(reports).length)process.exitCode=1;
}
test().catch(e=>{console.error(e);process.exitCode=1});
