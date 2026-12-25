// Offline export with Node.js, sharp and @napi-rs/canvas. Run after tools/build.cjs.
// The GLB uses core glTF 2.0 features and embeds all resources.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const {createCanvas,loadImage} = require('@napi-rs/canvas');
const routes = require('../data/routes.json');
const file = name => path.resolve(__dirname, '..', name);
const W = 1537, H = 1793, N = W * H, off = (W + H) * 4;
const bytes = fs.readFileSync(file('data/field.bin'));
if (bytes.length !== off + 7*N) throw Error('Run node tools/build.cjs to generate data/field.bin');
const X = new Float32Array(bytes.buffer, bytes.byteOffset, W);
const Z = new Float32Array(bytes.buffer, bytes.byteOffset + 4*W, H);
const Y = new Int16Array(bytes.buffer, bytes.byteOffset + off, N);
const trees = bytes.subarray(off + 2*N, off + 3*N);
const light = bytes.subarray(off + 3*N);
const project = (lon, lat) => [(lon - 110.08)*91860, (34.4815 - lat)*110940];
const routeCorridor = require('../game/surface.js').corridor(routes.trails,project);
const mix = (a,b,t) => a + (b-a)*t;
const clamp = (x,hi=1) => Math.min(hi,Math.max(0,x));
const smooth = x => x*x*(3-2*x);

// Keep the full resolution near the crests. Even rows elsewhere give a 4.8 m
// grid over the central mountains, smoothly widening towards the foothills.
function samples(axis, lo, hi, start, end, extra=[]) {
  const indices = [];
  for (let i=lo; i<=hi; ++i) {
    if ((axis===Z && axis[i]>-1385 && axis[i]<-1120) || !(i%2) || (start<=axis[i] && axis[i]<=end) ||
       (extra[0]<=axis[i] && axis[i]<=extra[1])) indices.push(i);
  }
  return indices;
}
const xs = samples(X,172,1364,-369,359), zs = samples(Z,172,1620,-205,527,[-720,-560]);
const cols = xs.length, rows = zs.length;
const uGrid = i => (i-xs[0])/(xs.at(-1)-xs[0]);
const vGrid = j => (j-zs[0])/(zs.at(-1)-zs[0]);
function bracket(indices, axis, p) {
  let l = 0, r = indices.length - 1;
  if (p<axis[indices[l]] || p>axis[indices[r]]) throw Error('Route outside terrain');
  while (r>l+1) {
    const m = (r+l)>>1;
    if (p<axis[indices[m]]) r=m;
    else l=m;
  }
  return [indices[l],indices[r]];
}
// Match the exact diagonal of the exported mesh, including coarser rows.
function surface(x,z) {
  const [a,b] = bracket(xs,X,x), [c,d] = bracket(zs,Z,z);
  const u=(x-X[a])/(X[b]-X[a]), v=(z-Z[c])/(Z[d]-Z[c]);
  const h = u+v<=1 ? Y[c*W+a]*(1-u-v)+Y[c*W+b]*u+Y[d*W+a]*v
                   : Y[d*W+b]*(u+v-1)+Y[d*W+a]*(1-u)+Y[c*W+b]*(1-v);
  return [x,h/10,z].map(n=>Math.round(n*10000)/10000);
}

