// Intersect the actual exported triangle soup with vertical rays. This test
// intentionally knows nothing about the height-field grid or its diagonals.
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const buffer=fs.readFileSync('华山五峰.glb');
const end=20+buffer.readUInt32LE(12);
const doc=JSON.parse(buffer.subarray(20,end)),base=end+8;
const track=require('../game/track.json');
function data(i){
 const a=doc.accessors[i],b=doc.bufferViews[a.bufferView];
 const Type={5126:Float32Array,5123:Uint16Array,5125:Uint32Array}[a.componentType];
 assert(Type&&!b.byteStride);
 return new Type(buffer.buffer,buffer.byteOffset+base+(a.byteOffset||0)+(b.byteOffset||0),a.count*(a.type==='VEC3'?3:1));
}
// Only retain the 16 m cells hit by the route.
const cells=new Map(),cell=x=>Math.floor(x/16),key=(i,j)=>i+j*65536;
const samples=[];
for(const trail of track.trails){
 const list=trail.positions;
 for(const [i,p] of list.entries()){
  const a=list[i-1];
  if(a){
   for(const t of [.25,.5,.75])samples.push([false,...a.map((v,k)=>v+(p[k]-v)*t)]);
  }
  samples.push([true,...p]);
 }
}
for(const [,x,,z] of samples)cells.set(key(cell(x),cell(z)),[]);
// Test the separate approach ramps too, at quarter-tread intervals down
// the centre and on both collision edges. The mountain stays underneath.
const guides=require('../game/landmarks.json'),api=require('../game/approach.js');
const lanes=[];
for(const g of guides.approaches){
 const path=api.create(g);
 for(let step=0;step<path.steps+.01;step+=.25){
  const {position:p,right}=path.atStep(step);
  for(const s of [-path.collisionWidth/2,0,path.collisionWidth/2]){
   const x=p[0]+s*right[0],z=p[2]+s*right[2];
   lanes.push([g.site,step,s,x,p[1],z]);cells.set(key(cell(x),cell(z)),[]);
  }
 }
}
// Framing in 05-07/15. From this oblique view the grey gate must be above
// and to the left of the pavilion, with both roofs clear of the skyline in
// front of them. These checks do not imply calibrated photogrammetry.
const sight=[];
function project(view,id,dy,dx=0,dz=0){
 const {eye,target,glbCamera}=guides.views[view],p=guides.sites.find(s=>s.id===id);
 const point=[p.x+dx,p.y+dy,p.z+dz],v=point.map((a,i)=>a-eye[i]);
 const D=target.map((a,i)=>a-eye[i]),dir=D.map(a=>a/Math.hypot(...D));
 const [x,y,z]=dir,h=Math.hypot(x,z);
 const along=v.reduce((n,a,i)=>n+a*dir[i],0);
 const half=along*Math.tan(doc.cameras[glbCamera].perspective.yfov*.5);
 const u=.5+(-z*v[0]+x*v[2])/h/(2*half*16/9);
 const w=.5-(-x*y*v[0]+h*h*v[1]-z*y*v[2])/h/(2*half);
 assert(along>0&&u>.01&&u<.99&&w>.01&&w<.99);
 const count=Math.ceil(Math.hypot(...v)*4);
 for(let k=0;k<=count;k++){
  const [a,b,c]=eye.map((n,j)=>n+v[j]*k/count);
  sight.push([id,a,b,c]);cells.set(key(cell(a),cell(c)),[]);
 }
 return [u,w];
}
const wall=project(18,'eastGate',4.92),kiosk=project(18,'chess',3.68);
assert(wall[0]<kiosk[0]&&wall[1]<kiosk[1]&&kiosk[0]-wall[0]>.18);
assert(project(17,'eastGate',3.744)[0]<.5);
// 03-14, 03-15 and 05-14. The front plaque, the exposed stone, the upper
// shrine and the two offset rooflines have to survive the final glTF LOD.
project(20,'southGate',4.95,0,-3.05);
const shrine=project(21,'southPass',5.05,8.83,9.82);
const shed=project(21,'southPass',-5.271,22.43,1.151);
const red=project(21,'southPass',7.93,-4.44,-9);
const rock=project(21,'southPass',4.4,24,19);
assert(rock[0]<shrine[0]&&shed[0]<red[0]&&shed[1]>shrine[1]);
const mesh=doc.meshes.find(m=>m.name==='华山岩体');
for(const part of mesh.primitives){
 const xyz=data(part.attributes.POSITION),index=data(part.indices);
 for(let t=0;t<index.length;t+=3){
  const a=index[t]*3,b=index[t+1]*3,c=index[t+2]*3;
  const x=xyz[a],z=xyz[a+2],x1=xyz[b],z1=xyz[b+2],x2=xyz[c],z2=xyz[c+2];
  const l=cell(Math.min(x,x1,x2)),r=cell(Math.max(x,x1,x2)),up=cell(Math.min(z,z1,z2)),down=cell(Math.max(z,z1,z2));
  for(let i=l;i<=r;i++)for(let j=up;j<=down;j++){
   const group=cells.get(key(i,j));
   if(group)group.push([x,z,xyz[a+1],x1-x,z1-z,xyz[b+1]-xyz[a+1],x2-x,z2-z,xyz[c+1]-xyz[a+1]]);
  }
 }
}
function ray(x,z){
 for(const [x0,z0,y0,dx,dz,dy,ex,ez,ey] of cells.get(key(cell(x),cell(z)))){
  const det=dx*ez-dz*ex;
  if(Math.abs(det)<1e-10)continue;
  const u=((x-x0)*ez-(z-z0)*ex)/det,v=((z-z0)*dx-(x-x0)*dz)/det;
  if(u>=-1e-8&&v>=-1e-8&&u+v<=1.00000001)return y0+u*dy+v*ey;
 }
 throw Error('Outside exported terrain at '+x+','+z);
}
let worstPoint=0,worstBetween=0,count=0;
for(const [vertex,x,y,z] of samples){
 const delta=Math.abs(y-ray(x,z));
 if(vertex){count++;worstPoint=Math.max(worstPoint,delta)}
 else worstBetween=Math.max(worstBetween,delta);
}
console.log('GLB terrain rays:',samples.length,', samples:',count,', worst Y distance (m) at vertices:',worstPoint.toFixed(5),', between vertices:',worstBetween.toFixed(5));
assert(worstPoint<.01 && worstBetween<.01,'Course and exported terrain are out of sync.');
let minGap=Infinity;
for(const [site,step,s,x,y,z] of lanes){
 const gap=y-ray(x,z);
 assert(gap>0,'Local ramp under terrain at '+site+' '+step+' '+s);
 minGap=Math.min(minGap,gap);
}
console.log(lanes.length,'additional terrain rays, minimum local ramp clearance',minGap.toFixed(5),'m');
for(const [id,x,y,z] of sight)assert(y>ray(x,z),'Terrain blocks the view towards '+id);
console.log(sight.length,'terrain samples verified on the sightlines towards the gates, platform and chess pavilion.');
