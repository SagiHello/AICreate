// First-person geometry. X points out from the climber's centre line,
// Z up the actual strand and Y out of its slope. Each glove is mirrored
// about the route. The wrist drives the elbow, never the camera.
window.HuaArms=function(T,scene,h,grips,sound){
 'use strict';
 const V=(...v)=>new T.Vector3(...v),up=V(0,1,0),{ease,force}=HuaGrip;
 const {min,max,sin,cos,PI}=Math;
 const clamp=x=>max(0,min(1,x));
 const dye=new Map();
 function rgb(hex){
  if(!dye.has(hex))dye.set(hex,new T.Color(hex));
  return dye.get(hex);
 }
 const grain=new Uint8Array(128*128*4);
 for(let y=0,i=0;y<128;y++)for(let x=0;x<128;x++){
  const v=215+((x+y)%2?11:-11)+(x%12===1||y%12===1?13:0)+12*sin(x*28.18+y*13.07);
  grain[i++]=grain[i++]=grain[i++]=v;grain[i++]=255;
 }
 const weave=new T.DataTexture(grain,128,128);
 weave.wrapS=weave.wrapT=T.RepeatWrapping;weave.magFilter=T.LinearFilter;
 weave.minFilter=T.LinearMipmapLinearFilter;weave.generateMipmaps=weave.needsUpdate=true;
 const outfit=new T.MeshStandardMaterial({map:weave,vertexColors:true,roughness:.75,side:T.DoubleSide});
 const graphite=0x323d42,leather=0x795136,edge=0xb27c47,patch=0x566464,
  piping=0xffc970,strap=0x161f25,red=0xcb3b25;
 // Sweep a set of varying elliptical sections. Reuse buffers for fingers,
 // the palm, sleeve and seams. No draw call per joint or per finger.
 function mesh(side){
  const geo=new T.BufferGeometry(),obj=new T.Mesh(geo,outfit),size=4600;
  obj.name=(side===1?'右':'左')+'手 · 攀登手套与冲锋衣';
  obj.visible=false;obj.frustumCulled=false;obj.receiveShadow=true;
  scene.add(obj);
  const attr=name=>{
   const a=new T.BufferAttribute(new Float32Array(3*size),3);
   a.setUsage(T.DynamicDrawUsage);geo.setAttribute(name,a);return a;
  };
  const pos=attr('position'),normal=attr('normal'),tint=attr('color'),index=[];
  const uv=new T.BufferAttribute(new Float32Array(size*2),2);geo.setAttribute('uv',uv);
  let n=0,first=true;
  function loft(rows,axis,N=12){
   const X=V(),Y=V(),D=V(),r=V(),v=V();let depth=0;
   for(let j=0;j<rows.length;j++){
    const [p,w,d,hex,crease=0]=rows[j];
    if(j)depth+=p.distanceTo(rows[j-1][0]);
    D.subVectors(rows[min(rows.length-1,j+1)][0],rows[max(0,j-1)][0]).normalize();
    X.copy(axis).addScaledVector(D,-D.dot(axis)).normalize();
    Y.crossVectors(D,X).normalize();
    const base=n;
    for(let k=0;k<N;k++){
     const a=k*2*PI/N,x=cos(a),y=sin(a),fold=1+crease*(sin(3*a+j*1.32)+.43*cos(6*a-.88*j));
     const color=rgb(typeof hex==='function'?hex(k):hex);
     r.copy(X).multiplyScalar(x*d).addScaledVector(Y,y*w).normalize()
      .addScaledVector(D,crease*(-4.8*cos(3*a+j*1.32)+1.9*sin(6*a-.88*j))).normalize();
     v.copy(p).addScaledVector(X,x*w*fold).addScaledVector(Y,y*d*fold);
     pos.setXYZ(n,v.x,v.y,v.z);normal.setXYZ(n,r.x,r.y,r.z);
     if(first)uv.setXY(n,k/N*(N===18?3:1),depth*8);
     const fade=(j===0||j===rows.length-1?.74:1)*(1+.048*cos(1.71*k+5.4*j)+1.42*(fold-1));
     tint.setXYZ(n,color.r*fade,color.g*fade,color.b*fade);
     if(first&&j){
      const next=base+(k+1)%N;
      index.push(n-N,next-N,n,n,next-N,next);
     }
     n++;
    }
   }
  }
  function draw(p,q,close,extension,loc,load){
   obj.visible=true;n=0;
   obj.position.set(loc.x,loc.y,loc.z);
   const X=V().crossVectors(q,up).normalize().multiplyScalar(side);
   const Y=V().crossVectors(X,q).normalize().multiplyScalar(side);
   const angle=.46+.29*(1-close),oldX=X.clone();
   X.multiplyScalar(cos(angle)).addScaledVector(Y,sin(angle));
   Y.multiplyScalar(cos(angle)).addScaledVector(oldX,-sin(angle));
   const O=p.clone().sub(obj.position);
   // Open fingers clear the chain on the way forward and peel off towards
   // the climber on release. With a closed fist the centre stays planted.
   O.addScaledVector(X,-.148*(1-extension)-.031*(1-close))
    .addScaledVector(Y,.052*(1-close)).addScaledVector(q,-.44*(1-extension));
   const at=(x,y,z)=>O.clone().addScaledVector(X,x*.001).addScaledVector(Y,y*.001).addScaledVector(q,z*.001);
   const skin=(sections,axis=q,segments=12)=>loft(sections.map(([x,y,z,r,d,col])=>[at(x,y,z),r*.001,d*.001,col]),axis,segments);
   const wrist=at(-75,10,-77),path=loc.edge.at(loc.s);
   const out=V(path.rx,0,path.rz).multiplyScalar(side),front=V(path.rz,0,-path.rx);
   const shoulder=V().addScaledVector(out,.182+.028*load).addScaledVector(front,-.135);
   shoulder.y=1.234+.04*load;
   const axis=wrist.clone().sub(shoulder),len=axis.length();
   axis.normalize();
   // The pole lies low and slightly outside the shoulder. Solve two
   // lengths and allow the shoulder to reach at the limit of extension.
   if(len>.647)shoulder.addScaledVector(axis,len-.647);
   const pole=V(0,-1,0).addScaledVector(out,.27);
   pole.addScaledVector(axis,-pole.dot(axis)).normalize();
   const reach=shoulder.distanceTo(wrist),mid=(.335**2-.326**2+reach**2)/(2*reach);
   const elbow=shoulder.clone().addScaledVector(axis,mid).addScaledVector(pole,Math.sqrt(max(.0005,.335**2-mid*mid)));
   const arm=wrist.clone().sub(elbow).normalize(),fore=d=>wrist.clone().addScaledVector(arm,d);
   const sideAxis=V().crossVectors(arm,up).normalize();
   const fabric=i=>i===4?0xef6241:i===12?0x712923:i>=10&&i<15?0x8a2c21:red;
   const body=[[shoulder.clone().addScaledVector(front,-.14),.001,.001,graphite],
    [shoulder.clone().addScaledVector(front,-.07),.061,.067,red],[shoulder,.075,.078,red],[shoulder.clone().lerp(elbow,.71),.077,.08,red,.035],
    [elbow,.077,.08,red,.063]];
   for(const [d,r,c,f] of [[-.278,.077,red,.046],[-.248,.076,fabric,.034],[-.20,.071,fabric,.04],
    [-.192,.068,fabric,.049],[-.18,.071,fabric,.043],
    [-.163,.066,fabric,.056],[-.143,.07,fabric,.061],[-.133,.066,fabric,.063],
    [-.085,.064,fabric,.059],[-.074,.057,red,.08],[-.064,.062,red,.048],[-.053,.058,red,.022],
    [-.048,.05,0x782f24],[-.031,.047,graphite],[-.007,.04,graphite],[.02,.03,graphite],[.027,.001,graphite]]){
    body.push([fore(d),r,r*.96,c,f]);
   }
   loft(body,sideAxis,18);
   loft([[-.064,.052,strap],[-.06,.061,graphite],[-.055,.061,piping],[-.052,.061,strap],
    [-.034,.059,strap],[-.029,.057,graphite],[-.026,.045,strap]].map(([d,r,c])=>[fore(d),r,r,c]),sideAxis,20);
   // The cuff and broad palm bridge the four metacarpals. Contrast welt,
   // leather side panels, raised knuckle protectors and narrow grip pads.
   skin([[-88,8,-83,26,19,strap],[-75,10,-72,36,28,graphite],
    [-60,28,-47,42,28,graphite],[-51,36,-30,49,26,patch],
    [-33,42,-14,54,23,graphite],[-15,48,-6,55,21,graphite],
    [3,47,-2,52,18,patch],[14,44,0,48,13,leather]],q,20);
   skin([[-61,46,-42,32,4,strap],[-54,54,-33,36,6,patch],[-44,60,-24,38,6,graphite],
    [-38,62,-20,37,6,graphite],[-35,63,-18,35,5,piping],[-34,62,-17,33,4,graphite]],q,16);
   for(let i=0;i<4;i++){
    const z=[35,11,-13,-36][i],shift=[-1,2,1,-4][i],s=i===3?.87:1;
    const finger=[[1,46,13,15,graphite],[15,44,13.1,15,patch],[27,38,12.6,14,patch],
     [33,31,11.5,12.5,strap],[39,21,12.3,13,leather],[42,10,12.1,13,leather],
     [42,3,11.6,12,edge],[42,0,11.5,11.5,strap],[41,-7,11.7,12,graphite],
     [35,-20,11,11.4,patch],[26,-31,10,11,leather],[17,-35,8,9,leather],[12,-36,2,2,leather]];
    skin(finger.map(([x,y,a,b,c],j)=>{
     const t=j/12,o=1-close;
     return [x*s+shift+o*t*t*67,y*s+o*t*(57-20*t),z+o*(1.5-i)*t*6,a*s,b*s,c];
    }),q,12);
    skin([[-22,61,z-3,8,4,strap],[-15,65,z-2,10,6,strap],[-11,67,z-2,10,6,edge],
     [-3,68,z-1,10,6,leather],[8,64,z,10,7,leather],[16,56,z,7,3,strap]],q,12);
   }
   const open=1-close;
   skin([[-51,18,4,19,18,graphite],[-46,13,21,19,19,patch],[-42,5,34,17,18,leather],
    [-39-open*6,-9,39,16,16,leather],[-33-open*12,-22,40,14,15,strap],
    [-27-open*16,-30,39,14,14,patch],[-16-open*27,-37,37,13,14,leather],
    [-6-open*36,-40,34,11,12,leather],[1-open*40,-40,33,2,2,leather]],q,14);
   if(first){geo.setIndex(index);first=false}
   pos.needsUpdate=normal.needsUpdate=tint.needsUpdate=true;
  }
  return {obj,draw};
 }
 const hands=[mesh(-1),mesh(1)];
 let last=null,support=null,settle=0,blend=0,swing=0,pressure=0,walking=null,wave=-1;
 function clear(){
  for(const hand of hands)hand.obj.visible=false;
  grips.clear();last=walking=support=null;blend=settle=swing=pressure=0;wave=-1;
 }
 // At ordinary walking speed show the same contacts, without replacing
 // the notebook clock or consuming the user's manual climbing stamina.
 function assisted(d,y){
  if(!h.pos.edge.points[0].gripLine||d<=0||y<=0||h.pull||h.auto&&h.pace!==1){
   walking=null;wave=-1;return null;
  }
  const step=Math.floor(h.wave/PI),t=h.wave/PI-step;
  if(wave!==step){
   const side=step%2?1:-1,g=h.available(side)||h.available(-side);
   wave=step;
   walking=g?{side:g.side,kind:g.kind,grip:g,progress:0,strength:.62,phase:'reach',force:0}:null;
  }
  if(walking){
   const phase=HuaGrip.phase(t);
   if(walking.phase!==phase)sound.grip(walking.kind,phase,walking.side,.56);
   walking.progress=t;walking.force=.62*force(t);walking.phase=phase;
  }
  return walking;
 }
 function tick(dt,d,y){
  const prior=blend;
  const walkingHand=assisted(d,y),a=h.pull||walkingHand;
  if(a){
   if(a!==last){
    support=last&&last.grip.seg.id===a.grip.seg.id&&settle>.56?last:null;
   }
   last=a;settle=1;
  }else if(last){
   settle=max(0,settle-dt*4.4);
   if(!settle||last.grip.seg.id!==h.pos.edge.id){last=null;settle=0}
  }
  const target=last?(walkingHand?.79:1):0;
  blend+= (target-blend)*(1-Math.exp(-dt*(target?7:5.4)));
  if(!target&&blend<.002)blend=0;
  const force=a?.force||0;
  swing+=((a?.side||0)*force-swing)*(1-Math.exp(-dt*8));
  pressure+=(force-pressure)*(1-Math.exp(-dt*12));
  const changing=grips.update(dt,a);
  return !!(prior||blend||changing);
 }
 function view(cam,reduce){
  hands.forEach(x=>x.obj.visible=false);
  if(!blend)return;
  const p=h.pos,aspect=cam.aspect,phone=clamp((1.22-aspect)*1.4);
  const fov=max(78,min(124,2*Math.atan(.93/aspect)*180/PI));
  cam.fov+=(fov-cam.fov)*blend;
  cam.updateProjectionMatrix();
  const line=p.edge.at(p.s),rock=reduce?0:swing;
  cam.position.y+=-.181*blend+(reduce?0:.037*pressure);
  const shift=.042*rock;
  cam.position.x+=line.rx*shift-line.rz*.088*blend;
  cam.position.z+=line.rz*shift+line.rx*.088*blend;
  cam.rotateY(rock*(.048+phone*.14)*-1);
  cam.rotateX(-blend*Math.min(.43,Math.max(0,h.pitch*.79+.05))+(reduce?0:.025*pressure));
  cam.rotateZ(-.013*rock);
  if(!last)return;
  const {side,grip,progress:t}=last;
  // Keep the low hand braced until the higher fingers close around the
  // next span. The old hand then peels off and drops out of view.
  if(support&&support.side!==side&&t<.51){
   const g=support.grip;
   hands[g.side>0?1:0].draw(grips.point(g),grips.tangent(g),
    (1-ease((t-.245)/.14))*ease(settle),(1-ease((t-.32)/.19))*ease(settle),p,pressure);
  }
  // On successive pulls with the same arm, slide the glove to its next
  // grip, lifting slightly to pass the protruding bolt or post.
  if(support?.side===side&&t<.249){
   const a=ease(t/.249),lift=sin(PI*a),g=support.grip;
   const point=grips.point(g).lerp(grips.point(grip),a).addScaledVector(g.seg.inward,.053*lift);
   point.y+=.041*lift;
   hands[side>0?1:0].draw(point,grips.tangent(g).lerp(grips.tangent(grip),a).normalize(),
    1-.72*lift,1,p,pressure);
   return;
  }
  const close=ease((t-.115)/.137)*ease(settle);
  const extend=ease(t/.249)*ease(settle);
  if(extend>.01)hands[side>0?1:0].draw(grips.point(grip),grips.tangent(grip),close,extend,p,pressure);
 }
 return {tick,view,clear,get blend(){return blend},get hand(){return last}};
};