// The procedural material is baked in grid space, so distant terrain uses
// fewer texels. World-space sampling avoids a change of rock or tree scale.
function random(i,j) {
  let x = Math.imul(i,1192747339) + Math.imul(j,194321381);
  x = Math.imul(x^(x>>>16),0x7feb352d);
  x = Math.imul(x^(x>>>15),0x846ca68b);
  return ((x^(x>>>16))>>>0)/4294967296;
}
function noise(x,z) {
  const i=Math.floor(x), j=Math.floor(z);
  const u=smooth(x-i), v=smooth(z-j);
  return mix(mix(random(i,j),random(i+1,j),u),mix(random(i,j+1),random(i+1,j+1),u),v)-.5;
}
function bilerp(arr,k,u,v,stride) {
  return mix(mix(arr[k],arr[k+stride],u),mix(arr[k+W*stride],arr[k+(W+1)*stride],u),v);
}
const rootField=new Uint8Array(N*2);
const depositRoot=require('../game/roots.js').paint(X,Z,Y,rootField);
let rootingCount=0;
const patchIndex=new Map(),rootKey=(i,j)=>i*8192+j;
function clearSite(x,z,width){
  const a=Math.floor(x/4),b=Math.floor(z/4);
  for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++){
    const patch=patchIndex.get(rootKey(i,j));
    if(patch&&patch.some(r=>(r.x-x)**2+(r.z-z)**2<Math.min(3.92,1.11+.099*(width+r.width))**2))return false;
  }
  return true;
}
function trackRoot(x,z,width,shrub=false){
  const key=rootKey(Math.floor(x/4),Math.floor(z/4));
  if(!patchIndex.has(key))patchIndex.set(key,[]);
  patchIndex.get(key).push({x,z,width});
  depositRoot(x,surface(x,z)[1],z,width,shrub);
  rootingCount++;
}
async function bake() {
  // The base-colour texture is deliberately free of directional shadows.
  // Bake the two gravity-aligned wall charts, the rock bed and the local
  // horizon/foliage occlusion. The host game may provide its own sun.
  const S=8192,rgb=Buffer.alloc(S*S*3);
  const gray = name => sharp(file('assets/'+name+'.jpg')).resize(1024,1024).greyscale().raw().toBuffer();
  const [cliff,stone,atlas,canopy]=await Promise.all([
    gray('cliff-diff'),gray('stone'),
    sharp(file('assets/runoff.jpg')).extractChannel(0).raw().toBuffer(),
    sharp(file('assets/canopy.jpg')).resize(1024,1024).extractChannel(0).raw().toBuffer()
  ]);
  const index=(x,y,bits=1023)=>(Math.floor(x)&bits)+(Math.floor(y)&bits)*(bits+1);
  const layer=fs.readFileSync(file('data/weather.bin'));
  if(layer.length!==4*N)throw Error('Runoff layer must match terrain dimensions');
  const joint=(u,v)=>atlas[index(u*2048,-v*2048,2047)]-168;
  for(let py=0,p=0;py<S;py++){
    const b=mix(zs[0],zs.at(-1),(py+.5)/S),j=Math.floor(b),v=b-j;
    const z=mix(Z[j],Z[j+1],v);
    for(let px=0;px<S;px++){
      const a=mix(xs[0],xs.at(-1),(px+.5)/S),i=Math.floor(a),u=a-i;
      const x=mix(X[i],X[i+1],u),k=j*W+i,h=bilerp(Y,k,u,v,1)*.1;
      const dx=.1*mix(Y[k+1]-Y[k],Y[k+W+1]-Y[k+W],v)/(X[i+1]-X[i]);
      const dz=.1*mix(Y[k+W]-Y[k],Y[k+W+1]-Y[k+1],u)/(Z[j+1]-Z[j]);
      const ny=1/Math.sqrt(1+dx*dx+dz*dz);
      const rise=smooth(clamp((.86-ny)/.41));
      const fine=random(px,py)-.5;
      const small=noise(x*.419,z*.41),medium=noise(x*.071,z*.082);
      const broad=noise(x*.0154,z*.014);
      const canopyTop=canopy[index((x+.13*h+6*broad)*7.25,(z-.19*h)*-7.25)]/255-.51;
      const cover=bilerp(trees,k,u,v,1)/255;
      const border=cover+medium*.45+small*.32+canopyTop*.692+fine*.096-.31*rise;
      const f=smooth(clamp((border-.186)/.574))*smooth(clamp(cover*4.7));
      const under=bilerp(rootField,k*2,u,v,2)/255,tuft=bilerp(rootField,k*2+1,u,v,2)/255;
      const hold=smooth(clamp((tuft+.364*small+.718*canopyTop+.174*medium-.18)/.55))*smooth(clamp((tuft-.05)/.51));
      const forest=Math.max(f*(.055+.945*smooth(clamp((ny-.31)/.42))),.84*hold);
      const ao=bilerp(light,k*4+3,u,v,4)/255;
      const wet=bilerp(layer,k*4,u,v,4)/255;
      const crown=(bilerp(layer,k*4+1,u,v,4)+bilerp(layer,k*4+2,u,v,4)+bilerp(layer,k*4+3,u,v,4))/765;
      const occlusion=(.641+.359*ao)*(1-.181*crown)*(1-.198*under);
      let r=0,g=0,blue=0;
      if(forest<1){
        const warp=medium*.918+broad*6.8+small*.36;
        const up=h-1950+13.6*broad;
        const wx=dx**4,wz=dz**4,den=wx+1+wz;
        const texX=joint((z+warp+.041*up)/211+.563,(up-.16*x)/357+.113);
        const texZ=joint((x+warp-.031*up)/238+.142,(up+.125*z)/287+.437);
        const texY=joint((.91*x-.414*z)/69,(.414*x+.91*z)/69);
        const line=(wx*texX+wz*texZ+texY)/den;
        const stripe=cliff[index((z+x+warp)*13,-h*5)]-75;
        const grit=stone[index((x+z)*29,(z-x+h)*39)]-108;
        const oxide=smooth(clamp((.25+.62*broad+.387*medium+.23*small)*1.38));
        const slot=(1-.32*wet)*(1-.139*rise*oxide);
        const val=(164+rise*13+smooth(clamp((h-1100)/945))*10+
          (.451+.376*rise)*line+.684*stripe+.68*grit+fine*16+medium*21+broad*26)*slot;
        // Isolated ledges cut across the vertical weathering. Iron staining
        // remains confined to the recessed lip, leaving the slab above pale.
        const plane=h+.244*x-.146*z+medium*2.92+small*.78;
        const band=(plane+broad*7.14)/17.69,row=Math.floor(band);
        const scar=band-row-.5-.281*noise((x+.33*z)/27,plane/15.1)-.152*Math.sin(2.39*row);
        const flank=rise*smooth(clamp(.241+1.08*noise((z-.41*x)/28,plane/13.5)+medium*.85+broad*.53));
        const lip=flank*(1-smooth(clamp((Math.abs(scar)-.004)/.022)));
        const recess=flank*(1-smooth(clamp(Math.abs(scar+.029)/.057)));
        const rim=flank*(1-smooth(clamp(Math.abs(scar-.023)/.046)));
        const stain=recess*(.22+.63*oxide);
        const plate=val+rim*13-lip*42-recess*13;
        r=plate*1.023+oxide*2+stain*21;g=plate-stain*12;blue=plate*.976-oxide*4-stain*32;
      }
      if(forest>0){
        const l=1.02+medium*.296+broad*.373+small*.291+fine*.248+canopyTop*1.097;
        const tint=noise(.006*x,.006*z)+.481*medium+clamp((1550-h)/950)*.263;
        r=mix(r,(50+tint*33)*l,forest);
        g=mix(g,(70+tint*22)*l,forest);
        blue=mix(blue,(45-tint*7)*l,forest);
      }
      rgb[p++]=clamp(r*occlusion,255);
      rgb[p++]=clamp(g*occlusion,255);
      rgb[p++]=clamp(blue*occlusion,255);
    }
  }
  return sharp(rgb,{raw:{width:S,height:S,channels:3}}).jpeg({quality:92,chromaSubsampling:'4:4:4'}).toBuffer();
}

