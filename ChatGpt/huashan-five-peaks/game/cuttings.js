// Cut just the occupied footprint in the near-field landscape. Sampling a second
// DEM would move buildings and the original rock stairs. Both stay in their
// original frame; the shoulders below connect the grade to the existing terrain.
window.HuaCuttings=function(T,w,road){
 'use strict';
 const {scene,mat,field}=w,ground=mat.ground,height=field.height;
 const size=1024,ppm=5,extent=size/ppm;
 const bytes=new Uint8Array(size*size);
 const cut=new T.DataTexture(bytes,size,size,T.RedFormat);
 cut.magFilter=cut.minFilter=T.NearestFilter;
 const origin=new T.Vector2(-1e5,-1e5);
 ground.uniforms.walkCut={value:cut};ground.uniforms.cutOrigin={value:origin};
 ground.fragmentShader='uniform sampler2D walkCut;uniform vec2 cutOrigin;\n'+ground.fragmentShader.replace('vec3 n=normalize(vN),p=vPos,eye=cameraPosition-p;',`
   vec3 n=normalize(vN),p=vPos,eye=cameraPosition-p;
   vec2 walked=(p.xz-cutOrigin)/${extent};
   if(max(abs(walked.x-.5),abs(walked.y-.5))<.499&&texture2D(walkCut,walked).r>.5)discard;
 `);
 ground.needsUpdate=true;
 // Keep the procedural pines clear even on hand-aligned links between stairs.
 // Hide the intruding shared instances before their first draw.
 for(const mesh of scene.children){
  if(mesh.name!=='松林')continue;
  const {base,crown}=mesh.geometry.attributes;
  for(let i=0;i<base.count;i++){
   const x=base.getX(i),z=base.getZ(i);
   if(!road.ground(x,z,Math.min(1.72,crown.getY(i)*.34+.55)))continue;
   base.setY(i,-1800);
  }
  base.needsUpdate=true;
 }
 const rock=new T.MeshStandardMaterial({map:window.huashanMasonry,bumpMap:window.huashanMasonry,
  bumpScale:.07,roughness:.94,vertexColors:true,side:T.DoubleSide});
 const chunks=[];
 for(const e of road.edges){
  if(e.original)continue;
  for(let i=0;i<e.points.length-1;i+=95){
   const a=e.points.slice(i,i+96),v=[],c=[],uv=[],idx=[];
   for(const side of [-1,1]){
    let prev=-1;
    for(const p of a){
     const base=v.length/3;
     const surface=u=>height(p.x+side*(p.w+u)*p.rx,p.z+side*(p.w+u)*p.rz);
     // Keep the seam below the stone coping and bury it back in the exact
     // terrain triangle instead of extrapolating from the distant bank.
     const rim=surface(.48),rise=rim-p.y,bridge=height(p.x,p.z)<p.y-3.1&&rise<-1;
     const crease=.05*Math.sin(p.x*.97+p.z*.64)+.025*Math.sin(p.s*2.2);
     const levels=bridge?
       [[-.13,p.y-.32],[.08,p.y-.49],[.28,p.y-.81],[.48,p.y-1.19],[.56,p.y-1.54]]:
       [[-.12,p.y-.14],[.08,p.y-.115+crease*.25],[.48,rim+.122+crease*.53],
        [.78,surface(.78)-.36+crease*.5],[1.2,surface(1.2)-.92]];
     for(const [u,y] of levels){
      const r=(p.w+u)*side;
      const x=p.x+r*p.rx,z=p.z+r*p.rz;
      const crossing=p.s<10||e.length-p.s<10?road.ground(x,z,.54):null;
      // A bank can meet another arm of a Y-junction. Tuck the bank below it.
      const level=crossing&&crossing.edge!==e?Math.min(y,crossing.y-.31):y;
      v.push(x,level,z);
      const shade=(u<.17?.108:.136)+.029*Math.sin(p.s+u*3)+.016*Math.sin(p.s*3.74);
      const moss=p.y<1190||rise<.7&&p.y<1600;
      const tone=shade*(moss&&u>.3?.28:1);
      c.push(tone*(moss?.57:1),tone*.94,tone*(moss?.33:.83));uv.push((p.s+.12*y)*.481,u*.558+(y-p.y)*.412);
     }
     if(prev!==-1)for(let j=1;j<5;j++){
      const l=prev+j,r=base+j;
      idx.push(l-1,l,r,r,r-1,l-1);
     }
     prev=base;
    }
   }
   const g=new T.BufferGeometry();
   for(const [key,values,n]of [['position',v,3],['uv',uv,2],['color',c,3]])
    g.setAttribute(key,new T.Float32BufferAttribute(values,n));
   g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();
   const mesh=new T.Mesh(g,rock);mesh.name='步道边坡';mesh.receiveShadow=true;mesh.visible=false;
   scene.add(mesh);chunks.push({mesh,a,p:a[a.length>>1]});
  }
 }
 function raster(x,z){
  bytes.fill(0);origin.set(Math.floor(x)-extent*.5,Math.floor(z)-extent*.5);
  for(const {a,p} of chunks){
   if(Math.abs(p.x-x)>142||Math.abs(p.z-z)>142)continue;
   for(const q of a){
    if(height(q.x,q.z)<q.y-3.1)continue;
    const u=(q.x-origin.x)*ppm-.5,v=(q.z-origin.y)*ppm-.5,r=(q.w+.24)*ppm;
    for(let y=Math.max(0,Math.ceil(v-r));y<=Math.min(size-1,Math.floor(v+r));y++){
     const half=Math.sqrt(Math.max(0,r*r-(y-v)**2));
     if(u+half<0||u-half>=size)continue;
     bytes.fill(255,y*size+Math.max(0,Math.ceil(u-half)),y*size+Math.min(size,Math.floor(u+half)+1));
    }
   }
  }
  cut.needsUpdate=true;
 }
 return (x,z)=>{
  if(Math.max(Math.abs(x-origin.x-extent/2),Math.abs(z-origin.y-extent/2))>26)raster(x,z);
  for(const {p,mesh}of chunks)mesh.visible=(p.x-x)**2+(p.z-z)**2<185**2;
 };
};
