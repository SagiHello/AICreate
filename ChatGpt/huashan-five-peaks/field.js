'use strict';
// A single local, metric frame shared by the mesh, points of interest and gameplay.
const HUAS = (() => {
 const T=THREE,W=1537,H=1793,N=W*H,clamp=T.MathUtils.clamp;
 const local=(lon,lat)=>[(lon-110.08)*91860,(34.4815-lat)*110940];
 const gps=(x,z)=>[x/91860+110.08,34.4815-z/110940];
 const find=(arr,x)=>{
  let lo=0,hi=arr.length-1;
  while(hi-lo>1){let mid=(lo+hi)>>1;if(arr[mid]>x)hi=mid;else lo=mid;}
  return lo;
 };
 async function load(data){
  const inflate=async(str)=>{
   const raw=atob(str),packed=new Uint8Array(raw.length);
   for(let i=0;i<raw.length;i++)packed[i]=raw.charCodeAt(i);
   const stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate'));
   return new Response(stream).arrayBuffer();
  };
  const [buf,layer]=await Promise.all([inflate(data.field),inflate(data.weather)]);
  if(layer.byteLength!==N*4)throw new Error('山体汇流与林线阴影数据不完整');
  const weather=new Uint8Array(layer);
  const off=(W+H)*4,X=new Float32Array(buf,0,W),Z=new Float32Array(buf,W*4,H),
   Y=new Int16Array(buf,off,N),veg=new Uint8Array(buf,off+2*N,N),light=new Uint8Array(buf,off+3*N,4*N);
  // Matches triangle diagonals at the finest mesh resolution.
  function height(x,z){
   const i=find(X,x),j=find(Z,z),k=j*W+i;
   const a=clamp((x-X[i])/(X[i+1]-X[i]),0,1),b=clamp((z-Z[j])/(Z[j+1]-Z[j]),0,1);
   return .1*(a+b<=1 ? Y[k]*(1-a-b)+Y[k+1]*a+Y[k+W]*b :
    Y[k+W+1]*(a+b-1)+Y[k+W]*(1-a)+Y[k+1]*(1-b));
  }
  function point(lon,lat){
   const [x,z]=local(lon,lat);
   return new T.Vector3(x,height(x,z),z);
  }
  // Per-root contact shade and low scrub. Both are filled by forest() before
  // the first upload, so geometry and the shader share the same root samples.
  const growth=new Uint8Array(N*2);
  return {X,Z,Y,veg,light,height,weather,point,growth};
 }
 // LOD patches preserve the fine outer ring at every level, including at a corner.
 const templates=new Map();
 function patch(size,step){
  const key=size*100+step;if(templates.has(key))return templates.get(key);
  const a=[],vertex=(x,z)=>x+z*W;
  for(let z=0;z<size;z+=step)for(let x=0;x<size;x+=step){
   let i=vertex(x,z),r=i+step,b=i+step*W,d=b+step;
   if(step===1||(x&&z&&x+step<size&&z+step<size)){a.push(i,b,r,r,b,d);continue}
   const c=i+step/2*(1+W);
   function side(k,s,border){
    if(border){for(let j=0;j<step;j++,k+=s)a.push(c,k,k+s)}
    else a.push(c,k,k+step*s);
   }
   side(i,W,!x);side(b,1,z+step===size);side(d,-W,x+step===size);side(r,-1,!z);
  }
  const arr=new Uint32Array(a);templates.set(key,arr);return arr;
 }
 function terrain(scene,field,material){
  const {X,Z,Y,veg,light}=field;
  const pos=new Float32Array(3*N),normals=new Int8Array(3*N),profile=new Int8Array(2*N);
  for(let j=0,k=0;j<H;j++)for(let i=0;i<W;i++,k++){
   const a=j?j-1:j,b=j===H-1?j:j+1,c=i?i-1:i,d=i===W-1?i:i+1;
   let nx=(Y[j*W+c]-Y[j*W+d])*.1/(X[d]-X[c]),nz=(Y[a*W+i]-Y[b*W+i])*.1/(Z[b]-Z[a]);
   const scale=127/Math.sqrt(1+nx*nx+nz*nz);
   normals[3*k]=Math.round(nx*scale);normals[3*k+1]=Math.round(scale);normals[3*k+2]=Math.round(nz*scale);
   pos[3*k]=X[i];pos[3*k+1]=Y[k]*.1;pos[3*k+2]=Z[j];
   // Curvature at the width of a local split and of a whole buttress.
   if(i>10&&i<W-11&&j>10&&j<H-11){
    const a=4*Y[k]-Y[k-2]-Y[k+2]-Y[k-2*W]-Y[k+2*W];
    const b=4*Y[k]-Y[k-10]-Y[k+10]-Y[k-10*W]-Y[k+10*W];
    const c=4*Y[k]-Y[k-7-7*W]-Y[k+7+7*W]-Y[k+7-7*W]-Y[k-7+7*W];
    profile[2*k]=Math.round(clamp(a*.0126*scale,-127,127));
    profile[2*k+1]=Math.round(clamp((b+c)*.00132*scale,-127,127));
   }
  }
  const attrs={position:new T.BufferAttribute(pos,3),normal:new T.BufferAttribute(normals,3,true),
   rootPatch:new T.BufferAttribute(field.growth,2,true),
   profile:new T.BufferAttribute(profile,2,true),weather:new T.BufferAttribute(field.weather,4,true),cover:new T.BufferAttribute(veg,1,true),irradiance:new T.BufferAttribute(light,4,true)};
  // Reuse the complete surface on a patch that meets this terrain. Interpolate
  // over the very same triangle as height(), including its baked lighting.
  field.drape=(g,blend)=>{
   const p=g.attributes.position,channels=[];
   for(const [id,src] of Object.entries(attrs)){
    if(id==='position')continue;
    const out=g.attributes[id]||new T.BufferAttribute(new src.array.constructor(p.count*src.itemSize),src.itemSize,src.normalized);
    g.setAttribute(id,out);channels.push({id,src,out});
   }
   for(let n=0;n<p.count;n++){
    const x=p.getX(n),z=p.getZ(n),i=find(X,x),j=find(Z,z);
    const a=clamp((x-X[i])/(X[i+1]-X[i]),0,1),b=clamp((z-Z[j])/(Z[j+1]-Z[j]),0,1);
    const sign=a+b<=1?1:-1,k=i+j*W+(sign===1?0:W+1);
    const u=sign===1?a:1-a,v=sign===1?b:1-b;
    for(const {id,src,out} of channels)for(let c=0;c<src.itemSize;c++){
     let value=(1-u-v)*src.getComponent(k,c)+u*src.getComponent(k+sign,c)+v*src.getComponent(k+sign*W,c);
     if(id==='normal')value=T.MathUtils.lerp(out.getComponent(n,c),value,blend[n]);
     if(id==='cover'||id==='rootPatch')value*=blend[n];
     out.setComponent(n,c,value);
    }
   }
  };
  const tiles=[],S=128;
  for(let j=0;j<H-1;j+=S)for(let i=0;i<W-1;i+=S){
   let lo=9000,hi=0;
   for(let z=j;z<=j+S;z+=5)for(let x=i;x<=i+S;x+=5){
    const y=Y[z*W+x]*.1;lo=Math.min(lo,y);hi=Math.max(hi,y);
   }
   const box=new T.Box3(new T.Vector3(X[i],lo-70,Z[j]),new T.Vector3(X[i+S],hi+70,Z[j+S]));
   const g=new T.BufferGeometry();
   for(const a in attrs)g.setAttribute(a,attrs[a]);
   g.boundingBox=box;g.boundingSphere=box.getBoundingSphere(new T.Sphere());
   const mesh=new T.Mesh(g,material);mesh.receiveShadow=true;mesh.name='岩体 '+i+','+j;
   scene.add(mesh);tiles.push({mesh,box,idx:{},base:i+j*W});
  }
  return function lod(camera,moving,still=false){
   for(const {mesh,idx,base,box} of tiles){
    const dist=box.distanceToPoint(camera.position);
    mesh.visible=dist<14500;
    if(!mesh.visible)continue;
    let s=dist<1100?1:dist<3300?2:4;
    if(box.max.x-box.min.x>680||box.max.z-box.min.z>650)s=dist<6500?1:2;
    if(field.pathPines&&!still&&dist>460)s=dist<2400?2:dist<5200?4:8;
    if(still&&dist<3900)s=1;
    if(moving&&dist>250)s=field.pathPines?Math.max(s,dist>1900?4:2):Math.min(s*(dist>1900?4:2),8);
    if(!idx[s])idx[s]=new T.BufferAttribute(patch(S,s).map(i=>i+base),1);
    mesh.geometry.setIndex(idx[s]);
   }
  };
 }
 function random(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 }
 // The far canopy and real three-dimensional trees share a seed, silhouette and location.
 function forest(scene,field,material,nodes,routeCorridor,ridge,nearStairs){
  const {X,Z,veg,light,height}=field,rnd=random(93247),groups=[];
  // First-person views need fine needles at the roadside. Use the lighter
  // boughs further up the path. Match all three distances exactly across
  // the CPU instance lists, canopy billboards and their depth pass.
  const range=field.pathPines?new T.Vector4(37,20,164,67):new T.Vector4(72,32,329,92);
  material.uniforms.treeRange={value:range};
  const surfaces=Object.values(nodes),summits=['north','west','south','east','middle'].map(k=>nodes[k]);
  const quad=new T.PlaneGeometry(1,1);
  // In the shadow pass expose each projected crown to the sun. The camera
  // may turn independently. The close-range branch meshes cast their own
  // silhouettes and must never be counted twice.
  const treeDepth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,
    side:T.DoubleSide});
  treeDepth.onBeforeCompile=shader=>{
   shader.uniforms.detailCenter=material.uniforms.detailCenter;
   shader.uniforms.middleCenter=material.uniforms.middleCenter;
   shader.uniforms.treeRange=material.uniforms.treeRange;
   shader.uniforms.treeSheet=material.uniforms.trees;
   shader.vertexShader='attribute vec3 base;attribute vec4 crown;uniform vec3 detailCenter,middleCenter;uniform vec4 treeRange;varying vec2 treeUV;\n'+shader.vertexShader;
   shader.fragmentShader='uniform sampler2D treeSheet;varying vec2 treeUV;\n'+shader.fragmentShader.replace(
    '#include <map_fragment>','if(texture2D(treeSheet,treeUV).a<.38) discard;');
   shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
     treeUV=vec2((uv.x+mod(crown.z,4.))*.25,(uv.y+1.-floor(crown.z*.25))*.5);
   `).replace('#include <project_vertex>',`
     if(distance(detailCenter,base)<treeRange.x+treeRange.y*crown.w||distance(middleCenter,base)<treeRange.z+treeRange.w*crown.w){gl_Position=vec4(3.,3.,3.,1.);return;}
     vec4 mvPosition=modelViewMatrix*vec4(base,1.);
     float cs=clamp(viewMatrix[1].z,0.,1.);
     float side=fract(crown.w*31.17)<.5?-1.:1.;
     mvPosition.x+=side*position.x*crown.y;
     mvPosition.xyz+=crown.x*mix(viewMatrix[1].xyz*uv.y,vec3(0.,uv.y-.46*cs*cs,0.),smoothstep(.14,.83,cs));
     gl_Position=projectionMatrix*mvPosition;
   `);
  };
  function nearSpot(x,z){
   return summits.some(n=>Math.abs(x-n.x)<156&&Math.abs(z-n.z)<156);
  }
  function insideApproach(x,z){
   // Leave the forecourts free of trees, including the primary sight lines.
   for(const [id,az,d] of [['west',-50,58],['north',141,40],['middle',49,40],['east',87,44],['south',44,48]]){
    const u=x-nodes[id].x,v=z-nodes[id].z,r2=u*u+v*v;
    if(r2<d*d&&(u*Math.sin(az*.01745329)+v*Math.cos(az*.01745329))>.76*Math.sqrt(r2))return true;
   }
   return false;
  }
  const meetRock=HuashanRoots.paint(X,Z,field.Y,field.growth);
  const arranged=MountainPines.summitPines(height,routeCorridor).filter(t=>!nearStairs(t.x,t.z,t.width));
  if(field.pathPines)arranged.push(...field.pathPines);
  for(let row=-13;row<4;row++)for(let col=-5;col<5;col++){
   let coords=[],style=[],lit=[],cx=col*400+200,cz=row*400+200;
   for(const {x,y,z,size,width,variant,tint} of arranged){
    if(Math.floor(x/400)!==col||Math.floor(z/400)!==row)continue;
    const k=find(X,x)+find(Z,z)*W;
    coords.push(x,y,z);style.push(size,width,variant,tint);
    lit.push(light[k*4],light[k*4+1],light[k*4+2],light[k*4+3]);
   }
   if(col===0&&row===-2){
    for(const {x,y,z,size,width,variant,tint} of MountainPines.ridgePines(ridge,height,routeCorridor)){
     const k=find(X,x)+find(Z,z)*W;
     coords.push(x,y,z);style.push(size,width,variant,tint);
     lit.push(light[k*4],light[k*4+1],light[k*4+2],light[k*4+3]);
    }
   }
   for(let i=0;i<coords.length;i+=3){
    const x=coords[i],z=coords[i+2],w=style[i/3*4+1];
    meetRock(x,height(x,z),z,w);
   }
   let number=(Math.abs(cx)<1080&&cz>-2100)?9590:2520;
   for(let i=0;i<number;i++){
    const x=cx+400*(rnd()-.5),z=cz+400*(rnd()-.5);
    const u=find(X,x),v=find(Z,z),k=u+v*W;
    const dx=X[u+1]-X[u],dz=Z[v+1]-Z[v],s=(x-X[u])/dx,t=(z-Z[v])/dz;
    const cover=((veg[k]*(1-s)+veg[k+1]*s)*(1-t)+(veg[k+W]*(1-s)+veg[k+W+1]*s)*t)/255;
    if(cover<.122||cover<rnd()||surfaces.some(n=>Math.abs(x-n.x)<10&&Math.abs(z-n.z)<10))continue;
    const crest=nearSpot(x,z);
    if(crest&&insideApproach(x,z))continue;
    const terrain=field.Y,b=s+t<=1?k:k+W+1,sign=s+t<=1?1:-1;
    const grade=.1*Math.hypot((terrain[b+sign]-terrain[b])/dx,(terrain[b+sign*W]-terrain[b])/dz);
    if(grade>3.27||grade>1.81&&rnd()<.62*(grade-1.81))continue;
    const h=height(x,z),ledge=clamp((grade-.84)*.86,0,1),shrub=ledge>.62||rnd()<.172;
    const size=(.71+.41*cover)*(3.29+7.1*rnd())*(number<3000?1.19:crest?.76:1)*(1-.45*ledge)*(shrub?.68:1);
    const width=(.94+rnd()*.56)*(shrub?1.45:1)*size;
    const variant=shrub?[2,4,6][Math.floor(rnd()*3)]:Math.floor(rnd()*8),tint=rnd();
    const gx=x-nodes.jinsuo.x,gz=z-nodes.jinsuo.z;
    if(routeCorridor(x,z)||nearStairs(x,z,width)||(gz<2&&gz>-41&&Math.abs(gx+.24*gz)<7.8)||(gz>0&&gz<32&&Math.abs(gx+.14*gz)<9.2))continue;
    meetRock(x,h,z,width,shrub,u,v);
    coords.push(x,h-.127-size*.036,z);style.push(size,width,variant,tint);
    lit.push(light[k*4],light[k*4+1],light[k*4+2],light[k*4+3]);
   }
   if(!coords.length)continue;
   const g=new T.InstancedBufferGeometry().copy(quad);
   g.setAttribute('base',new T.InstancedBufferAttribute(new Float32Array(coords),3));
   g.setAttribute('crown',new T.InstancedBufferAttribute(new Float32Array(style),4));
   g.setAttribute('irradiance',new T.InstancedBufferAttribute(new Uint8Array(lit),4,true));
   g.instanceCount=coords.length/3;g.boundingSphere=new T.Sphere(new T.Vector3(cx,height(cx,cz),cz),590);
   const mesh=new T.Mesh(g,material);mesh.name='松林';mesh.renderOrder=1;mesh.customDepthMaterial=treeDepth;scene.add(mesh);
   groups.push({mesh,count:g.instanceCount});
  }
  const close=new T.Group();close.name='近景华山松';scene.add(close);
  const wood=new T.MeshStandardMaterial({vertexColors:true,roughness:.89});
  const needles=new T.MeshLambertMaterial({vertexColors:true,map:material.uniforms.sprig.value,
    alphaTest:.37,side:T.DoubleSide,shadowSide:T.DoubleSide});
  // A spray of fine needles scatters light from both faces. Keep the skyward
  // interpolated normal on the reverse too and transmit some skylight.
  needles.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader
    .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal *= faceDirection;')
    .replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * vec3(.128,.156,.223);\n#include <opaque_fragment>');
  };
  const branches=needles.clone();
  branches.onBeforeCompile=needles.onBeforeCompile;
  branches.map=material.uniforms.bough.value;branches.alphaTest=.279;
  const midLevel=new T.Group();
  midLevel.name='山腰松林 · 中景';scene.add(midLevel);
  const middleCenter=material.uniforms.middleCenter.value;
  const models=[],capacity=246,intermediate=[],maxMids=5100;
  const look=new T.Vector3(),lastLook=new T.Vector3();
  // Keep a margin for shadows just beyond the frame. The camera may move
  // a few metres before re-packing the instance buffers.
  const frustum=new T.Frustum(),viewProj=new T.Matrix4(),bound=new T.Sphere(new T.Vector3(),field.pathPines?41:67);
  const obj=new T.Object3D(),color=new T.Color(),origin=material.uniforms.detailCenter.value;
  let previousLight=-1;
  // The climbing scene measures both real mesh levels before the first draw.
  // Keep model creation lazy in the orbit viewer.
  function prepareModels(){
   if(!models.length){
    for(let i=0;i<8;i++){
     const set=MountainPines.geometry(T,i).map((g,j)=>{
      const m=new T.InstancedMesh(g,j?needles:wood,capacity);
      m.castShadow=m.receiveShadow=true;m.frustumCulled=false;close.add(m);return m;
     });
     models.push(set);
     intermediate.push(MountainPines.middleGeometry(T,i).map((g,j)=>{
      const m=new T.InstancedMesh(g,j?branches:wood,maxMids);
      m.castShadow=m.receiveShadow=true;m.frustumCulled=false;midLevel.add(m);return m;
     }));
    }
   }
  }
  field.pineModels=()=>{
   prepareModels();
   return models.map((pair,i)=>pair.concat(intermediate[i]).map(m=>m.geometry));
  };
  function refresh(cam,useDetailed,useMiddle){
   prepareModels();
   const centers=Array(8).fill(0),mids=Array(8).fill(0);
   if(useDetailed)origin.copy(cam.position);
   if(useMiddle)middleCenter.copy(cam.position);
   lastLook.copy(look);
   frustum.setFromProjectionMatrix(viewProj.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
   for(const {mesh,count} of groups){
    if(cam.position.distanceTo(mesh.geometry.boundingSphere.center)>1120)continue;
    const {base,crown,irradiance}=mesh.geometry.attributes;
    for(let i=0;i<count;i++){
     if(base.getY(i)<-1000)continue;
     obj.position.fromBufferAttribute(base,i);
     const tint=crown.getW(i),s=crown.getX(i);
     const nearest=obj.position.distanceToSquared(origin)<(range.x+range.y*tint)**2;
     if(!nearest&&obj.position.distanceToSquared(middleCenter)>=(range.z+range.w*tint)**2)continue;
     bound.center.copy(obj.position);
     if(!frustum.intersectsSphere(bound))continue;
     const id=crown.getZ(i),counts=nearest?centers:mids,n=counts[id];
     if(n>=(nearest?capacity:maxMids))continue;
     counts[id]++;
     obj.scale.set(crown.getY(i),s,crown.getY(i));
     obj.rotation.y=tint*6.283185;obj.updateMatrix();
     const weights=material.uniforms.weights.value,glow=irradiance.getX(i)*weights.x+irradiance.getY(i)*weights.y+irradiance.getZ(i)*weights.z;
     color.setRGB(.78+.421*tint,.946+.196*tint,1.04-.08*tint).multiplyScalar((.615+.385*glow)*(.773+.349*tint));
     for(const m of (nearest?models[id]:intermediate[id])){m.setMatrixAt(n,obj.matrix);m.setColorAt(n,color)}
    }
   }
   for(const [level,nums] of [[models,centers],[intermediate,mids]])level.forEach((set,k)=>set.forEach(m=>{
    m.count=nums[k];m.visible=m.count>0;
    m.instanceMatrix.needsUpdate=true;
    if(m.instanceColor)m.instanceColor.needsUpdate=true;
   }));
  }
  return (cam,moving,range,lighting,still=false)=>{
   for(const {mesh,count} of groups){
    const d=cam.position.distanceTo(mesh.geometry.boundingSphere.center);
    mesh.visible=d<3600;
    mesh.castShadow=material.visible&&d<1660&&(!moving||still);
    const density=still?clamp((3580-d)/1180,.08,1):clamp((3450-d)/2100,.06,1);
    mesh.geometry.instanceCount=Math.floor(count*density*(moving&&d>650?.6:1));
   }
   const useDetailed=material.visible&&range<300;
   const useMiddle=material.visible&&range<1560;
   const switchMode=useDetailed!==close.visible||useMiddle!==midLevel.visible;
   close.visible=useDetailed;midLevel.visible=useMiddle;
   if(!useDetailed)origin.set(0,-100000,0);
   if(!useMiddle)middleCenter.set(0,-100000,0);
   if(useDetailed||useMiddle){
    cam.getWorldDirection(look);
    if(switchMode||middleCenter.distanceToSquared(cam.position)>(field.pathPines?36:121)||lighting!==previousLight||lastLook.dot(look)<.9982){
      refresh(cam,useDetailed,useMiddle);
    }
    previousLight=lighting;
   }
  };
 }
 // Distance along a trail is horizontal chainage. Elevations come from the collision field.
 function route(field,data){
  const points=[],stops=[],segments=[];
  let distance=0;
  const trace=HuashanSurface.trace(field.X,field.Z,local,(x,z)=>new T.Vector3(x,field.height(x,z),z),2);
  for(const trail of data.trails){
   const first=points.length?points.length-1:0,start=distance;
   stops.push({id:trail.from,distance});
   const {positions,approximateSamples}=trace(trail);
   for(let j=points.length?1:0;j<positions.length;j++){
    const p=positions[j];
    if(j){
     const prev=positions[j-1];
     distance+=Math.hypot(p.x-prev.x,p.z-prev.z);
    }
    points.push({p,distance});
   }
   segments.push({...trail,start,end:distance,first,last:points.length-1,approximateSamples});
  }
  stops.push({id:segments[segments.length-1].to,distance});
  function sample(m){
   m=clamp(m,0,distance);
   let a=0,b=points.length-1;
   while(b-a>1){let i=(a+b)>>1;if(points[i].distance<m)a=i;else b=i}
   const p=points[a].p.clone().lerp(points[b].p,(m-points[a].distance)/(points[b].distance-points[a].distance));
   p.y=field.height(p.x,p.z);return p;
  }
  return {points,segments,stops,length:distance,sample};
 }
 return {load,terrain,forest,local,gps,route};
})();