const gltf={
  asset:{version:'2.0',generator:'Huashan terrain exporter 3.1',
    copyright:[
      'AW3D30 (JAXA) via OpenTopography, https://doi.org/10.5069/G94M92HB, https://earth.jaxa.jp/en/data/policy/.',
      'Terrain produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.',
      'The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.',
      'OpenFreeMap © OpenMapTiles, data from © OpenStreetMap contributors, https://www.openstreetmap.org/copyright (ODbL 1.0).'
    ].join(' ')},
  scene:0,scenes:[{name:'华山五峰',nodes:[]}],nodes:[],meshes:[],materials:[],
  images:[],textures:[],bufferViews:[],accessors:[],buffers:[{byteLength:0}]
};
const chunks=[];
const add=(array,value)=>array.push(value)-1;
function view(array,target) {
  const byteOffset=gltf.buffers[0].byteLength;
  const src=Buffer.from(array.buffer,array.byteOffset,array.byteLength);
  const padding=(-src.length)&3;
  chunks.push(src,Buffer.alloc(padding));
  gltf.buffers[0].byteLength+=src.length+padding;
  return add(gltf.bufferViews,{buffer:0,byteOffset,byteLength:src.length,target});
}
function accessor(data,dim,normalized=false,position=false) {
  const componentType={Float32Array:5126,Uint32Array:5125,Uint16Array:5123,Uint8Array:5121}[data.constructor.name];
  const acc={bufferView:view(data,dim===1?34963:34962),componentType,
    count:data.length/dim,type:['','SCALAR','VEC2','VEC3','VEC4'][dim]};
  if (normalized) acc.normalized=true;
  if (position) {
    acc.min=[Infinity,Infinity,Infinity];acc.max=[-Infinity,-Infinity,-Infinity];
    for (let i=0;i<data.length;++i) {
      acc.min[i%3]=Math.min(data[i],acc.min[i%3]);
      acc.max[i%3]=Math.max(data[i],acc.max[i%3]);
    }
  }
  return add(gltf.accessors,acc);
}
const closeup=require('./crest-material.cjs');
const tiles=closeup.charts({routes,project,surface,xs,zs,X,Z});
const featuresForAO=new Map();
function feature(id,geometry,rotation,offset) {
  if(!featuresForAO.has(id))featuresForAO.set(id,[]);
  featuresForAO.get(id).push({geometry,rotation,offset});
}
async function terrain(terrainTexture) {
  const materials=[];
  await closeup.contacts(tiles,featuresForAO,surface);
  for(const layer of ['main','ridge','extra']){
    const ridge=layer==='ridge';
    const atlas=await closeup.bake({tiles:layer==='extra'?{...tiles,result:tiles.extra}:tiles,features:featuresForAO,terrainTexture,xs,zs,surface,noise,random},ridge);
    console.log('Baked high-resolution albedo and normal maps:',layer);
    const title=ridge?'苍龙岭':layer==='extra'?'岩台与院落':'峰顶与金锁关';
    const textureIds=atlas.map((image,i)=>{
      const source=add(gltf.images,{name:title+(i?' · 法线':' · 花岗岩'),mimeType:'image/jpeg',bufferView:view(image)});
      return add(gltf.textures,{source,sampler:0});
    });
    materials.push(add(gltf.materials,{name:title+' · 风化岩面',
      pbrMetallicRoughness:{baseColorTexture:{index:textureIds[0]},metallicFactor:0,roughnessFactor:.91},
      normalTexture:{index:textureIds[1],scale:.79}}));
  }
  // Use world-scale rock detail on the broad slopes. The base colour stays
  // on the continuous DEM grid. A second UV set follows the dominant face,
  // so rock relief on a sheer wall has the same density as on a flat ledge.
  const rockSampler=add(gltf.samplers,{wrapS:10497,wrapT:10497,magFilter:9729,minFilter:9987});
  function rockTexture(path,name){
    const source=add(gltf.images,{name,mimeType:'image/jpeg',bufferView:view(fs.readFileSync(file(path)))});
    return add(gltf.textures,{source,sampler:rockSampler});
  }
  const rockN=rockTexture('assets/cliff-detail.jpg','山体 · 岩壁法线');
  const rockARM=rockTexture('assets/cliff-arm.jpg','山体 · 岩隙遮蔽与粗糙度');
  gltf.materials[0].normalTexture={index:rockN,texCoord:1,scale:1.04};
  gltf.materials[0].occlusionTexture={index:rockARM,texCoord:1};
  gltf.materials[0].pbrMetallicRoughness.metallicRoughnessTexture={index:rockARM,texCoord:1};
  const primitives=[];
  // Each terrain cell is emitted exactly once. Neighbouring strips have
  // identical positions and normals on their common edge, even across UV seams.
  function part(rects,detailed){
    const positions=[],normals=[],tangents=[],tex=[],wallUV=[],indices=[];
    for(const rect of rects){
      const {l,r,t,b}=rect;
      const cache=new Map();
      function vertex(a,v,plane){
        const id=(a+v*cols)*5+plane+2;
        if(cache.has(id))return cache.get(id);
        const c=positions.length/3, i=xs[a],j=zs[v],k=i+j*W;
        cache.set(id,c);
        positions.push(X[i],Y[k]/10,Z[j]);
        const dx=(Y[k-1]-Y[k+1])*.1/(X[i+1]-X[i-1]);
        const dz=(Y[k-W]-Y[k+W])*.1/(Z[j+1]-Z[j-1]);
        const s=1/Math.sqrt(1+dx*dx+dz*dz);
        normals.push(dx*s,s,dz*s);
        const x=X[i],y=Y[k]*.1,z=Z[j],axis=Math.abs(plane);
        if(!detailed){
          const u=axis===1?z:x,v=axis?-y:z;
          wallUV.push((u+2.7*noise(u/23,v/34))/57,(v+3.1*noise(v/26,-u/17))/65);
        }
        // Orthogonal tangent for U with the bitangent sign pointing along V.
        // On vertical patches V points down. On horizontal patches it is +Z.
        if(axis===1){
          const den=Math.abs(dx)<1.e-5?Math.sign(plane)*1.e-5:dx;
          const q=-dz/den,k=1/Math.sqrt(1+q*q);
          tangents.push(q*k,0,k,Math.sign(plane));
        }else if(axis===2){
          const den=Math.abs(dz)<1.e-5?Math.sign(plane)*1.e-5:dz;
          const q=-dx/den,k=1/Math.sqrt(1+q*q);
          tangents.push(k,0,q*k,-Math.sign(plane));
        }else{
          const q=1/Math.sqrt(1+dx*dx);
          tangents.push(q,-dx*q,0,-1);
        }
        const uv=detailed?rect.uv(X[i],Z[j]):[uGrid(i),vGrid(j)];
        tex.push(Math.round(65535*uv[0]),Math.round(65535*uv[1]));
        return c;
      }
      for(let j=t;j<b;j++)for(let i=l;i<r;i++){
        if(!detailed&&tiles.used[i+j*cols])continue;
        let p=0,q=0;
        if(!detailed){
          const x=xs[i],u=xs[i+1],z=zs[j],v=zs[j+1];
          const a=Y[x+z*W],b=Y[x+v*W],c=Y[u+z*W],d=Y[u+v*W];
          const U=.1/(X[u]-X[x]),V=.1/(Z[v]-Z[z]);
          const dx0=(a-c)*U,dz0=(a-b)*V,dx1=(b-d)*U,dz1=(c-d)*V;
          const dominant=(x,z)=>Math.max(Math.abs(x),Math.abs(z))<=1?0:Math.abs(x)>Math.abs(z)?Math.sign(x):Math.sign(z)*2;
          const coarse=dominant(.5*(dx0+dx1),.5*(dz0+dz1));
          // Share the chart unless one face of a folded cell would collapse
          // or reverse direction. Remap just that face to its stronger axis.
          function stable(dx,dz){
            const along=coarse===0?1:Math.abs(coarse)===1?coarse*dx:coarse*.5*dz;
            return along>=.55*Math.sqrt(1+dx*dx+dz*dz)?coarse:dominant(dx,dz);
          }
          p=stable(dx0,dz0);q=stable(dx1,dz1);
        }
        const A=vertex(i,j,p),B=vertex(i,j+1,p),C=vertex(i+1,j,p),D=vertex(i+1,j+1,q);
        if(p===q)indices.push(A,B,C,C,B,D);
        else indices.push(A,B,C,vertex(i+1,j,q),vertex(i,j+1,q),D);
      }
    }
    if(positions.length>65535*3){
      const {l,r,t,b}=rects[0],mid=(t+b)>>1;
      if(detailed||t>=mid)throw Error('16-bit terrain index overflow');
      part([{l,r,t,b:mid}],false);
      part([{l,r,t:mid,b}],false);return;
    }
    const attributes={POSITION:accessor(new Float32Array(positions),3,false,true),
      NORMAL:accessor(new Float32Array(normals),3),TEXCOORD_0:accessor(new Uint16Array(tex),2,true)};
    attributes.TANGENT=accessor(new Float32Array(tangents),4);
    if(!detailed)attributes.TEXCOORD_1=accessor(new Float32Array(wallUV),2);
    primitives.push({material:detailed||0,indices:accessor(new Uint16Array(indices),1),attributes});
  }
  const step=Math.floor(65535/cols*.6)-1;
  for(let top=0;top<rows-1;top+=step)part([{l:0,r:cols-1,t:top,b:Math.min(top+step,rows-1)}],false);
  part(tiles.result,materials[0]);part(tiles.ridge,materials[1]);part(tiles.extra,materials[2]);
  const triangles=primitives.reduce((total,p)=>total+gltf.accessors[p.indices].count/3,0);
  if(triangles!==(cols-1)*(rows-1)*2)throw Error('Incomplete terrain');
  return add(gltf.meshes,{name:'华山岩体',primitives});
}

