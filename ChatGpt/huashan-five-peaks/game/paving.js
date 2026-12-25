// Granitic footpath and cut-stone stairs. All lengths are in scene metres.
// The walking surface follows road.points, not the individual tread noses.
(function(root){
 'use strict';
 root.HuaPaving=function(T,scene,road,granite,height){
  const group=new T.Group();
  group.name='华山峪至五峰 · 登山步道';
  scene.add(group);
  const stone=new T.MeshStandardMaterial({map:granite,bumpMap:granite,bumpScale:.041,
   vertexColors:true,roughness:.91,side:T.DoubleSide});
  const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.52,metalness:.34,side:T.DoubleSide});
  const distant=new T.MeshLambertMaterial({map:granite,vertexColors:true,side:T.DoubleSide});
  const vec=(x,y,z)=>new T.Vector3(x,y,z),up=vec(0,1,0);
  const {min,max,abs,floor,ceil,cos,sin,PI,hypot}=Math;
  const mix=(a,b,t)=>a+(b-a)*t;
  const tone=(hex,k=1)=>new T.Color(hex).multiplyScalar(k);
  const chunks=[],junctions=new Map(),piers=new Set();
  // Join the wedge between the transverse cuts of incident paths. Only one
  // of the new edges owns the infill. Existing stair meshes stay untouched.
  for(const stop of road.stops||[]){
   if(!stop.adj.length)continue;
   const owner=stop.adj.find(e=>!e.original);
   if(!owner)continue;
   const end=e=>e.a===stop.id?e.points[0]:e.points.at(-1);
   // Cover the rounded end of the terrain cut even when a player reverses
   // behind the start line. The original stairs have no DEM cut of their own.
   const radii=stop.adj.filter(e=>!e.original).map(e=>end(e).w);
   const r=max(...radii)+.46;
   junctions.set(end(owner),{stop,r});
  }
  let steps=0,metres=0;
  // Interpolate the actual two edges. Both neighbouring treads use exactly
  // the same section at a bend, including at a chunk boundary.
  function section(p,q,t){
   return {x:mix(p.x,q.x,t),z:mix(p.z,q.z,t),y:mix(p.y,q.y,t),
    dx:mix(p.rx*p.w,q.rx*q.w,t),dz:mix(p.rz*p.w,q.rz*q.w,t)};
  }
  const at=(a,t,y)=>vec(a.x+t*a.dx,y,a.z+t*a.dz);
  function divide(a,b){
   const d=b.s-a.s,h=abs(a.y-b.y);
   // Very short map edges at junctions must not spawn vertical slivers.
   if(d<.10||h<.043||h<.15*d)return 0;
   return min(max(1,floor(d/.112)),max(1,ceil(h/.195)));
  }
  for(const edge of road.edges){
   if(edge.original||edge.points.length<2)continue;
   const pts=edge.points,inside=new Uint8Array(pts.length);
   // Check for an inner edge curling back across a hairpin. Break only the
   // inner run of rail at those points; retain protection on the outside.
   for(let i=1;i<pts.length;i++){
    const a=pts[i-1],b=pts[i],dx=b.x-a.x,dz=b.z-a.z;
    const retreat=(b.rx*b.w-a.rx*a.w)*dx+(b.rz*b.w-a.rz*a.w)*dz;
    if(abs(retreat)>.74*(dx*dx+dz*dz))for(let k=max(0,i-4);k<=min(i+3,pts.length-1);k++)
     inside[k]|=retreat>0?1:2;
   }
   // Intervals above a gorge use a beam deck instead of an endlessly tall
   // retaining wall. Test both outer corners as well as the centreline.
   const bridge=pts.map(p=>{
    if(!height)return false;
    const x=p.w*p.rx,z=p.w*p.rz;
    return p.y-min(height(p.x,p.z),height(p.x-x,p.z-z),height(p.x+x,p.z+z))>3;
   });
   for(let i=0;i<pts.length;){
    if(!bridge[i]){i++;continue}
    let end=i+1;
    while(end<pts.length&&bridge[end])end++;
    const length=pts[end-1].s-pts[i].s,count=max(1,ceil(length/8.8));
    for(let j=0;j<count;j++)piers.add(pts[min(end-1,i+floor((j+.5)*(end-i)/count))]);
    i=end;
   }
   let start=0,prev=pts[0].y,seed=739391;
   for(const c of edge.id)seed=Math.imul(seed^c.charCodeAt(0),16777619);
   let lowX=Infinity,lowZ=Infinity,highX=-Infinity,highZ=-Infinity;
   for(let i=0;i<pts.length;i++){
    const p=pts[i];
    lowX=min(lowX,p.x-p.w);highX=max(highX,p.x+p.w);
    lowZ=min(lowZ,p.z-p.w);highZ=max(highZ,p.z+p.w);
    if(i===start||i<pts.length-1&&p.s-pts[start].s<32)continue;
    chunks.push({pts,inside,bridge,id:edge.id,start,end:i,prev,lowX,highX,lowZ,highZ,
     seed:seed^Math.imul(start+1,0x91e10da5),mesh:null,fine:false});
    for(let k=start;k<i;k++)steps+=divide(pts[k],pts[k+1]);
    metres+=p.s-pts[start].s;
    const n=divide(pts[i-1],p);
    prev=n?mix(pts[i-1].y,p.y,1-.5/n):p.y;
    start=i;lowX=p.x-p.w;highX=p.x+p.w;lowZ=p.z-p.w;highZ=p.z+p.w;
   }
  }
  // One indexed draw for all stonework and one for ironwork in each
  // section. Coordinates relative to the first node retain millimetre gaps.
  function buffer(origin){
   const xyz=[],norm=[],rgb=[],uv=[],ind=[];
   function vertex(v,n,c,u=0,w=0){
    xyz.push(v.x-origin.x,v.y-origin.y,v.z-origin.z);
    norm.push(n.x,n.y,n.z);rgb.push(c.r,c.g,c.b);uv.push(u,w);
   }
   const axis=new T.Vector3(),second=new T.Vector3();
   function face(a,b,c,d,col,u=0,v=0){
    const n=axis.subVectors(c,a).cross(second.subVectors(d,b));
    if(n.lengthSq()<1e-18)return;
    n.normalize();
    const horizontal=abs(n.y)>.57,along=abs(n.x)>abs(n.z),k=xyz.length/3;
    for(const point of [a,b,c,d]){
     const x=point.x-origin.x,y=point.y-origin.y,z=point.z-origin.z;
     vertex(point,n,col,(horizontal||!along?x:z)*.51+u,(horizontal?z:y)*.51+v);
    }
    ind.push(k,k+1,k+2,k,k+2,k+3);
   }
   function wedge(p,a,b,col){
    const n=axis.subVectors(a,p).cross(second.subVectors(b,p)).normalize();
    const k=xyz.length/3;
    for(const v of [p,a,b])vertex(v,n,col,(v.x-origin.x)*.51,(v.z-origin.z)*.51);
    ind.push(k,k+1,k+2);
   }
   function stitch(k,j,count){
    for(let i=0;i<count;i++){
     const h=(i+1)%count;
     ind.push(k+i,k+h,j+i,k+h,j+h,j+i);
    }
   }
   function rod(a,b,r,col,count=6,r2=r){
    const dir=b.clone().sub(a);
    if(dir.lengthSq()<1e-10)return;
    dir.normalize();
    const x=dir.clone().cross(abs(dir.y)<.97?up:vec(1,0,0)).normalize();
    const z=dir.clone().cross(x),k=xyz.length/3;
    for(let i=0;i<2;i++)for(let j=0;j<count;j++){
     const t=j*2*PI/count,n=x.clone().multiplyScalar(cos(t)).addScaledVector(z,sin(t));
     vertex((i?b:a).clone().addScaledVector(n,i?r2:r),n,col);
    }
    stitch(k,k+count,count);
   }
   function link(p,f,r,col){
    const side=f.clone().cross(r).normalize(),base=xyz.length/3;
    for(let i=0;i<8;i++){
     const t=i*PI*.25;
     const centre=p.clone().addScaledVector(f,.067*cos(t)).addScaledVector(r,.031*sin(t));
     const out=f.clone().multiplyScalar(.031*cos(t)).addScaledVector(r,.067*sin(t)).normalize();
     for(let j=0;j<3;j++){
      const angle=2*PI*j/3;
      const n=out.clone().multiplyScalar(cos(angle)).addScaledVector(side,sin(angle));
      vertex(centre.clone().addScaledVector(n,.0102),n,col);
     }
     stitch(base+i*3,base+((i+1)%8)*3,3);
    }
   }
   function finish(parent,name,mat,shadows){
    if(!ind.length)return;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(ind);g.computeBoundingSphere();
    const obj=new T.Mesh(g,mat);
    obj.name=name;obj.castShadow=shadows;obj.receiveShadow=true;
    parent.add(obj);
   }
   return {face,wedge,rod,link,finish};
  }
  function make(chunk,fine){
   const {pts,inside,bridge,id,start,end}=chunk,origin=pts[start],piece=new T.Group();
   piece.position.set(origin.x,origin.y,origin.z);
   piece.name=id+' · '+start;
   const block=buffer(origin),iron=buffer(origin),face=block.face;
   let seed=chunk.seed;
   const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
   const mortar=tone(0x494942),bed=tone(0x77756b),shadow=tone(0x656158);
   const slabs=[0xb6b1a7,0xaaa79f,0xb9b9b3,0xb4b0a4,0xafa99e];
   const courses=[0,.23,.53,.98,1.52,2.25,3.16,4.21,5.5];
   // Four-sided tapered members, with different bases for the two sides of
   // the road. A tower on sloping ground generally has legs of unequal height.
   const girder=tone(0x54463a),cap=tone(0x82786a),strut=tone(0x4d443b);
   function pier(p){
    const R=vec(p.rx,0,p.rz),F=vec(-p.rz,0,p.rx);
    const atPier=(x,y,z=0)=>vec(p.x,y,p.z).addScaledVector(R,x).addScaledVector(F,z);
    const top=p.y-1.02,w=p.w*.64;
    function beam(x,y0,y1,b,t,d,col){
     const ring=(y,r)=>[[-r,-d],[r,-d],[r,d],[-r,d]].map(([a,z])=>atPier(a+x,y,z));
     const lower=ring(y0,b),upper=ring(y1,t);
     for(let i=0;i<4;i++)face(lower[i],lower[(i+1)%4],upper[(i+1)%4],upper[i],col);
     face(...upper,col);face(...lower,col);
    }
    beam(0,top-.31,top+.09,p.w*.78,p.w*.92,.31,cap);
    let span=Infinity;
    for(const offset of [-w,w]){
     const ground=atPier(offset,0),h=height(ground.x,ground.z);
     const size=min(.39,.197+.004*max(0,top-h));
     let floorY=h;
     for(const side of [-1,1])for(const dir of [-1,1]){
      const q=atPier(offset+side*size,0,dir*.33);
      floorY=min(floorY,height(q.x,q.z));
     }
     span=min(span,top-h-.4);
     if(floorY>=top)continue;
     beam(offset,floorY-1.12,min(h+.44,top-.19),size+.18,size+.085,.52,bed);
     if(top>h+.36)beam(offset,h+.33,top-.235,size,.186,.28,cap);
     if(fine&&top>h+1.22)beam(offset,top-.56,top-.26,.22,.31,.328,bed);
    }
    if(span>3.7){
     const n=ceil(span/5.1);
     for(let i=0;i<n;i++){
      const high=top-.28-span*i/n,low=top-.28-span*(i+1)/n;
      beam(0,low-.107,low+.107,w+.23,w+.23,.286,bed);
      for(const side of [-1,1]){
       iron.rod(atPier(-w,low,side*.08),atPier(w,high,side*.08),.076,strut,fine?6:4);
       iron.rod(atPier(w,low,side*.08),atPier(-w,high,side*.08),.076,strut,fine?6:4);
       if(!fine)break;
      }
     }
    }
   }
   function deck(a,b,ya,yb){
    for(const side of [-1,1]){
     face(at(a,side,fine?a.y-.31:ya),at(b,side,fine?b.y-.31:yb),
      at(b,side,b.y-.61),at(a,side,a.y-.61),bed);
     const ring=p=>[[-.097,.59],[.097,.59],[.097,1.047],[-.097,1.047]].map(([x,d])=>
      at(p,side*.64+x/max(.1,hypot(p.dx,p.dz)),p.y-d));
     const A=ring(a),B=ring(b);
     for(let i=1;i<=3;i++)face(A[i],A[(i+1)%4],B[(i+1)%4],B[i],girder);
    }
    face(at(a,-1,a.y-.61),at(a,1,a.y-.61),at(b,1,b.y-.61),at(b,-1,b.y-.61),shadow);
   }
   // Split-stone masonry extends below the excavated surface. The upper
   // courses have individually shaded faces and narrow incised mortar beds.
   function wall(a,b,side,ya,yb){
    const pt=(p,h)=>at(p,side,p.y-.31-h);
    if(!fine){
     face(at(a,side,ya),at(b,side,yb),pt(b,5.5),pt(a,5.5),bed);return;
    }
    for(let j=1;j<courses.length;j++){
     const u=courses[j-1],v=courses[j],c=tone(j<5?0x8b877d:0x79766b,.75+.33*random());
     const lip=min(.018,(v-u)*.06);
     face(pt(a,u),pt(b,u),pt(b,u+lip),pt(a,u+lip),mortar);
     face(pt(a,u+lip),pt(b,u+lip),pt(b,v),pt(a,v),c,random(),random());
    }
   }
   function riser(p,lower,upper){
    if(abs(upper-lower)<.00001)return;
    const y=min(lower,upper)-.025,h=max(lower,upper)-.025;
    face(at(p,-1,y),at(p,1,y),at(p,1,h),at(p,-1,h),tone(0x96918a,.8+.2*random()));
   }
   function pave(a,b,ya,yb,run,stair){
    // Carve into a continuous dark bedding slab. A separate chamfer on
    // each block catches grazing light and leaves a visible mortar joint.
    const A=at(a,-1,ya-.025),B=at(a,1,ya-.025),C=at(b,1,yb-.025),D=at(b,-1,yb-.025);
    face(A,B,C,D,mortar);
    for(const side of [-1,1]){
     face(at(a,side,ya-.025),at(b,side,yb-.025),at(b,side,b.y-.31),at(a,side,a.y-.31),shadow);
    }
    const width=hypot(a.dx,a.dz)+hypot(b.dx,b.dz);
    const count=min(6,max(2,Math.round(width/(stair?1.06:.79))));
    const boundaries=[-1];
    for(let j=1;j<count;j++)boundaries.push((j+.42*(random()-.5))*2/count-1);
    boundaries.push(1);
    const point=(x,t,h)=>at(a,x,ya).lerp(at(b,x,yb),t).addScaledVector(up,h);
    for(let j=0;j<count;j++){
     const lo=boundaries[j],hi=boundaries[j+1],rim=abs((lo+hi)*.5);
     const wet=sin(.39*a.x+.26*a.z+2.51*rim);
     const wear=(.928+.152*random()-.148*rim*rim+.035*wet);
     const col=tone(slabs[floor(random()*slabs.length)],wear);
     const gap=min(.005/max(.01,width),.03*(hi-lo)),seam=min(.003/max(.01,run),.075);
     const side=min(.046/max(.01,width),.12*(hi-lo));
     const nose=min((.012+random()*.013)/max(.01,run),.22);
     const top=.005+.002*random()-.006*(1-rim);
     const L=[point(lo+gap,seam,-.025),point(hi-gap,seam,-.025),
      point(hi-gap,1-seam,-.025),point(lo+gap,1-seam,-.025)];
     const U=[point(lo+side,nose,top),point(hi-side,nose*(.68+.51*random()),top),
      point(hi-side,1-.63*nose,top),point(lo+side,1-.81*nose,top)];
     const u=random(),v=random();
     for(let i=0;i<4;i++){
      const n=(i+1)%4;
      face(L[i],L[n],U[n],U[i],col.clone().multiplyScalar(i%2?.765:.96),u,v);
     }
     face(...U,col,u,v);
    }
   }
   function junction({stop,r}){
    // Sit just under the incoming slabs. Near an existing descending stair
    // lower the edge of the fan as well, so it never buries its first steps.
    const point=(radius,t)=>{
     const x=stop.x+radius*cos(t),z=stop.z+radius*sin(t);
     const ground=road.ground?.(x,z,1.1);
     const h=ground?min(stop.y,ground.y):stop.y;
     return vec(x,h-.036,z);
    };
    const N=24,c=vec(stop.x,stop.y-.036,stop.z);
    const base=stop.y-(height&&stop.y-height(stop.x,stop.z)>3?.61:5.81);
    const ring=Array.from({length:N},(_,j)=>point(r,j*PI*2/N));
    const mid=Array.from({length:N},(_,j)=>point(.61*r,j*PI*2/N));
    for(let j=0;j<N;j++){
     const a=ring[j],b=ring[(j+1)%N];
     const l=mid[j],h=mid[(j+1)%N];
     block.wedge(c,h,l,tone(0xa5a197,j%2?.94:1));
     face(l,h,b,a,tone(0x999387,j%2?.96:1));
     face(a,b,b.clone().setY(base),a.clone().setY(base),bed);
    }
   }
   if(!start&&junctions.has(pts[0]))junction(junctions.get(pts[0]));
   if(end===pts.length-1&&junctions.has(pts[end]))junction(junctions.get(pts[end]));
   let previous=chunk.prev;
   for(let i=start;i<end;i++){
    const a=pts[i],b=pts[i+1],ds=b.s-a.s;
    if(ds<.0001)continue;
    const first=section(a,b,0),last=section(a,b,1);
    const steps=divide(a,b),n=steps||1;
    const limit=i===end-1&&steps?mix(a.y,b.y,1-.5/n):b.y;
    if(bridge[i]||bridge[i+1]){
     deck(first,last,previous-.025,limit-.025);
     if(piers.has(a))pier(a);
     if(i===pts.length-2&&piers.has(b))pier(b);
     for(const p of [!bridge[i]&&first,!bridge[i+1]&&last])if(p)
      face(at(p,-1,p.y-.61),at(p,1,p.y-.61),at(p,1,p.y-5.81),at(p,-1,p.y-5.81),bed);
    }else for(const side of [-1,1])wall(first,last,side,previous-.025,limit-.025);
    if(!fine){
     face(at(first,-1,previous-.025),at(first,1,previous-.025),
      at(last,1,limit-.025),at(last,-1,limit-.025),tone(0xa4a097));
     previous=limit;continue;
    }
    for(let j=0;j<n;j++){
     const p=j?section(a,b,j/n):first,q=j===n-1?last:section(a,b,(j+1)/n);
     const top=steps?(p.y+q.y)*.5:p.y,bottom=steps?top:q.y;
     riser(p,previous,top);
     pave(p,q,top,bottom,ds/n,!!steps);
     previous=bottom;
    }
    if(i===pts.length-2)riser(last,previous,b.y);
   }
   // The endpoints of a fenced span are always on the same uninterrupted
   // run. Open nodes include side paths, rest areas and walkable junctions.
   function post(p,side,cutStone){
    const base=vec(p.x+side*(p.w-.127)*p.rx,p.y,p.z+side*(p.w-.127)*p.rz);
    const P=y=>base.clone().addScaledVector(up,y);
    const grey=tone(0x524a43),edge=tone(0x827666);
    const R=vec(p.rx,0,p.rz),F=vec(-p.rz,0,p.rx);
    function pedestal(a,b,s,t,col){
     const square=(h,w)=>[[-1,-1],[-1,1],[1,1],[1,-1]].map(([x,z])=>P(h).addScaledVector(R,x*w).addScaledVector(F,z*w));
     const A=square(a,s),B=square(b,t);
     for(let i=0;i<4;i++)face(A[i],A[(i+1)%4],B[(i+1)%4],B[i],col);
     face(...B,col);
    }
    if(!fine){
     const radius=cutStone?.095:.042;
     iron.face(P(-.09).addScaledVector(F,-radius),P(-.09).addScaledVector(F,radius),
      P(1.02).addScaledVector(F,radius),P(1.02).addScaledVector(F,-radius),grey);
    }else{
     pedestal(-.25,.106,.121,.111,tone(0x87857d));
     if(cutStone){
      pedestal(.106,.934,.092,.082,tone(0xa6a197,.83+.2*random()));
      pedestal(.934,.993,.102,.107,tone(0xb2ada4));
      pedestal(.993,1.075,.096,.066,tone(0xaaa69b));
      pedestal(1.075,1.103,.066,.031,tone(0xc1bba9));
     }else{
      iron.rod(P(.08),P(1.03),.041,grey,8,.035);
      for(const h of [.14,.515,.966])iron.rod(P(h-.022),P(h+.022),.053,edge,8);
      iron.rod(P(1.01),P(1.078),.057,grey,8,.013);
     }
    }
    return base;
   }
   function rail(a,b,side,style){
    const A=post(a,side,style);
    const B=vec(b.x+side*(b.w-.127)*b.rx,b.y,b.z+side*(b.w-.127)*b.rz);
    const span=A.distanceTo(B),drop=min(.187,span*.069);
    if(span<.1)return;
    const on=(x,h,sag)=>A.clone().lerp(B,x).addScaledVector(up,h-4*sag*x*(1-x));
    const paint=tone(0x574d41,.8+.33*random());
    const sloped=abs(a.y-b.y)>.24*(b.s-a.s);
    const arch=style||sloped?0:drop;
    if(!fine){
     iron.face(on(0,.929,0),on(1,.929,0),on(1,.99,0),on(0,.99,0),paint);return;
    }
    const div=arch?7:1;
    for(let i=0;i<div;i++)iron.rod(on(i/div,.962,arch),on((i+1)/div,.962,arch),
     arch?.021:.032,style?tone(0x726257):paint,7);
    if(!style&&a.y>1280&&random()<.28&&span>.8){
     const count=max(3,Math.round(span/.111));
     for(let i=0;i<count;i++){
      const f=on((i+1)/count,.515,drop).sub(on(i/count,.515,drop)).normalize();
      const across=f.clone().cross(up).normalize();
      const r=i%2?across:f.clone().cross(across);
      iron.link(on((i+.5)/count,.515,drop),f,r,paint);
     }
    }else{
     const sag=style?.028:drop;
     for(let i=0;i<6;i++)iron.rod(on(i/6,.515,sag),on((i+1)/6,.515,sag),.0155,paint,5);
    }
   }
   for(const side of [-1,1]){
    const open=i=>pts[i].open||(inside[i]&(side<0?1:2));
    for(let i=start;i<end;){
     const a=pts[i],style=a.y<840;
     if(open(i)||open(i+1)){i++;continue}
     let j=i+1;
     while(j<end&&!open(j+1)){
      const b=pts[j+1],d=b.s-a.s;
      if(d>2.46||abs(b.y-a.y)>1.27||a.rx*b.rx+a.rz*b.rz<.965||abs(a.w-b.w)>.17)break;
      j++;
     }
     rail(a,pts[j],side,style);
     if(j===pts.length-1||open(j+1))post(pts[j],side,style);
     i=j;
    }
   }
   block.finish(piece,'花岗岩 · 路面与砌石挡墙',fine?stone:distant,fine);
   iron.finish(piece,'山道护栏 · 立柱与铁索',metal,fine);
   group.add(piece);chunk.mesh=piece;chunk.fine=fine;
  }
  function release(chunk){
   if(!chunk.mesh)return;
   for(const child of chunk.mesh.children)child.geometry.dispose();
   group.remove(chunk.mesh);chunk.mesh=null;
  }
  function update(x,z){
   // Retain the previous resolution across a small band to avoid rebuilding
   // the same section repeatedly when the player pauses or turns around.
   for(const c of chunks){
    const dx=max(c.lowX-x,0,x-c.highX),dz=max(c.lowZ-z,0,z-c.highZ),d=dx*dx+dz*dz;
    if(d>420*420){if(d>460*460)release(c);else if(c.mesh)c.mesh.visible=false;continue}
    const detail=d<(c.mesh&&c.fine?122*122:98*98);
    if(!c.mesh||c.fine!==detail){release(c);make(c,detail)}
    c.mesh.visible=true;
   }
  }
  update.group=group;
  update.stats=()=>({chunks:chunks.length,junctions:[...junctions.values()].filter(({stop})=>stop.adj.length>1).length,
   piers:piers.size,metres,steps,resident:group.children.length,
   detailed:chunks.filter(c=>c.mesh?.visible&&c.fine).length});
  update.dispose=()=>{
   for(const c of chunks)release(c);
   scene.remove(group);stone.dispose();metal.dispose();distant.dispose();
  };
  return update;
 };
})(window);
