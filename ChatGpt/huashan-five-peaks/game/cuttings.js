// Cut just the occupied footprint in the near-field landscape. Sampling a second
// DEM would move buildings and the original rock stairs. Both stay in their
// original frame; the shoulders below connect the grade to the existing terrain.
window.HuaCuttings=function(T,w,road){
 'use strict';
 const {scene,mat,field}=w,ground=mat.ground,height=field.height;
 // The exposed bank and mountain share texture coordinates, light and surface
 // attributes. Only the original terrain receives the walkCut discard.
 const rock=new T.ShaderMaterial({uniforms:ground.uniforms,lights:true,side:T.DoubleSide,
  vertexShader:ground.vertexShader||'',fragmentShader:ground.fragmentShader});
 const size=1024,ppm=5,extent=size/ppm;
 const bytes=new Uint8Array(size*size);
 const cut=new T.DataTexture(bytes,size,size,T.RedFormat);
 cut.magFilter=cut.minFilter=T.LinearFilter;
 const origin=new T.Vector2(-1e5,-1e5);
 ground.uniforms.walkCut={value:cut};ground.uniforms.cutOrigin={value:origin};
 ground.fragmentShader='uniform sampler2D walkCut;uniform vec2 cutOrigin;\n'+ground.fragmentShader.replace('vec3 n=normalize(vN),p=vPos,eye=cameraPosition-p;',`
   vec3 n=normalize(vN),p=vPos,eye=cameraPosition-p;
   vec2 walked=(p.xz-cutOrigin)/${extent};
   if(max(abs(walked.x-.5),abs(walked.y-.5))<.499&&texture2D(walkCut,walked).r>.5)discard;
 `);
 // The walker's moving sun map ends 16 metres from its centre. Fade near
 // that edge so distant slopes do not acquire a travelling black stripe.
 for(const m of [rock,ground]){
  m.fragmentShader=m.fragmentShader.replace('d<1240.?getShadowMask():1.',
   'd<16.?mix(getShadowMask(),1.,smoothstep(10.,15.9,d)):1.');
  m.needsUpdate=true;
 }
 // Measure the rotational envelope at successive heights for each species.
 // Include all triangles crossing a band, not just vertices inside it.
 function envelope(parts){
  const bands=new Map();
  for(const g of parts){
   const p=g.attributes.position,index=g.index.array;
   for(let j=0;j<index.length;j+=3){
    let lo=Infinity,hi=-Infinity,r=0;
    for(let k=j;k<j+3;k++){
     const n=index[k],y=p.getY(n);
     lo=Math.min(lo,y);hi=Math.max(hi,y);r=Math.max(r,Math.hypot(p.getX(n),p.getZ(n)));
    }
    for(let k=Math.floor(lo*10);k<=Math.floor(hi*10);k++){
     if(!bands.has(k))bands.set(k,{lo:Infinity,hi:-Infinity,r:0});
     const b=bands.get(k);
     b.lo=Math.min(b.lo,Math.max(lo,k/10));b.hi=Math.max(b.hi,Math.min(hi,(k+1)/10));b.r=Math.max(b.r,r);
    }
   }
  }
  const slices=[...bands.values()].sort((a,b)=>b.r-a.r);
  return {slices,r:slices[0].r,lo:Math.min(...slices.map(b=>b.lo)),hi:Math.max(...slices.map(b=>b.hi))};
 }
 const profiles=field.pineModels?.().map(envelope);
 for(const mesh of scene.children){
  if(mesh.name!=='松林')continue;
  const {base,crown}=mesh.geometry.attributes;
  for(let i=0;i<base.count;i++){
   const x=base.getX(i),y=base.getY(i),z=base.getZ(i),h=crown.getX(i),width=crown.getY(i);
   const profile=profiles[crown.getZ(i)];
   // Reject distant roots first, then test the trunk and each crown band
   // against the walking column [grade - 0.5 m, grade + 3.2 m].
   if(!road.overlaps(x,z,width*profile.r,y+h*profile.lo-3.2,y+h*profile.hi+.5))continue;
   if(profile.slices.some(b=>road.overlaps(x,z,width*b.r,y+h*b.lo-3.2,y+h*b.hi+.5)))base.setY(i,-1800);
  }
  base.needsUpdate=true;
 }
 const flow={value:0},water=new T.MeshStandardMaterial({vertexColors:true,roughness:.32,side:T.DoubleSide});
 water.onBeforeCompile=shader=>{
  shader.uniforms.flow=flow;
  shader.vertexShader='varying vec2 line;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nline=uv;');
  shader.fragmentShader='varying vec2 line;uniform float flow;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float u=line.x, v=line.y;
   float eddy=sin(u*3.14+sin(v*4.62))+.35*sin(v*9.7-u*6.4)+.61*sin(u*8.1+v*3.4);
   float wave=sin(v*34.+4.7*eddy+flow*2.5);
   float glint=wave*sin(u*16.2-v*17.1+sin(eddy)*5.7-flow*1.8);
   float fleck=smoothstep(.46,.95,glint)*(1.-smoothstep(.45,1.6,fwidth(v)*34.));
   float fresnel=pow(max(0.,1.-abs(dot(normalize(vViewPosition),normalize(vNormal)))),3.);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.50,.52),.52*fresnel)+.066*fleck+.022*eddy;
  `);
 };
 function pool(e,a){
  const xyz=[],rgb=[],uv=[],idx=[],cols=14;
  let last=-1;
  for(const p of a){
   const strength=e.creek(p.s);
   if(strength<.52){last=-1;continue}
   const base=xyz.length/3,y=e.water(p),s=p.s,surge=Math.max(0,e.water(e.at(s+.42))-e.water(e.at(s-.16)));
   const sweep=.24*Math.sin(s*.67)+.12*Math.cos(s*1.13);
   const half=(1.98+.17*Math.cos(s*.61))*Math.min(1,(strength-.52)*3);
   for(let i=0;i<=cols;i++){
    const f=i*2/cols-1,u=2.97+sweep+f*half,r=p.w+u;
    const ripple=Math.sin(s*3.83-u*6.1)+Math.cos(u*8.2+s*1.67);
    const h=y+.009*ripple+.014*Math.sin(s*1.03+u*2.13)-(1-strength)*1.96;
    xyz.push(p.x-r*p.rx,h,p.z-r*p.rz);uv.push(u,s);
    const shallows=f*f,white=Math.min(.56,Math.max(0,surge-.095)*1.33)*(.71+.27*ripple);
    const shade=.9+.13*Math.sin(s*2.7+u*.71)+.06*ripple;
    rgb.push((.049+.093*shallows+white)*shade,(.128+.084*shallows+white)*shade,(.103+.04*shallows+white)*shade);
    if(last>=0&&i)idx.push(last+i-1,base+i,last+i,base+i,last+i-1,base+i-1);
   }
   last=base;
  }
  if(!idx.length)return;
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(idx);g.computeVertexNormals();
  const stream=new T.Mesh(g,water);stream.receiveShadow=true;stream.name='华山峪 · 溪潭';
  return stream;
 }
 const chunks=[];
 for(const e of road.edges){
  if(e.original)continue;
  for(let i=0;i<e.points.length-1;i+=95){
   const a=[],v=[],blend=[],idx=[];
   // A shallow side stair can cover a metre. Match the original cut
   // resolution even where tread spacing now follows the measured rise.
   for(let j=i;j<e.points.length&&j<=i+95;j++){
    const p=e.points[j];
    if(j>i){
     const s=e.points[j-1].s,n=Math.ceil((p.s-s)/.485);
     for(let k=1;k<n;k++)a.push(e.at(s+(p.s-s)*k/n));
    }
    a.push(p);
   }
   const wet=e.creek&&a.some(p=>e.creek(p.s)>0);
   for(const side of [-1,1]){
    let prev=-1;
    for(const p of a){
     const base=v.length/3;
     const surface=u=>height(p.x+side*(p.w+u)*p.rx,p.z+side*(p.w+u)*p.rz);
     // Rise to the DEM before the cut ends, then return below it. The outer
     // lip already has the mountain's interpolated normals and vegetation.
     const rim=surface(.4),rise=rim-p.y,bridge=height(p.x,p.z)<p.y-3.1&&rise<-1;
     const crease=.05*Math.sin(p.x*.97+p.z*.64)+.025*Math.sin(p.s*2.2);
     let levels=bridge?
       [[-.13,p.y-.32,0],[.08,p.y-.49,0],[.22,p.y-.75,0],[.4,p.y-1,0],[.51,p.y-1.25,0],[.56,p.y-1.54,0]]:
       [[-.12,p.y-.14,0],[.06,p.y-.115+crease*.25,.08],[.24,p.y+.6*rise+crease,.34],
        [.4,rim+.15+crease*.3,.92],[.67,surface(.67)+.066,1],[1.14,surface(1.14)-.46,1]];
     // The oblique bank must meet the hill behind the bolted wall and
     // behind the inset tablet, never through their front faces.
     if(e.id==='qianchi-baichi'&&p.s<51){
      levels[2]=[.308,p.y-.071,.09];
     }
     if(wet&&side<0){
      const t=e.creek(p.s),Y=e.water(p),d=5.39*t;
      // Expand the left bank only. The last two points retain the exact
      // DEM height and lighting, including at the tapered inlets.
      const bed=[[-.13,p.y-.14,0],[.07,p.y-.16,.03],[.29,p.y-.55,.13],[.89,p.y-1.18,.12],
       [1.45+crease,Y+.054,0],[2.3,Y-.48,0],[3.74,Y-.51,0],[4.58+crease,Y+.08,0],
       [5.27,Y+.54,.14]];
      const match=[0,1,2,2,2,2,2,2,2].map(i=>levels[i]);
      levels=bed.map((b,j)=>b.map((value,i)=>match[j][i]*(1-t)+value*t));
      levels.push([.4+d,surface(.4+d)+.15+crease*.3,.92],[.67+d+t*.77,surface(.67+d+t*.77)+.09,1],
       [1.14+d+t*1.25,surface(1.14+d+t*1.25)-.46,1]);
     }
     for(const [u,y,mix] of levels){
      const r=(p.w+u)*side;
      const x=p.x+r*p.rx,z=p.z+r*p.rz;
      const crossing=p.s<10||e.length-p.s<10?road.ground(x,z,.54):null;
      // A bank can meet another arm of a Y-junction. Tuck the bank below it.
      const hairpin=side>0&&e.id==='maonv-qingke'&&Math.abs(p.s-540.48)<2.61;
      const level=hairpin?Math.min(y,p.y-.32):crossing&&crossing.edge!==e?Math.min(y,crossing.y-.31):y;
      v.push(x,level,z);blend.push(mix);
     }
     if(prev!==-1)for(let j=1;j<levels.length;j++){
      const l=prev+j,r=base+j;
      if(side===1)idx.push(l-1,l,r,r,r-1,l-1);
      else idx.push(l-1,r,l,r,l-1,r-1);
     }
     prev=base;
    }
   }
   // At an abutment a neighbouring cut disc can extend well under an
   // open span. Continue the existing gully below the pier foundations.
   if(a.some(p=>p.floor==='span')){
    const cols=20;
    for(let i=0;i<a.length;i++)for(let k=0;k<=cols;k++){
     const p=a[i],f=2*k/cols-1,r=f*(p.w+1.9),x=p.x+r*p.rx,z=p.z+r*p.rz,n=v.length/3;
     v.push(x,Math.min(p.y-1.54,height(x,z)-.077)-.51*f**12,z);blend.push(1);
     if(i&&k)idx.push(n-cols-2,n-cols-1,n,n,n-1,n-cols-2);
    }
   }
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(v,3));
   g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();
   field.drape?.(g,blend);
   const mesh=new T.Mesh(g,rock);mesh.name='步道边坡';mesh.receiveShadow=true;mesh.visible=false;
   const stream=wet&&pool(e,a);
   if(stream)mesh.add(stream);
   scene.add(mesh);chunks.push({mesh,a,p:a[a.length>>1],e});
  }
 }
 // At a hand-built stair the road cut ends in a disc. A neighbouring
 // branch can extend that mask underneath the stair itself. Drape an
 // uncut bed just below the source triangles, clipped below all treads.
 const collars=[];
 for(const p of road.stops){
  if(!p.adj.some(e=>e.original)||!p.adj.some(e=>!e.original))continue;
  const xyz=[],idx=[],blend=[],N=36;
  for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){
   const x=p.x+(i-N/2)*.263,z=p.z+(j-N/2)*.263,ground=road.ground(x,z,1.24);
   const y=height(x,z)-.081,d=Math.hypot(x-p.x,z-p.z);
   xyz.push(x,Math.min(y,ground?ground.y-.23:y)-Math.max(0,d-3.97)*1.15,z);
   blend.push(.86);
   if(i&&j){
    const a=j*(N+1)+i,b=a-N-1;
    idx.push(b-1,a-1,b,b,a-1,a);
   }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setIndex(idx);
  g.computeVertexNormals();field.drape?.(g,blend);
  const mesh=new T.Mesh(g,rock);mesh.receiveShadow=true;mesh.name='原石阶 · 接坡';mesh.visible=false;
  scene.add(mesh);collars.push({p,mesh});
 }
 function raster(x,z){
  bytes.fill(0);origin.set(Math.floor(x)-extent*.5,Math.floor(z)-extent*.5);
  for(const {a,p,e} of chunks){
   if(Math.abs(p.x-x)>142||Math.abs(p.z-z)>142)continue;
   for(const point of a){
    if(height(point.x,point.z)<point.y-3.1)continue;
    const d=e.creek?2.695*e.creek(point.s):0;
    const q=d?{x:point.x-d*point.rx,z:point.z-d*point.rz,w:point.w+d,s:point.s}:point;
    // Keep end caps inside the paved junction discs. Store a distance ramp
    // on either side of the cut so diagonal edges interpolate sub-texel.
    const pad=.29+.23*Math.min(1,q.s/2,(e.length-q.s)/2);
    const u=(q.x-origin.x)*ppm-.5,v=(q.z-origin.y)*ppm-.5,r=(q.w+pad)*ppm+1;
    for(let y=Math.max(0,Math.ceil(v-r));y<=Math.min(size-1,Math.floor(v+r));y++){
     const dy2=(y-v)**2,half=Math.sqrt(Math.max(0,r*r-dy2));
     for(let x=Math.max(0,Math.ceil(u-half));x<=Math.min(size-1,Math.floor(u+half));x++){
      const i=y*size+x;if(bytes[i]===255)continue;
      const d=r-Math.sqrt((x-u)**2+dy2);
      bytes[i]=Math.max(bytes[i],Math.min(255,Math.round(d*127.5)));
     }
    }
   }
  }
  cut.needsUpdate=true;
 }
 return (x,z)=>{
  flow.value=performance.now()*.001;
  if(Math.max(Math.abs(x-origin.x-extent/2),Math.abs(z-origin.y-extent/2))>26)raster(x,z);
  for(const {p,mesh}of chunks)mesh.visible=(p.x-x)**2+(p.z-z)**2<185**2;
  for(const {p,mesh}of collars)mesh.visible=(p.x-x)**2+(p.z-z)**2<175**2;
 };
};