function paintedMaterial(name,canvas,leaves=false) {
  // Detect empty glyph cells before baking any of the architectural plaques.
  if(['金鎖關','玉女祠','翠云宫','金天宫','聖靈華夏','真武殿','擦耳崖','東峯','南天門'].includes(name)){
    const w=canvas.width,h=canvas.height,n=[...name].length,vertical=h>w;
    const ctx=canvas.getContext('2d'),background=ctx.getImageData(1,1,1,1).data;
    for(let i=0;i<n;i++){
      const x=vertical?.14*w:(i+.12)*w/n,y=vertical?(i+.12)*h/n:.14*h;
      const part=ctx.getImageData(x,y,.73*w/(vertical?1:n),.73*h/(vertical?n:1)).data;
      let drawn=0;
      for(let j=0;j<part.length;j+=4)drawn+=Math.abs(part[j]-background[0])>58;
      if(drawn<part.length*.009)throw Error('Missing Chinese glyph in '+name+', visual slot '+(i+1));
    }
  }
  // Keep the entire UV range, with power-of-two texels for mipmapped samplers
  // in older game importers. The mesh plane preserves the intended aspect.
  const nextSize=n=>2**Math.ceil(Math.log2(n));
  const w=nextSize(canvas.width),h=nextSize(canvas.height);
  if(canvas.width!==w||canvas.height!==h){
    const dst=createCanvas(w,h),ctx=dst.getContext('2d');
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
    ctx.drawImage(canvas,0,0,w,h);canvas=dst;
  }
  const png=canvas.toBuffer('image/png');
  const source=add(gltf.images,{name,mimeType:'image/png',bufferView:view(png)});
  const index=add(gltf.textures,{source,sampler:0});
  const material={name,pbrMetallicRoughness:{baseColorTexture:{index},metallicFactor:0,roughnessFactor:1}};
  if (leaves) Object.assign(material,{doubleSided:true,alphaMode:'MASK',alphaCutoff:.36});
  return add(gltf.materials,material);
}
async function encodeGrain(map,name) {
  const granite=map.image.getContext('2d').getImageData(0,0,1024,1024);
  const lut=Array.from({length:256},(_,i)=>Math.round(255*Math.pow(i/255,1/2.2)));
  for (let i=0;i<granite.data.length;i+=4)for(let k=0;k<3;k++)granite.data[i+k]=lut[granite.data[i+k]];
  const jpeg=await sharp(granite.data,{raw:{width:1024,height:1024,channels:4}}).jpeg({quality:90}).toBuffer();
  const source=add(gltf.images,{name,mimeType:'image/jpeg',bufferView:view(jpeg)});
  return add(gltf.textures,{source});
}
const sitesAPI=require('../game/sites.js');
const siteLight=require('./site-light.cjs');
const anchors=Object.fromEntries(routes.nodes.map(p=>{
 const [x,y,z]=surface(...project(p.lon,p.lat));return [p.id,{x,y,z}];
}));
const sites=sitesAPI.locate(anchors,(x,z)=>surface(x,z)[1]);
const approaches=[];
const forestSites=[...tiles.result,...tiles.extra];
function attachContact(geo,rotation,c){
 for(const p of forestSites){
  const offset=[c.x-p.x,c.y-p.y,c.z-p.z];
  if(Math.hypot(offset[0],offset[2])<40)feature(p.id,geo,rotation,offset);
 }
}
// Preserve individual landmark origins, normalised per-vertex tints, and all
// inscriptions on both faces. All image resources are embedded, including UVs
// on the irregular stone cuts, not only the first plaque of each building.
async function exportSites(){
  global.window={THREE:require('../three.min.js')};
  global.document={createElement:()=>createCanvas(4,4)};
  require('../landmarks.js');require('../summits.js');
  const T=window.THREE;
  const [stone,rock,chips,grain]=await Promise.all(['stone','cliff-diff','rock_04','rock_surface'].map(n=>loadImage(file('assets/'+n+'.jpg'))));
  const spray=createCanvas(768,768),sg=spray.getContext('2d');
  sg.drawImage(await loadImage(file('assets/sprig.webp')),0,0,768,768);
  const samples=sg.getImageData(0,0,768,768);
  for(let i=0;i<samples.data.length;i+=4){
    const l=Math.round(255*Math.pow(samples.data[i]/255,.4545));
    samples.data[i]=samples.data[i+1]=samples.data[i+2]=l;
  }
  sg.putImageData(samples,0,0);
  window.huashanNeedles=new T.CanvasTexture(spray);
  const masonry=window.huashanMasonry=window.weatheredGranite(stone,rock,true,chips,grain);
  gltf.materials[1].pbrMetallicRoughness.baseColorTexture={index:await encodeGrain(masonry,'风化石料与木构')};
  const map=window.weatheredGranite(stone,rock,false,chips,grain);
  const index=await encodeGrain(map,'风化花岗岩');
  const rockMat=add(gltf.materials,{name:'峰顶花岗岩',doubleSided:true,pbrMetallicRoughness:{baseColorTexture:{index},metallicFactor:0,roughnessFactor:.9}});
  const silkMat=add(gltf.materials,{name:'祈愿绸 · 风折',doubleSided:true,pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:.904}});
  const ironMat=add(gltf.materials,{name:'铁索与同心锁',doubleSided:true,pbrMetallicRoughness:{metallicFactor:.08,roughnessFactor:.65}});
  const railMat=add(gltf.materials,{name:'苍龙岭 · 金属栏杆',doubleSided:true,pbrMetallicRoughness:{metallicFactor:.41,roughnessFactor:.43}});
  const ridge=require('../game/ridge.js'),profile=ridge.profile(routes);
  const stairs=require('../ridge-mesh.js')(T,ridge.create(profile),map);
  const children=[],boards=new Map();
  for (const id of [...Object.keys(sites),'ridge']){
    const stairway=id==='ridge',p=sites[id];
    const c=stairway?stairs.position:new T.Vector3(p.x,p.y,p.z);
    const group=stairway?stairs:p.kind?window.makeHuashanLandmark(p.kind):
      window.makeHuashanCrest(p,c,(x,z)=>surface(x,z)[1],map);
    if(p?.kind)group.rotation.y=p.yaw;
    if(!stairway){
      siteLight.bake(id,group);
      sitesAPI.shade(id,group,siteLight.results);
    }
    const primitives=[];
    for(const obj of group.children){
      obj.updateMatrix();
      const g=obj.geometry.clone().applyMatrix4(obj.matrix);
      const {position,normal,color,uv}=g.attributes;
      if(!stairway)attachContact(g,group.rotation.y,c);
      const texture=obj.material.map;
      let material=stairway&&primitives.length===1?railMat:ironMat;
      if(obj.name==='祈愿绸 · 风折')material=silkMat;
      else if(texture===map)material=rockMat;
      else if(texture===masonry)material=1;
      else if(texture===window.huashanNeedles)material=paintedMaterial(obj.name,spray,true);
      else if(texture?.name==='玉女峰 · 花岗岩晶斑'){
        const index=await encodeGrain(texture,texture.name);
        material=add(gltf.materials,{name:texture.name,doubleSided:true,
          pbrMetallicRoughness:{baseColorTexture:{index},metallicFactor:0,roughnessFactor:obj.material.roughness}});
      }
      else if(texture){
        const key=obj.name+'_'+id;
        if(!boards.has(key)){
          const mat=paintedMaterial(obj.name,texture.image);
          gltf.materials[mat].doubleSided=true;
          gltf.materials[mat].pbrMetallicRoughness.roughnessFactor=obj.material.roughness;
          boards.set(key,mat);
        }
        material=boards.get(key);
      }
      for(let j=0;j<normal.array.length;j+=3){
        if(!Number.isFinite(position.array[j]+position.array[j+1]+position.array[j+2]))throw Error('Nonfinite coordinate in '+id);
        if(Math.hypot(normal.array[j],normal.array[j+1],normal.array[j+2])<1e-5)normal.array[j+1]=1;
      }
      const attrs={POSITION:accessor(position.array,3,false,true),NORMAL:accessor(normal.array,3)};
      if(texture){
        for(let j=1;j<uv.array.length;j+=2)uv.array[j]=1-uv.array[j];
        attrs.TEXCOORD_0=accessor(uv.array,2);
      }
      if(color&&obj.material.vertexColors){
        const bytes=new Uint8Array(4*color.count);
        for(let j=0;j<color.count;j++){
          for(let m=0;m<3;m++)bytes[4*j+m]=clamp(Math.round(color.array[j*3+m]*255),255);
          bytes[4*j+3]=255;
        }
        attrs.COLOR_0=accessor(bytes,4,true);
      }
      primitives.push({material,indices:accessor(g.index.array,1),attributes:attrs});
    }
    const name=stairway?group.name:p.name;
    const mesh=add(gltf.meshes,{name,primitives});
    const extras=stairway?{stairProfile:profile}:{siteId:id,area:p.area,photoRefs:p.refs,positionQuality:p.mapped?'mapped-centre':'interpretive'};
    if(group.userData.treadGuide){
      const guide=group.userData.treadGuide;
      approaches.push(require('../game/approach.js').place(id,c,group.rotation.y,guide));
      extras.treadGuide=guide;
    }
    children.push(add(gltf.nodes,{name,mesh,translation:c.toArray(),rotation:group.quaternion.toArray(),extras}));
  }
  siteLight.save();
  return add(gltf.nodes,{name:'五峰建筑、碑刻与山道',children});
}


