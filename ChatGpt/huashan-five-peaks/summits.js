// Summit detail kit. Positions in this module are local to the individual peak.
// Rotating about +Y makes the overlooking edges face their respective ridges.
(function(){
 'use strict';
 const T=window.THREE;
 const yaw={north:2.801,east:-.08,south:.788,westTower:2.48};
 const vector=(x,y,z)=>new T.Vector3(x,y,z);
 const {sin,cos,PI}=Math;
 // The shackle straddles the rail. Use a single sweep for both legs and
 // the crown, so that the curved metal has no open joints. Shared by the
 // summit chains and the ridge handrails, with one indexed batch per mesh.
 function brassLock(anchor,axis,radius,twist,brass,emit,idx){
  const side=vector(-axis.z,0,axis.x).multiplyScalar(cos(twist)).addScaledVector(axis,sin(twist));
  const front=vector(-side.z,0,side.x);
  const offset=(x,y,z)=>side.clone().multiplyScalar(x).addScaledVector(front,z).setY(y);
  const at=(x,y,z)=>offset(x,y,z).add(anchor);
  const wire=.0053,R=(radius+wire+.0008)/cos(twist),top=-radius-.017;
  const nickel=new T.Color(0xc5bdab).lerp(brass,.28);
  const shade=k=>brass.clone().multiplyScalar(k);
  let prev;
  for(let i=-1;i<=7;i++){
   const a=Math.max(0,Math.min(i,6))*PI/6;
   const y=i<0||i>6?top-.003:0;
   const ring=[];
   for(let j=0;j<5;j++){
    const b=j*2*PI/5,n=offset(cos(a)*cos(b),sin(a)*cos(b),sin(b));
    const p=at(R*cos(a),y+R*sin(a),0).addScaledVector(n,wire);
    ring.push(emit(p,nickel.clone().multiplyScalar(.79+.184*n.y),n));
   }
   if(i>=0)for(let j=0;j<5;j++){
    const k=(j+1)%5;
    idx.push(prev[j],ring[j],ring[k],prev[j],ring[k],prev[k]);
   }
   prev=ring;
  }
  // Chamfered brass casting. A polished shoulder catches the skylight.
  const w=R+.012,d=.018;
  const outline=[[-w+.005,d],[w-.005,d],[w,d-.005],[w,-d+.005],
   [w-.005,-d],[-w+.005,-d],[-w,-d+.005],[-w,d-.005]];
  for(const [dy,inset,tone] of [[0,.003,1.36],[-.005,0,1.08],[-.051,0,.8],[-.055,.003,.55]]){
   const ring=outline.map(([x,z],i)=>{
    const n=offset(Math.abs(x)===w?Math.sign(x):0,inset?(dy?-.83:.83):0,Math.abs(z)===d?Math.sign(z):0).normalize();
    return emit(at(x-inset*Math.sign(x),top+dy,z-inset*Math.sign(z)),shade(tone*(i%2?.96:1)),n);
   });
   if(dy)for(let j=0;j<8;j++){
    const k=(j+1)%8;
    idx.push(prev[j],ring[j],ring[k],prev[j],ring[k],prev[k]);
   }
   if(inset)for(let j=1;j<7;j++)idx.push(ring[0],ring[dy?j+1:j],ring[dy?j:j+1]);
   prev=ring;
  }
  // Dark ward and tapered slot on the front face.
  const dark=new T.Color(0x2b2015);
  const slot=[[-3,-10],[3,-10],[2,-3],[4,0],[3,3],[0,4],[-3,3],[-4,0],[-2,-3]];
  const key=slot.map(([x,y])=>emit(at(.00125*x,top-.022+.00125*y,d+.00075),dark,front));
  for(let i=0;i<key.length;i++)if(i!==2&&i!==1)idx.push(key[2],key[i],key[(i+1)%key.length]);
 }
 function rng(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)}
 function weatheredGranite(stone,face,finish=false,coarse=face,grain=stone){
  const c=document.createElement('canvas');c.width=c.height=1024;
  const g=c.getContext('2d',{willReadFrequently:true});
  g.drawImage(stone,0,0,1024,1024);
  const a=g.getImageData(0,0,1024,1024);
  g.drawImage(face,0,0,1024,1024);
  const b=g.getImageData(0,0,1024,1024);
  g.drawImage(coarse,0,0,1024,1024);
  const chips=g.getImageData(0,0,1024,1024);
  g.drawImage(grain,0,0,1024,1024);
  const patina=g.getImageData(0,0,1024,1024);
  const rnd=rng(3191);
  for(let i=0;i<a.data.length;i+=4){
   const base=a.data[i+1],crust=b.data[i+1],weather=crust-69;
   const coarseShade=chips.data[i+1]-119,grainShade=patina.data[i+1]-96;
   const scale=finish?.84:1;
   const v=(finish?211:167)+scale*((base-106)*1.13+weather*1.66+coarseShade*1.46+grainShade*1.2+32*(rnd()-.5));
   const warmth=(chips.data[i]-chips.data[i+2]-45)*.38;
   a.data[i]=v*1.008+weather*.18+warmth;a.data[i+1]=v;a.data[i+2]=v*.983-weather*.23-warmth;
  }
  g.putImageData(a,0,0);
  const map=new T.CanvasTexture(c);map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=4;
  return map;
 }
 function makeCrest(peak,center,height,stoneTex){
  let group=new T.Group();
  const id=peak.id,turn=yaw[id]||0,C=cos(turn),S=sin(turn),rnd=rng(Math.round(center.y*100));
  group.name=peak.name;group.rotation.y=turn;
  const ground=(x,z)=>height(center.x+C*x+S*z,center.z-S*x+C*z)-center.y;
  let points=[],colors=[],indices=[],uvs=[];
  const point=(v,c,u=0,t=0)=>{
   points.push(v.x,v.y,v.z);colors.push(c.r,c.g,c.b);uvs.push(u,t);
   return points.length/3-1;
  };
  function face(a,b,c,d,hex,shade=1){
   const col=new T.Color(hex).multiplyScalar(shade);
   const v=[a,b,c,d],j=points.length/3;
   const norm=b.clone().sub(a).cross(c.clone().sub(a));
   const flat=Math.abs(norm.y)>Math.max(Math.abs(norm.x),Math.abs(norm.z));
   const xAxis=Math.abs(norm.z)>Math.abs(norm.x);
   for(let i=0;i<(d===c?3:4);i++){
    const p=v[i];point(p,col,(flat||xAxis?p.x:p.z)*.62,(flat?p.z:p.y)*.62);
   }
   indices.push(j,j+1,j+2);
   if(c!==d)indices.push(j,j+2,j+3);
  }
  // A carved face has artwork on the front only. Preserve the smooth
  // normals from the uncut mesh. Give each side, cap and rear face a
  // separate planar projection, so none can pick up mirrored calligraphy.
  const rockSpans=[];
  function geometry(name,material){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(points,3));
   g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
   g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));g.setIndex(indices);g.computeVertexNormals();
   function mesh(geo,mat,label){
    const part=new T.Mesh(geo,mat);part.castShadow=part.receiveShadow=true;part.name=label;group.add(part);
   }
   if(!rockSpans.length)mesh(g,material,name);
   else{
    const original=g.attributes.normal.array;
    function chart(mat,label){
     const cache=new Map(),xyz=[],nrm=[],tex=[],rgb=[],idx=[];
     function vertex(i,axis,tint){
      const key=i*4+axis;
      if(cache.has(key)){idx.push(cache.get(key));return}
      const p=3*i,x=points[p],y=points[p+1],z=points[p+2];
      const j=xyz.length/3;cache.set(key,j);idx.push(j);
      xyz.push(x,y,z);nrm.push(original[p],original[p+1],original[p+2]);
      if(typeof tint==='function')tint=tint(i);
      rgb.push(colors[p]*tint.r,colors[p+1]*tint.g,colors[p+2]*tint.b);
      if(!axis)tex.push(uvs[2*i],uvs[2*i+1]);
      else{
       const u=(axis===1?z:x)*.411,v=(axis===2?z:y)*.429;
       tex.push(u+.043*sin(u*1.387+v*1.646),v+.064*sin(v*1.548-u*1.365));
      }
     }
     function emit(){
      if(!idx.length)return;
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
      geo.setAttribute('normal',new T.Float32BufferAttribute(nrm,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(tex,2));geo.setIndex(idx);
      mesh(geo,mat,label);
     }
     return {vertex,emit};
    }
    const front=chart(material,name);
    const plain=material===rockMat?front:chart(rockMat,name+' · 侧背岩面');
    let span=0;
    for(let i=0;i<indices.length;i+=3){
     while(span<rockSpans.length&&i>=rockSpans[span].end)span++;
     const patch=rockSpans[span],a=indices[i],b=indices[i+1],c=indices[i+2];
     let target=front,shade=white,axis=0;
     if(patch&&i>=patch.start&&Math.max(a,b,c)>=patch.limit){
      target=plain;shade=patch.rim||patch.tint;
      const j=3*a,k=3*b,l=3*c;
      const x=points[k]-points[j],y=points[k+1]-points[j+1],z=points[k+2]-points[j+2];
      const X=points[l]-points[j],Y=points[l+1]-points[j+1],Z=points[l+2]-points[j+2];
      const dx=Math.abs(y*Z-z*Y),dy=Math.abs(z*X-x*Z),dz=Math.abs(x*Y-y*X);
      axis=dx>dy&&dx>dz?1:dy>dz?2:3;
     }
     target.vertex(a,axis,shade);target.vertex(b,axis,shade);target.vertex(c,axis,shade);
    }
    front.emit();if(plain!==front)plain.emit();rockSpans.length=0;
   }
   points=[];uvs=[];indices=[];colors=[];
  }
  function box(x,y,z,w,h,d,color,shade=1){
   const vertices=Array.from({length:8},(_,i)=>vector(x+(i&1?.5:-.5)*w,y+(i&2?.5:-.5)*h,z+(i&4?.5:-.5)*d));
   for(const [a,b,c,e,l] of [[0,2,3,1,.76],[4,5,7,6,.86],[0,4,6,2,.75],[1,3,7,5,.88],[2,6,7,3,1],[0,1,5,4,.63]]){
    face(vertices[a],vertices[b],vertices[c],vertices[e],color,l*shade);
   }
  }
  function tube(a,b,r,color,sides=5,other=r){
   const v=b.clone().sub(a).normalize();
   const right=v.clone().cross(Math.abs(v.y)>.9?vector(0,0,1):vector(0,1,0)).normalize(),up=v.clone().cross(right);
   const o=points.length/3,col=new T.Color(color);
   for(let j=0;j<sides;j++){
    const angle=j*2*PI/sides;
    const d=right.clone().multiplyScalar(cos(angle)).addScaledVector(up,sin(angle));
    point(a.clone().addScaledVector(d,r),col);point(b.clone().addScaledVector(d,other),col);
    const p=o+j*2,q=o+(j+1)%sides*2;
    indices.push(p,q,p+1,p+1,q,q+1);
   }
  }
  function boulder(x,z,size){
   const y=ground(x,z)-size*.18,angle=rnd()*PI;
   const r=size*(.34+.68*rnd()),stretch=.54+rnd()*.62;
   const tint=new T.Color(rnd()<.5?0xd0cec2:0xbdb9b3);
   const st=points.length/3,m=14,n=9,gamma=.61+rnd()*.26,skew=(rnd()-.5)*.8;
   const flat=t=>Math.sign(t)*Math.pow(Math.abs(t),gamma);
   const seed=rnd()*133;
   // Squashed jointed boulders, with finer chips and darker lichen along the base.
   for(let j=0;j<=n;j++){
    const b=PI*(j/n-.5);
    for(let i=0;i<m;i++){
     const a=PI*2*i/m;
     const sx=flat(cos(a)*cos(b)),sz=flat(sin(a)*cos(b)),sy=flat(sin(b));
     const crag=sin(4.2*sx+3.1*sy+4.4*sz+seed)*.076+sin(7.6*sz-6.1*sy+seed)*.044;
     const k=1+crag+.05*(rnd()-.5);
     const u=size*(k*sx+skew*sy),v=stretch*size*k*sz;
     const px=x+cos(angle)*u+sin(angle)*v,pz=z+cos(angle)*v-sin(angle)*u;
     const py=y+r*(k*sy+.17*sx-.11*sz);
     const tone=.81+.23*sy+.13*rnd()+crag*.91;
     point(vector(px,py,pz),tint.clone().multiplyScalar(tone),.37*(px+.41*py),.37*(pz+.34*py));
     if(j){
      const lo=st+(j-1)*m+i,next=st+(j-1)*m+(i+1)%m;
      if(j>1)indices.push(lo,lo+m,next);
      if(j<n)indices.push(next,lo+m,next+m);
     }
    }
   }
  }
  const light=0xe6e1d4,stone=0xc6c0b5,iron=0x342e2b;
  const rockMat=new T.MeshStandardMaterial({map:stoneTex,bumpMap:stoneTex,bumpScale:.042,vertexColors:true,roughness:.88,side:T.DoubleSide});
  const metalMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.49,metalness:.27,side:T.DoubleSide});
  const flushStone=()=>{if(indices.length)geometry('凿石、台阶与花岗岩',rockMat)};
  const clamp=(t,l=0,h=1)=>Math.max(l,Math.min(t,h));
  const white=new T.Color(0xffffff);
  // Font, stone grain and runoff are generated locally. No photos are mapped
  // on the models. The glyphs share the same UV chart as the stele face.
  function carved(label,tint,paint,layout,ratio=1){
   const canvas=document.createElement('canvas'),w=canvas.width=ratio<.57?512:1024,h=canvas.height=ratio>1.3?768:1024;
   const g=canvas.getContext('2d',{willReadFrequently:true});
   const R=rng(2711+label.length*41),c=new T.Color(tint).convertLinearToSRGB();
   g.drawImage(stoneTex.image,0,0,w,h);
   const img=g.getImageData(0,0,w,h),a=img.data;
   for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const u=i/w,v=j/h,p=4*(i+j*w),noise=a[p+1]/255-.62;
    let shade=((noise*.71+.876+.157*(R()-.5))*(1-.21*v**4));
    if(ratio>1.3) {
     const f=u+.015+v*.183-v*v*.24+v*v*v*.344+.012*sin(8*v+u*26)+.005*sin(u*71+v*34)+.014*noise;
     const streak=(x,b)=>Math.exp(-((f-x)**2)/(b*b));
     shade*=1-.51*streak(.203,.034)-.41*streak(.391,.046)-.57*streak(.786,.049)-.29*streak(.943,.034)+.059*sin(31*f+v*11);
     shade*=1-.26*v*v+.13*sin(v*9+u*5);
    }
    a[p]=c.r*255*shade;a[p+1]=c.g*255*shade;a[p+2]=c.b*255*shade;
   }
   g.putImageData(img,0,0);
   g.scale(w,h);
   function draw(text,x,y,size,color=paint,rotate=0,stretch=1){
    g.save();g.translate(x,y);g.scale(1/ratio,1);g.rotate(rotate);g.scale(stretch/1000,.001);
    g.font='bold '+Math.round(size*1000)+'px "Kaiti SC","STKaiti","KaiTi","Songti SC","PingFang SC",serif';
    g.textBaseline='middle';g.textAlign='center';
    for(const [dy,col] of [[2.3,'rgba(255,235,184,.59)'],[-2,'rgba(34,24,17,.81)'],[0,color]]){
     g.fillStyle=col;g.fillText(text,0,dy);
    }
    g.restore();
   }
   function emblem(y,scale){
    // Simplified seal on the round-headed summit stones.
    g.save();g.translate(.5,y);g.scale(scale/ratio,scale);g.strokeStyle=paint;g.lineWidth=.058;
    g.beginPath();g.moveTo(-.48,-.42);g.quadraticCurveTo(-.38,.12,-.49,.43);
    g.quadraticCurveTo(0,.15,.49,.43);g.quadraticCurveTo(.36,.12,.48,-.42);g.quadraticCurveTo(0,-.16,-.48,-.42);g.stroke();
    g.beginPath();g.moveTo(-.246,-.26);g.lineTo(-.246,.143);g.lineTo(.246,.143);g.lineTo(.246,-.26);g.moveTo(0,-.24);g.lineTo(0,.13);g.stroke();
    g.beginPath();g.arc(0,-.39,.084,0,PI*2);g.stroke();g.restore();
   }
   layout(draw,emblem,g);
   const map=new T.CanvasTexture(canvas);map.anisotropy=8;map.colorSpace=T.SRGBColorSpace;
   return new T.MeshStandardMaterial({map,roughness:tint===0x252632?.39:.84,side:T.DoubleSide});
  }
  function monument(x,z,kind){
   const west=kind==='hex',sides=west?6:4,angle=PI/sides;
   const bottom=.58,h=west?7.04:6.95;
   const radius=west?1.236:1.101,top=west?.676:.613;
   const base=ground(x,z)+.034;
   function ring(theta,r,y){return vector(x+sin(theta)*r,y+base,z+cos(theta)*r)}
   function band(y1,y2,r1,r2,tint,body=false){
    for(let i=0;i<sides;i++){
     if(body&&!i)continue;
     const a=angle*(2*i-1),b=a+angle*2;
     face(ring(a,r1,y1),ring(b,r1,y1),ring(b,r2,y2),ring(a,r2,y2),tint,.94+.061*cos(a+.74));
    }
   }
   band(-.917,.28,radius+.51,radius+.51,0xb7b0a1);
   band(.28,.31,radius+.51,radius+.32,stone);
   band(.31,.52,radius+.32,radius+.27,light);
   band(.52,.58,radius+.27,radius,stone);
   band(bottom,h,radius,top,0xfff0d7,true);
   band(h,h+.87,top,.058,0xf5ebd4);
   const tip=ring(0,0,h+.89);
   for(let k=0;k<sides;k++)face(ring((2*k-1)*angle,.058,h+.87),ring((2*k+1)*angle,.058,h+.87),tip,tip,light);
   flushStone();
   const label=west?'壁立千仞':'高掌远蹠';
   const texture=carved(label,0xeee1c6,'#21352c',d=>{
    Array.from(label).forEach((ch,j)=>d(ch,.5,.202+j*.187,.082-.003*j,undefined,0,.91));
   },.219);
   const a=ring(-angle,radius,bottom),b=ring(angle,radius,bottom),c=ring(angle,top,h),d=ring(-angle,top,h);
   // Subdivide the taper to keep lettering centered on the changing width.
   for(let j=0;j<=32;j++){
    const t=j/32;
    const k=point(a.clone().lerp(d,t),white,0,t);
    point(b.clone().lerp(c,t),white,1,t);
    if(j)indices.push(k-2,k-1,k+1,k-2,k+1,k);
   }
   geometry('杨公塔 · '+label,texture);
  }
  // Extruded, bevelled irregular profile. The front contour accepts real UVs,
  // so inscriptions follow the same geometry without a floating flat decal.
  function slab(x,z,y,outline,depth,tint,texture,name,tilt=0,chip=.044){
   const x0=Math.min(...outline.map(p=>p[0])),x1=Math.max(...outline.map(p=>p[0]));
   const h=Math.max(...outline.map(p=>p[1])),w=x1-x0,n=outline.length;
   const r=(u,v,t)=>vector(x+u,y+v,z-depth*t-tilt*v);
   const front=outline.map(([u,v])=>r(u,v,0)),back=outline.map(([u,v])=>r(u*.925,v*.972,1));
   let ring=front;
   const start=rnd()*4;
   for(let k=1;k<=5;k++){
    const t=k===1?.121:k===2?.35:k===3?.67:k===4?.901:1;
    const next=k===5?back:outline.map(([u,v],i)=>{
     const offset=chip*(1+sin(i*4.8+k+start)*.4);
     return r(u*(1+offset),v+(v-h*.49)*offset,t);
    });
    for(let i=0;i<n;i++){
     const a=(i+1)%n;
     face(ring[i],next[i],next[a],ring[a],tint,(.87+.17*rnd())*(k===1?1.04:.937));
    }
    ring=next;
   }
   const tri=T.ShapeUtils.triangulateShape(outline.map(([x,y])=>new T.Vector2(x,y)),[]);
   for(const [a,b,c] of tri)face(back[c],back[b],back[a],back[a],tint);
   if(texture){
    flushStone();
    for(let j=0;j<n;j++)point(front[j],white,(outline[j][0]-x0)/w,outline[j][1]/h);
    for(const t of tri)indices.push(...t);
    geometry(name,texture);
   }else for(const [a,b,c] of tri)face(front[a],front[b],front[c],front[c],tint);
  }
  function stele(x,z,type){
   const south=type==='south',east=type==='east',north=type==='north';
   const w=south?.54:east?.414:.566,h=north?1.91:1.745,base=ground(x,z)+.115;
   const outline=[[-w,0],[w,0]];
   if(east)outline.push([w,h-.117],[w-.099,h],[-w+.094,h],[-w,h-.117]);
   else for(let j=0;j<=22;j++)outline.push([w*cos(j*PI/22),h-w+w*sin(j*PI/22)]);
   box(x,base-.034,z-.143,w*2+.45,.41,.927,0x9b9586);
   box(x,base+.145,z-.142,w*2+.32,.106,.82,stone);
   const name=south?'華山極頂':east?'东峰绝顶':'华山北峰',ink=south?'#282726':east?'#e1c192':'#f1ebe2';
   const color=south?0xd4cbbb:0x252632;
   const tex=carved(name,color,ink,(d,emblem,g)=>{
    if(east){
     Array.from(name).forEach((ch,j)=>d(ch,.5,.19+.174*j,.144));
     d('海拔 2100 米',.5,.886,.063);
    }else{
     emblem(.24,.234);
     if(north){
      g.strokeStyle='#e2d6c3';g.lineWidth=.003;
      for(let j=0;j<3;j++){
       g.beginPath();for(let i=0;i<=120;i++)g.lineTo(i/120,.452+.011*j+.022*sin(i*.36+j*.57));g.stroke();
      }
      g.strokeRect(.006,.423,.988,.082);
     }
     d(name,.5,north?.651:.573,.12,ink,0,1.052);
     d(south?'2160米':'海拔 1614.7 米',.5,.833,south?.103:.062);
    }
   },w*2/h);
   slab(x,z,base+.172,outline,.343,color,tex,name,0,.014);
  }
  function sword(x,z){
   const outline=[[-.62,0],[.57,0],[.63,.37],[.61,1.64],[.477,2.1],[.461,2.344],[.265,2.428],[-.278,2.265],[-.52,1.914],[-.584,1.22],[-.724,.6]];
   const tex=carved('华山论剑',0xc8bcac,'#a0291b',d=>Array.from('华山论剑').forEach((ch,i)=>d(ch,.532,.232+.178*i,.154,undefined,.058)),.556);
   outcrop(x,z,ground(x,z)-.094,outline,.81,0xd4c7b2,tex,'华山论剑',.038,.049);
  }
  // A rounded weathering rind around an authored silhouette. Contour
  // sampling preserves the two distinct fracture faces of the axe stone.
  function outcrop(x,z,y,outline,depth,tint,material,name,tilt=0,rough=.107,yaw=0){
   const ring=[],n=outline.length;
   const x0=Math.min(...outline.map(p=>p[0])),x1=Math.max(...outline.map(p=>p[0]));
   const top=Math.max(...outline.map(p=>p[1])),low=Math.min(...outline.map(p=>p[1]));
   const width=x1-x0,H=top-low;
   const mid=(x1+x0)*.5,cy=low+H*.47;
   // Two Chaikin corner cuts keep large facets and remove razor edges.
   for(let pass=0;pass<2;pass++){
    const smooth=[];
    for(let i=0;i<outline.length;i++){
     const [a,b]=outline[i],[u,v]=outline[(i+1)%outline.length];
     const f=Math.min(.207,.237/(Math.hypot(u-a,v-b)+.02));
     smooth.push([a+(u-a)*f,b+(v-b)*f],[u+(a-u)*f,v+(b-v)*f]);
    }
    outline=smooth;
   }
   for(let i=0;i<outline.length;i++){
    const [a,b]=outline[i],[u,v]=outline[(i+1)%outline.length];
    const count=Math.ceil(Math.hypot(u-a,v-b)/.182);
    for(let j=0;j<count;j++)ring.push([a+(u-a)*j/count,b+(v-b)*j/count]);
   }
   const m=ring.length;
   // A narrow and a 20 m wide slab need different radial sampling. Keep
   // the front sample pitch below the wavelength of the carved relief.
   const samples=[],span=Math.max(width,H),frontCount=Math.max(13,Math.ceil(span*2.15));
   const rimIndex=frontCount+1,range=clamp((span-4.1)/4.3);
   for(let i=1;i<=frontCount;i++){
    const r=(i-.73)/(frontCount-.73);
    samples.push([r*.849,-.085*(1-r*r)]);
   }
   samples.push([.919,.016],[.968,.055],[.997,.113],[1,.193],[.994,.335],[.98,.61],
    [.96,.822],[.91,.956],[.86,.989]);
   // Close wide ledges with a smooth rear dome. Long triangles meeting at
   // the centre used to create radial bands when walking past the slabs.
   const rear=Math.max(9,Math.ceil(Math.max(width,H)*1.6));
   for(let j=1;j<=rear;j++){
    const f=1-.991*j/rear;
    samples.push([.86*f,1.062-.073*f*f*f]);
   }
   const phase=3.781+rnd()*17;
   const col=material?new T.Color(0xffffff):new T.Color(tint);
   if(material)flushStone();
   const start=indices.length,first=points.length/3;
   for(let k=0;k<samples.length;k++){
    const [r,t]=samples[k];
    for(let i=0;i<m;i++){
     let u=mid+(ring[i][0]-mid)*r,v=cy+(ring[i][1]-cy)*r;
     const f=(u*2.7+v*.78)*(1-.392*range)+phase+t*2.3;
     const p=(v*3.1-u*.77)*(1-.326*range)+phase*.66+t*9;
     const small=(1-.763*range)*(sin(f*3.5-t*6)*sin(2.4*p+u)+.37*cos(f*8-p*3));
     const sculpt=sin(f)*cos(.78*p)+.627*sin(f*.622+p*.678)+.259*small;
     const rearTone=t<=.956?1:1-.742*clamp((t-.956)/.083);
     const d=rough*(.8+.41*sin(3.128*r))*rearTone*(1-.393*range),edge=r*r;
     const px=x+u+d*edge*(.47*sculpt+.53*cos(p*1.6));
     const py=y+v+d*edge*(.19*small+.51*sin(f+.314*p)+.32*sin(p*1.429));
     const pz=z-depth*t-tilt*v+d*(sculpt+.135*small);
     const intensity=(.91+(.115*sculpt+.061*small)*rearTone)*(.702+.298*clamp((v-low)*2.1))*(1-.163*clamp(t));
     const pos=yaw?vector(x+(px-x)*cos(yaw)+(pz-z)*sin(yaw),py,z+(pz-z)*cos(yaw)-(px-x)*sin(yaw)):vector(px,py,pz);
     const shade=col.clone().multiplyScalar(intensity);
     const j=point(pos,shade,material?(u-x0)/width:.489*(px+.41*pz),material?(v-low)/H:.462*(py+.54*pz));
     const a=first+k*m+(i+1)%m;
     if(k)indices.push(j-m,j,a,j-m,a,a-m);
    }
   }
   const back=first+(samples.length-1)*m;
   for(let i=1;i<m-1;i++)indices.push(first,first+i,first+i+1,back,back+i+1,back+i);
   const patch={start,end:indices.length,limit:material?first+(rimIndex+1)*m:first,tint:material?new T.Color(tint).multiplyScalar(.925):white};
   if(material){
    // Match the broad tone of weathering at the bevel, then taper back
    // into the granular unlettered rock. Keep the actual lettering on the face.
    const src=material.map.image,w=src.width,h=src.height;
    const rgba=src.getContext('2d').getImageData(0,0,w,h).data;
    const rim=Array.from({length:m},(_,i)=>{
     const j=(first+rimIndex*m+i)*2,u=clamp(Math.round(uvs[j]*w),7,w-8);
     const v=clamp(Math.round((1-uvs[j+1])*h),7,h-8);
     let a=0,b=0,c=0;
     for(let y=-6;y<=6;y+=3)for(let x=-6;x<=6;x+=3){
      const k=4*((v+y)*w+u+x);a+=rgba[k];b+=rgba[k+1];c+=rgba[k+2];
     }
     const sum=255*25;
     return new T.Color(a/sum,b/sum,c/sum).convertSRGBToLinear().multiplyScalar(1.59);
    });
    patch.rim=i=>{
     const k=Math.floor((i-first)/m);
     return k>=rimIndex+5?patch.tint:rim[(i-first)%m].clone().lerp(patch.tint,clamp((k-rimIndex)*.2));
    };
   }
   rockSpans.push(patch);
   if(material){material.vertexColors=true;material.bumpMap=stoneTex;material.bumpScale=.046;geometry(name,material)}
  }
  function easternLip(){
   const begin=indices.length;
   // 01-09 and 02-16. This pair of perched slabs is on the other side of
   // the summit from the axe stone. Offset the two masses to keep the cleft.
   const base=[[-11.47,-5.34],[-7.319,-9.207],[9.95,-8.04],[11.28,-2.681],[10.37,.68],[6.341,1.076],[-1.79,1.433],[-6.696,1.048],[-10.25,.592]];
   const left=[[-8.592,-.607],[-7.22,-1.092],[-1.273,-.813],[-.369,-.511],[-.185,1.006],[-.742,1.462],[-3.453,1.73],[-7.006,1.282],[-8.237,.974],[-8.7,.315]];
   const right=[[.045,-1],[2.931,-.796],[6.01,-1.246],[10.07,-1.671],[10.87,-.955],[9.82,.313],[4.737,1.424],[1.932,1.53],[.439,1.165],[.263,.71]];
   outcrop(21.817,-.721,-1.325,base,12.76,0xcfc2ae,null,'',.632,.225,1.446);
   outcrop(21.632,-.96,.795,left,10.837,0xe3d3bb,null,'',.273,.143,1.446);
   outcrop(21.611,-.88,.816,right,10.962,0xd3c5b0,null,'',.326,.152,1.446);
   const layer=[[-9.681,-8.76],[7.887,-9.48],[9.339,-.173],[2.687,1.473],[-3.805,.643],[-8.72,-.213]];
   outcrop(23.46,-1.847,-5.791,layer,7.53,0xb5aa98,null,'',.993,.291,1.329);
   // Fit the chain feet to the upper surfaces of these particular slabs.
   const rail=[];
   for(let j=0;j<13;j++){
    const z=5.644-j*1.253,x=18.24-.1*z-.019*z*z+.124*cos(.6*j);
    let h=-Infinity;
    for(let i=begin;i<indices.length;i+=3){
     const a=3*indices[i],b=3*indices[i+1],c=3*indices[i+2];
     const u=points[b]-points[a],v=points[b+2]-points[a+2],p=points[c]-points[a],q=points[c+2]-points[a+2];
     const det=u*q-v*p;if(Math.abs(det)<1e-10)continue;
     const A=x-points[a],B=z-points[a+2],m=(A*q-B*p)/det,n=(B*u-A*v)/det;
     if(m>=0&&n>=0&&m+n<=1)h=Math.max(h,points[a+1]*(1-m-n)+points[b+1]*m+points[c+1]*n);
    }
    if(h>1.3)rail.push([x,z,h]);
   }
   lines.push([rail,1.32,'iron']);
   for(let i=0;i<5;i++)thicket(22.873+1.231*rnd(),-7.3+i*2.174,.946+1.308*rnd(),i%2===0);
  }
  function axe(){
   const base=[[-5.81,-.43],[5.62,-.43],[5.19,.982],[4.07,1.252],[2.108,1.488],[.851,1.52],[-.53,1.673],[-2.032,1.945],[-4.83,1.303]];
   outcrop(0,3.02,-.251,base,5.583,0xd9cdb7,null,'',.723,.21);
   const wedge=[[-2.339,.413],[-1.358,.267],[.433,.011],[1.274,.153],[1.366,.378],[.817,1.442],[.273,3.294],[.028,3.196],[-1.593,1.934],[-2.326,.707]];
   outcrop(-1.623,1.71,1.347,wedge,3.284,0xd2c3ad,null,'',-.286,.135);
   const block=[[-2.071,-1.34],[2.75,-1.82],[2.874,.265],[2.337,.932],[1.316,1.321],[.41,1.482],[-.9,.684],[-1.87,.348]];
   outcrop(2.508,2.011,.984,block,4.67,0xd5c4ad,null,'',.481,.179);
   const other=[[-1.872,-.311],[-.468,.431],[.612,.85],[1.948,.327],[3.067,.096],[3.612,.741],[3.424,1.901],[2.974,2.46],[1.035,3.069],[-.294,3.201],[-1.941,3.369],[-1.929,2.712],[-1.848,1.444]];
   const tex=carved('斧劈石',0xd1c4ae,'#133e32',d=>{
     Array.from('斧劈石').forEach((ch,i)=>d(ch,.626-.145*i,.431+.096*i,.169,undefined,-.277,1.25));
   },1.71);
   outcrop(2.159,1.374,1.317,other,3.936,0xd9ccb8,tex,'斧劈石 · 刻字',-.43,.088);
   for(const [x,z,r] of [[-4.318,.04,1.13],[4.595,1.14,1.37],[3.842,1.643,.85],[3.15,1.82,.457],[-3.449,1.951,.627],[-.31,1.945,.431]])boulder(x,z,r);
  }

  function quartz(){
   // A seamless 4.7 m sample. Cluster dark grains at millimetre-to-centimetre
   // scales, then add patchy oxidation where joints stay damp.
   const side=1024,rand=rng(136511),canvas=document.createElement('canvas');
   canvas.width=canvas.height=side;
   const ctx=canvas.getContext('2d',{willReadFrequently:true});
   ctx.drawImage(stoneTex.image,0,0);
   const img=ctx.getImageData(0,0,side,side),src=img.data;
   const noise=(period,rows=period)=>{
    const table=Float32Array.from({length:period*rows},()=>rand()-.5);
    return (x,y)=>{
     let u=x*(period/side),v=y*(rows/side),a=u|0,b=v|0;
     const r=(a+1)%period,l=(b+1)%rows*period;
     u-=a;v-=b;b*=period;
     u*=u*(3-2*u);v*=v*(3-2*v);
     return (table[b+a]*(1-u)+table[b+r]*u)*(1-v)+(table[l+a]*(1-u)+table[l+r]*u)*v;
    };
   };
   const mica=noise(356),flake=noise(162),chip=noise(72),salt=noise(21),rust=noise(11),stream=noise(46,8);
   for(let y=0;y<side;y++)for(let x=0;x<side;x++){
    const i=4*(x+y*side),a=mica(x,y),b=flake(x,y),c=chip(x,y),d=salt(x,y),e=rust(x,y);
    const strata=stream(x,y),fleck=clamp(5*(a*.62+b*.46+c*.31+d*.17-.162));
    const stain=clamp(2.93*(c*.32+d*.728+e*.49+strata*.51-.132));
    const oxidation=clamp((strata+.23*c-.16)*4);
    const v=179+(src[i+1]-167)*.81+51*a+27*b+34*c+27*d+41*(rand()-.5);
    const gray=v*(1-.779*fleck)*(1-.581*stain);
    src[i]=gray*(1-.049*stain+.068*oxidation);
    src[i+1]=gray*(.995-.135*oxidation);
    src[i+2]=gray*(.978+.119*stain-.211*oxidation);
   }
   ctx.putImageData(img,0,0);
   const tex=new T.CanvasTexture(canvas);tex.wrapS=tex.wrapT=T.RepeatWrapping;
   tex.name='玉女峰 · 花岗岩晶斑';tex.anisotropy=4;
   return new T.MeshStandardMaterial({map:tex,bumpMap:tex,bumpScale:.073,vertexColors:true,roughness:.91,side:T.DoubleSide});
  }
  function ribs(){
   // Tapered seams reach the top of a long tilted buttress. Its leading
   // edge stays to the north of the walking line from Yunu to East Peak.
   const api=window.HuashanSites||require('./game/sites.js');
   flushStone();
   const m=941,n=133,clay=new T.Color(0xeeeae0),soilColor=new T.Color(0x917455);
   for(let j=0;j<=n;j++)for(let i=0;i<=m;i++){
    const {x,y,z,tint,soil}=api.rib(i/m,j/n);
    const k=point(vector(x,y,z),clay.clone().lerp(soilColor,soil).multiplyScalar(tint*(.831+.34*rnd())),
      (x+.36*z)*.212+.078*sin(i*.021+z*.13)+.043*sin(y*1.35+x*.76),y*.214+.059*sin(x*1.2)+.18*j/n);
    if(i&&j)indices.push(k-m-2,k-m-1,k,k-m-2,k,k-1);
   }
   geometry('玉女峰 · 槽状崖壁',quartz());
   for(let i=0;i<34;i++){
    const p=api.rib(.174+rnd()*.721,.26);
    boulder(p.x-.612,p.z+.516,.23+.637*rnd());
   }
  }
  function overhang(){
   // Sub-horizontal exfoliation along the rim of the lookout.
   for(let i=0;i<4;i++){
    const h=-.38-i*.894,x=4.202-i*.094,z=-1.786+.72*sin(i*1.52),a=2.134+.432*rnd();
    const poly=[[-a,-1.558],[a*.741,-1.197],[a*1.232,-.439],[a*.935,-.081],[a*.54,.141],[-.23,.236],[-a*.71,.164]];
    outcrop(x,z+3.014,h,poly,7.736,0xcdc6b7,null,'',-.341,.191);
   }
  }
  function paved(x,z,w,d,y=.055){
   const count=Math.ceil(w/1.211),rows=Math.ceil(d/.757);
   for(let i=0;i<rows;i++){
    const b=d/rows,k=z-d*.5+(i+.5)*b;
    for(let j=0;j<count+i%2;j++){
     const l=clamp((j-(i%2)*.5)/count),r=clamp((j+1-(i%2)*.5)/count);
     const u=x+w*((l+r)/2-.5);
     box(u,y-.189,k,w*(r-l)-.012,.378,b-.009,0xc4bdae,.86+.18*rnd());
    }
   }
  }
  const lines=[];
  function edgeLine(pts,density=1,style='iron'){
   let path=[];
   for(let i=1;i<pts.length;i++){
    const [x0,z0]=pts[i-1],[x1,z1]=pts[i];
    const n=Math.max(1,Math.round(Math.hypot(x1-x0,z1-z0)/1.724));
    for(let j=0;j<=n;j++){
     if(j===0&&i!==1)continue;
     path.push([x0+(x1-x0)*j/n,z0+(z1-z0)*j/n]);
    }
   }
   lines.push([path,density,style]);
  }
  // Individually fitted stone treads with overlapping risers. The real terrain
  // is sampled across the entire walk strip, so its sides also meet the rock.
  function trail(points,w=1.74,options={}){
   const {density=.5,style='iron',pitch=.474,rails=true}=options;
   const sides=[[],[]],pts=[],treads=[];
   for(let i=1;i<points.length;i++){
    const [x,z]=points[i-1],[u,v]=points[i],len=Math.hypot(u-x,v-z);
    const runs=Math.ceil(len/2.42);
    if(i===1)pts.push([x,z]);
    for(let k=1;k<=runs;k++){
     const a=pts.at(-1),b=[x+(u-x)*k/runs,z+(v-z)*k/runs];
     const rise=Math.abs(ground(...b)-ground(...a));
     const count=Math.max(1,Math.ceil(len/(runs*pitch)),Math.min(Math.ceil(len/(runs*.166)),Math.ceil(rise/.171)));
     for(let j=1;j<=count;j++)pts.push([a[0]+(b[0]-a[0])*j/count,a[1]+(b[1]-a[1])*j/count]);
    }
   }
   const path=pts.map(([x,z],i)=>{
    const [a,b]=pts[Math.max(0,i-1)], [u,v]=pts[Math.min(pts.length-1,i+1)],d=Math.hypot(u-a,v-b)||1;
    return [-1,1].map(s=>[x+s*(v-b)/d*w*.5,z-s*(u-a)/d*w*.5]);
   });
   const rise=id==='chessRock'?.199:.179;
   const level=path.map((pair,i)=>Math.max(ground(...pts[i]),...pair.map(p=>ground(...p)),
    options.bed?options.bed(...pts[i]):-Infinity));
   const floors=level.slice(1).map((y,i)=>Math.ceil((Math.max(y,level[i])+.016)/rise));
   // Fit the smallest upper envelope rising or falling at most one riser per
   // tread. Narrow or highly tilted areas remain supported by their sidewalls.
   for(let j=1;j<floors.length;j++)floors[j]=Math.max(floors[j],floors[j-1]-1);
   for(let j=floors.length-2;j>=0;j--)floors[j]=Math.max(floors[j],floors[j+1]-1);
   // On the exposed west ridge the steps run *downhill* in path order.
   // Keep the flat centre of each tread on its guide. Cut the leading lip
   // into the rock only at a drop, so adjacent flat landings stay flush.
   const chip=rng(42791);
   function carved(i,a,b,c,d,top,root,k){
    const drop=floors[i-1]>floors[i],depth=drop?.025+chip()*.028:0;
    const at=(p,q,t,h)=>vector(p[0]+(q[0]-p[0])*t,h,p[1]+(q[1]-p[1])*t);
    const dent=.15+chip()*.7,wear=.042+chip()*.052;
    let prev;
    for(const t of [0,.075,.21,.39,.61,.79,.925,1]){
     const rim=Math.pow(2*t-1,6),gouge=Math.max(0,1-8*Math.abs(t-dent));
     const v=at(a,b,t,top),u=at(c,d,t,top);
     const long=v.clone().sub(u),cut=depth*(.72+.65*chip()+gouge);
     const front=u.clone().addScaledVector(long,drop?wear*(1.3-rim)+gouge*.063:0);
     const row=[v,v.clone().lerp(u,.68),front.clone().addScaledVector(long,drop?.08+.06*chip():0)];
     if(drop)row.push(front.setY(top-cut),u.clone().setY(top-.113-.029*chip()));
     row.push(u.clone().setY(root));
     if(prev){
      for(let j=0;j<row.length-1;j++){
       const tint=j<2?1-.064*rim:j===2&&drop?1.06-.15*gouge:.81+.046*chip();
       face(prev[j],prev[j+1],row[j+1],row[j],j<2||j===2&&drop?light:stone,k*tint);
      }
     }
     if(t===0||t===1){
      const low=v.clone().setY(root);
      for(let j=0;j<row.length-1;j++)face(low,row[j],row[j+1],row[j+1],stone,k*.79);
     }
     prev=row;
    }
    face(at(a,b,0,top),at(a,b,1,top),at(a,b,1,root),at(a,b,0,root),stone,k*.77);
   }
   let last;
   for(let i=1;i<pts.length;i++){
    const [a,b]=path[i-1],[c,d]=path[i];
    const sample=[a,b,c,d,pts[i],pts[i-1]].map(([x,z])=>ground(x,z));
    const top=floors[i-1]*rise+.024-(id==='middle'&&floors[i-1]===1?.101:0);
    const min=Math.min(...sample)-.327;
    treads.push([(a[0]+b[0]+c[0]+d[0])*.25,top,(a[1]+b[1]+c[1]+d[1])*.25]);
    const V=([x,z],h)=>vector(x,h,z);
    const k=.788+.228*rnd();
    if(id==='blade'&&pts[i][1]+center.z<109){
     carved(i,a,b,c,d,top,min,k);
    }else{
     face(V(a,top),V(c,top),V(d,top),V(b,top),light,k);
     for(const [p,q] of [[a,b],[d,c],[c,a],[b,d]]){
      const root=(p===a||p===d)?min:min-.017;
      face(V(p,top),V(q,top),V(q,root),V(p,root),stone,k*.834);
     }
     const l=a.map((v,j)=>v*.953+c[j]*.047),r=b.map((v,j)=>v*.953+d[j]*.047);
     face(V(l,top+.001),V(a,top+.001),V(b,top+.001),V(r,top+.001),baseColour,.66);
    }
    if(rails&&(!options.railWhen||options.railWhen(...pts[i-1]))&&(!last||i===pts.length-1||Math.hypot(a[0]-last[0],a[1]-last[1])>=1.598)){
     sides[0].push([...a,top]);sides[1].push([...b,top]);last=a;
    }
   }
   if(rails)for(const [edge,path] of sides.entries()){
    // Omit only the single chain span crossing each landing. The end
    // posts, tread centres and continuous handrails opposite remain intact.
    let start=0;
    if(id==='blade')for(const landing of (edge===0?[36]:[27,46.4])){
     const next=path.findIndex(p=>p[1]+center.z>landing);
     if(next>start){lines.push([path.slice(start,next),density,style]);start=next}
    }
    lines.push([path.slice(start),density,style]);
   }
   group.userData.treadGuide={width:w,localCentres:treads};
  }
  const baseColour=0x9b9388;
  // Rounded weathered floor slabs wrap the stone table and are clipped to
  // an octagonal terrace instead of extending above the edge of the crag.
  function platform(){
   const outline=[[-2.15,-3.83],[1.27,-4.18],[3.25,-3.711],[4.01,-2.253],[4.161,.424],[3.137,3.319],[1.107,4.117],[-1.88,4.173],[-4.023,2.016],[-4.064,-.967],[-3.489,-2.859]];
   const c=vector(0,.085,0);
   for(let j=0;j<outline.length;j++){
    const [a,b]=outline[j],[d,e]=outline[(j+1)%outline.length];
    const p=vector(a,.085,b),q=vector(d,.085,e);
    face(c,q,p,p,0xe3dccd,.956+.059*rnd());
    face(p,q,vector(d,-.491,e),vector(a,-.491,b),stone,.836);
   }
  }
  // Slender twigs, wind-leaning sprays and narrow leaves on exposed ledges.
  function thicket(x,z,r,dry=false,y=ground(x,z)){
   const count=9+Math.floor(rnd()*8);
   const brown=[0x675342,0x64503a,0x847059][Math.floor(rnd()*3)];
   const green=[0x687047,0x6d733c,0x637034,0x7d864f,0x505c36,0x88442b,0x736344];
   const leaf=green[Math.floor(rnd()*(dry?7:5))];
   const root=vector(x,y-.176,z);
   for(let k=0;k<count;k++){
    const a=PI*2*k/count+.33*rnd(),extent=(.47+.744*rnd())*r;
    const out=vector(sin(a),0,cos(a)),right=vector(cos(a),0,-sin(a));
    const middle=root.clone().addScaledVector(out,extent*.32).addScaledVector(vector(0,1,0),.18+extent*.45);
    const end=middle.clone().addScaledVector(out,extent*.236).addScaledVector(right,(rnd()-.5)*extent*.451);
    end.x+=r*.112;end.y+=extent*(.178+.429*rnd());
    tube(root,middle,.0147*r,brown,4,.009*r);
    tube(middle,end,.009*r,brown,4,.0022*r);
    for(let j=0;j<4;j++){
     const u=j/4+.13,p=middle.clone().lerp(end,u);
     const dir=right.clone().multiplyScalar(j%2?-1:1).addScaledVector(out,.21+rnd()*.41);
     const q=p.clone().addScaledVector(dir,extent*(.076+.228*(1-u)));q.y+=extent*(.076+.106*rnd());
     tube(p,q,.005*r,brown,3,.0017*r);
     if(dry&&rnd()>.343)continue;
     for(let s=0;s<3;s++){
      const base=p.clone().lerp(q,.27+s*.32),w=r*(.027+rnd()*.038);
      const m=base.clone().addScaledVector(dir,w*.62).addScaledVector(out,w*(s%2?1:-1)*.491);
      const tip=m.clone().addScaledVector(dir,w*1.043);tip.y+=w*(.44+.281*s);
      const l=m.clone().addScaledVector(out,w*.381);l.y+=w*.235;
      const h=m.clone().addScaledVector(out,-w*.316);h.y+=w*.397;
      const shade=(.56+rnd()*.726)*(.584+.672*u);
      const lt=l.clone().lerp(tip,.546).addScaledVector(out,w*.123);lt.y+=w*.185;
      const ht=h.clone().lerp(tip,.532).addScaledVector(out,-w*.061);ht.y+=w*.15;
      face(base,l,lt,tip,leaf,shade);face(base,tip,ht,h,leaf,shade*.82);
     }
    }
   }
  }
  // West face seen up the southern arête. The surveyed grid gives the fall
  // of the wall but does not resolve the overlapping sheets at its shoulder.
  // Fit a finer strip between the break in slope and the actual stair axis.
  function lotusShoulder(path){
   flushStone();
   const rim=[[-7,-313.7],[13,-314.3],[26,-313.5],[33,-311],[41,-307.4],
    [53,-303.9],[68,-303.5],[79,-304.1],[96,-307.6]];
   const at=(line,z)=>{
    const j=line.findIndex(p=>p[0]>z);
    if(j<1)return line[j===0?0:line.length-1][1];
    const [a,b]=line[j-1],[c,d]=line[j];return b+(d-b)*(z-a)/(c-a);
   };
   const axis=[[-7,-305],[0,-301.47],[4.52,-297.13],...path.map(([x,z])=>[z,x])];
   const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
   const bell=t=>Math.exp(-t*t);
   const warm=new T.Color(0xd5cdbf),oxide=new T.Color(0xa08971),wet=new T.Color(0x51463a);
   const bed=new T.Color(0xbbb8b3),joints=[[3,.43],[12,.27],[19,.66],[28,.38],[34,.51],[42,.23],[56,.59],[61,.24],[77,.35]];
   const m=104,n=352;
   for(let j=0;j<=n;j++){
    const z=-7+103*j/n,lip=at(rim,z),limit=at(axis,z)-1.32;
    const ends=ease((z+7)/12)*ease((96-z)/18);
    for(let i=0;i<=m;i++){
     // Let every boundary disappear into the original surface. Extra lateral
     // displacement below the rim gives the slab a lip in profile, too.
     const x=lip-9+(limit-lip+9)*i/m,dx=x-lip;
     const y=height(x,z),fall=2076-y;
     const fade=ends*ease((dx+9)/5.7)*ease((limit-x)/2.2);
     const side=ease((1.8-dx)/4.3),crest=bell((dx-.58)/3.48);
     const p=sin(.74*x+.23*z)+.54*cos(1.2*z-.29*x)+.22*sin(2.83*x+2.15*z);
     // The first family follows the cliff down. The other fractures fan
     // across the crown and terminate against small exfoliation ledges.
     const u=z-.076*fall+.41*sin(z*.43+fall*.089)+.088*p;
     const v=x-.63*z+.88*sin(.133*z+.26*x)+.093*p;
     const cut=(d,w)=>bell(d/w);
     let split=0,step=0;
     for(const [q,w] of joints){
      const d=u-q;
      split+=cut(d,w);step+=Math.sign(d)*cut(d,w*3.4);
     }
     const joint=Math.abs(sin(.54*v+.61*sin(.748*v)+.23*sin(.43*z)));
     const bedding=fall-.21*z-.17*(x+302)+.18*sin(.41*x+.56*z)+.07*p;
     const shear=(cut(bedding-1.7,.14)+cut(bedding-4.36,.16)+cut(bedding-8.7,.22)+cut(bedding-15,.29));
     const fissure=clamp(split*(.14+.86*side)+shear*.85*(1-side)+cut(joint,.125)*.62*(1-side));
     const bulk=1.03+.35*cos(.39*z+.34*dx)+.23*step+.37*sin(z*.216);
     const rise=.145+.064*p+.071*joint+crest*bulk+.11*bell((dx-5)/3.1)-.38*fissure;
     const offset=side*fade*(bulk+.048*p-.53*fissure);
     const top=y+fade*(rise+.27)-.27;
     const patina=clamp(.21+.19*sin(u*.51)+.08*p+.1*cos(v)+.21*side);
     const streak=cut(Math.abs(sin(u*1.27+.06*fall)),.15)*side;
     const tint=warm.clone().lerp(oxide,patina).lerp(wet,clamp(.82*fissure+.31*streak));
     const blend=fade*ease((z+4-.19*fall+2*p)/11)*ease((dx+8-.62*p)/5);
     tint.lerp(bed,1-blend).multiplyScalar(1+.075*p+.066*cos(1.18*v)-.085*side-.32*fissure);
     const k=point(vector(x-offset-center.x,top-center.y,z-center.z),tint,
      (x+.55*fall)*.163+.027*p,(z+.09*fall)*.168+.026*sin(x*.57));
     if(i&&j)indices.push(k-m-2,k-1,k,k-m-2,k,k-m-1);
    }
   }
   geometry('西峰南脊 · 叠岩与斜向节理',rockMat);
  }
  function westLedge(){
   // 02-11. The uppermost sheets cantilever over the inscription face.
   // Keep the entire rock to the west of the steps into the gallery.
   const baseX=-306.857-center.x,front=26.148-center.z,baseY=2076.1-center.y;
   const text=carved('人間天上',0xd1c4af,'#16453b',(draw,seal,g)=>{
    // A diagonal exfoliation crack, with a split near the shoulder.
    const path=[[.049,.688],[.141,.559],[.306,.462],[.427,.413],[.531,.339],[.644,.288],[.689,.224],[.734,.211],[.829,.06]];
    for(const [w,hue,offset] of [[.013,'rgba(250,237,204,.45)',.006],[.008,'rgba(46,34,25,.75)',0],[.0036,'#261e15',-.0011]]){
     g.lineWidth=w;g.strokeStyle=hue;g.beginPath();
     path.forEach(([x,y],j)=>j?g.lineTo(x,y+offset):g.moveTo(x,y+offset));g.stroke();
     g.beginPath();g.moveTo(.734,.211);g.lineTo(.782,.228);g.lineTo(.878,.357);g.lineTo(.947,.389);g.stroke();
    }
    for(const [word,u,v,r] of [['人間天上',.399,.316,.079],['華頂青松',.661,.19,.057]]){
     Array.from(word).forEach((ch,j)=>draw(ch,u-r*.816*j,v-.003*j,r,undefined,.014,1.12));
    }
   },1.42);
   const dome=[[-7.94,-5.51],[-5.7,-6.192],[5.847,-5.27],[7.229,-3.94],[7.356,-.873],[5.948,1.926],[4.852,3.027],[2.448,3.998],[-.48,4.417],[-3.29,4.136],[-5.948,2.911],[-7.828,.219]];
   outcrop(baseX,front,baseY,dome,11.86,0xd1c4af,text,'摩崖题刻 · 人間天上与華頂青松',.712,.179);
   const sheet=[[-5.347,-.917],[-3.113,-.539],[.284,-.127],[4.285,-.761],[4.762,-.466],[3.451,-.036],[.759,.649],[-2.03,.451],[-4.18,-.127]];
   outcrop(baseX-.31,front-2.836,baseY+4.19,sheet,8.782,0xbaa98c,null,'',.293,.186);
   const spall=[[-4.28,-4.91],[-.91,-4.58],[3.58,-1.62],[3.92,.166],[.91,1.48],[-2.466,.594]];
   outcrop(baseX+1.232,front+4.641,baseY-2.357,spall,6.182,0xcac0ad,null,'',1.437,.254);
   const drop=[[-2.27,-9.6],[2.362,-8.18],[2.831,-1.157],[1.671,.312],[-1.238,.623],[-2.83,-1.784]];
   outcrop(baseX-5.521,front-1.429,baseY+.14,drop,7.77,0xc9bdac,null,'',.483,.244);
  }
  // 03-05, South Peak. A low tree with a twisted trunk, in a stone collar
  // between two split granite plates. The last mapped turn passes to its left.
  function greetingPine(){
   const rg=rng(85136),rand=(a,b)=>a+rg()*(b-a);
   const x0=-.573,z0=-7.91,h0=ground(x0,z0);
   const P=(x,y,z)=>vector(x0+x,h0+y,z0+z);
   const soil=(x,z)=>ground(x+x0,z+z0)-h0;
   function plate(px,pz,w,d,h,turn,seed){
    const ring=63,steps=15,base=points.length/3,ang=turn;
    const rock=new T.Color(0xded6c6),patina=new T.Color(0xa29375);
    const pow=x=>Math.sign(x)*Math.pow(Math.abs(x),.53);
    point(P(px,soil(px,pz)+h,pz),rock,.22*px,.24*pz);
    for(let j=1;j<=steps;j++){
     const t=j/steps;
     for(let a=0;a<ring;a++){
      const u=2*PI*a/ring;
      const k=1+.067*sin(3*u+seed)+.034*cos(8*u)+.018*sin(23*u+seed);
      const r=Math.min(1,t*1.15)*k-.034*Math.max(0,t-.86)*7;
      const v=pow(cos(u))*w*r,b=pow(sin(u))*d*r;
      const x=px+v*cos(ang)+b*sin(ang),z=pz-v*sin(ang)+b*cos(ang);
      const cut=clamp((t-.708)*3.36),dip=.031*cos(3.9*x+1.09*z)+.013*sin(7.1*z-x)+.014*rg();
      const lichen=clamp(.36*sin(x*6+z*4.321)+.19*cos(z*6.3+x*7.353)+rg()*.46+cut*.6);
      const y=soil(x,z)+h-.093*t*t+.034*v-.075*b+dip-.94*Math.pow(cut,3.1);
      const low=rock.clone().lerp(patina,lichen).multiplyScalar((.936+.172*rg())*(1-.492*cut));
      const here=point(P(x,y,z),low,x*.29+.063*y,z*.27+.28*y);
      const next=base+1+(j-1)*ring+(a+1)%ring;
      if(j===1)indices.push(base,next,here);
      else indices.push(here-ring,next,here,here-ring,next-ring,next);
     }
    }
   }
   plate(-.335,-.365,1.49,2.184,.34,-.177,3.53);
   plate(2.084,.285,1.133,2.13,.284,-.213,12.716);
   plate(1.137,2.172,1.736,.91,.193,.16,6.317);
   plate(-1.088,1.695,1.037,1.23,.177,-.42,2.91);
   plate(.813,-2.806,2.152,1.634,.281,.331,1.584);
   const collar=.528;
   for(let j=0;j<18;j++){
    const a=j*PI/9,b=(j+1)*PI/9-.004;
    const arc=(a,r,y)=>P(cos(a)*r,y,sin(a)*r);
    const m=collar+rand(-.009,.008),r=.616+rand(-.011,.008),g=.48;
    const tint=j%5===0?0xc5bdac:0xdbd4c4;
    face(arc(a,r,.125),arc(a,r,m),arc(b,r,m),arc(b,r,.125),tint,.81);
    face(arc(a,r,m),arc(a,g,m),arc(b,g,m),arc(b,r,m),tint,1.);
    face(arc(a,g,.236),arc(b,g,.236),arc(b,g,m),arc(a,g,m),tint,.51);
    const c=P(0,.38,0),edge=arc(a,g,.39);
    face(c,arc(b,g,.39),edge,edge,0x493e2d,.72);
   }
   flushStone();
   // Sweep bark ridges along each branch. The transported frame avoids a
   // sudden change of the ridges where a branch turns almost horizontal.
   function limb(path,r0,r1,n=8,shade=1,seed=0){
    const line=new T.CatmullRomCurve3(path);
    const count=(path.length-1)*(n>10?6:3),prev=points.length/3;
    let right=vector(.32,.03,1);
    for(let i=0;i<=count;i++){
     const t=i/count,dir=line.getTangent(t),p=line.getPoint(t);
     right.addScaledVector(dir,-dir.dot(right)).normalize();
     const up=dir.clone().cross(right);
     const rad=(r0*(1-t)+r1*t)*(1+.081*cos(t*9.23+seed)+.031*sin(t*21.7+seed));
     for(let k=0;k<n;k++){
      const q=2*PI*k/n+.41*t;
      const furrow=.068*sin(7*q+2*t)+.097*sin(4*q-t*3.4+seed)+rand(-.046,.052);
      const pos=p.clone().addScaledVector(right,rad*(1+furrow)*cos(q))
       .addScaledVector(up,rad*(1+furrow)*sin(q));
      const c=new T.Color(0x726050).multiplyScalar(shade*(.79+furrow*1.82+rg()*.43));
      const m=point(pos,c,(pos.x+pos.z*.53)*2.81,pos.y*.97+.137*t);
      if(i){
       const b=prev+i*n+(k+1)%n;
       indices.push(m-n,b-n,m,m,b-n,b);
      }
     }
    }
   }
   const trunk=[[0,.321,0],[-.031,.568,.014],[-.139,.837,.061],[-.389,1.062,.084],
       [-.583,1.26,-.017],[-.632,1.492,-.012],[-.553,1.661,.017],[-.386,1.834,.132],[-.31,2.17,.09]];
   limb(trunk.map(a=>P(...a)),.217,.045,23,.974,2.11);
   for(let j=0;j<10;j++){
    const a=j*.628+rg()*.27;
    limb([P(-.028,.655,.011),P(.123*cos(a),.44,.123*sin(a)),P(.497*cos(a),.376,.497*sin(a))],.074,.016,7,.757);
   }
   const tips=[];
   function bough(data,r){
    const path=data.map(a=>P(...a));
    limb(path,r,.012,11,.895,rg()*6);
    const line=new T.CatmullRomCurve3(path),length=line.getLength();
    const fans=Math.round(8+length*5);
    for(let i=0;i<fans;i++){
     const t=.38+.62*(i+.31*rg())/fans;
     const origin=line.getPoint(t),heading=line.getTangent(t);
     const cross=vector(-heading.z,0,heading.x).normalize().multiplyScalar(i%2?1:-1);
     const l=rand(.194,.537)*(1.056-t*.37);
     const mid=origin.clone().addScaledVector(heading,l*.26).addScaledVector(cross,l*.61);
     const end=mid.clone().addScaledVector(cross,l*.361).addScaledVector(heading,l*.33);
     mid.y+=rand(.014,.091);end.y+=rand(.089,.214);
     limb([origin,mid,end],.0184,.0034,5,.82);
     for(let q=0;q<9;q++){
      const a=2.39996*q+.65*rg(),s=rand(.086,.259);
      const stem=mid.clone().lerp(end,q/9),p=stem.clone().add(vector(cos(a)*s,rand(.033,.108),sin(a)*s));
      tube(stem,p,.0047,0x5e4c39,4,.0014);
      tips.push([p,a,rand(.109,.191),rand(.61,1.26)]);
     }
    }
   }
   for(const [r,path] of [
    [.078,[trunk[4],[-.792,1.333,.095],[-1.244,1.373,.143],[-1.62,1.268,.322],[-2.03,1.344,.371],[-2.391,1.355,.422]]],
    [.061,[trunk[4],[-.643,1.411,.32],[-1.028,1.542,.63],[-1.439,1.515,.794],[-1.84,1.619,.947]]],
    [.071,[trunk[5],[-.961,1.631,-.128],[-1.514,1.852,-.291],[-2.048,1.827,-.444],[-2.279,1.957,-.611]]],
    [.073,[trunk[6],[-.236,1.768,-.17],[.271,1.91,-.412],[.812,1.937,-.532],[1.26,2.113,-.494]]],
    [.056,[trunk[5],[-.362,1.588,.244],[.168,1.734,.529],[.51,1.837,.614]]],
    [.051,[trunk[7],[-.642,2.02,.441],[-1.051,2.164,.459],[-1.438,2.124,.492]]],
    [.053,[trunk[7],[-.631,2.073,-.088],[-.897,2.124,-.321],[-1.327,2.21,-.476]]],
    [.047,[trunk[7],[-.344,2.119,.059],[.032,2.295,.109],[.385,2.324,.136]]],
    [.049,[trunk[6],[-.529,1.827,-.45],[-.342,1.921,-.853],[.012,2.002,-1.112]]]
   ])bough(path,r);
   geometry('迎客松 · 古干与根系',rockMat);
   const sprigs=window.huashanNeedles;
   for(const [p,a,r,tone] of tips){
    const dir=vector(cos(a),0,sin(a)),side=vector(-sin(a),0,cos(a));
    const color=new T.Color(0x667b38).lerp(new T.Color(0x3c572d),rg()*.81)
       .multiplyScalar(tone*(.73+.341*(p.y-h0-1.4)));
    for(let fan=0;fan<4;fan++){
     const yaw=fan*1.693+rand(-.31,.31),tile=Math.floor(4*rg());
     const forward=dir.clone().multiplyScalar(cos(yaw)).addScaledVector(side,sin(yaw));
     const lift=rand(.19,1.16);
     const lateral=vector(-forward.z,rand(-.7,.71),forward.x);
     const base=points.length/3;
     for(let j=0;j<3;j++){
      const t=j*.5;
      const center=p.clone().addScaledVector(forward,t*r*1.23).add(vector(0,r*(lift*t+.19*sin(t*PI)),0));
      for(const sign of [-1,1]){
       const v=center.clone().addScaledVector(lateral,sign*r*(.32+.317*t));
       point(v,color.clone().multiplyScalar(.573+1.144*t),((tile%2)+(sign>0?1:0))*.5,(Math.floor(tile/2)+t)*.5);
      }
     }
     for(const m of [base,base+2])indices.push(m,m+1,m+2,m+1,m+3,m+2);
    }
   }
   const spray=new T.MeshLambertMaterial({vertexColors:true,map:sprigs,alphaTest:.34,side:T.DoubleSide,shadowSide:T.DoubleSide});
   spray.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
     '#include <normal_fragment_begin>\nnormal *= faceDirection;');
   };
   geometry('迎客松 · 水平针簇',spray);
   // The trail runs behind the rock. Keep the granite lip clear of shrubs.
   edgeLine([[3.13,-4.661],[3.02,-6.047],[2.916,-8.639],[2.201,-11.17],[1.162,-13.11]],2.26);
   for(let i=0;i<18;i++){
    const z=-4.23-i*.535,x=3.4+rand(-.21,1.37)-Math.max(0,-z-8)*.33;
    thicket(x,z,rand(.679,1.489),i%3!==0);
   }
   for(let j=0;j<7;j++)boulder(2.95+rand(-.21,.63),-12.92+rand(-2,3),rand(.316,.691));
  }
  function routeRock(){
   if(id==='blade'){
    const p=[[-297.1,14.4],[-297.1,18.42],[-294.5,26.8],[-289.8,41.44],[-291.18,60.9],[-297,71],[-302.57,116.6],[-308.13,160.51],[-312.7,196.75],[-310.64,227]];
    trail(p.map(([x,z])=>[x-center.x,z-center.z]),1.854,{density:.681,pitch:.42});
    lotusShoulder(p);
    westLedge();
    for(const [z,r] of [[29.6,.89],[31.06,.522],[39.42,.436],[55.2,.828],[56.89,.492],[75.46,.536],[92.43,.524]]){
     const edge=9.6+6*clamp((72-z)/39);
     const x=(z<41?-297+8*(z-18)/23:z<71?-289-8*(z-41)/30:-297-.125*(z-71))-edge+2.28*(rnd()-.5);
     boulder(x-center.x+2.141,z-center.z,r);
     if(r>.8)thicket(x-center.x+1.98,z-center.z,.716+1.719*rnd(),true);
    }
    for(let j=0;j<37;j++){
     const z=42+j*3.4+rnd(),x=-297-.125*(z-71)+6.411+rnd()*5.182;
     thicket(x-center.x,z-center.z,1.321+1.872*rnd(),j%6===0);
    }
   }else if(id==='eastRidge'){
    const path=[[236.759,263.694],[237.496,272.43],[238.35,282.92],[237.078,286.411],[230.96,302.55],
     [225.05,321.19],[219.37,332.37],[209.28,352.59],[204.108,358.19],[193.02,368.78]];
    const local=path.map(([x,z])=>[x-center.x,z-center.z]);
    trail(local,2.301,{density:.024,pitch:.402});
    for(let i=0;i<34;i++){
     const z=5+i*.513,x=i%2?7.2+rnd()*3:-7.9-rnd()*3.83;
     if(i%3!==0)thicket(x,z,.87+1.652*rnd(),i%4===0);
     if(i%4===0)boulder(x,z,.25+.641*rnd());
    }
    for(const s of [-1,1])for(let i=0;i<9;i++){
     const x=s*(4.553+i*1.133),z=2.451+rnd()*2.9;
     thicket(x,z,1.184+.99*rnd(),i%2===0);
     if(i%2===1)boulder(x,z,.513+.568*rnd());
    }
    for(let i=0;i<35;i++){
     const z=289+rnd()*73,x=238.35-.404*(z-282.92)-8-rnd()*4;
     if(i%2===1)thicket(x-center.x,z-center.z,1.48+1.11*rnd(),i%3===0);
     if(i%5===1)boulder(x-center.x,z-center.z,.386+rnd()*1.124);
    }
    for(const [x,z,r] of [[6.5,8,1.54],[11.3,15,.784],[-11.52,13,1.18],[-13.94,15,.77],[6.26,32,.662],[5.35,34,1.28]])boulder(x,z,r);
   }else if(id==='chessRock'){
    let pts=[[-1.287,-2.877],[-1.678,-5.37]];
    for(let z=344;z>=280;z-=2)pts.push([299.46+.061*(z-279)+1.85*sin((z-279)*.0865)-center.x,z-center.z]);
    trail(pts,1.449,{density:.031,pitch:.347});
    platform();
    for(const s of [-1,1]){
     edgeLine([[s<0?-2.54:-.323,-3.783],[s*3.469,-3.226],[s*4.074,-.62],[s*3.711,2.692],[s*1.662,4.046],[0,4.161]],.028);
     for(let i=0;i<14;i++){
      const a=i/14*PI,x=s*(5.122+.617*rnd())*sin(a),z=5.768*cos(a);
      if(sin(a)>.6&&i%3===0)boulder(x,z,.204+.361*rnd());
      if(i%4===2&&sin(a)>.5)thicket(x,z,.727+.474*rnd(),true);
     }
     for(let i=0;i<20;i++){
      const z=-9-i*2.7,x=299.46+.061*(z+72.61)+1.85*sin((z+72.61)*.0865)-center.x+s*(3.25+rnd()*3.32);
      if(i%3===0)thicket(x,z,.961+1.81*rnd(),i%2===0);
      if(i%5===1)boulder(x,z,.37+.643*rnd());
     }
    }
   }else if(id==='northRidge'){
    paved(0,.962,16.896,11.641,.077);
    trail([[-4.36,8.56],[-4.35,-4.869],[4.6,-21.5],[7.54,-40],[2.645,-68.864],[7.87,-86.34],[9.6,-96],[11.3,-107],[4.2,-138]],2.04,{density:.087});
    edgeLine([[-7.72,7.93],[-7.72,-5.52],[-5.74,-5.52]],.06);
    edgeLine([[6.73,-5.33],[8.49,-5.33],[8.49,6.927]],.21);
    for(let i=0;i<24;i++){
     const z=6.9-i*3.622;
     thicket((i%2?-1:1)*(9+rnd()*3),z,1.35+1.421*rnd(),i%2===0);
    }
   }else if(id==='southPass'){
    // Mapped spur south from the fork to the door. Stop before the
    // exposed path, well short of the plank road seen edge-on in 03-16.
    trail([[.2,-31.082],[.132,-22.33],[.082,-14.5],[.063,-8.71],[0,-4.21],[0,4.083],
      [.117,4.857],[.53,5.64],[1.159,6.108],[1.936,6.374],[4.484,6.815],
      [6.818,6.912],[9.1,6.947],[10.363,7.043],[11.742,7.575]],
      1.961,{density:.252,pitch:.344,railWhen:(x,z)=>z< -4.388,
       bed:(x,z)=>z<4?-Infinity:1.074*clamp((x-1.947)/2.69)});
    // The stone treads continue up onto the platform to the left of the
    // opening. Keep this cut in the handrail open for future level links.
    edgeLine([[-3.724,5.188],[-2.15,7.92],[1.287,8.483],[3.924,8.748]],.54);
    for(const s of [-1,1]){
     edgeLine([[s*1.336,-5.11],[s*2.661,-4.533],[s*3.831,-3.041]],.456);
     for(let j=0;j<20;j++){
      const z=-5.13-j*1.17,x=s*(2.76+1.66*rnd());
      if(s<0&&z>-16)continue;
      thicket(x,z,1.12+1.73*rnd(),j%3===0);
      if(j%3===1)boulder(x,z,.68+.64*rnd());
     }
    }
    edgeLine([[-3.985,2.973],[-4.056,4.97],[-1.954,5.369]],.713);
    for(let i=0;i<34;i++){
      const x=22+21*rnd(),z=-10+1.516*i+3.647*rnd();
      if(x<28&&z<10)continue;
      if(i%3===2&&x>38.4)boulder(x,z,.311+.491*rnd());
      if(i%3===1)thicket(x,z,1.22+rnd()*1.64);
    }
    for(let i=0;i<15;i++){
     const x=8.91+rnd()*7.45,z=-7.65-rnd()*8.46;
     thicket(x,z,.925+1.48*rnd(),i%4===0);
    }
    // Broad rounded block seen behind the small stone terrace.
    const n=151,m=83,k=points.length/3,rock=new T.Color(0xc9beab);
    const plateAxis=t=>Math.sign(t)*Math.pow(Math.abs(t),.729);
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
     const a=i/n*PI*2,t=j/m,s=.029+t*3.08;
     const u=cos(a)*sin(s),v=sin(a)*sin(s),h=cos(s);
     const A=13.343*plateAxis(u),B=10.423*plateAxis(v),H=12.63*plateAxis(h);
     const joint=.513*h+.193*u-.155+.0021*sin(A+H)+.007*cos(B+H*.342)+.009*sin(6*v+u);
     const cross=u-.112*v+.45*h-.464+.017*sin(H*.95+A*.382);
     const plate=Math.max(0,h-.623);
     const crack=Math.exp(-Math.abs(joint)*98)+.39*Math.exp(-Math.abs(cross)*85);
     const size=1-.087*crack+.028*sin(4.82*u-4.92*v+4*h)+.008*sin(B*.997+H*.63+3*u)+.007*cos(H*1.66+A*.91);
     const cleft=1-.671*clamp((joint+.008)*129);
     const p=vector(24.68+A*size+1.47*h-.483*cleft,-5.283+H*size+1.223*u-3.85*plate-1.591*Math.max(0,.35+u)-.51*Math.max(0,-v+.42),
      19.162+B*size-1.11*h-.498*cleft);
     p.y+=.144*sin(A*.817+B*.742+H*.54)*.509+.069*cos(B*2.319+.319*A);
     const streak=sin(.231*H+5*u+6*B+.39*cos(.42*A+2*H));
     const split=Math.exp(-Math.abs(.216+h-.048*u+.0134*sin(A*.83+H))*108);
     const tone=.879+h*.201-.94*crack-.38*split+.086*streak+.071*sin(H*.68+A*1.639)+.116*rnd();
     point(p,rock.clone().multiplyScalar(Math.max(.263,tone)),i/n*20+.092*p.z,p.y*.342+.071*p.x);
     if(i&&j){
      const o=k+j*(n+1)+i;
      indices.push(o-n-2,o-n-1,o,o-n-2,o,o-1);
     }
    }
    for(const j of [0,m]){
     const start=k+j*(n+1),c=points.length/3,average=vector(0,0,0);
     for(let i=0;i<n;i++)average.add(vector(...points.slice((start+i)*3,(start+i+1)*3)));
     point(average.divideScalar(n),rock,10,average.y*.342+.071*average.x);
     for(let i=0;i<n;i++)indices.push(c,start+i+(j===0?1:0),start+i+(j===0?0:1));
    }
   }else if(id==='middle'){
    ribs();paved(-1.28,5.712,7.58,10.72,.079);
    // Enter at the side of the court at the top of the mapped hairpin.
    // The last slabs turn onto the terrace and stop before the shrine sill.
    const pts=[[67.159,105.197],[67.09,105.956],[66.982,106.597],[66.475,107.26],
     [65.69,107.723],[64.483,108.31],[62.19,109.47],[59.49,111.375],[55.57,114.428],
     [50.253,118.568],[47.432,120.845],[45.24,122.43]];
    trail(pts.map(([x,z])=>[x-center.x,z-center.z]),2.011,
      {pitch:.381,density:.186,railWhen:(x,z)=>x< -6.397});
    edgeLine([[2.538,4.263],[2.538,11.403],[2.069,15.61]],1.84);
    edgeLine([[-5.036,7.307],[-5.036,11.403],[-4.569,15.61]],1.84);
    edgeLine([[-5.036,3.985],[-6.489,4.319]],.812);
    edgeLine([[-5.036,7.307],[-6.271,7.041]],.56);
    for(let i=0;i<23;i++){
     const z=-14.42+i*.512,x=6.327+rnd();
     thicket(x,z,.563+.9*rnd(),i%3===0);
    }
    for(let i=0;i<17;i++){
     const api=window.HuashanSites||require('./game/sites.js');
     const p=api.rib(.155+.716*rnd(),.597+.138*rnd());
     thicket(p.x,p.z,1.81+1.184*rnd(),false,p.y-.16);
    }
    for(let i=0;i<5;i++)thicket(-8.66+rnd()*1.76,-9.12+i*2.81,1.454+1.763*rnd(),i%3===0);
    // Granite fragments and patches of scrub flank the approach, short
    // enough to keep the gable and tree enclosure visible on the final turn.
    for(const s of [-1,1])for(let i=0;i<34;i++){
      const along=-1.24+.594*i,span=s*(2.466+rnd()*2.981);
      const x=45.24-center.x+.791*along+.6118*span,z=122.43-center.z-.6118*along+.791*span;
      if(i%3===1)boulder(x,z,.514+.625*rnd());
      if(i%3!==1)thicket(x,z,.83+1.595*rnd(),i%3===2);
    }
   }else if(id==='east'){
    overhang();monument(1.725,-2.324,'square');
    stele(3.43,5.432,'east');
    trail([[-.312,-.04],[-1.85,3.54],[-3.646,6.382],[-3.583,12.76],[-5.621,20.801],[-4.712,25.734]],3.218,{rails:false,pitch:.485});
    edgeLine([[-2.138,-4.765],[-2.29,.17],[-4.311,2.526]],.035,'wood');
    edgeLine([[-6.775,7.912],[-5.679,12.677],[-7.632,20.815],[-6.618,25.687]],.035,'wood');
    edgeLine([[-2.078,-4.713],[2.774,-5.576],[4.554,-3.918],[4.633,1.14],[4.147,4.231],[2.831,6.941],[.276,9.54],[-.956,16.04],[-3.814,25.99]],1.573);
    for(let i=0;i<9;i++)boulder(4.841+.628*rnd(),-4.48+i*.918,.26+.36*rnd());
    for(let i=0;i<7;i++)thicket(-4.693-rnd()*1.442,-6.42+i*1.445,1.036+1.534*rnd(),i%3===0);
   }else if(id==='west'){
    axe();
    for(let i=0;i<7;i++)boulder(-4.232-.64*rnd(),-2.962+i*.681,.438+.513*rnd());
    edgeLine([[-5.384,-4.057],[-5.824,2.38],[-3.922,4.367]],.971);
    edgeLine([[5.21,-4.7],[5.562,1.267],[4.783,3.51]],1.023);
    trail([[-.49,3.114],[-.342,7.362],[2.25,12.716],[6.587,19.358],[6.666,29.371]],2.48,{density:.43});
    for(let i=0;i<14;i++)thicket(-6.215+i*.976,-4.116-rnd()*1.584,1.181+1.724*rnd(),i%4===0);
    for(let i=0;i<7;i++)thicket(-4.883-rnd()*1.663,2.101-i*.585,.814+rnd()*.741);
    easternLip();
    // Return around the high, exposed side of the axe stone. Leave the
    // southern gap open for the through track to the tower.
    edgeLine([[-5.384,-4.057],[-4.26,-6.15],[-.47,-7.28],[3.58,-6.71],[5.21,-4.7]],1.54);
   }else if(id==='westTower'){
    monument(-1.365,.218,'hex');paved(.4,-.23,7.58,6.378);
    edgeLine([[-4.258,3.774],[-4.258,-2.468],[-2.858,-4.461],[-2.291,-4.461]],1.242);
    edgeLine([[-.08,-4.461],[4.021,-4.461],[5.053,-3.073],[5.053,4.261]],1.242);
    for(let i=0;i<16;i++){
     const s=i%2?-1:1;xRock(s,i);
    }
    function xRock(s,i){
     const x=s*(4.986+rnd()*1.663),z=-5.883+i*.68;
     if(i%3===1)thicket(x,z,.564+.64*rnd(),true);
     boulder(x,z,.312+.98*rnd());
    }
   }else if(id==='north'||id==='south'){
    const north=id==='north';
    if(north)paved(-.263,.746,11.649,9.241,.086);
    stele(north?2.45:.623,-1.16,id);sword(-4.308,1.278);
    for(let i=0;i<16;i++){
     const x=(i%2?-1:1)*(6.251+rnd()*1.48),z=-4.741+i*.706;
     if(i%5===1)thicket(x,z,.92+rnd()*.94,i%2===0);
     boulder(x,z,.285+.531*rnd());
    }
    edgeLine([[-5.74,-1.548],[-3.272,-2.196],[north?-2.964:-2.76,-2.223]],1.544);
    if(north)edgeLine([[-.94,-2.231],[.136,-2.238]],1.215);
    edgeLine([[north?1.983:-.487,-2.233],[4.272,-2.184],[5.739,-.681],[5.366,2.78],[4.023,5.483]],north?2.15:1.324);
    edgeLine([[-5.74,-1.548],[-6.014,1.413],[-5.04,3.69]],.558);
    if(!north){
     for(let i=0;i<9;i++)if(i<1||i>2)boulder(-3.908+i*.985,-3.32-rnd()*.763,.381+.734*rnd());
     boulder(-5.123,1.787,.735);boulder(-4.125,1.845,.41);
     greetingPine();
    }
   }
  }
  routeRock();flushStone();

  // Cliff-edge iron chains, brass locks and paired silk tails.
  // Ribbons hang from the local tangent of a chain. Wind is shared by
  // neighbours. Each strip has a shallow crease, two exposed edges, a dark
  // knot, a tapered free end and a different degree of sun bleaching.
  const ties=[];
  function wrapSilk({a,axis,dye,wind,phase,length,width,bleach}){
   const right=vector(-axis.z,0,axis.x);
   const off=(x,y,z)=>a.clone().addScaledVector(axis,x).addScaledVector(right,z).add(vector(0,y,0));
   const twist=.019*sin(phase);
   tube(off(-.033,0,twist*.33),off(.022,.002,0),width*1.244,dye,7,Math.max(.024,width*.976));
   tube(off(-.02,-.015,0),off(.03,-.04,.007),width*.82,new T.Color(dye).multiplyScalar(.63),6,width*.61);
   const chip=new T.Color(dye),tint=new T.Color(0xf09a74);
   for(let side of [-1,1]){
    const span=length*(.891+side*.24*cos(phase*3.831));
    const n=span>.44?7:5,start=points.length/3;
    const spin=side*(1.33+2.18*sin(phase+.18));
    for(let j=0;j<=n;j++){
     const t=j/n;
     const c=off(side*(.011+.073*t)+wind*.58*t+.016*sin(phase+6.4*t)*t,-.022-span*t,
       side*(.006+Math.min(1,6*t)*(.026+.017*sin(6.4*t+phase)))+.034*sin(5.71*t+phase+.91*side)*t+wind*t*t);
     const turn=.11+twist+spin*t+.41*sin(t*6.01+phase)*t;
     const across=axis.clone().multiplyScalar(cos(turn)).addScaledVector(right,sin(turn));
     const normal=axis.clone().multiplyScalar(-sin(turn)).addScaledVector(right,cos(turn));
     for(let edge=-1;edge<=1;edge++){
      const k=start+j*3+edge+1;
      const p=c.clone().addScaledVector(across,width*edge*(.47+.548*Math.min(1,5*t))*(1-.086*t));
      if(edge===0)p.addScaledVector(normal,width*(.32+.18*sin(phase+t*11.1))*side);
      p.y+=width*edge*(t===1?.68*cos(phase+side):.172*sin(5.8*t+phase));
      const faded=chip.clone().lerp(tint,bleach*t*(.693+edge*.15));
      const ambient=(.658+.301*Math.min(1,4.4*t))*(.91+.11*cos(phase+6.22*t))*(edge===0?1.159:.822);
      point(p,faded.multiplyScalar(ambient),.5+.5*edge,t);
      if(j&&edge>-1)indices.push(k-4,k-3,k,k,k-1,k-4);
     }
    }
   }
  }
  function barrier(posts,density=1,style='iron'){
   const wood=style==='wood',metal=wood?0x5e3428:0x342e2b;
   let prev;
   for(const [x,z,base] of posts){
    const y=base??ground(x,z),p=vector(x,y+.98,z);
    const P=h=>vector(x,y+h,z);
    tube(P(-.28),P(1.09),.057,metal,9,.044);
    tube(P(1.065),P(1.115),.067,0x443831,9,.053);
    tube(P(1.115),P(1.16),.053,metal,9,.008);
    box(x,y-.04,z,.29,.26,.29,0x877e71);
    if(prev){
     const length=p.distanceTo(prev);
     const sag=(u,q=0)=>{
      const s=prev.clone().lerp(p,u);
      s.y-=.4*q+(wood?0:4*u*(1-u)*length*(.066+q*.013));return s;
     };
     for(let q=0;q<2;q++)for(let j=0;j<7;j++)tube(sag(j/7,q),sag((j+1)/7,q),.021,metal,5);
     if(wood){
      for(const h of [0,.713])tube(sag(0,h/.4),sag(1,h/.4),.065,metal,7);
      for(let j=1;j<10;j++)tube(sag(j/10),sag(j/10,1.796),.025,metal,6);
     }
     const along=p.clone().sub(prev);along.y=0;
     if(along.lengthSq()<.000001)along.x=1;
     along.normalize();
     const wind=.087+.081*sin((p.x+prev.x)*.42+(p.z+prev.z)*.123);
     const upper=id==='blade'?clamp((12-z)/36):0;
     const cluster=id==='blade'?(3.42+10.6*upper*upper)*(1+.32*sin(z*1.27+p.x*.52)):15.524;
     const n=Math.floor(density*(.816+.381*rnd())*length*cluster);
     for(let j=0;j<n;j++){
      const u=.04+.92*rnd(),q=rnd()>.94?1:0,joint=Math.floor(u*7);
      const anchor=sag(joint/7,q).lerp(sag((joint+1)/7,q),u*7-joint);
      if(rnd()<.176){
       const hue=[0xbd9054,0x896744,0xc0945a,0x96744b][Math.floor(4*rnd())];
       const angle=(rnd()-.5)*.53;
       const brass=new T.Color(hue).multiplyScalar(.72+.58*rnd());
       brassLock(anchor,along,wood&&!q?.065:.021,angle,brass,(p,c)=>point(p,c),indices);
      }else{
       const dyes=[0x951819,0xc02519,0xce2e20,0xb1181c,0x951419,0xd53024,0xb21d19,0x761318];
       const dye=id==='blade'&&rnd()<.036?(rnd()<.72?0xe3a121:0xdb531d):dyes[Math.floor(8*rnd())];
       ties.push({a:anchor,axis:along,dye,phase:rnd()*6.28,
        width:(.022+rnd()*.021)*(1+.39*upper),length:.19+.559*rnd()**1.215,
        wind:wind*(.44+.82*rnd()),bleach:.006+.174*rnd()**2});
      }
     }
    }
    prev=p;
   }
  }
  for(const [posts,density,style] of lines)barrier(posts,density,style);
  if(indices.length)geometry('铁索 · 同心锁',metalMat);
  for(const item of ties)wrapSilk(item);
  if(indices.length)geometry('祈愿绸 · 风折',new T.MeshStandardMaterial({
   vertexColors:true,side:T.DoubleSide,roughness:.904,metalness:0}));
  return group;
 }
 window.makeHuashanCrest=makeCrest;
 window.huashanBrassLock=brassLock;
 window.weatheredGranite=weatheredGranite;
})();
