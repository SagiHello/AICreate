// High-frequency material on the five crests, Canglong and Jinsuo Pass.
// The original grid stays watertight. Only the UVs and material change.
'use strict';
const sharp=require('sharp');
const S=4096, pad=20;
const clamp=x=>Math.min(1,Math.max(0,x));
const byte=x=>Math.max(0,Math.min(255,Math.round(x)));
const mix=(a,b,t)=>a+(b-a)*t;
const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
function charts({routes,project,surface,xs,zs,X,Z}){
 const result=[],used=new Uint8Array(xs.length*zs.length);
 function locate(seq,axis,value){
  let nearest=0;
  for(let i=1;i<seq.length;i++)if(Math.abs(axis[seq[i]]-value)<Math.abs(axis[seq[nearest]]-value))nearest=i;
  return nearest;
 }
 const list=routes.nodes.filter(p=>p.id==='jinsuo'||p.alias);
 if(list.length!==6)throw Error('Expected exactly six close-up areas');
 for(const [k,p] of list.entries()){
  const [x,y,z]=surface(...project(p.lon,p.lat));
  const l=locate(xs,X,x-43),r=locate(xs,X,x+43),t=locate(zs,Z,z-29),b=locate(zs,Z,z+29);
  const x0=X[xs[l]],x1=X[xs[r]],z0=Z[zs[t]],z1=Z[zs[b]];
  for(let j=t;j<b;j++)for(let i=l;i<r;i++){
   const o=i+j*xs.length;
   if(used[o])throw Error('Overlapping close-up areas');
   used[o]=1+k;
  }
  const u0=k%2*S/2,v0=Math.floor(k/2)*1365;
  result.push({id:p.id,l,r,t,b,x,y,z,x0,x1,z0,z1,u0,v0,
   uv:(px,pz)=>[(u0+pad+(S/2-2*pad)*(px-x0)/(x1-x0))/S,
       (v0+pad+(1365-2*pad)*(pz-z0)/(z1-z0))/S]});
 }
 const lib=require('../game/sites.js'),extra=[];
 for(const [k,id] of lib.extraCharts.entries()){
  const {x,z}=[...lib.buildings,...lib.forms].find(p=>p.id===id);
  const y=surface(x,z)[1],dz=id==='blade'?26:22;
  const l=locate(xs,X,x-39),r=locate(xs,X,x+39),t=locate(zs,Z,z-dz),b=locate(zs,Z,z+dz);
  const x0=X[xs[l]],x1=X[xs[r]],z0=Z[zs[t]],z1=Z[zs[b]];
  for(let j=t;j<b;j++)for(let i=l;i<r;i++){
   const o=i+j*xs.length;
   if(used[o])throw Error('Overlapping close-up areas at '+id);
   used[o]=k+8;
  }
  const u0=k%2*S/2,v0=Math.floor(k/2)*1024;
  extra.push({id,l,r,t,b,x,y,z,x0,x1,z0,z1,u0,v0,
   uv:(px,pz)=>[(u0+pad+(S/2-2*pad)*(px-x0)/(x1-x0))/S,
       (v0+pad+(1024-2*pad)*(pz-z0)/(z1-z0))/S]});
 }
 const l=locate(xs,X,195),r=locate(xs,X,272),t=locate(zs,Z,-718),b=locate(zs,Z,-562);
 const x0=X[xs[l]],x1=X[xs[r]],z0=Z[zs[t]],z1=Z[zs[b]];
 for(let j=t;j<b;j++)for(let i=l;i<r;i++){
  const o=i+j*xs.length;
  if(used[o])throw Error('Overlapping ridge material');
  used[o]=7;
 }
 const ridge=[{id:'ridge',l,r,t,b,x0,x1,z0,z1,u0:0,v0:0,
   uv:(px,pz)=>[(pad+(S/2-2*pad)*(px-x0)/(x1-x0))/(S/2),
       (pad+(S-2*pad)*(pz-z0)/(z1-z0))/S]}];
 return {used,result,ridge,extra};
}
// Project the actual structure and boulder triangles onto a local height map.
// Sampling the horizon around each ground texel gives soft contact shadows.
function ambient(tile,features,surface){
 const size=448,span=40,scale=size/span;
 const Y=new Float32Array(size*size),depth=new Float32Array(size*size);
 for(let v=0,i=0;v<size;v++)for(let u=0;u<size;u++,i++){
  Y[i]=surface(tile.x+(u-size/2)/scale,tile.z+(v-size/2)/scale)[1]-tile.y;
 }
 depth.set(Y);
 for(const {geometry,rotation,offset=[0,0,0]} of features){
  const pos=geometry.attributes.position.array,index=geometry.index.array;
  const c=Math.cos(rotation),s=Math.sin(rotation);
  const xyz=new Float32Array(pos.length);
  for(let i=0;i<pos.length;i+=3){
   xyz[i]=(c*pos[i]+s*pos[i+2]+offset[0])*scale+size/2;
   xyz[i+1]=pos[i+1]+offset[1];
   xyz[i+2]=(-s*pos[i]+c*pos[i+2]+offset[2])*scale+size/2;
  }
  for(let q=0;q<index.length;q+=3){
   const ia=index[q]*3,ib=index[q+1]*3,ic=index[q+2]*3;
   const x=xyz[ia],z=xyz[ia+2],x1=xyz[ib],z1=xyz[ib+2],x2=xyz[ic],z2=xyz[ic+2];
   const sx=x1-x,sz=z1-z,tx=x2-x,tz=z2-z,det=sx*tz-sz*tx;
   if(Math.abs(det)<.001)continue;
   const l=Math.max(0,Math.ceil(Math.min(x,x1,x2))),r=Math.min(size-1,Math.floor(Math.max(x,x1,x2)));
   const t=Math.max(0,Math.ceil(Math.min(z,z1,z2))),b=Math.min(size-1,Math.floor(Math.max(z,z1,z2)));
   for(let j=t;j<=b;j++)for(let i=l;i<=r;i++){
    const u=((i-x)*tz-(j-z)*tx)/det,v=(sx*(j-z)-sz*(i-x))/det;
    if(u<0||v<0||u+v>1)continue;
    const h=xyz[ia+1]*(1-u-v)+xyz[ib+1]*u+xyz[ic+1]*v;
    // Let light enter below eaves. High roofs are already handled by
    // the directional shadow map and should not cast a hard contact rim.
    if(h-Y[i+j*size]<2.15)depth[i+j*size]=Math.max(h,depth[i+j*size]);
   }
  }
 }
 const ao=new Float32Array(Y.length);
 const rays=Array.from({length:16},(_,k)=>{
  const a=Math.PI*k/8;
  return [1,2,4,7,10,15,22,32,47].map(d=>({
   i:Math.round(Math.cos(a)*d)+size*Math.round(Math.sin(a)*d),
   falloff:Math.exp(-d/28),slope:scale/d}));
 });
 for(let v=48;v<size-48;v++)for(let u=48;u<size-48;u++){
  const i=u+v*size,h=Y[i]+.024;
  let occlusion=0;
  for(const ray of rays){
   let best=0;
   for(const {i:offset,falloff,slope} of ray){
    const dh=depth[i+offset]-h;
    if(dh<=0)continue;
    const m=dh*slope;
    best=Math.max(best,m/Math.sqrt(1+m*m)*falloff);
   }
   occlusion+=best;
  }
  ao[i]=clamp(occlusion/16)*ease((size/2-48-Math.max(Math.abs(u-size/2),Math.abs(v-size/2)))/19);
 }
 const sample=(x,z)=>{
  const u=(x-tile.x)*scale+size/2,v=(z-tile.z)*scale+size/2;
  if(u<48||u>size-49||v<48||v>size-49)return 0;
  const a=u|0,b=v|0,i=a+b*size;
  return mix(mix(ao[i],ao[i+1],u-a),mix(ao[i+size],ao[i+1+size],u-a),v-b);
 };
 sample.grid=ao;
 return sample;
}
// Fourteen 40-metre charts, including the independent secondary landmarks.
// The browser uses these soft shadows even on the sunless side of the massif.
async function contacts(tiles,features,surface){
 const width=448*3,height=448*5,raw=Buffer.alloc(width*height);
 for(const [k,c] of [...tiles.result,...tiles.extra].entries()){
  c.ao=ambient(c,features.get(c.id)||[],surface);
  const first=(k%3)*448+Math.floor(k/3)*448*width;
  for(let j=0;j<448;j++)for(let i=0;i<448;i++)raw[first+i+j*width]=byte(c.ao.grid[i+j*448]*255);
 }
 await sharp(raw,{raw:{width,height,channels:1}}).jpeg({quality:96}).toFile('assets/contact.jpg');
}
async function bake({tiles,features,terrainTexture,xs,zs,surface,noise,random},ridge=false){
 const gray=path=>sharp('assets/'+path+'.jpg').resize(1024,1024).greyscale().raw().toBuffer();
 const [base,cliff,stone,normals,fracture,quartz]=await Promise.all([
  sharp(terrainTexture).resize(S,S).raw().toBuffer(),gray('cliff-diff'),gray('stone'),
  sharp('assets/cliff-nor_gl.jpg').resize(1024,1024).raw().toBuffer(),
  sharp('assets/runoff.jpg').raw().toBuffer(),gray('rock_04')]);
 const width=ridge?S/2:S,chartHeight=ridge?S:tiles.result.length===8?1024:1365;
 const diffuse=Buffer.alloc(width*S*3),normal=Buffer.alloc(width*S*3);
 // Height cells are evenly spaced in the original dataset over these chart extents.
 for(const c of ridge?tiles.ridge:tiles.result){
  const {x0,x1,z0,z1,u0,v0,l,t,r,b}=c;
  const ao=ridge?()=>0:c.ao||ambient(c,features.get(c.id)||[],surface);
  const tu=(xs[r]-xs[l])/(x1-x0),tv=(zs[b]-zs[t])/(z1-z0);
  const gu=S/(xs.at(-1)-xs[0]),gv=S/(zs.at(-1)-zs[0]);
  for(let j=0;j<chartHeight;j++){
   const z=mix(z0,z1,(j+.5-pad)/(chartHeight-2*pad));
   const gy=(zs[t]-zs[0]+(z-z0)*tv)*gv-.5,row=Math.floor(gy),v=gy-row;
   for(let i=0;i<S/2;i++){
    const x=mix(x0,x1,(i+.5-pad)/(S/2-2*pad));
    const gx=(xs[l]-xs[0]+(x-x0)*tu)*gu-.5,col=Math.floor(gx),u=gx-col;
    const k=3*(col+row*S),p=3*(i+u0+(j+v0)*width);
    const fade=ease(Math.min(x-x0,x1-x,z-z0,z1-z)/6);
    const r0=mix(mix(base[k],base[k+3],u),mix(base[k+3*S],base[k+3*S+3],u),v);
    const g0=mix(mix(base[k+1],base[k+4],u),mix(base[k+3*S+1],base[k+3*S+4],u),v);
    const b0=mix(mix(base[k+2],base[k+5],u),mix(base[k+3*S+2],base[k+3*S+5],u),v);
    const forest=clamp((g0-r0+4)/25);
    const y=surface(x,z)[1];
    const wx=x+.48*noise(x*.33,z*.33)+.09*y;
    const wz=z+.58*noise(x*.26+50,z*.26)+.24*y;
    const a=cliff[(Math.floor(wx*81)&1023)+1024*(Math.floor(wz*81)&1023)]-75;
    const idx=(Math.floor((x+.14*z)*203)&1023)+1024*(Math.floor((z-.14*x+.177*y)*203)&1023);
    const b=cliff[idx]-75;
    const f=stone[(Math.floor((wx-wz)*213)&1023)+1024*(Math.floor((wz+wx)*213)&1023)]-108;
    const randomGrain=random(i+u0,j+v0)-.5;
    const fq=((Math.floor((x+.041*y+.39*z)*114)&2047)+2048*(Math.floor((z-.39*x-.24*y)*90)&2047))*3;
    const seam=(fracture[fq]-168)/255;
    const ring=quartz[(Math.floor((x+.134*y)*161)&1023)+1024*(Math.floor((z-.186*x)*175)&1023)]-122;
    const lichen=clamp((noise(.8*wx,.8*wz)+.015*f-.12)*2.5);
    const variation=.857*a+1.02*b+1.12*f+22*randomGrain+91*seam+ring*.227;
    const lighten=clamp((g0-76)/64);
    const albedo=(.97-.59*ao(x,z))*(1-.047*lichen);
    const amount=.84-.44*forest;
    const tint=.8+lighten*.2;
    const warm=(1-forest)*(.76+.322*noise(wx*.38,wz*.446));
    const red=(r0+variation*amount-lichen*13+warm*6)*tint;
    const green=(g0+variation*amount+lichen*2)*tint;
    const blue=(b0+variation*amount-lichen*6-warm*6)*tint;
    diffuse[p]=byte(mix(r0,red*albedo,fade));
    diffuse[p+1]=byte(mix(g0,green*albedo,fade));
    diffuse[p+2]=byte(mix(b0,blue*albedo,fade));
    const nx=((normals[idx*3]-127.5)*.0077+(fracture[fq+1]-127.5)*.0045)*fade;
    const nz=((normals[idx*3+1]-127.5)*.0077+(fracture[fq+2]-127.5)*.0045)*fade;
    const inv=127.5/Math.sqrt(1+nx*nx+nz*nz);
    normal[p]=byte(127.5+nx*inv);normal[p+1]=byte(127.5-nz*inv);normal[p+2]=byte(127.5+inv);
   }
  }
 }
 const encode=(bytes,quality)=>sharp(bytes,{raw:{width,height:S,channels:3}})
  .jpeg({quality,chromaSubsampling:'4:4:4'}).toBuffer();
 return Promise.all([encode(diffuse,91),encode(normal,84)]);
}
module.exports={charts,bake,contacts};