// Keep low vegetation and rubble separate from the walkable surface.
function foreground(){
  const T=window.THREE,groundCover=require('../scrub.js');
  const api=require('../game/ridge.js'),ridge=api.create(api.profile(routes));
  const ids=routes.nodes.filter(p=>p.id==='jinsuo'||p.alias);
  const materials=[gltf.materials.findIndex(m=>m.name==='峰顶花岗岩'),add(gltf.materials,
    {name:'岩缝草木',doubleSided:true,pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:.96}})];
  if(materials[0]<0)throw Error('Missing granite material');
  const children=[];
  for(const p of [...ids,{id:'ridge'}]){
    const c=new T.Vector3(...(p.id==='ridge'?ridge.data.ramp[0]:surface(...project(p.lon,p.lat))));
    const group=groundCover(T,p.id,c,(x,z)=>surface(x,z)[1],routeCorridor,ridge);
    const parts=[];
    for(const obj of group.children){
      const g=obj.geometry,{position,normal,color}=g.attributes;
      if(p.id!=='ridge')feature(p.id,g,0);
      const bytes=new Uint8Array(4*color.count);
      for(let j=0;j<color.count;j++){
        for(let q=0;q<3;q++)bytes[j*4+q]=Math.round(255*clamp(color.array[j*3+q]));
        bytes[j*4+3]=255;
      }
      const attributes={POSITION:accessor(position.array,3,false,true),
        NORMAL:accessor(normal.array,3),COLOR_0:accessor(bytes,4,true)};
      if(g.attributes.uv){
        const tex=g.attributes.uv.array;
        for(let i=1;i<tex.length;i+=2)tex[i]=1-tex[i];
        attributes.TEXCOORD_0=accessor(tex,2);
      }
      const mesh=add(gltf.meshes,{name:obj.name,primitives:[
        {attributes,indices:accessor(g.index.array,1),material:materials[Number(obj.name==='岩缝草木')]}]});
      parts.push(add(gltf.nodes,{name:obj.name+' · '+p.id,mesh}));
    }
    children.push(add(gltf.nodes,{name:group.name,translation:c.toArray(),children:parts}));
  }
  return add(gltf.nodes,{name:'高山低矮植被与碎石',children});
}

