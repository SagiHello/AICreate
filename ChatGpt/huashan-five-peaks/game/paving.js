// Granitic footpath and cut-stone stairs. All lengths are in scene metres.
// The walking surface follows road.points, not the individual tread noses.
(function(root){
 'use strict';
 const railInset=.127,railHeight=.962;
 root.HuaPaving=function(T,scene,road,granite,height){
  const group=new T.Group();
  group.name='华山峪至五峰 · 登山步道';
  scene.add(group);
  const stone=new T.MeshStandardMaterial({map:granite,bumpMap:granite,bumpScale:.041,
   vertexColors:true,roughness:.91,side:T.DoubleSide});
  // Up close the risers show the broken point marks of a bush hammer.
  // Only the two gorge meshes carry this extra attribute. Fade the cuts
  // as they approach pixel size so they cannot shimmer on distant steps.
  const pecked=stone.clone();
  stone.addEventListener('dispose',()=>pecked.dispose());
  pecked.onBeforeCompile=shader=>{
   shader.vertexShader='attribute float tooling;varying float vTooling;\n'+
    shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvTooling=tooling;');
   shader.fragmentShader='varying float vTooling;\n'+
    shader.fragmentShader.replace('#include <map_fragment>',`
     #include <map_fragment>
     #ifdef USE_MAP
      vec2 cell=mat2(.941,.338,-.338,.941)*vMapUv*vec2(116.,107.);
      float scale=max(fwidth(cell.x),fwidth(cell.y));
      float cut=vTooling*(1.-smoothstep(.22,.91,scale));
      if(cut>.001){
       vec3 seed=fract(floor(cell).xyx*vec3(.1731,.2334,.1072));
       seed+=dot(seed,seed.yzx+33.33);
       vec3 rnd=fract((seed.xxy+seed.yzz)*seed.zyx);
       vec2 p=fract(cell)-.5+(rnd.xy-.5)*.56;
       float r=length(p);
       float pit=1.-smoothstep(.058,.159+.107*rnd.z+.16*scale,r);
       float rim=1.-smoothstep(.015,.085+.2*scale,abs(r-.235));
       diffuseColor.rgb*=1.+cut*(.32*rim-.66*pit)*(.16+1.02*rnd.z);
      }
     #endif`);
  };
  const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.52,metalness:.34,side:T.DoubleSide});
  const distant=new T.MeshLambertMaterial({map:granite,vertexColors:true,side:T.DoubleSide});
  // The boards have local (across, along) UVs. A small deterministic
  // grain texture also works in the offline player and the mesh verifier.
  const fibres=new Uint8Array(256*128*4);
  let fibreSeed=117;
  for(let j=0,k=0;j<128;j++)for(let i=0;i<256;i++){
   const t=i*Math.PI/128,z=j+1.8*Math.sin(t+j*.25)+.7*Math.cos(t*3+.054*j);
   const grain=207+12*Math.sin(z*.73)+9*Math.sin(z*1.74)+15*Math.cos(z*.29)
    +17*(Math.imul(fibreSeed+=119,1442695041)/2147483648)-18*Math.pow(Math.cos(z*1.2),12);
   fibres[k++]=grain;fibres[k++]=grain;fibres[k++]=grain;fibres[k++]=255;
  }
  const fibreMap=new T.DataTexture(fibres,256,128);
  fibreMap.wrapS=fibreMap.wrapT=T.RepeatWrapping;fibreMap.magFilter=T.LinearFilter;
  fibreMap.minFilter=T.LinearMipmapLinearFilter;fibreMap.generateMipmaps=true;fibreMap.needsUpdate=true;
  const timber=new T.MeshStandardMaterial({map:fibreMap,bumpMap:fibreMap,bumpScale:.012,
   vertexColors:true,roughness:.84,side:T.DoubleSide});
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
   return {x:mix(p.x,q.x,t),z:mix(p.z,q.z,t),y:mix(p.y,q.y,t),s:mix(p.s,q.s,t),
    dx:mix(p.rx*p.w,q.rx*q.w,t),dz:mix(p.rz*p.w,q.rz*q.w,t)};
  }
  const at=(a,t,y)=>vec(a.x+t*a.dx,y,a.z+t*a.dz);
  function divide(a,b){
   if(a.floor)return a.stairs?1:0;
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
    if(p.floor==='span')return true;
    if(!height)return false;
    if(edge.creek?.(p.s))return p.y-height(p.x,p.z)>3.1;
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
    chunks.push({pts,inside,bridge,id:edge.id,bays:edge.bays,start,end:i,prev,lowX,highX,lowZ,highZ,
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
  function buffer(origin,carved=false){
   const xyz=[],norm=[],rgb=[],uv=[],ind=[];
   const marks=carved?[]:null;
   function vertex(v,n,c,u=0,w=0,score=0){
    xyz.push(v.x-origin.x,v.y-origin.y,v.z-origin.z);
    norm.push(n.x,n.y,n.z);rgb.push(c.r,c.g,c.b);uv.push(u,w);
    if(marks)marks.push(score);
   }
   const axis=new T.Vector3(),second=new T.Vector3();
   function face(a,b,c,d,col,u=0,v=0,grain=false,score=0){
    const n=axis.subVectors(c,a).cross(second.subVectors(d,b));
    if(n.lengthSq()<1e-18)return;
    n.normalize();
    const horizontal=abs(n.y)>.57,along=abs(n.x)>abs(n.z),k=xyz.length/3;
    if(grain){
     vertex(a,n,col,u,v);vertex(b,n,col,u+1,v);vertex(c,n,col,u+1,v+.37);vertex(d,n,col,u,v+.37);
    }else for(const point of [a,b,c,d]){
     const x=point.x-origin.x,y=point.y-origin.y,z=point.z-origin.z;
     vertex(point,n,col,(horizontal||!along?x:z)*.51+u,(horizontal?z:y)*.51+v,score);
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
   function link(p,f,r,col,hand=false){
    const side=f.clone().cross(r).normalize(),base=xyz.length/3;
    const rings=hand?14:8,radial=hand?7:3;
    for(let i=0;i<rings;i++){
     const t=2*i*PI/rings;
     const centre=p.clone().addScaledVector(f,hand?.03*cos(t)+.037*Math.sign(cos(t)):.067*cos(t)).addScaledVector(r,(hand?.026:.031)*sin(t));
     const out=f.clone().multiplyScalar(.031*cos(t)).addScaledVector(r,(hand?.035:.067)*sin(t)).normalize();
     for(let j=0;j<radial;j++){
      const angle=2*PI*j/radial;
      const n=out.clone().multiplyScalar(cos(angle)).addScaledVector(side,sin(angle));
      vertex(centre.clone().addScaledVector(n,hand?.0095:.0102),n,
       hand?col.clone().multiplyScalar(.74+1.42*max(0,n.y)**2+.44*abs(n.x)):col);
     }
     stitch(base+i*radial,base+((i+1)%rings)*radial,radial);
    }
   }
   function finish(parent,name,mat,shadows){
    if(!ind.length)return;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    if(marks)g.setAttribute('tooling',new T.Float32BufferAttribute(marks,1));
    g.setIndex(ind);g.computeBoundingSphere();
    const obj=new T.Mesh(g,marks?pecked:mat);
    obj.name=name;obj.castShadow=shadows;obj.receiveShadow=true;
    parent.add(obj);
    return obj;
   }
   return {face,wedge,rod,link,finish,get count(){return xyz.length/3}};
  }
  function make(chunk,fine){
   const {pts,inside,bridge,id,bays,start,end}=chunk,origin=pts[start],piece=new T.Group();
   piece.position.set(origin.x,origin.y,origin.z);
   piece.name=id+' · '+start;
   const slot=id==='huixin-qianchi',arch=id==='qianchi-baichi';
   const block=buffer(origin,fine&&(slot||arch)),iron=buffer(origin),wood=buffer(origin),face=block.face;
   let seed=chunk.seed;
   const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
   const mortar=tone(0x494942),bed=tone(0x77756b),shadow=tone(0x656158);
   const slabs=[0xb6b1a7,0xaaa79f,0xb9b9b3,0xb4b0a4,0xafa99e];
   // Distances on the route, shared with the fitted walls in gorges.js.
   const pass=s=>id==='huixin-qianchi'?s>=2.4&&s<=50.8:
    id==='qianchi-baichi'?s>=3.4&&s<=49:id==='baichi-laojun'&&s>=274&&s<=328;
   const columns=id==='yuquan-gate'?8:id==='gate-wuli'?8:id==='wuli-shaluo'||id==='shaluo-maonv'?7:0;
   const ribbed=id==='caier-canglong'||id==='ctop-wuyun';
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
   // Mitre the flagstones and both low walls on the same bisector in
   // the level dogleg between the two inscribed stones.
   let mitre;
   if(fine&&(slot&&end===pts.length-1||arch&&!start)){
    const p=slot?pts[end]:pts[start];
    const other=road.edges.find(e=>e.id===(slot?'qianchi-baichi':'huixin-qianchi'));
    const q=other?.points.at(slot?0:-1)||p;
    const turn=(p.rz*q.rx-p.rx*q.rz)/(1+p.rx*q.rx+p.rz*q.rz);
    const w=min(p.w,q.w);
    mitre={dx:(p.rx+turn*p.rz)*w,dz:(p.rz-turn*p.rx)*w};
    for(const side of [-1,1]){
     const begin=slot?-2.68:0,stop=slot?0:4.53;
     const local=(s,y,d)=>{
      if(abs(s)<.01)s+=side*d*turn;
      return vec(p.x+s*p.rz+side*d*p.rx,p.y+y,p.z-s*p.rx+side*d*p.rz);
     };
     function ashlar(l,r,y,h,d,w,c){
      const base=x=>[local(x,y,d),local(x,y,d+w),local(x,h,d+w),local(x,h,d)];
      const L=base(l),R=base(r);
      face(L[0],R[0],R[3],L[3],c);
      face(L[1],R[1],R[2],L[2],c);
      face(L[3],R[3],R[2],L[2],c.clone().multiplyScalar(1.13));
      face(...L,c);face(...R,c);
     }
     const x=.924;
     ashlar(begin,stop,-3.28,.38,x+.025,.193,mortar);
     for(let row=0;row<3;row++){
      const cap=row===2;
      const n=cap?4:6-row,y=cap?.374:row*.193-.013;
      let a=begin;
      for(let j=1;j<=n;j++){
       const t=j===n?stop:mix(begin,stop,(j+.17*sin(j*5.5+row*22+side))/n);
       const grain=.83+.18*sin(4.96*j+side*3+row*21.71);
       ashlar(a+.004,t-.004,y,y+(cap?.11:.186),x-(cap?.017:.006*grain),
        cap?.278:.24,tone(cap?0xb8b5a9:0x998d7a,grain));
       a=t;
      }
     }
    }
   }
   // The hewn channel retains its natural shoulders. Fit the rough lip
   // to each shared section, including on either side of a chunk seam.
   function shoulder(a,b,side,i){
    function profile(p){
     const t=p.s,phase=side*1.79,u=sin(t*1.56+phase),v=cos(t*3.81-phase),r=sin(t*8.35+phase);
     const blend=slot?min(1,max(0,(t-4.54)/1.72)):1;
     const h=mix(.188,.156+.062*u-.041*v+.026*r,blend);
     const w=hypot(p.dx,p.dz);
     const inside=(p===a?pts[i]:pts[i+1]).gripLine??w-railInset;
     const flare=.033*u+.017*v+.011*r;
     const outer=arch?min(1,max(0,(t-47)*.8)):0;
     const exposed=mix(.066,-.103,outer);
     const notch=mix(.267,w-inside-exposed+flare,blend);
     return [[-notch,-.25],[-notch,h-.054],[-notch+.034+.009*v,h],
      [-.103+.039*u,h+(.027+.061*v)*blend],[.038,h+(.078-.05*r)*blend],
      [.169,h+(.128+.054*r)*blend],[.169,-.25]]
      .map(([d,y])=>at(p,side*(1+d/w),p.y+y));
    }
    const A=profile(a),B=profile(b),s=(a.s+b.s)*.5;
    const wash=.82+.16*sin(1.4*s+side)+.09*cos(4.76*s);
    const col=tone(slot?0x908678:0x9b9489,wash);
    for(let k=0;k<6;k++)face(A[k],B[k],B[k+1],A[k+1],
     col.clone().multiplyScalar([.64,1.27,1.03,.81,.64,.64][k]));
    for(const [p,P,next] of [[a,A,pts[i-1]],[b,B,pts[i+2]]])if(!next||!pass((p.s+next.s)*.5)){
     for(let j=1;j<6;j++)block.wedge(P[0],P[j],P[j+1],bed);
    }
   }
   // Fit the coping to the sloping tread envelope, not to a staircase of
   // individual post bases. Slots between the long stones stop at the bed.
   function curb(a,b,side,i){
    if(slot||arch&&side>0){shoulder(a,b,side,i);return}
    const width=hypot(a.dx,a.dz);
    const top=.188,outer=side*1.008;
    const color=tone(0xb9b4a7,.83+.14*sin(.93*floor(i/2)+side));
    const cross=p=>{
     const line=(p===a?pts[i]:pts[i+1]).gripLine??width-railInset;
     const inner=side*(arch?(line-.112)/hypot(p.dx,p.dz):1-.267/width);
     return [[inner,-.25],[inner,top-.025],[inner+side*.022,top],
      [outer-side*.015,top],[outer,top-.023],[outer,-.25]].map(([x,h])=>at(p,x,p.y+h));
    };
    const A=cross(a),B=cross(b);
    for(let k=0;k<5;k++){
     const tint=color.clone().multiplyScalar([.72,1.08,1,.86,.67][k]);
     face(A[k],B[k],B[k+1],A[k+1],tint);
     if(i%2===0){
      const joint=(j,d)=>A[j].clone().lerp(B[j],d).addScaledVector(up,.002);
      face(joint(k,0),joint(k,.021),joint(k+1,.021),joint(k+1,0),mortar);
     }
    }
    for(const [s,P,next] of [[a,A,pts[i-1]],[b,B,pts[i+2]]])if(!next||!pass((s.s+next.s)*.5)){
     face(P[0],P[1],P[4],P[5],bed);face(P[1],P[2],P[3],P[4],color);
    }
   }
   // A vertical stroke tapers at both ends. Keep the perimeter of this
   // strip unchanged where it meets the neighbouring slab and its lip.
   function toolMark(l,r,c,u,v){
    const lo=.23+random()*.54,hi=lo+.21*(random()-.5);
    const width=.034+random()*.025,h=.23+.46*random();
    const point=(k,f)=>l[k].clone().lerp(r[k],f);
    const A=point(1,lo),B=point(2,hi);
    const L=point(1,lo-width).lerp(point(2,hi-width),h);
    const R=point(1,lo+width).lerp(point(2,hi+width),h);
    const mid=A.clone().lerp(B,h).lerp(point(3,hi),.057);
    const mark=(a,b,d,e,t)=>face(a,b,d,e,c.clone().multiplyScalar(t),u,v,false,slot?1:.65);
    const left=l[1].clone().lerp(l[2],h),right=r[1].clone().lerp(r[2],h);
    mark(l[1],A,L,left,1);mark(left,L,B,l[2],1);
    mark(A,r[1],right,R,1);mark(R,right,r[2],B,1);
    mark(A,mid,B,L,.62);mark(A,R,B,mid,1.17);
   }
   // The close footage shows granite blocks of different lengths, open
   // joints through the riser, a polished centre and chipped leading edges.
   function hewn(p,q,previous,top){
    const lower=min(previous,top)-.026,cut=slot||arch;
    const P=(x,y,t=0)=>at(p,x,y).lerp(at(q,x,y),t);
    const seam=tone(0x48443f);
    // Join the vertical mortar bed to the full depth of the previous
    // slab. Otherwise a line of sky shows through the deeper split joints
    // when the player leans over the step to pull on the chain.
    const depth=cut?.069:.036,backing=top-depth,inset=cut?.13:.052;
    face(P(-1,backing,cut?inset:0),P(1,backing,cut?inset:0),P(1,backing,1),P(-1,backing,1),seam);
    face(P(-1,previous-depth),P(1,previous-depth),P(1,backing,inset),P(-1,backing,inset),seam);
    // Qianchizhuang is mostly cut from the parent rock. The repairs
    // just below the exit follow one side. Baichixia has more joints.
    const patch=slot&&p.s>39&&p.s<46.5;
    const split=random(),centre=cut?.104*sin(.82*p.s):0;
    const blockwork=slot&&p.s>21&&p.s<26;
    const edges=patch?[-1,.24+.18*sin(p.s*2.63)+.1*random(),1]:
     split<(blockwork?.05:slot?.72:arch?.07:.16)?[-1,1]:split<(slot?.97:.86)?[-1,random()*.86-.43,1]:
     [-1,-.47+.24*random(),.18+.31*random(),1];
    for(let j=1;j<edges.length;j++){
     const a=edges[j-1]+.004,b=edges[j]-.004,n=max(3,ceil((b-a)*6));
     const colour=patch&&j===2?0xbfc1bf:slot?0xa49a8a:slabs[floor(random()*slabs.length)];
     const grain=tone(colour,.94+random()*.25),u=random(),v=random();
     const tilt=.03*(random()-.5),notch=floor(random()*n);
     let last;
     for(let k=0;k<=n;k++){
      const x=mix(a,b,k/n),edge=k===0||k===n;
      const wear=cut?max(0,1-1.84*(x-centre)**2)**2:1-x*x;
      const chip=edge?.009+random()*.009:k===notch?(slot?.015+.015*random():.014):.002*random();
      const y=top+.004-(slot?.023:arch?.016:.011)*wear-.002*random();
      const loss=cut?wear*.087+chip*2.1:0;
      const profile=[P(x+tilt,lower,.015),P(x+tilt,lower+.013,-.018),
       P(x,y-.014-chip,-.036+random()*.043+.3*loss),P(x,y-chip,.062+random()*.064+loss),
       P(x,top-.001,1),P(x,backing-.004,1)];
      if(last){
       const light=1-(cut?.55:.19)*x*x-.05*random();
       for(let l=0;l<5;l++){
        const c=grain.clone().multiplyScalar(light*[.44,.81,slot?1.48:1.12,1,.45][l]);
        if(l===1&&cut&&random()<(slot?.56:.16))toolMark(last,profile,c,u,v);
        else face(last[l],profile[l],profile[l+1],last[l+1],c,u,v,false,l===1?(slot?1:.65):.25);
       }
      }
      if(edge){
       face(profile[0],profile[1],profile[2],profile[3],shadow);
       face(profile[0],profile[3],profile[4],profile[5],bed);
      }
      last=profile;
     }
    }
   }
   function riser(p,lower,upper){
    if(abs(upper-lower)<.00001)return;
    const y=min(lower,upper)-.025,h=max(lower,upper)-.025;
    face(at(p,-1,y),at(p,1,y),at(p,1,h),at(p,-1,h),tone(0x96918a,.8+.2*random()));
   }
   // The wide valley road is laid in irregular flagstones. Seed each row
   // independently so a stone can cross a 32 m chunk seam without a change
   // of pattern when either neighbour is unloaded and built again.
   const rows=columns&&fine?new Map():null;
   function flagRow(i){
    if(rows.has(i))return rows.get(i);
    const p=pts[i],q=pts[i+1];
    if(!p||!q||p.open||q.open||p.floor!=='cobble'||divide(p,q))return null;
    let s=Math.imul(i+23,0x9e3779b1)^Math.imul(columns,0x85ebca6b);
    const rand=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
    const row=[];
    for(let j=0;j<columns;j++)row.push({
     x:(j+.5+(i%2?.15:-.15)+.59*(rand()-.5))*.45,
     d:(.5+.58*(rand()-.5))*.48,wear:rand(),colour:rand()
    });
    rows.set(i,row);
    return row;
   }
   // Clip a cell on the near side of a neighbouring centre's bisector.
   // Leave a narrow joint for the pointing underneath.
   function clip(cell,c,dx,dz){
    const edge=dx*c.x+dz*c.d+.5*(dx*dx+dz*dz)-.009*hypot(dx,dz);
    const out=[];
    let a=cell.at(-1),u=a[0]*dx+a[1]*dz-edge;
    for(const b of cell){
     const v=b[0]*dx+b[1]*dz-edge;
     if((u<0)!==(v<0)){
      const k=u/(u-v);
      out.push([mix(a[0],b[0],k),mix(a[1],b[1],k)]);
     }
     if(v<0)out.push(b);
     a=b;u=v;
    }
    return out;
   }
   // At the six narrow lanes the horizontal lipped tread meets a sloping
   // bed. Leave a dark V-shaped drain on the right or a low dividing chain
   // on the left. The two routes have identical start and end elevations.
   function sideSteps(i,side){
    const a=pts[i],b=pts[i+1],h=(a.y+b.y)/2;
    const start=pts[i-1]?.lane!==side,stop=b.lane!==side;
    const meet=start?a.y:(a.y+pts[i-1].y)/2;
    const V=(p,d,y)=>vec(p.x+side*(p.w-d)*p.rx,y,p.z+side*(p.w-d)*p.rz);
    const near=side===1?.971:1.062;
    const plane=(d,y,t)=>V(a,d,y).lerp(V(b,d,y),t);
    const col=tone(0xb7b2a6,.9+random()*.22),front=tone(0x8a8276,.95+random()*.13);
    const profile=(d)=>[
     plane(d,meet-.024,0),plane(d,h-.022,0),plane(d,h,.032),
     plane(d,h,.993),plane(d,h-.007,1),plane(d,h-.037,1)
    ];
    const A=profile(0),B=profile(near),shades=[front,col.clone().multiplyScalar(1.16),col,bed,shadow];
    for(let j=0;j<5;j++)face(A[j],B[j],B[j+1],A[j+1],shades[j],.3*i);
    for(const [p,d] of [[A,0],[B,near]]){
     const l=V(a,d,a.y-.31),r=V(b,d,b.y-.31);
     face(l,p[1],p[2],p[3],front);face(l,p[3],r,r,front);
    }
    if(stop)face(A[5],B[5],V(b,near,b.y+.001),V(b,0,b.y+.001),front);
    const channel=p=>[[near,-.205],[near,-.102],[1.085,-.102],[1.09,.015],[1.12,-.017]].map(([d,y])=>V(p,d,p.y+y));
    const L=channel(a),R=channel(b);
    for(let j=0;j<4;j++)face(L[j],L[j+1],R[j+1],R[j],[bed,mortar,bed,col][j]);
    if(side!==-1)return;
    const seat=(p,y)=>V(p,1.091,p.y+y),rust=tone(0x54382a);
    function stanchion(p){
     const rod=(l,r,w,c)=>iron.rod(seat(p,l),seat(p,r),w,c,8);
     rod(-.13,.083,.077,bed);rod(.07,.801,.038,rust);
     rod(.701,.746,.05,girder);rod(.79,.839,.055,cap);
    }
    if(start||i%3===0){
     let j=i+1;
     while(pts[j].lane===side&&j%3)j++;
     const tail=pts[j],u=seat(a,.732),v=seat(tail,.732);
     const n=max(3,Math.round(u.distanceTo(v)/.113));
     stanchion(a);
     const cord=t=>u.clone().lerp(v,t).addScaledVector(up,-.54*t*(1-t));
     for(let k=0;k<n;k++){
      const l=cord(k/n),r=cord((k+1)/n),f=r.clone().sub(l).normalize(),across=f.clone().cross(up).normalize();
      iron.link(l.lerp(r,.5),f,k%2?across:f.clone().cross(across),rust);
     }
     if(tail.lane!==side)stanchion(tail);
    }
   }
   function flagstones(i,row){
    const a=pts[i],b=pts[i+1],lane=a.lane,neighbour=j=>pts[j]?.lane===lane&&flagRow(j);
    const prev=neighbour(i-1),next=neighbour(i+1);
    const width=columns*.45,first=prev?-.48:.009,last=next?.96:.471;
    const palette=[0xb7b3ae,0xaaa79f,0x9e9d9a,0xb6b4ae,0x928c81,0xb0aaa0,0x8e8a82,0xc1baac];
    const left=p=>lane===-1?1.12-p.w:.22-p.w,right=p=>lane===1?p.w-1.12:p.w-.58;
    // Unroll on a flat chart, then drape each corner back over the sampled
    // bends and grade. The 22 cm left kerb and right drain have fixed widths.
    function corner(x,d,h){
     const k=floor(d/.48),p=pts[i+k],q=pts[i+k+1],t=d/.48-k;
     const offset=r=>mix(left(r),right(r),x/width);
     const u=offset(p),v=offset(q);
     return vec(mix(p.x+u*p.rx,q.x+v*q.rx,t),mix(p.y,q.y,t)+h,mix(p.z+u*p.rz,q.z+v*q.rz,t));
    }
    const nearby=[prev&&neighbour(i-2),prev,row,next,next&&neighbour(i+2)];
    for(let j=0;j<columns;j++){
     const c=row[j];
     let cell=[[.016,first],[width-.016,first],[width-.016,last],[.016,last]];
     for(let k=0;k<5;k++)if(nearby[k]){
      for(let m=max(0,j-2);m<=min(columns-1,j+2);m++){
       const n=nearby[k][m];
       if(c!==n)cell=clip(cell,c,n.x-c.x,n.d-c.d+(k-2)*.48);
      }
     }
     const rim=abs(2*c.x/width-1),h=.003+.004*c.wear;
     const col=tone(palette[floor(c.colour*palette.length)],.94+.19*c.wear-.24*rim*rim);
     const lip=col.clone().multiplyScalar(.86);
     const low=cell.map(([x,z])=>corner(x,z,-.019));
     const top=cell.map(([x,z])=>corner(mix(x,c.x,.054),mix(z,c.d,.054),h));
     for(let k=0;k<top.length;k++){
      const m=(k+1)%top.length;
      face(low[k],low[m],top[m],top[k],lip);
      if(k>0&&m)block.wedge(top[0],top[k],top[m],col);
     }
    }
    // Recess the channel in the road itself. From the inner stone lip to
    // the outer kerb the channel is 20 cm wide, with a dark, silted invert.
    const atSide=(p,x,h)=>vec(p.x+p.rx*x,p.y+h,p.z+p.rz*x);
    const kerb=tone(0xbab5ab,.86+.17*row[0].wear),edge=tone(0xc9c4b9);
    const profile=p=>[
     [-p.w,-.31],[-p.w,.015],[-p.w+.204,.015],[left(p),-.017],
     [right(p),-.017],[p.w-.559,.012],[p.w-.475,.012],[p.w-.454,-.008],
     [p.w-.444,-.102],[p.w-.266,-.102],[p.w-.255,.084],[p.w-.233,.104],
     [p.w-.018,.104],[p.w,.083],[p.w,-.31]
    ].map(([x,h])=>atSide(p,x,h));
    const A=profile(a),B=profile(b);
    const tints=[shadow,kerb,edge,tone(0xbeb9af),edge,kerb,edge,bed,tone(0x494a40),bed,edge,kerb,edge,shadow];
    const visible=j=>lane===1?j<=3:lane===-1?j>=3:true;
    for(let j=0;j<tints.length;j++)if(visible(j))face(A[j],A[j+1],B[j+1],B[j],tints[j]);
    if(lane)sideSteps(i,lane);
    // Close only at stairs and bridge transitions. The drain must stay
    // open across chunk boundaries, even with a different mesh on each side.
    function capDrain(P,y){
     for(let j=1;j<P.length-2;j++)if(visible(j))
      face(P[j],P[j+1],P[j+1].clone().setY(y-.31),P[j].clone().setY(y-.31),bed);
    }
    if(!prev)capDrain(A,a.y);
    if(!next)capDrain(B,b.y);
    // The adjacent Float32 mesh has a different local origin. Back the
    // shared cut with a narrow recessed strip, including the channel floor.
    if(i===start&&prev){
     const backing=t=>A.map((p,j)=>p.clone().lerp(B[j],t).addScaledVector(up,-.007));
     const L=backing(-.025),R=backing(.025);
     for(let j=1;j<L.length-2;j++)if(visible(j))face(L[j],L[j+1],R[j+1],R[j],tints[j]);
    }
    if(lane!==1&&i%22===13){
     const grate=tone(0x4b4840);
     const bar=(x,t)=>atSide(a,a.w-x,-.008).lerp(atSide(b,b.w-x,-.008),t);
     for(const x of [.264,.445])iron.rod(bar(x,.06),bar(x,.94),.013,grate,5);
     for(let k=0;k<8;k++){
      const t=.09+.117*k;
      iron.rod(bar(.453,t),bar(.256,t),.011,grate,4);
     }
    }
   }
   const banks={
    'yuquan-gate':[[15,119,1,2.42,.075],[17,105,-1,1.74,.55],[129,203,-1,1.36,.15],[264,303,-1,1.58,.15],[420,486,1,2.11,.17]],
    'gate-wuli':[[20,77,1,1.22,.21],[607,659,1,1.46,.24],[848,917,1,2.27,.13],[1100,1148,1,1.56,.24],[1291,1324,1,1.11,.25]],
    'wuli-shaluo':[[267,318,1,1.19,.19],[723,762,1,1.06,.13],[888,916,1,1.77,.12],[989,1078,1,1.44,.23]],
    'shaluo-maonv':[[57,217,1,1.48,.18],[577,613,1,.87,.19],[891,936,1,3.1,.25]],
    'maonv-qingke':[[30,42,-1,2.35,.23],[61,84,1,.96,.15],[190,205,1,1.47,.2],[289,343,1,1.48,.28],[531,553,1,1.05,.26],[600,609,1,1.67,.15]],
    'qingke-huixin':[[35,64,-1,.85,.2],[109,142,1,.91,.32]],
    'baichi-laojun':[[224,257,-1,.89,.28]],
    'ctop-wuyun':[[118,141,1,1.52,.15]],
    'court-eastGate':[[3,24,1,2.18,.06]]
   }[id];
   // A battered retaining wall follows the real bends, with alternating
   // courses, mortar, thick coping and tapered ends. Stagger the joints
   // by row so the wall is independent of the staircase tread spacing.
   function retaining(a,b){
    if(!banks)return;
    for(const [from,to,side,H,rake] of banks){
     if(a.s<from||a.s>=to)continue;
     const width=p=>hypot(p.dx,p.dz);
     const heightAt=p=>H*min(1,.32+min(p.s-from,to-p.s)/3.4);
     const P=(p,t,d=0)=>{
      const h=t<0?t:t*heightAt(p);
      return at(p,side*(1+(.033+d+max(0,h)*rake*(id==='yuquan-gate'?1:.48))/width(p)),p.y+h);
     };
     const profile=(p,d)=>[P(p,-2.85,d),P(p,1,d),P(p,1,d+.53),P(p,-2.85,d+.53)];
     const A=profile(a,.038),B=profile(b,.038),earth=tone(0x595951);
     for(let j=0;j<3;j++)face(A[j],A[j+1],B[j+1],B[j],earth);
     if(a.s-from<1.41)face(...A,bed);
     if(to-b.s<1.41)face(...B,bed);
     if(!fine)continue;
     const courses=max(3,Math.round(H/.287));
     for(let j=-1;j<courses;j++){
      const lower=j<0?-.27:j/courses,upper=(j+1)/courses;
      const span=.76+.24*sin(j*3.8),shift=j*.497;
      const seam=span*(ceil((a.s+shift)/span))-shift;
      const key=floor((a.s+shift)/span);
      const points=seam>a.s+.001&&seam<b.s-.001?[a.s,seam,b.s]:[a.s,b.s];
      for(let m=1;m<points.length;m++){
       const start=points[m-1],end=points[m];
       const seed=sin((key+m)*47.127+23.19*j+side*14.33);
       const tint=tone(seed<-.22?0x8d8a7b:seed>.65?0x978e7e:0x878583,.89+.14*seed-.12*Number(j<1));
       const sample=(s,t,d=0)=>P(a,t,d).lerp(P(b,t,d),(s-a.s)/(b.s-a.s));
       const d=-.008+.017*seed;
       const v=lower<0?lower:lower+.046/courses,w=upper-.04/courses;
       const pad=m>1?.013:0,trim=m<points.length-1?.013:0;
       const L=sample(start+pad,v,d),R=sample(end-trim,v,d),U=sample(end-trim,w,d),V=sample(start+pad,w,d);
       face(L,R,U,V,tint,.61*seed,.31*j);
       face(V,U,sample(end,upper,.041),sample(start,upper,.041),tint.clone().multiplyScalar(1.21));
       face(L,R,sample(end,lower,.041),sample(start,lower,.041),bed);
       if(pad)face(L,V,sample(start,w,.044),sample(start,v,.044),shadow);
      }
     }
     const coping=p=>[P(p,1,-.057),P(p,1,-.057).addScaledVector(up,.133),
      P(p,1,-.027).addScaledVector(up,.167),P(p,1,.593).addScaledVector(up,.167),P(p,1,.593)];
     const C=coping(a),D=coping(b);
     for(let i=0;i<4;i++)face(C[i],D[i],D[i+1],C[i+1],tone(i===1?0xc6beaf:0xa39f93));
    }
   }
   // Rockfall mesh on the exposed valley cuts. Carry the weave across
   // chunk boundaries using the global section number.
   function rockNet(i){
    const a=pts[i],b=pts[i+1];
    const panels=s=>id==='wuli-shaluo'?s>=314&&s<371?14:0:s>=161&&s<218?16:s>=517&&s<565?11:s>=817&&s<855?15:0;
    const n=panels(a.s);
    if(!n||!height||bridge[i]||bridge[i+1]||
     height(a.x+(a.w+.4)*a.rx,a.z+(a.w+.4)*a.rz)-a.y<.35)return;
    function column(p){
     const r=p.w+.4,top=height(p.x+r*p.rx,p.z+r*p.rz)-p.y;
     return Array.from({length:n+1},(_,k)=>{
      const t=k/n,h=mix(.148,top+.053,t),x=p.w+.014+.29*t-.024*sin(t*PI);
      return vec(p.x+x*p.rx,p.y+h,p.z+x*p.rz);
     });
    }
    const A=column(a),B=column(b),cable=tone(0x55554b),wire=tone(0x736e61);
    for(const k of [0,n])iron.rod(A[k],B[k],.012,cable,5);
    for(let j=0;j<3;j++){
     const p=(k,x)=>A[k].clone().lerp(B[k],x/3);
     for(let k=0;k<n;k++){
      const d=(k+j+i)%2;
      iron.rod(p(k+d,j),p(k+1-d,j+1),.0048,wire,3);
     }
    }
    function fix(p,row){
     iron.rod(row[0],row[n],.011,cable,5);
     for(const k of [0,Math.round(n/2),n]){
      const anchor=x=>row[k].clone().addScaledVector(vec(p.rx,0,p.rz),x);
      iron.rod(anchor(-.024),anchor(.21),.018,cable,5);
      iron.rod(anchor(-.045),anchor(-.013),.046,tone(0x88775f),6);
     }
    }
    if(i%5===0||!panels(pts[i-1].s)||bridge[i-1])fix(a,A);
    if(!panels(b.s)||bridge[i+2])fix(b,B);
   }
   function boards(a,b,ya,yb,run,stair){
    const n=max(1,Math.round(run/(stair?.269:.208))),gap=min(.043,.005*n/run);
    const P=(x,t,h)=>at(a,x,ya).lerp(at(b,x,yb),t).addScaledVector(up,h);
    const shade=tone(0x463229),pin=tone(0x504b41);
    face(P(-1,0,-.037),P(1,0,-.037),P(1,1,-.037),P(-1,1,-.037),shade);
    for(const side of [-1,1])face(P(side,0,-.04),P(side,1,-.04),P(side,1,-.31),P(side,0,-.31),shade);
    for(let j=0;j<n;j++){
     const s=(j+gap)/n,t=(j+1-gap)/n,d=min(.009/run,(t-s)*.15);
     const colour=tone(id==='sth-south'?0x945e3c:0xab7955,.81+.33*random());
     const rise=.001+random()*.005;
     const profile=x=>[P(x,s,-.062),P(x,s,rise-.008),P(x,s+d,rise),P(x,t-d,rise),P(x,t,rise-.008),P(x,t,-.062)];
     const A=profile(-1),B=profile(1),u=random(),v=random();
     for(let k=0;k<5;k++){
      const col=colour.clone().multiplyScalar([.56,1.14,1,.87,.48][k]);
      wood.face(A[k],B[k],B[k+1],A[k+1],col,u,v,k===2);
     }
     for(const C of [A,B])wood.face(C[0],C[1],C[4],C[5],colour);
     for(const x of [-.79,.79]){
      const centre=P(x,(s+t)/2,rise+.0018);
      const bolt=a=>centre.clone().add(vec(.013*cos(a),0,.013*sin(a)));
      for(let k=0;k<6;k++)iron.wedge(centre,bolt(k*PI/3),bolt((k+1)*PI/3),pin);
     }
    }
   }
   function pave(a,b,ya,yb,run,stair,i){
    if(mitre&&(slot&&i===end-1||arch&&!i)){
     // Only the final stones are mitred. The rectangular sub-base of
     // each section still supports its own full walkable footprint.
     face(at(a,-1,ya-.074),at(a,1,ya-.074),at(b,1,yb-.074),at(b,-1,yb-.074),bed);
     if(slot)b={...b,...mitre};else a={...a,...mitre};
    }
    if(pts[i].floor==='wood'){boards(a,b,ya,yb,run,stair);return}
    const row=rows&&!stair&&flagRow(i);
    if(row){flagstones(i,row);return}
    // Carve into a continuous dark bedding slab. A separate chamfer on
    // each block catches grazing light and leaves a visible mortar joint.
    const A=at(a,-1,ya-.025),B=at(a,1,ya-.025),C=at(b,1,yb-.025),D=at(b,-1,yb-.025);
    face(A,B,C,D,mortar);
    for(const side of [-1,1]){
     face(at(a,side,ya-.025),at(b,side,yb-.025),at(b,side,b.y-.31),at(a,side,a.y-.31),shadow);
    }
    const width=hypot(a.dx,a.dz)+hypot(b.dx,b.dz);
    const span=pts[i].floor==='span',plaza=pts[i].floor==='court';
    const count=span?1:plaza?max(3,Math.round(width/.94)):min(6,max(2,Math.round(width/(stair?1.06:.79))));
    const boundaries=[-1];
    for(let j=1;j<count;j++)boundaries.push((j+(plaza?(i%2?.21:-.21):.56*(random()-.5)))*2/count-1);
    boundaries.push(1);
    const point=(x,t,h)=>at(a,x,ya).lerp(at(b,x,yb),t).addScaledVector(up,h);
    for(let j=0;j<count;j++){
     const lo=boundaries[j],hi=boundaries[j+1],rim=abs((lo+hi)*.5);
     const wet=sin(.39*a.x+.26*a.z+2.51*rim);
     const wear=(.928+.152*random()-.148*rim*rim+.035*wet);
     const patched=id==='eFoot-southFork'&&a.s>276&&a.s<347;
     const col=tone(span?0xc5c2b9:slabs[floor(random()*slabs.length)],wear*(patched?(lo<0?.74:1.33):1));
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
     if(ribbed&&stair&&run>.14&&abs(b.y-a.y)>.092){
      // Cut shallow grooves from the nose towards the back of the stone.
      // Interpolate the chamfered corners so there are no floating strips.
      const n=max(3,Math.round(width*(hi-lo)*.5/.081));
      let left=U[0],back=U[3];
      const strip=(f,h,c)=>{
       const front=U[0].clone().lerp(U[1],f).addScaledVector(up,h);
       const far=U[3].clone().lerp(U[2],f).addScaledVector(up,h);
       face(left,front,far,back,c,u,v);left=front;back=far;
      };
      const shade=col.clone().multiplyScalar(.55);
      for(let r=0;r<n;r++){
       strip((r+.39)/n,0,col);strip((r+.5)/n,-.006,shade);strip((r+.6)/n,0,col);
      }
      strip(1,0,col);
     }else face(...U,col,u,v);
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
    retaining(first,last);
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
      at(last,1,limit-.025),at(last,-1,limit-.025),tone(a.floor==='wood'?0x855e42:0xa4a097));
     previous=limit;continue;
    }
    if(id==='gate-wuli'||id==='wuli-shaluo')rockNet(i);
    const cleft=pass((a.s+b.s)*.5);
    if(cleft)for(const side of [-1,1])curb(first,last,side,i);
    for(let j=0;j<n;j++){
     const p=j?section(a,b,j/n):first,q=j===n-1?last:section(a,b,(j+1)/n);
     const top=steps?(p.y+q.y)*.5:p.y,bottom=steps?top:q.y;
     if(cleft&&steps&&top-previous>.049)hewn(p,q,previous,top);
     else{
      riser(p,previous,top);
      pave(p,q,top,bottom,ds/n,!!steps,i);
     }
     previous=bottom;
    }
    if(i===pts.length-2)riser(last,previous,b.y);
   }
   // The same valley uses wall anchors, stone bridges, hand chains and
   // tubular rails. Change a span only at a post, including across chunks.
   const mounted=[],inGorge=id==='huixin-qianchi'||id==='qianchi-baichi';
   const railX=p=>p.gripLine??p.w-railInset;
   function styleAt(p,side){
    const s=p.s;
    if(id==='huixin-qianchi'||id==='qianchi-baichi'&&s<48.6&&side>0)return 'bolt';
    if(inGorge)return 'chain';
    if(id==='yuquan-gate'&&s<120)return side<0?'steel':'wall';
    if(id==='yuquan-gate'&&s<228||id==='caier-canglong'&&side<0&&(s<154||s>275&&s<359)||
      id==='laojun-north'&&s>150&&s<215)return 'steel';
    if(id==='maonv-qingke'&&s>=347&&s<411)return 'mesh';
    if(p.floor==='span'||id==='gate-wuli'&&side<0&&(s>144&&s<216||s>465&&s<557)||
      id==='southFork-sth'&&s>215&&s<252)return 'stone';
    if(id==='north-nStair')return 'chain';
    if(p.floor==='wood'&&!(id==='eBase-court'&&side<0))return 'oak';
    if(id==='maonv-qingke'&&s>88&&s<149||id==='laojun-north'&&s>218||
       id==='mBase-eBase'&&s>104&&s<163||id==='southFork-sth'&&s>18&&s<155||
       id==='baichi-laojun'&&s>130&&s<209)return 'log';
    if(id==='maonv-qingke'&&s>150&&s<256||pass(s)||id==='laojun-north'&&s<57||
       id==='wuyun-jinsuo'&&s>182||id==='sth-south'||id==='caier-canglong'&&s>184&&s<241)return 'chain';
    if(p.floor==='cobble'||p.floor==='court'||id==='eBase-court'&&side<0||id==='shaluo-maonv'||
      id==='qingke-huixin'||id==='eFoot-southFork'||id==='sth-blade'||id==='maonv-qingke')return 'single';
    return ribbed?'steel':'pair';
   }
   function post(p,side,style){
    const base=vec(p.x+side*railX(p)*p.rx,p.y,p.z+side*railX(p)*p.rz);
    if(p.gatePost)return base;
    const P=y=>base.clone().addScaledVector(up,y);
    const grey=tone(0x524a43),edge=tone(0x827666),pipe=tone(0xb6b9b9),light=tone(0xc8c6bc);
    const R=vec(p.rx,0,p.rz),F=vec(-p.rz,0,p.rx);
    function pedestal(a,b,s,t,col){
     const square=(h,w)=>[[-1,-1],[-1,1],[1,1],[1,-1]].map(([x,z])=>P(h).addScaledVector(R,x*w).addScaledVector(F,z*w));
     const A=square(a,s),B=square(b,t);
     for(let i=0;i<4;i++)face(A[i],A[(i+1)%4],B[(i+1)%4],B[i],col);
     face(...B,col);
    }
    if(style==='bolt'){
     if(fine){
      const J=t=>P(.985).addScaledVector(R,side*t);
      const bed=p.w-railX(p);
      iron.rod(J(.024),J(bed+.48),.027,tone(0x493f3b),10);
      iron.rod(J(bed-.022),J(bed+.176),.055,grey,9,.09);
      iron.rod(J(.025),J(.108),.038,tone(0x4b4142),6,.045);
      iron.rod(J(.074),J(.087),.053,edge,10);
      iron.link(J(.002),R,up,tone(0x625755),true);
     }
    }else if(!fine){
     const radius=style==='stone'?.104:.047;
     iron.face(P(-.09).addScaledVector(F,-radius),P(-.09).addScaledVector(F,radius),
      P(1.02).addScaledVector(F,radius),P(1.02).addScaledVector(F,-radius),style==='stone'?light:grey);
    }else if(style==='stone'){
     pedestal(-.23,.151,.117,.115,tone(0xa0998a));
     pedestal(.151,.212,.116,.091,light);
     pedestal(.212,.973,.09,.082,tone(0xbcb8ae,.88+.27*random()));
     pedestal(.972,1.008,.103,.102,tone(0xaaa59a));
     pedestal(1.008,1.068,.102,.089,light);
     pedestal(1.068,1.103,.089,.031,tone(0xc1bba9));
    }else if(style==='oak'||style==='log'||style==='mesh'){
     const paint=tone(style==='oak'?0x784b32:style==='log'?0x896f58:0x968c80);
     pedestal(-.175,.13,.089,.084,bed);
     if(style==='oak'){
      pedestal(.108,1.086,.071,.065,paint);
      pedestal(1.058,1.103,.08,.076,tone(0x624735));
      pedestal(1.103,1.146,.076,.04,paint);
     }else{
      iron.rod(P(.085),P(1.117),.082,paint,10,.073);
      iron.rod(P(1.114),P(1.124),.074,cap,10,.002);
      for(const y of [.22,.98])iron.rod(P(y-.02),P(y+.02),.084,girder,10);
     }
    }else if(style==='steel'){
     pedestal(-.155,.117,.087,.075,tone(0x908a7e));
     iron.rod(P(.093),P(1.027),.041,pipe,9);
     iron.rod(P(1.018),P(1.054),.047,pipe,9,.012);
     for(const h of [.137,.372,.674,1.001])iron.rod(P(h-.02),P(h+.02),.052,pipe,9);
    }else if(pass(p.s)||style==='chain'){
     pedestal(-.141,.237,.083,.073,tone(0x745744));
     if(id==='qianchi-baichi'){
      iron.rod(P(.213),P(1.022),.061,tone(0x48372c),9,.05);
      iron.rod(P(1.014),P(1.099),.073,edge,10,.021);
     }else{
      pedestal(.231,1.036,.046,.04,tone(0x51392b));
      pedestal(1.036,1.068,.052,.044,tone(0x796352));
     }
     for(const h of [.556,.985])iron.rod(P(h).addScaledVector(R,-.061),P(h).addScaledVector(R,.061),.021,edge,7);
    }else{
     pedestal(-.25,.106,.101,.094,tone(0x87857d));
     iron.rod(P(.08),P(1.03),.043,grey,8,.035);
     for(const h of [.14,.515,.966])iron.rod(P(h-.022),P(h+.022),.053,edge,8);
     iron.rod(P(1.01),P(1.078),.057,grey,8,.013);
    }
    return base;
   }
   // A knot, two tails and occasional brass locks, attached to the actual
   // sagging chain. Keep the tassels outside the player's shoulder.
   function ties(a,side,span,on,h,sag){
    const s=a.s,level=id==='maonv-qingke'?(s>163&&s<223?6:s>149&&s<256?1.4:0):
     id==='wuyun-jinsuo'&&s>157?(s>206?6:2):id==='ctop-wuyun'&&s>57&&s<165?1.9:
     id==='north-nStair'&&side>0?5:id==='jinsuo-fork'&&s<53?4:id==='eBase-court'&&s<39?1.5:id==='qianchi-baichi'&&s<31?.36:
     id==='sth-south'&&s>17?5:id==='sth-blade'&&s<222?(s>120&&s<173?4:1.12):
     id==='fork-mBase'&&s>151?2.1:id==='court-eastGate'&&s<31?(s>17?2.7:.17):0;
    if(!level||!fine)return;
    const N=floor(level*span+random());
    const R=vec(a.rx*side,0,a.rz*side),F=vec(a.rz,0,-a.rx);
    for(let j=0;j<N;j++){
     const p=on((j+.1+.8*random())/N,h,sag),cloth=tone([0xb3210e,0xd9190b,0xb30b07,0xe43312,0x901209][floor(5*random())],.86+.46*random());
     if(random()<.16){
      const brass=tone(0xc09642,.8+.42*random());
      iron.link(p.clone().addScaledVector(up,-.02),up,F,brass);
      iron.rod(p.clone().addScaledVector(up,-.163),p.clone().addScaledVector(up,-.047),.059,brass,4,.062);
      continue;
     }
     iron.rod(p.clone().addScaledVector(F,-.044),p.clone().addScaledVector(F,.046),.053,cloth,6,.037);
     for(const sign of [-1,1]){
      const len=(.19+.55*random())*(id==='maonv-qingke'?1.18:1),w=.018+random()*.023,phase=5*random();
      const point=(t,d)=>p.clone().addScaledVector(R,sign*(.042+sin(t*7+phase)*t*.041)+.035*t+d*.61*sin(t*5+phase))
       .addScaledVector(F,d+.08*sin(t*2)*t+.063*t*sign)
       .addScaledVector(up,.04-len*t+d*t);
      let l=point(0,-w),r=point(0,w);
      for(let k=1;k<=5;k++){
       const L=point(k/5,-w),H=point(k/5,w);
       iron.face(l,r,H,L,cloth.clone().multiplyScalar(.84+.29*random()));l=L;r=H;
      }
     }
    }
   }
   function rail(a,b,side,style){
    const A=post(a,side,style);
    const B=vec(b.x+side*railX(b)*b.rx,b.y,b.z+side*railX(b)*b.rz);
    const span=A.distanceTo(B),drop=min(.181,span*.065);
    if(span<.1)return;
    const on=(x,h,sag=0)=>A.clone().lerp(B,x).addScaledVector(up,h-4*sag*x*(1-x));
    const paint=tone(columns?0x493d32:0x574d41,.85+.35*random());
    const R=vec(a.rx,0,a.rz);
    const beam=(lo,hi,w,col,start=0,end=1)=>{
     const ring=t=>[[-w,lo],[w,lo],[w,hi],[-w,hi]].map(([d,h])=>on(t,h).addScaledVector(R,d));
     const L=ring(start),U=ring(end);
     for(let i=0;i<4;i++)face(L[i],L[(i+1)%4],U[(i+1)%4],U[i],col.clone().multiplyScalar([.7,1,1.12,.94][i]));
    };
    if(!fine){
     const c=style==='stone'||style==='steel'?tone(0xbab7af):paint;
     iron.face(on(0,.921),on(1,.921),on(1,1.002),on(0,1.002),c);return;
    }
    if(style==='stone'){
     const pale=tone(0xccc9bd),dim=tone(0xb5b1a6),trim=tone(0x948f82);
     beam(.026,.169,.096,dim);beam(.172,.224,.092,pale);
     beam(.328,.444,.049,dim);beam(.789,.896,.067,dim);beam(.896,.938,.071,pale);
     const n=max(2,Math.round(span/.37));
     for(let i=1;i<n;i++){
      const t=i/n,r=.042/span;
      beam(.206,.329,.042,trim,t-r,t+r);beam(.44,.807,.036,pale,t-r,t+r);
     }
     return;
    }
    if(style==='steel'){
     const steel=tone(0xbabbb9);
     for(const y of [.372,.674,1.001])iron.rod(on(0,y),on(1,y),y>1?.032:.022,steel,8);
     ties(a,side,span,on,1.001,0);return;
    }
    if(style==='oak'){
     const tint=tone(0x74472c);
     beam(.152,.242,.045,tint);beam(.916,1.025,.061,tint);
     beam(1.025,1.051,.067,tone(0x956245));
     const n=max(2,Math.round(span/.179));
     for(let i=1;i<n;i++){
      const t=i/n,r=.019/span;
      beam(.228,.942,.022,tone(0x8b5635,.86+.3*random()),t-r,t+r);
     }
     ties(a,side,span,on,1.044,0);return;
    }
    if(style==='log'||style==='mesh'){
     const stain=tone(style==='log'?0x82684e:0x938a79);
     for(const y of [.478,.956])iron.rod(on(0,y),on(1,y),.056,stain,9);
     if(style==='mesh'){
      const wire=tone(0x56594d);
      for(const y of [.106,.213,.325,.583,.699,.825])iron.rod(on(0,y),on(1,y),.0056,wire,4);
      const n=max(2,Math.round(span/.107));
      for(let i=1;i<n;i++)iron.rod(on(i/n,.106),on(i/n,.93),.0058,wire,4);
     }
     ties(a,side,span,on,.956,0);return;
    }
    if(inGorge){
     // At the rock eyes the two strands meet. In the open stretch
     // the second strand runs lower through the round-capped posts.
     const sag=min(.144,span*(style==='bolt'?.053:.07)),H=.985;
     const segment=road.grips?.span(id,side,a.s,b.s,on(0,H),on(1,H),sag,'chain');
     const strands=style!=='bolt'?[[H,sag],[.556,drop]]:
      id==='huixin-qianchi'?[[H,sag],[H-.044,sag+min(.12,span*.07)]]:[[H,sag]];
     for(const [h,slack] of strands){
      const start=iron.count,N=max(2,Math.round(span/.108));
      for(let i=0;i<N;i++){
       const l=on(i/N,h,slack),r=on((i+1)/N,h,slack),f=r.clone().sub(l).normalize();
       const normal=f.clone().cross(up).normalize().applyAxisAngle(f,(i%2)*PI*.5+.12+.15*sin(4*a.s+i));
       iron.link(l.lerp(r,.5),f,normal,tone(i%4===1?0x6d605b:0x66646a,1+.14*cos(i*3.58+a.s)),true);
      }
      if(h===H&&segment)mounted.push([segment,start,iron.count]);
     }
     ties(a,side,span,on,H,sag);return;
    }
    if(style==='chain'||style==='single'){
     const chain=paint,count=max(3,Math.round(span/.109)),sag=drop;
     for(const h of style==='single'?[.96]:[.556,.985]){
      for(let i=0;i<count;i++){
       const l=on(i/count,h,sag),r=on((i+1)/count,h,sag);
       const f=r.clone().sub(l).normalize(),across=f.clone().cross(up).normalize();
       iron.link(l.lerp(r,.5),f,i%2?across:f.clone().cross(across),chain);
      }
     }
     ties(a,side,span,on,style==='single'?.96:.985,sag);return;
    }
    const arch=abs(a.y-b.y)>.24*(b.s-a.s)?0:drop;
    const div=arch?7:1;
    for(let i=0;i<div;i++)iron.rod(on(i/div,railHeight,arch),on((i+1)/div,railHeight,arch),arch?.021:.032,paint,7);
    for(let i=0;i<6;i++)iron.rod(on(i/6,.515,drop),on((i+1)/6,.515,drop),.0155,paint,5);
    ties(a,side,span,on,railHeight,arch);
   }
   for(const side of [-1,1]){
    const open=i=>{
     const p=pts[i],style=styleAt(p,side);
     if(id==='southFork-sth'&&side<0&&p.s>259&&p.s<278)return true;
     if(bays?.some(b=>b.side===side&&(b.enter||b.kind==='house'||b.kind==='bin')&&
        abs(b.s-p.s)<(b.kind==='bin'?.61:1.71)))return true;
     if(side===1&&banks?.some(([a,b,d])=>side===d&&p.s>=a&&p.s<b))return true;
     if(p.open||(inside[i]&(side<0?1:2))||style==='wall')return true;
     if(!columns||style!=='single'||side<0||!height||bridge[i])return false;
     // Leave drainage and steps accessible on the uphill side.
     const bank=d=>height(p.x+p.rx*(p.w+d),p.z+p.rz*(p.w+d))-p.y;
     return !bridge[i-1]&&!bridge[i+1]&&bank(.4)>-.5&&bank(1.5)>-.5;
    };
    for(let i=start;i<end;){
     const a=pts[i],style=styleAt(a,side);
     if(open(i)||open(i+1)){i++;continue}
     let j=i+1;
     while(j<end&&!open(j+1)&&styleAt(pts[j],side)===style){
      const b=pts[j+1],d=b.s-a.s;
      const span=style==='bolt'?1.48:style==='stone'?1.84:2.46;
      if(d>span||abs(b.y-a.y)>1.27||a.rx*b.rx+a.rz*b.rz<.965||abs(a.w-b.w)>.17)break;
      j++;
     }
     rail(a,pts[j],side,style);
     if(j===pts.length-1||open(j+1))post(pts[j],side,style);
     i=j;
    }
   }
   // Split the last ascent at the same lateral distance as the physical
   // divider in the valley. Stop a tread short at both ends of the chain.
   if(id==='wuyun-jinsuo'){
    const inner=p=>({...p,w:p.w-1.091+railInset});
    for(let i=start;i<end;){
     if(pts[i].lane!==-1||pts[i-1]?.lane!==-1||pts[i+1].lane!==-1){i++;continue}
     let j=i+1;
     while(j<end&&pts[j+1].lane===-1&&pts[j+1].s-pts[i].s<1.87)j++;
     rail(inner(pts[i]),inner(pts[j]),-1,'single');
     if(pts[j+1]?.lane!==-1)post(inner(pts[j]),-1,'single');
     i=j;
    }
   }
   block.finish(piece,'花岗岩 · 路面与砌石挡墙',fine?stone:distant,fine);
   wood.finish(piece,'松林木栈道 · 横铺板和木梯',timber,fine);
   const ironwork=iron.finish(piece,'山道护栏 · 立柱与铁索',metal,fine);
   for(const [segment,a,b] of mounted)road.grips.bind(segment,ironwork,a,b);
   chunk.mounted=mounted;
   group.add(piece);chunk.mesh=piece;chunk.fine=fine;
  }
  function release(chunk){
   if(!chunk.mesh)return;
   for(const [segment] of chunk.mounted)road.grips.remove(segment);
   chunk.mounted=null;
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
   scene.remove(group);stone.dispose();metal.dispose();distant.dispose();timber.dispose();fibreMap.dispose();
  };
  return update;
 };
 // The gate's two chains take the place of the first run of ordinary rail.
 // Share the last decorated post with the next span on the curved stair.
 root.HuaPaving.gateRail=function(road,gate){
  const edge=road.nodes.jinsuo.adj.find(e=>e.b==='fork');
  const end=edge.points.find(p=>p.s>=11.2);
  for(const p of edge.points){
   if(p===end)break;
   p.open=true;
  }
  end.gatePost=true;
  const c=Math.cos(gate.yaw),s=Math.sin(gate.yaw);
  return (side,t)=>{
   const p=edge.at(end.s+(1.76-end.s)*t);
   const offset=side*(p.w-railInset);
   const x=p.x+offset*p.rx-gate.x,z=p.z+offset*p.rz-gate.z;
   return [c*x-s*z,p.y+railHeight-gate.y,s*x+c*z];
  };
 };
})(window);
