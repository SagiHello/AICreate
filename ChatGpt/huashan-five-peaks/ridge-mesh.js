// Chiselled stairs, carved stone balusters and stainless handrails. 06-07/24.
// The artwork and the separate collision strip use the same metre-scale curve.
(function(){
 'use strict';
 function makeRidge(T,ridge,granite,grips){
  const vec=(x,y,z)=>new T.Vector3(x,y,z),up=vec(0,1,0),group=new T.Group();
  const origin=vec(...ridge.data.ramp[0]);
  group.position.copy(origin);group.name='苍龙岭 · 石阶与铁索';
  let seed=84621;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const v=[],n=[],c=[],u=[],indices=[];
  function vertex(p,norm,color,a,b){
   v.push(p.x,p.y,p.z);n.push(norm.x,norm.y,norm.z);
   c.push(color.r,color.g,color.b);u.push(a,b);
  }
  function finish(name,material){
   const geo=new T.BufferGeometry();
   for(const [key,data,items] of [['position',v,3],['normal',n,3],['color',c,3],['uv',u,2]]){
    geo.setAttribute(key,new T.Float32BufferAttribute(data,items));data.length=0;
   }
   geo.setIndex(indices.slice());indices.length=0;
   const obj=new T.Mesh(geo,material);obj.name=name;obj.castShadow=obj.receiveShadow=true;
   group.add(obj);return obj;
  }
  const tone=(hex,k)=>new T.Color(hex).multiplyScalar(k);
  function face(A,B,C,D,color){
   const normal=B.clone().sub(A).cross(C.clone().sub(A)).normalize(),i=v.length/3;
   const vertical=Math.abs(normal.y)<.64,side=Math.abs(normal.x)>.7;
   for(const p of [A,B,C,D]){
    vertex(p,normal,color,(vertical&&side?p.z:p.x)*.47,(vertical?p.y:p.z)*.47);
   }
   indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  const N=ridge.steps,edge=ridge.data.halfWidth,rail=grips ? .742 : ridge.data.railOffset;
  // Notebook 01:21:30 is at s=56 m in the rock cut. In the playable
  // version the steel tube gives way to a short run of wall eyes here.
  const wall=(side,s)=>side===-1&&s>49&&s<65;
  const frames=[];
  for(let i=0;i<=N;i++){
   const {position,forward,right}=ridge.sample(i);
   const p=vec(...position).sub(origin),last=frames[i-1];
   const s=i?last.s+Math.hypot(last.p.x-p.x,last.p.z-p.z):0;
   frames.push({p,f:vec(...forward),r:vec(...right),s});
  }
  const run=ridge.data.length/N;
  function local(i,x,y=0,z=0){
   const {p,f,r}=frames[i];
   return p.clone().addScaledVector(r,x).addScaledVector(up,y).addScaledVector(f,z);
  }
  // Each tread follows the same pair of shared transverse edges. The irregular
  // bevel lets a low sun catch the worn nose while leaving a flat foot plant.
  const ends=Array.from({length:N+2},(_,q)=>{
   const i=Math.min(q,N),j=Math.max(0,q-1),a=frames[i],b=frames[j];
   const p=a.p.clone().lerp(b.p,.5);
   if(q===0)p.addScaledVector(a.f,-run*.5);
   if(q>N)p.addScaledVector(b.f,run*.5);
   return {p,r:a.r.clone().lerp(b.r,.5).normalize(),f:a.f.clone().lerp(b.f,.5).normalize()};
  });
  const point=(e,x,y,d=0)=>{
   const p=e.p.clone().addScaledVector(e.r,x).addScaledVector(e.f,d);p.y=y;return p;
  };
  const boundaries=[-edge,-.64,-.53,-.31,0,.31,.53,.64,edge];
  // Store signed distances in each step's own frame. The offset is
  // positive on the tread, negative on the riser, zero on uncut stone.
  // This avoids floating strips of geometry over the wear depressions.
  const tool=grips?new Float32Array((N+1)*((boundaries.length-1)*3+2)*4*2):null;
  function mark(j,front,back){
   const L=boundaries[j],R=boundaries[j+1],k=v.length/3-4;
   tool.set([L,front,R,front,R,back,L,back],2*k);
  }
  const colorStone=0x9d9b95;
  for(let i=0;i<=N;i++){
   const a=ends[i],b=ends[i+1],top=frames[i].p.y,bottom=i?frames[i-1].p.y-.014:top-1.6;
   const wear=.74+.25*rand(),corners=boundaries.map((x,j)=>{
    const chip=.014+rand()*.023,drop=.022+rand()*.012;
    const polish=(.013*(1-(x/edge)**2))*(.45+.53*rand());
    return [point(a,x,bottom),point(a,x,top-drop-polish),
      point(a,x,top-polish,chip),point(b,x,top)];
   });
   for(let j=0;j<corners.length-1;j++){
    const L=corners[j],R=corners[j+1];
    const outer=+(!j||j===corners.length-2);
    face(L[0],R[0],R[1],L[1],tone(0x8c8981,wear*(.79+.1*rand()-.15*outer)));
    if(grips&&i)mark(j,bottom-top,-.026);
    face(L[1],R[1],R[2],L[2],tone(0xbcb8ae,wear*(1-.18*outer)));
    face(L[2],R[2],R[3],L[3],tone(colorStone,wear*(.91+.14*rand()-.31*outer)));
    if(grips)mark(j,.025,run);
   }
   // Keep the original low-relief cuts on the static model.
   if(i&&!grips)for(let k=0;k<57;k++){
    const x=(k+rand()*.43-28.3)*.0223,y=bottom+.035+rand()*.015;
    const h=.058+rand()*.064,dx=.013+rand()*.013;
    face(point(a,x,y,-.002),point(a,x+.008,y,-.002),point(a,x+dx+.004,y+h,-.002),
        point(a,x+dx,y+h,-.002),tone(rand()<.43?0x726f68:0xbdb9b1,wear*(.63+.38*rand())));
   }
   for(const sign of [-1,1]){
    const p0=point(a,edge*sign,top-.014),p1=point(b,edge*sign,top);
    const q0=point(a,edge*sign,top-2.1),q1=point(b,edge*sign,top-2.1);
    face(p0,p1,q1,q0,tone(0x7d786e,wear));
   }
  }
  // Random split granite shoulders run down to the excavated ridge.
  for(const s of [-1,1]){
   let previous;
   for(let i=0;i<=N;i++){
    const edgeSize=1.04+.23*Math.sin(.53*i)+rand()*.31;
    const shoulder=[local(i,s*.805,-.1-rand()*.078),local(i,s*edgeSize,-.27-rand()*.22),
     local(i,s*(edgeSize+.47),-.84-rand()*.6),local(i,s*(edgeSize+.82),-3.1-rand()*.8)];
    if(previous){
     for(let q=1;q<shoulder.length;q++)face(previous[q-1],previous[q],shoulder[q],shoulder[q-1],tone(0x96948d,.77+rand()*.29));
    }
    previous=shoulder;
   }
  }
  // The shallow side kerbs follow the incline continuously. The coping
  // projects just above each step nose, outside the usable foot strip.
  if(grips)for(const side of [-1,1]){
   const lip=i=>[[.626,-.274],[.626,.155],[.645,.173],[.816,.173],[.833,.155],[.833,-.274]]
    .map(([x,y])=>local(i,side*x,y));
   let a=lip(0);
   for(let i=1;i<=N;i++){
    const b=lip(i),k=.85+.104*Math.cos(Math.floor((i-1)/4)*5.17+side);
    for(let j=0;j<a.length-1;j++){
     const tint=tone(0xa39c90,k*[.72,1.27,.94,1.13,.63][j]);
     face(a[j],b[j],b[j+1],a[j+1],tint);
     if(i%4===0){
      const edge=j=>b[j].clone().addScaledVector(up,.001).addScaledVector(frames[i].r,side*(j<3?-.001:.001));
      face(edge(j),edge(j).lerp(a[j],.027),edge(j+1).lerp(a[j+1],.027),edge(j+1),tone(0x534f44,.76));
     }
    }
    for(const q of [i===1&&a,i===N&&b])if(q){
     face(q[0],q[1],q[4],q[5],tone(0x7a7363,.84));
     face(q[1],q[2],q[3],q[4],tone(0xa39988,.93));
    }
    a=b;
   }
  }
  const end=ends[N+1],last=frames[N].p.y;
  face(point(end,-edge,last),point(end,edge,last),point(end,edge,last-2.3),point(end,-edge,last-2.3),tone(0x736e61,1));
  // Paved rest landing and a weathered granite marker at the final tread.
  const {f:head,r:across}=frames[N];
  const deck=(x,y,z)=>local(N,x,y,z);
  for(let i=0;i<5;i++)for(let j=0;j<6;j++){
   const x=(i-2)*.807,z=.403+j*.546;
   block(deck(x,-1.126,z),across,head,.82,2.1,.56,tone(0x686256,.88));
   // The climbing game lays the next trail's paving over this landing.
   block(deck(x,grips?-.09:-.073,z),across,head,.794,.144,.535,tone(0xa6a198,.83+rand()*.32));
  }
  const sx=-.58,sz=2.55;
  block(deck(sx,.103,sz),across,head,2.23,.22,.89,tone(0x858074,.91));
  block(deck(sx,.251,sz),across,head,2.06,.105,.76,tone(0xa69e8c,.94));
  block(deck(sx,.869,sz),across,head,1.89,1.16,.52,tone(0xaaa79c,.95));
  block(deck(sx,1.48,sz),across,head,1.95,.104,.59,tone(0xbcb3a6,.98));
  // Square weathered posts with stepped collars and lobed stone finials.
  // Their inner faces stay outside the original 1.20-metre walking strip.
  for(const s of [-1,1])for(let j=0;j<=Math.ceil(N/8);j++){
   const i=Math.min(j*8,N),x=s*rail,{r,f}=frames[i],P=y=>local(i,x,y);
   if(grips&&wall(s,frames[i].s-1)&&wall(s,frames[i].s+1))continue;
   const mood=.83+.247*rand();
   block(P(.295),r,f,.187,1.211,.192,tone(0xc5c1b6,mood));
   block(P(grips?.128:.053),r,f,.212,grips?.365:.224,.228,tone(0x9a9386,mood));
   block(P(.79),r,f,.191,.062,.197,tone(0xaaa79c,mood));
   block(P(.865),r,f,.208,.065,.211,tone(0xb8b4ab,mood));
   for(const y of [.311,.664]){
    block(P(y),r,f,.089,.105,.201,tone(0x544d42,.762));
    block(P(y-.046),r,f,.073,.026,.209,tone(0xae8054,.83));
   }
   function tip(k,h,d){
    const a=2*Math.PI*k/24,flute=k%3===0?.84:1;
    return P(h).addScaledVector(r,Math.cos(a)*d*flute).addScaledVector(f,Math.sin(a)*d*flute);
   }
   const shape=[[.889,.077],[.918,.106],[1.042,.115],[1.078,.089],[1.125,.027],[1.131,.003]];
   for(let j=1;j<shape.length;j++)for(let k=0;k<24;k++){
    face(tip(k,...shape[j-1]),tip(k+1,...shape[j-1]),tip(k+1,...shape[j]),tip(k,...shape[j]),
     tone(0xc4c0b5,mood*(k%3===2?.67:1.04)));
   }
  }
  const stone=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,
    map:granite,bumpMap:granite,bumpScale:.035,roughness:.89});
  const steps=finish('苍龙岭 · 花岗岩踏步与石栏',stone);
  if(grips){
   const cuts=new Float32Array(steps.geometry.attributes.position.count*2);
   cuts.set(tool);
   steps.geometry.setAttribute('tool',new T.BufferAttribute(cuts,2));
   // 01:21:00. Close-spaced chevrons on the treads, short oblique
   // chisel strokes on the risers. Filter by footprint to avoid moire.
   stone.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec2 tool; varying vec2 vCut;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvCut=tool;');
    shader.fragmentShader='varying vec2 vCut;\n'+shader.fragmentShader
     .replace('#include <map_fragment>',`
      #include <map_fragment>
      float tread=step(.001,vCut.y);
      float lateral=abs(vCut.x);
      float rake=(vCut.x-.14*vCut.y)/.023;
      float grain=texture2D(map,vMapUv*2.5).g;
      float strokes=mix(rake,(vCut.y+.62*lateral)/.046,tread)+.16*(grain-.6);
      float px=fwidth(strokes);
      float band=1.-smoothstep(.562,.651,lateral);
      band*=smoothstep(.029,.049,abs(vCut.y))*(1.-smoothstep(mix(.13,.219,tread),mix(.189,.25,tread),abs(vCut.y)));
      band*=(1.-smoothstep(.2,.76,px))*(.69+.31*grain);
      float d=fract(strokes)-.5;
      float cut=band*(1.-smoothstep(.013,.155+.26*px,abs(d)));
      float lip=band*(1.-smoothstep(.019,.139+.21*px,abs(d-.16)));
      diffuseColor.rgb*=1.+lip*.30-cut*mix(.42,.66,tread);
     `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      #ifdef USE_BUMPMAP
       normal=perturbNormalArb(-vViewPosition,normal,-.34*vec2(dFdx(cut),dFdy(cut)),faceDirection);
      #endif`);
   };
  }
  function rod(a,b,r,color,sides=6,r2=r){
   const d=b.clone().sub(a).normalize(),ax=d.clone().cross(Math.abs(d.y)>.9?vec(1,0,0):up).normalize();
   const ay=d.clone().cross(ax),i=v.length/3;
   for(let j=0;j<sides;j++){
    const t=j*Math.PI*2/sides,norm=ax.clone().multiplyScalar(Math.cos(t)).addScaledVector(ay,Math.sin(t));
    vertex(a.clone().addScaledVector(norm,r),norm,color,0,0);
    vertex(b.clone().addScaledVector(norm,r2),norm,color,0,0);
    const k=i+j*2,l=i+((j+1)%sides)*2;
    indices.push(k,l,k+1,k+1,l,l+1);
   }
  }
  function block(p,R,F,w,h,d,col){
   const corner=(s,t,m)=>p.clone().addScaledVector(R,w*s/2).addScaledVector(up,h*t/2).addScaledVector(F,d*m/2);
   const corners=Array.from({length:8},(_,i)=>corner(i&1?1:-1,i&2?1:-1,i&4?1:-1));
   for(const q of [[0,1,3,2],[4,6,7,5],[0,2,6,4],[1,5,7,3],[2,3,7,6],[0,4,5,1]])face(...q.map(j=>corners[j]),col);
  }
  const iron=tone(0x524840,.81),steel=tone(0xb4bbb9,1.04);
  // Actual alternating oval links on the lower safety chain.
  function chainLink(p,tangent,cross,light,close=false){
   const binormal=tangent.clone().cross(cross).normalize();
   const axes=[cross.clone().multiplyScalar(.96).addScaledVector(binormal,.28).normalize(),binormal.clone()];
   const other=light?axes[0]:axes[1],bn=tangent.clone().cross(other).normalize(),base=v.length/3;
   const m=close?14:8,cols=close?7:4,col=tone(light?0x685748:0x4c4843,.78+.31*rand());
   for(let j=0;j<m;j++){
    const a=2*Math.PI*j/m;
    const q=p.clone().addScaledVector(tangent,.051*Math.cos(a)).addScaledVector(other,.026*Math.sin(a));
    const out=tangent.clone().multiplyScalar(.026*Math.cos(a)).addScaledVector(other,.051*Math.sin(a)).normalize();
    for(let k=0;k<cols;k++){
     const a=2*Math.PI*k/cols;
     const norm=out.clone().multiplyScalar(Math.cos(a)).addScaledVector(bn,Math.sin(a));
     const worn=close?col.clone().lerp(steel,.048+.26*Math.max(0,norm.y)):col;
     vertex(q.clone().addScaledVector(norm,close?.01:.0084),norm,worn,0,0);
     const A=base+j*cols+k,B=base+((j+1)%m)*cols+k;
     const C=base+((j+1)%m)*cols+(k+1)%cols,D=base+j*cols+(k+1)%cols;
     indices.push(A,B,C,A,C,D);
    }
   }
  }
  const ornaments=[],movingLinks=[];
  const lamps=new Map([[20,-1],[76,1],[116,-1],[156,1],[180,-1]]);
  for(const s of [-1,1]){
   for(let j=0;j<4;j++){
    const z=.2+1.12*j;
    rod(deck(s*1.91,-.08,z),deck(s*1.91,1.02,z),.045,iron,9);
    rod(deck(s*1.91,.956,z),deck(s*1.91,1.065,z),.068,steel,9,.012);
    if(j===0)continue;
    for(let h of [.48,.93])rod(deck(s*1.91,h,z),deck(s*1.91,h,z-1.12),.026,steel,8);
   }
  }
  function handrail(side){
   // Leave the gripping surface clear. Locks and ribbons hang from the
   // secondary rail behind it. Both ends meet the stone post collars.
   const gripX=side*.55,postX=side*rail,gripY=1.01;
   const clamp=tone(0x777776,.87),cast=tone(0x514d44,.84);
   const grip=i=>local(i,gripX,gripY);
   function mount(i){
    const P=(x,h)=>local(i,x*side,h);
    rod(P(.551,.802),P(.686,.802),.024,clamp,10);
    rod(P(.55,.789),P(.55,gripY),.019,steel,10);
    rod(P(.595,.802),P(.621,.802),.042,steel,10,.046);
    rod(P(.55,.958),P(.55,.985),.021,clamp,10,.03);
    if(i===0||i===N){
     rod(P(.55,-.083),P(.55,.803),.023,steel,10);
     rod(P(.55,-.03),P(.55,.028),.064,clamp,12,.061);
     rod(P(.55,.028),P(.55,.044),.061,steel,12,.025);
    }
   }
   function fasten(i,y){
    const P=x=>local(i,x*side,y);
    rod(P(.55),P(1.51),.024,cast,9);
    rod(P(.716),P(.85),.042,iron,8,.066);
    rod(P(.512),P(.55),.034,clamp,8);
    rod(P(.511),P(.506),.034,steel,8,.003);
    chainLink(P(.55),up,frames[i].f,true,true);
   }
   function register(i,j,sag){
    return grips.span('ridge',side,frames[i].s,frames[j].s,
     grip(i).add(origin),grip(j).add(origin),sag,sag?'chain':'rail');
   }
   function links(i,j,a,b,sag,top){
    const count=Math.max(3,Math.round(a.distanceTo(b)/.081));
    const link=t=>a.clone().lerp(b,t).addScaledVector(up,-4*sag*t*(1-t));
    for(let k=0;k<count;k++){
     const f=link((k+1)/count).sub(link(k/count)).normalize();
     chainLink(link((k+.5)/count),f,frames[i].r.clone().lerp(frames[j].r,k/count),k%2,top);
    }
   }
   mount(0);
   for(let i=0;i<N;i+=8){
    const j=Math.min(i+8,N),s=(frames[i].s+frames[j].s)/2;
    if(wall(side,s)){
     // Short eye bolts keep the segment tensioned while it rounds the
     // shoulder. Feed the same endpoints and sag to the hand solver.
     for(let a=i;a<j;a+=4){
      const b=Math.min(a+4,j);
      for(const h of [gripY,.556]){
       fasten(a,h);
       const begin=v.length/3;
       links(a,b,local(a,gripX,h),local(b,gripX,h),.065,h===gripY);
       if(h===gripY)movingLinks.push([register(a,b,.065),begin,v.length/3]);
       if(!wall(side,frames[b].s+1))fasten(b,h);
      }
     }
     continue;
    }
    mount(j);
    // A straight tube between two posts can cut 3 cm into tighter bends.
    // Insert a ferrule if the tube would drift by more than a centimetre.
    const mid=(i+j)/2,split=grip(i).lerp(grip(j),.5).distanceTo(grip(mid))>.01;
    for(const [a,b] of split?[[i,mid],[mid,j]]:[[i,j]]){
     const A=grip(a),B=grip(b),axis=B.clone().sub(A).normalize();
     rod(A,B,.027,steel,14);
     rod(A.clone().addScaledVector(axis,-.037),A.clone().addScaledVector(axis,.037),.029,clamp,12);
     if(!a)rod(A.clone().addScaledVector(axis,-.037),A.clone().addScaledVector(axis,-.043),.029,steel,12,.001);
     register(a,b,0);
    }
    rod(local(i,postX,.311),local(j,postX,.311),.022,steel,10);
    const secondaryA=local(i,postX,.664),secondaryB=local(j,postX,.664);
    const chain=s<16||s>116||i%104===0;
    if(chain)links(i,j,secondaryA,secondaryB,.092,false);
    else rod(secondaryA,secondaryB,.022,steel,10);
    const arc=secondaryB.clone().sub(secondaryA),rise=arc.y;
    arc.y=0;
    const outer=side>0&&s>45&&s<65;
    const count=outer?2:chain?Math.floor(rand()*4):rand()<.3?1:0;
    for(let k=0;k<count;k++){
     const t=.12+.76*(k+.2+.6*rand())/count;
     const p=secondaryA.clone().lerp(secondaryB,t).addScaledVector(up,chain?-.368*t*(1-t):0);
     ornaments.push({p,R:frames[i].r,F:arc.clone().normalize(),side,chain,
      slope:(rise+(chain?.368*(2*t-1):0))/arc.length(),lock:outer&&k===0||rand()<.64});
    }
    // Low shielded path lights on the exposed ridge, below arm level.
    if(lamps.get(mid)===side){
     const P=h=>local(mid,side*.784,h);
     const paint=tone(0x484540,.84),glass=tone(0xffe7b2,1.36);
     rod(P(.165),P(.208),.072,paint,10,.054);
     rod(P(.208),P(.397),.038,clamp,10);
     rod(P(.397),P(.418),.065,paint,10);
     rod(P(.418),P(.546),.05,glass,10);
     rod(P(.546),P(.579),.068,paint,10,.035);
     rod(P(.579),P(.58),.035,clamp,10,.001);
     for(const k of [-1,1]){
      const f=frames[i].f;
      rod(P(.414).addScaledVector(f,k*.05),P(.55).addScaledVector(f,k*.05),.006,paint);
     }
    }
   }
   // The final handhold extends onto the level landing. Bend it back
   // under itself to the last bracket, with no protruding open pipe end.
   const end=grip(N),extension=.42,r=.104,elbow=frames[N];
   const tip=end.clone().addScaledVector(elbow.f,extension);
   grips.span('ridge',side,elbow.s,elbow.s+extension,end.clone().add(origin),tip.clone().add(origin),0,'rail');
   const ring=(p,tangent)=>{
    const normal=elbow.r.clone().cross(tangent).normalize();
    return Array.from({length:14},(_,k)=>{
     const a=k*Math.PI/7;
     const dir=elbow.r.clone().multiplyScalar(Math.sin(a)).addScaledVector(normal,Math.cos(a));
     const i=v.length/3;
     vertex(p.clone().addScaledVector(dir,.027),dir,steel,0,0);
     return i;
    });
   };
   let last=ring(end,end.clone().sub(grip(N-2)).normalize());
   for(let k=0;k<=13;k++){
    const a=k*Math.PI/12;
    const p=k===13?end.clone().addScaledVector(up,-2*r):
     tip.clone().addScaledVector(elbow.f,r*Math.sin(a)).addScaledVector(up,r*(Math.cos(a)-1));
    const axis=k===13?elbow.f.clone().negate():
     elbow.f.clone().multiplyScalar(Math.cos(a)).addScaledVector(up,-Math.sin(a));
    const next=ring(p,axis);
    for(let m=0;m<14;m++){
     const j=(m+1)%14;
     indices.push(last[m],last[j],next[m],next[m],last[j],next[j]);
    }
    last=next;
   }
  }
  for(const side of [-1,1]){
   if(grips){handrail(side);continue}
   let prev;
   for(let j=0;j<=Math.ceil(N/8);j++){
    const i=Math.min(j*8,N),x=rail*side;
    const A=local(i,x+side*.155,1.077),P=t=>local(i,x+side*.155,t);
    rod(P(-.38),P(1.079),.032,steel,10);
    rod(P(.069),P(.121),.048,steel,10);
    rod(P(1.009),P(1.083),.039,steel,10);
    if(prev){
     const n=prev.distanceTo(A),count=Math.round(n/.081);
     const F=frames[i].f,R=frames[i].r;
     const link=t=>prev.clone().lerp(A,t).addScaledVector(up,-.424-.37*t*(1-t)).addScaledVector(R,-side*.155);
     rod(prev,A,.035,steel,12);
     const old=(j<9||j>55||j%13===0);
     for(const h of old?[.311]:[.311,.664])
      rod(local(Math.max(0,i-(i===N?N%8:8)),x,h),local(i,x,h),.022,steel,10);
     if(old)for(let k=0;k<count;k++){
      const tangent=link((k+1)/count).sub(link(k/count)).normalize();
      const perpendicular=R.clone().addScaledVector(tangent,-R.dot(tangent)).normalize();
      chainLink(link((k+.5)/count),tangent,perpendicular,k%2);
     }
     const pop=old?Math.floor(rand()*5):rand()<.13?1:0;
     for(let k=0;k<pop;k++){
      const t=.045+rand()*.91;
      const chain=old&&rand()<.43;
      const pos=chain?link(t):prev.clone().lerp(A,t);
      const axis=A.clone().sub(prev).setY(0);
      const slope=(A.y-prev.y+(chain?.37*(2*t-1):0))/axis.length();
      ornaments.push({p:pos,R,F:axis.normalize(),side,slope,chain,lock:rand()<.51});
     }
    }
    prev=A;
   }
  }
  const metal=finish('苍龙岭 · 金属扶手与链环',new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.39,metalness:.41}));
  for(const [segment,first,end] of movingLinks)grips.bind?.(segment,metal,first,end);
  for(const {p,R,F,side,lock,chain,slope} of ornaments){
   const radius=chain?.031:grips?.022:.035;
   if(lock){
    const col=tone([0xc29151,0xb68332,0xc3a267,0x96602e][Math.floor(rand()*4)],.82+.39*rand());
    window.huashanBrassLock(p,F,radius,.096*Math.sin(p.z*43),col,(q,c,norm)=>{
     const i=v.length/3;vertex(q,norm,c,0,0);return i;
    },indices);
   }else{
    const col=tone([0xb20d0d,0xda2315,0xb32819,0xe33318,0xa5110c][Math.floor(rand()*5)],.74+.4*rand());
    const knot=(offset,h,z)=>p.clone().addScaledVector(R,side*offset).addScaledVector(up,h).addScaledVector(F,z);
    rod(knot(0,-slope*.027,-.027),knot(0,slope*.027,.027),radius+.005,col,9,radius+.008);
    rod(knot(.033,.018,-.01),knot(.043,-.021,.009),.024,col.clone().multiplyScalar(.73),7,.018);
    for(const dir of [-1,1]){
     const sway=rand()*.14,drop=.18+rand()*.38,phase=rand()*6.28;
     const edge=(t,q)=>{
      const theta=phase+3*t;
      const width=.011+.012*Math.min(1,t*5),fold=q?0:.007*dir;
      return knot(.04+sway*t+Math.cos(theta)*q*width-fold*Math.sin(theta),
       -.012-t*drop+(t===1?q*.014*dir:0),
       dir*(.006+.08*t)+.05*Math.sin(t*5+phase)*t+Math.sin(theta)*q*width+fold*Math.cos(theta));
     };
     for(let j=0;j<7;j++)for(const s of [-1,0]){
      const dye=col.clone().lerp(new T.Color(0xf0a578),.012*j).multiplyScalar((s?.83:1.04)*(j?.98:.69));
      face(edge(j/7,s),edge(j/7,s+1),edge((j+1)/7,s+1),edge((j+1)/7,s),dye);
     }
    }
   }
  }
  finish('苍龙岭 · 祈愿绸与铜锁',new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.58,metalness:.15}));
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=620;
  const context=canvas.getContext('2d');
  context.drawImage(granite.image,0,0,1024,620);
  context.fillStyle='rgba(194,192,185,.38)';context.fillRect(0,0,1024,620);
  context.font='bold 235px "Kaiti SC",STKaiti,KaiTi,"Songti SC",serif';
  context.textAlign='center';context.textBaseline='middle';
  for(const [dy,col] of [[5,'#dcccb6'],[-4,'#293127'],[0,'#1c503b']]){
   context.fillStyle=col;context.fillText('苍龙岭',512,321+dy);
  }
  const label=new T.CanvasTexture(canvas);label.colorSpace=T.SRGBColorSpace;label.anisotropy=4;
  const g=new T.PlaneGeometry(1.886,1.155);
  const matrix=new T.Matrix4().makeBasis(across,up,head.clone().negate());
  matrix.setPosition(deck(sx,.869,sz-.263));g.applyMatrix4(matrix);
  const marker=new T.Mesh(g,new T.MeshStandardMaterial({map:label,roughness:.94}));
  marker.name='苍龙岭 · 碑铭';marker.receiveShadow=true;group.add(marker);
  return group;
 }
 if(typeof module!=='undefined'&&module.exports)module.exports=makeRidge;
 else window.makeHuashanRidge=makeRidge;
})();