// Use shared glTF meshes for real branches and sprays at the six lookouts.
// No instancing extension is required for independent editors and game engines.
async function closePines() {
  const {geometry,rng,ridgePines}=require('../pines.js');
  const nearStairs=require('../game/surface.js').stairClearance(approaches);
  const T=window.THREE;
  const leaf=await sharp(file('assets/sprig.webp')).resize(1024,1024).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  for(let n=0;n<leaf.data.length;n+=4){
    const l=clamp(Math.pow(leaf.data[n]/255,.43)*1.04);
    leaf.data[n]=leaf.data[n+1]=leaf.data[n+2]=Math.round(l*255);
  }
  const bitmap=await sharp(leaf.data,{raw:leaf.info}).png().toBuffer();
  const source=add(gltf.images,{name:'华山松针叶',mimeType:'image/png',bufferView:view(bitmap)});
  const texture=add(gltf.textures,{source,sampler:0});
  const wood=add(gltf.materials,{name:'华山松 · 枝干',pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:.91}});
  const needles=add(gltf.materials,{name:'华山松 · 针叶',doubleSided:true,alphaMode:'MASK',alphaCutoff:.36,
    pbrMetallicRoughness:{baseColorTexture:{index:texture},metallicFactor:0,roughnessFactor:.89}});
  const variants=Array.from({length:8},(_,id)=>{
    const parts=geometry(T,id).map((g,j)=>{
      const {position,normal,color,uv}=g.attributes;
      const tint=new Uint8Array(4*color.count);
      const h=.68+.28*(id%3)/2;
      for(let i=0;i<color.count;i++){
        for(let q=0;q<3;q++)tint[4*i+q]=Math.round(255*clamp(color.array[3*i+q]*(j?h:1)));
        tint[4*i+3]=255;
      }
      const attributes={POSITION:accessor(position.array,3,false,true),
        NORMAL:accessor(normal.array,3),COLOR_0:accessor(tint,4,true)};
      if(j){
        for(let v=1;v<uv.array.length;v+=2)uv.array[v]=1-uv.array[v];
        attributes.TEXCOORD_0=accessor(uv.array,2);
      }
      return {indices:accessor(g.index.array,1),material:j?needles:wood,attributes};
    });
    return add(gltf.meshes,{name:'华山松 '+(id+1),primitives:parts});
  });
  const sceneNodes=[],rnd=rng(5212);
  const planted=require('../pines.js').summitPines((x,z)=>surface(x,z)[1],routeCorridor)
    .filter(t=>!nearStairs(t.x,t.z,t.width));
  for(const tree of planted)trackRoot(tree.x,tree.z,tree.width);
  const specimens=planted.map(({x,y,z,size,width,variant,tint},i)=>add(gltf.nodes,{
    name:'崖上松 · '+(i+1),mesh:variants[variant],translation:[x,y,z],
    rotation:[0,Math.sin(tint*Math.PI),0,Math.cos(tint*Math.PI)],scale:[width,size,width]}));
  sceneNodes.push(add(gltf.nodes,{name:'崖顶与岩隙松群',children:specimens}));
  const approach={west:-50,north:141,middle:49,east:87,south:44,jinsuo:165,southGate:150,eastGate:14};
  let count=0;
  for(const c of forestSites){
    const points=[],children=[],a=(approach[c.id]??0)*Math.PI/180;
    for(let i=0;i<800&&points.length<42;i++){
      const d=12.4+Math.pow(rnd(),.87)*34,theta=rnd()*Math.PI*2;
      const x=c.x+d*Math.sin(theta),z=c.z+d*Math.cos(theta);
      if(Math.cos(theta-a)>.76 || (c.id==='jinsuo'&&Math.abs(x-c.x+.14*(z-c.z))<9.2)||routeCorridor(x,z))continue;
      if(points.some(([px,pz])=>(x-px)**2+(z-pz)**2<12))continue;
      const [u]=bracket(xs,X,x),[v]=bracket(zs,Z,z);
      if(trees[u+v*W]<Math.max(164,rnd()*256))continue;
      const y=surface(x,z)[1],yaw=rnd()*Math.PI,height=3.95+5.73*rnd(),width=height*(.84+rnd()*.44);
      if(nearStairs(x,z,width))continue;
      const variant=count%variants.length;
      children.push(add(gltf.nodes,{name:c.id+' · 松 '+String(points.length+1).padStart(2,'0'),mesh:variants[variant],
        translation:[x,y-.16,z],rotation:[0,Math.sin(yaw),0,Math.cos(yaw)],scale:[width,height,width]}));
      trackRoot(x,z,width);
      points.push([x,z]);count++;
    }
    if(children.length)sceneNodes.push(add(gltf.nodes,{name:c.id+' · 近景松林',children}));
  }
  const api=require('../game/ridge.js');
  const close=ridgePines(api.create(api.profile(routes)),(x,z)=>surface(x,z)[1],routeCorridor);
  for(const tree of close)trackRoot(tree.x,tree.z,tree.width);
  const children=close.map(({x,y,z,size,width,variant,tint},i)=>add(gltf.nodes,{
    name:'苍龙岭 · 松 '+String(i+1).padStart(2,'0'),mesh:variants[variant],
    translation:[x,y,z],rotation:[0,Math.sin(tint*Math.PI),0,Math.cos(tint*Math.PI)],scale:[width,size,width]}));
  if(children.length)sceneNodes.push(add(gltf.nodes,{name:'苍龙岭 · 松林',children}));
  console.log(count+children.length+planted.length,'close-up pines with shared geometry');
  return add(gltf.nodes,{name:'近景华山松',children:sceneNodes});
}

// Spatial batches keep ordinary glTF readers from drawing two primitives
// per individual pine. Vertex positions are tile-local, with shared palettes.
async function middlePines() {
  const {middleGeometry,rng}=require('../pines.js');
  const nearStairs=require('../game/surface.js').stairClearance(approaches);
  const types=Array.from({length:8},(_,i)=>middleGeometry(window.THREE,i));
  const leaf=await sharp(file('assets/bough.webp')).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  for(let n=0;n<leaf.data.length;n+=4){
    const l=clamp(Math.pow(leaf.data[n]/255,.45));
    leaf.data[n]=leaf.data[n+1]=leaf.data[n+2]=Math.round(255*l);
  }
  const png=await sharp(leaf.data,{raw:leaf.info}).png().toBuffer();
  const source=add(gltf.images,{name:'山腰松 · 四组侧枝',mimeType:'image/png',bufferView:view(png)});
  const texture=add(gltf.textures,{source,sampler:0});
  const materials=[
    add(gltf.materials,{name:'山腰松 · 树干',pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:.92}}),
    add(gltf.materials,{name:'山腰松 · 侧枝',doubleSided:true,alphaMode:'MASK',alphaCutoff:.28,
      pbrMetallicRoughness:{baseColorTexture:{index:texture},metallicFactor:0,roughnessFactor:.89}})
  ];
  const rnd=rng(812380),groups=new Map(),seen=new Map();
  const centers=routes.peaks.map(p=>project(p.lon,p.lat)),anchors=routes.nodes.map(p=>project(p.lon,p.lat));
  let count=0;
  for(let n=0;n<100000&&count<3600;n++){
    const [cx,cz]=centers[n%centers.length],a=rnd()*Math.PI*2,d=42+166*Math.sqrt(rnd());
    const x=cx+d*Math.cos(a),z=cz+d*Math.sin(a);
    if(routeCorridor(x,z)||anchors.some(([u,v])=>(u-x)**2+(v-z)**2<135))continue;
    if(forestSites.some(c=>(x-c.x)**2+(z-c.z)**2<43**2))continue;
    const [i,ii]=bracket(xs,X,x),[j,jj]=bracket(zs,Z,z);
    const k=i+j*W,dx=X[ii]-X[i],dz=Z[jj]-Z[j];
    const u=(x-X[i])/dx,v=(z-Z[j])/dz;
    const cover=mix(mix(trees[k],trees[ii+j*W],u),mix(trees[i+jj*W],trees[ii+jj*W],u),v)/255;
    if(cover<.29||cover<rnd())continue;
    const grade=.1*Math.hypot((Y[ii+j*W]-Y[k])/dx,(Y[i+jj*W]-Y[k])/dz);
    if(grade>2.79||grade>1.7&&rnd()<.68*(grade-1.7))continue;
    const ledge=clamp((grade-.84)*.86),shrub=ledge>.62||rnd()<.155;
    const height=(.71+.41*cover)*(3.29+7.1*rnd())*(1-.45*ledge)*(shrub?.59:.82);
    const width=(.94+rnd()*.56)*(shrub?1.45:1)*height;
    if(nearStairs(x,z,width))continue;
    const sx=Math.floor(x/3),sz=Math.floor(z/3);
    let crowded=false;
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
      const other=seen.get((sx+i)*50000+sz+j);
      if(other&&(i===0&&j===0||(other.x-x)**2+(other.z-z)**2<5))crowded=true;
    }
    if(crowded)continue;
    seen.set(sx*50000+sz,{x,z});
    const y=surface(x,z)[1]-.127-height*.036,t=rnd(),id=shrub?[2,4,6][Math.floor(rnd()*3)]:Math.floor(rnd()*8);
    const key=Math.floor(x/116)+','+Math.floor(z/116);
    if(!groups.has(key))groups.set(key,[]);
    trackRoot(x,z,width,shrub);
    groups.get(key).push({x,y,z,height,width,id,t});count++;
  }
  const children=[];
  for(const [key,instances] of groups)for(let offset=0;offset<instances.length;offset+=158){
    const batch=instances.slice(offset,offset+158),[xx,zz]=key.split(',').map(n=>Number(n)*116+58);
    const yy=Math.round(batch.reduce((s,o)=>s+o.y,0)/batch.length);
    const name='山腰松林 · '+key+' · '+(1+offset/158);
    const primitives=materials.map((material,j)=>{
      const p=[],n=[],c=[],uv=[],idx=[];
      for(const {x,y,z,height,width,id,t} of batch){
        const g=types[id][j],a=g.attributes,f=p.length/3,sn=Math.sin(t*Math.PI*2),cs=Math.cos(t*Math.PI*2);
        const tint=[.78+.421*t,.946+.196*t,1.04-.08*t].map(s=>s*(.72+.29*t));
        for(let k=0;k<a.position.count;k++){
          const x0=a.position.getX(k)*width,z0=a.position.getZ(k)*width;
          p.push(x-xx+cs*x0+sn*z0,y-yy+a.position.getY(k)*height,z-zz+cs*z0-sn*x0);
          const nx=a.normal.getX(k)/width,ny=a.normal.getY(k)/height,nz=a.normal.getZ(k)/width,l=Math.hypot(nx,ny,nz);
          n.push((cs*nx+sn*nz)/l,ny/l,(cs*nz-sn*nx)/l);
          for(let q=0;q<3;q++)c.push(Math.round(255*clamp(a.color.array[k*3+q]*tint[q])));
          c.push(255);
          if(j)uv.push(Math.round(65535*a.uv.getX(k)),Math.round(65535*(1-a.uv.getY(k))));
        }
        for(const k of g.index.array)idx.push(f+k);
      }
      if(p.length/3>=65535)throw Error('Split foliage tile '+key);
      const attributes={POSITION:accessor(new Float32Array(p),3,false,true),NORMAL:accessor(new Float32Array(n),3),
        COLOR_0:accessor(new Uint8Array(c),4,true)};
      if(j)attributes.TEXCOORD_0=accessor(new Uint16Array(uv),2,true);
      return {attributes,indices:accessor(new Uint16Array(idx),1),material};
    });
    const mesh=add(gltf.meshes,{name,primitives});
    children.push(add(gltf.nodes,{name,mesh,translation:[xx,yy,zz],
      extras:{treeCount:batch.length,trees:batch.map(({x,z,width})=>[x,z,width])}}));
  }
  console.log(count,'middle-distance pines in',children.length,'spatial batches');
  return add(gltf.nodes,{name:'山腰松 · 分层树冠',children});
}

