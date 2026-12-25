// Check the light response on steep terrain without recreating the exporter.
// The area of the detail UVs in metres should stay proportional to true face
// area. A horizontal projection collapses on steep granite walls.
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const bytes=fs.readFileSync(process.argv[2]||'华山五峰.glb'),end=20+bytes.readUInt32LE(12);
const doc=JSON.parse(bytes.subarray(20,end)),base=end+8;
function raw(i){
 const a=doc.accessors[i],b=doc.bufferViews[a.bufferView];
 const T={5126:Float32Array,5123:Uint16Array,5125:Uint32Array}[a.componentType];
 assert(T&&!b.byteStride);
 return new T(bytes.buffer,bytes.byteOffset+base+(a.byteOffset||0)+(b.byteOffset||0),a.count*({SCALAR:1,VEC2:2,VEC3:3,VEC4:4})[a.type]);
}
const terrain=doc.meshes.find(m=>m.name==='华山岩体');
let count=0,tangents=0,steep=0,degenerate=0,worst=1,most=0,bad=0,flipped=0,detached=0,cliffAverage=0,horizontalAverage=0;
for(const p of terrain.primitives){
 if(p.material!==0)continue;
 const mat=doc.materials[p.material];
 assert.equal(mat.normalTexture.texCoord,1);
 assert.equal(mat.occlusionTexture.texCoord,1);
 assert.equal(mat.pbrMetallicRoughness.metallicRoughnessTexture.texCoord,1);
 const pos=raw(p.attributes.POSITION),normal=raw(p.attributes.NORMAL),tan=raw(p.attributes.TANGENT),uv=raw(p.attributes.TEXCOORD_1),tri=raw(p.indices);
 assert(pos.length*2===uv.length*3&&pos.length*4===tan.length*3);
 for(let i=0;i<pos.length/3;i++){
  const x=tan[4*i],y=tan[4*i+1],z=tan[4*i+2];
  const dot=x*normal[i*3]+y*normal[i*3+1]+z*normal[i*3+2];
  if(Math.abs(dot)>.0001||Math.abs(x*x+y*y+z*z-1)>.0001||Math.abs(tan[i*4+3])!==1)detached++;
  tangents++;
 }
 for(let t=0;t<tri.length;t+=3){
  const a=tri[t],b=tri[t+1],c=tri[t+2];
  const dx=pos[3*b]-pos[3*a],dy=pos[3*b+1]-pos[3*a+1],dz=pos[3*b+2]-pos[3*a+2];
  const ex=pos[3*c]-pos[3*a],ey=pos[3*c+1]-pos[3*a+1],ez=pos[3*c+2]-pos[3*a+2];
  const X=dy*ez-dz*ey,Y=dz*ex-dx*ez,Z=dx*ey-dy*ex,area=Math.sqrt(X*X+Y*Y+Z*Z);
  const u=uv[2*b]-uv[2*a],v=uv[2*b+1]-uv[2*a+1],q=uv[2*c]-uv[2*a],r=uv[2*c+1]-uv[2*a+1];
  const ratio=Math.abs(u*r-v*q)*57*65/area;
  if((u*r-v*q)*tan[a*4+3]<=0||tan[a*4+3]!==tan[b*4+3]||tan[a*4+3]!==tan[c*4+3])flipped++;
  worst=Math.min(ratio,worst);most=Math.max(ratio,most);
  if(!Number.isFinite(ratio)||ratio<.0005)degenerate++;
  if(ratio<.22||ratio>1.8)bad++;
  if(Y/area<.36){steep++;cliffAverage+=ratio;horizontalAverage+=Y/area}
  count++;
 }
}
console.log({count,tangents,detached,flipped,steep,degenerate,worst,most,bad,cliffAverage:cliffAverage/steep,horizontalAverage:horizontalAverage/steep});
assert(count>0&&steep>0&&detached===0&&flipped===0&&degenerate===0&&bad===0&&cliffAverage/steep>.7);