async function pines() {
  const nearStairs=require('../game/surface.js').stairClearance(approaches);
  // Put the first four real canopy projections on crossed cards for portability.
  const pixels=await sharp(file('assets/trees.webp')).extract({top:0,left:0,width:2048,height:512})
    .ensureAlpha().raw().toBuffer();
  const canvas=createCanvas(2048,512),ctx=canvas.getContext('2d'),img=ctx.createImageData(2048,512);
  for(let i=0;i<pixels.length;i+=4){
    const l=pixels[i]/255;
    img.data[i]=28+l*85;img.data[i+1]=39+l*98;img.data[i+2]=25+l*48;img.data[i+3]=pixels[i+3];
  }
  ctx.putImageData(img,0,0);
  let seed=412;
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);

  const material=paintedMaterial('峰顶松林',canvas,true);
  const positions=[],uv=[],normals=[],indices=[];
  const centers=routes.peaks.map(p=>project(p.lon,p.lat));
  const anchors=routes.nodes.map(p=>project(p.lon,p.lat));
  for(let n=0;n<50000 && positions.length<3600*36;n++) {
    const peak=n%centers.length;
    const [cx,cz]=centers[peak], theta=rnd()*Math.PI*2;
    const d=208+Math.pow(rnd(),.83)*243;
    const x=cx+d*Math.cos(theta),z=cz+d*Math.sin(theta);
    if(centers.some(([a,b])=>(x-a)**2+(z-b)**2<208**2)||anchors.some(([a,b])=>(x-a)**2+(z-b)**2<135))continue;
    if(routeCorridor(x,z))continue;
    if(forestSites.some(c=>(x-c.x)**2+(z-c.z)**2<43*43))continue;
    // Keep an approach to the summit hall open in front of the stairs.
    if(routes.peaks[peak].id==='west' && d<46 && (z-cz)*.825-(x-cx)*.565>d*.65)continue;
    const [i]=bracket(xs,X,x),[j]=bracket(zs,Z,z);
    if(trees[i+j*W]<Math.max(156,rnd()*255)) continue;
    const y=surface(x,z)[1]-.85, height=3.9+5.4*rnd(), halfWidth=height*(.45+.16*rnd());
    const style=Math.floor(4*rnd());
    if(nearStairs(x,z,halfWidth/.73))continue;
    trackRoot(x,z,halfWidth*2,style===2);
    for(let q=0;q<3;q++){
      const angle=theta+Math.PI*q/3;
      const dx=halfWidth*Math.cos(angle),dz=halfWidth*Math.sin(angle);
      const o=positions.length/3;
      for(const [side,v] of [[-1,0],[1,0],[1,1],[-1,1]]){
        positions.push(x+side*dx,y+v*height,z+side*dz);
        const nx=.43*side*Math.cos(angle),nz=.43*side*Math.sin(angle);
        normals.push(nx,Math.sqrt(1-.43**2),nz);
        uv.push(Math.round((style+(side+1)*.5)*65535/4),(1-v)*65535);
      }
      indices.push(o,o+1,o+2,o,o+2,o+3);
    }
  }
  const attributes={POSITION:accessor(new Float32Array(positions),3,false,true),
    NORMAL:accessor(new Float32Array(normals),3),TEXCOORD_0:accessor(new Uint16Array(uv),2,true)};
  const mesh=add(gltf.meshes,{name:'松林',primitives:[{attributes,indices:accessor(new Uint16Array(indices),1),material}]});
  return add(gltf.nodes,{name:'峰顶松林',mesh});
}

// Portable fallback for the more extensive forest in the interactive world.
// Each 384 m cell gets a local origin so that a game can cull whole valleys.
async function valleyPines(){
  const {corridor,stairClearance}=require('../game/surface.js');
  const batches=require('./valley.cjs')({X,Z,Y,W,trees,xs,zs,bracket,surface,
    route:corridor(routes.trails,project,16),nearStairs:stairClearance(approaches),sites:forestSites,
    peaks:routes.peaks.map(p=>project(p.lon,p.lat)),anchors:routes.nodes.map(p=>project(p.lon,p.lat)),
    keep:clearSite,scatter:trackRoot,random:require('../pines.js').rng,noise});
  const chart=await sharp(file('assets/trees.webp')).ensureAlpha().raw().toBuffer();
  const canvas=createCanvas(2048,1024),ctx=canvas.getContext('2d'),img=ctx.createImageData(2048,1024);
  for(let i=0;i<chart.length;i+=4){
    const l=chart[i]/255;
    img.data[i]=28+78*l;img.data[i+1]=39+93*l;img.data[i+2]=29+56*l;img.data[i+3]=chart[i+3];
  }
  ctx.putImageData(img,0,0);
  const material=paintedMaterial('谷坡林冠',canvas,true);
  const children=[];
  let total=0;
  for(const {center,size,position,normal,color,uv,indices,east,south} of batches){
    const name='谷坡林冠 · '+east+' '+south;
    const attributes={POSITION:accessor(position,3,false,true),NORMAL:accessor(normal,3),
      COLOR_0:accessor(color,4,true),TEXCOORD_0:accessor(uv,2,true)};
    const mesh=add(gltf.meshes,{name,primitives:[{attributes,indices:accessor(indices,1),material}]});
    const extras={role:'valley-canopy',crowns:size,east,south,cellSize:384};
    children.push(add(gltf.nodes,{name,mesh,translation:center,extras}));
    total+=size;
  }
  console.log(total,'valley crowns in',children.length,'independent cells');
  return add(gltf.nodes,{name:'远谷林带',children,extras:{role:'forest-layer',crowns:total}});
}

async function waypoints() {
  gltf.scenes[0].nodes.push(await exportSites());
  const children=routes.nodes.map(n=>{
    const node={name:n.alias?n.name+' · '+n.alias:n.name,translation:surface(...project(n.lon,n.lat)),extras:n};
    return add(gltf.nodes,node);
  });
  // Preserve the geographic polylines, plus editable, terrain-conforming samples
  // in model coordinates. No line primitives obscure the model on import.
  const trace=require('../game/surface.js').trace;
  const sampleLeg=trace(xs.map(i=>X[i]),zs.map(j=>Z[j]),project,surface,3);
  const trails=routes.trails.map(sampleLeg);
  const extras={...routes.metadata,originWGS84:[110.08,34.4815],axes:'east, elevation, south',
    metresPerDegree:[91860,110940],trails};
  return add(gltf.nodes,{name:'登山路线',children,extras});
}

// Optional named cameras for DCC tools, in the same frame as the terrain.
// No lights are imported, so this model can share the game's own day cycle.
function viewpoints() {
  const T=window.THREE;
  gltf.cameras=[];
  function camera(name,eye,target,fov,near){
    const c=new T.PerspectiveCamera(fov,1,near,26000);
    c.position.fromArray(eye);c.lookAt(...target);
    const camera=add(gltf.cameras,{type:'perspective',name,perspective:{
      yfov:fov*Math.PI/180,znear:near,zfar:c.far}});
    gltf.scenes[0].nodes.push(add(gltf.nodes,{camera,name,translation:eye,rotation:c.quaternion.toArray()}));
  }
  const angles={north:[-25,-40,19,407],east:[-23,72,13,362],middle:[-9,19,16,152],
   south:[-40,55,17,615],west:[-29,-48,14,480],jinsuo:[.89,158,11,24.2]};
  function orbit(name,[x,y,z],[dy,az,el,r]){
    const a=az*Math.PI/180,e=el*Math.PI/180,h=r*Math.cos(e);
    camera(name,[x+h*Math.sin(a),y+dy+r*Math.sin(e),z+h*Math.cos(a)],[x,y+dy,z],36,Math.max(.13,r*.001));
  }
  orbit('五峰全景',[-36,1836,-396],[0,-150,5.45,2320]);
  for(const [id,angle] of Object.entries(angles)){
    const p=routes.nodes.find(n=>n.id===id);
    orbit(p.name+' · 取景',surface(...project(p.lon,p.lat)),angle);
  }
  const api=require('../game/ridge.js'),ridge=api.create(api.profile(routes));
  for(const back of [false,true]){
    const s=ridge.sample(back?449:254),[x,y,z]=s.position;
    const a=s.yaw+(back?Math.PI:0),e=back?-.46:Math.atan(s.grade)-.21;
    camera(back?'苍龙岭 · 回望':'苍龙岭 · 上行',[x,y+1.58,z],
       [x+Math.sin(a),y+1.58+Math.tan(e),z+Math.cos(a)],68,.1);
  }
  const views=sitesAPI.views.map(view=>{
    const [x,y,z,a,e,r]=sitesAPI.camera(sites,view);
    const name=routes.nodes.find(n=>n.id===view.area).name+' · '+(view.name==='金锁关'?'关楼正面':view.name);
    const p=a*Math.PI/180,q=e*Math.PI/180,h=r*Math.cos(q);
    const X=x+h*Math.sin(p),Z=z+h*Math.cos(p);
    const Y=Math.max(y+r*Math.sin(q),surface(X,Z)[1]+Math.min(18,r*.075));
    camera(name,[X,Y,Z],[x,y,z],36,Math.max(.18,r*.001));
    return {name,site:view.site,eye:[X,Y,Z],target:[x,y,z],glbCamera:gltf.cameras.length-1};
  });
  const result={originWGS84:[110.08,34.4815],axes:'east, elevation, south',units:'metres',
    note:'Visual reconstruction. Footprints, heights and local offsets are approximate.',
    sites:Object.values(sites),views,approaches};
  fs.writeFileSync(file('game/landmarks.json'),JSON.stringify(result,null,2)+'\n');
}
async function main() {
  if(process.argv.includes('--contact-only')){
   gltf.materials.push({},{pbrMetallicRoughness:{}});
   await exportSites();foreground();await closeup.contacts(tiles,featuresForAO,surface);return;
  }
  console.log('Baking landmark meshes and their contact shadows');
  gltf.images.push({mimeType:'image/jpeg',name:'林冠与花岗岩'});
  gltf.samplers=[{wrapS:33071,wrapT:33071}];
  gltf.textures.push({sampler:0,source:0});
  gltf.materials.push({name:'华山 · 山体',pbrMetallicRoughness:{
    baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:.94}},
    {name:'华山 · 建筑',doubleSided:true,pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:.85}});
  const route=await waypoints(),scrub=foreground();
  const stands=[await pines(),await middlePines(),await closePines(),await valleyPines()];
  console.log('Baking 8192 × 8192 terrain albedo with',rootingCount,'tree roots');
  const image=await bake();
  gltf.images[0].bufferView=view(image);
  gltf.images[0].extras={rootingCount};
  const mountain=add(gltf.nodes,{name:'华山五峰 · 地形',mesh:await terrain(image)});
  gltf.scenes[0].nodes.push(mountain,route,scrub,...stands);
  viewpoints();
  const json=Buffer.from(JSON.stringify(gltf)), pad=Buffer.alloc((-json.length)&3,32);
  const size=json.length+pad.length, len=gltf.buffers[0].byteLength;
  const header=Buffer.alloc(20), bin=Buffer.alloc(8);
  header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(28+size+len,8);
  header.writeUInt32LE(size,12);header.write('JSON',16);
  bin.writeUInt32LE(len,0);bin.write('BIN\0',4);
  const out=Buffer.concat([header,json,pad,bin,...chunks]);
  fs.writeFileSync(file('华山五峰.glb.part'),out);
  fs.renameSync(file('华山五峰.glb.part'),file('华山五峰.glb'));
  console.log({cols,rows,triangles:(cols-1)*(rows-1)*2,textureBytes:image.length,bytes:out.length});
}
main().catch(e=>{ console.error(e);process.exitCode=1; });
