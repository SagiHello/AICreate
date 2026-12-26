// Low ground cover around granite ledges. Rendered as actual curved blades,
// small woody shoots and loose chips in both the offline page and the GLB.
(function(){
 'use strict';
 function groundCover(T,id,origin,height,avoid,ridge,stoneTex,ground){
  let seed=1733;
  for(const s of id)seed=Math.imul(seed,257)+s.charCodeAt(0);
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const {sin,cos,PI}=Math,tau=2*PI;
  const vec=(x,y,z)=>new T.Vector3(x,y,z),up=vec(0,1,0);
  const leaves=[],chips=[],group=new T.Group();
  group.position.copy(origin);group.name='岩缝草木与碎石 · '+id;
  function geometry(records,name){
   if(!records.length)return;
   const verts=[],colors=[],indices=[];
   let start=0;
   for(const [pts,tint,shades,pattern] of records){
    for(const [j,p] of pts.entries()){
     verts.push(p.x,p.y,p.z);
     const k=shades[j];
     colors.push(Math.min(1,tint.r*k),Math.min(1,tint.g*k),Math.min(1,tint.b*k));
    }
    for(const q of pattern)indices.push(start+q);
    start+=pts.length;
   }
   const g=new T.BufferGeometry();
   for(const [key,data] of [['position',verts],['color',colors]])g.setAttribute(key,new T.Float32BufferAttribute(data,3));
   g.setIndex(indices);g.computeVertexNormals();
   if(records===chips){
    const uv=[];
    for(let i=0;i<verts.length;i+=3)uv.push((verts[i]+.37*verts[i+1])*.63,(verts[i+2]+.57*verts[i+1])*.63);
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
   }
   const mat=(records===chips&&stoneTex)?
    new T.MeshStandardMaterial({map:stoneTex,bumpMap:stoneTex,bumpScale:.044,roughness:.92,vertexColors:true,side:T.DoubleSide}):
    new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
   const obj=new T.Mesh(g,mat);
   obj.name=name;obj.castShadow=obj.receiveShadow=true;group.add(obj);
  }
  const sprig=[0,1,2,1,3,2,2,3,4],shoot=[0,1,2,1,3,2],flake=[0,1,2,1,3,2];
  const line=(p,dir,r)=>p.clone().addScaledVector(dir,r);
  const originAt=(x,z)=>vec(x,height(x+origin.x,z+origin.z)-origin.y,z);
  const horizontal=a=>vec(cos(a),0,sin(a));
  // Scatter offsets can put individual plants or stones back on the steps.
  // Include the shoulder outside the walking strip and each object's reach.
  // Still consume its random samples to preserve the surrounding landscape.
  const clear=(p,r)=>!ground||!ground(p.x+origin.x,p.z+origin.z,.34+r);
  // Fan-shaped sedges. The lower blade is in shade, the tip turns straw
  // coloured on exposed sites. The stems share a consistent downslope wind.
  function grass(p,h,dry){
   const keep=clear(p,1.25*h+.097);
   const palette=dry?[0x8e8341,0xa99963,0x959653,0xb5a569]:[0x738037,0x5d712c,0x7d8f41,0x898c45,0x4e612b];
   const num=9+Math.floor(8*rnd()),phase=tau*rnd();
   for(let i=0;i<num;i++){
    const a=phase+i*2.4+rnd()*.4,f=horizontal(a),r=horizontal(a+PI/2);
    const k=h*(.55+rnd()*.7),flex=.15+rnd()*.85;
    const foot=line(p,f,rnd()*.062),w=k*(.026+.036*rnd());
    foot.y-=.036;
    const mid=line(foot,f,k*flex*.35).addScaledVector(up,k*.64);
    const tip=line(foot,f,k*flex+.035).addScaledVector(up,k*(1.14-.52*flex));
    const col=new T.Color(palette[Math.floor(rnd()*palette.length)]).multiplyScalar(.77+rnd()*.52);
    if(keep)leaves.push([[line(foot,r,-w*.46),line(foot,r,w*.46),line(mid,r,-w),line(mid,r,w),tip],
     col,[.215,.31,.89,1,1.36],sprig]);
   }
  }
  function bush(p,h){
   const keep=clear(p,1.12*h);
   const bark=new T.Color(0x5e4d32);
   const hue=[0x495927,0x687939,0x627230,0x597441,0x586428][Math.floor(rnd()*5)];
   for(let j=0;j<8;j++){
    const a=j*2.4+rnd()*.74,d=horizontal(a),r=horizontal(a+PI/2);
    const foot=line(p,up,-.045),k=h*(.46+.61*rnd()),w=.018*k;
    const last=line(foot,d,h*(.18+rnd()*.56)).addScaledVector(up,k);
    if(keep)leaves.push([[line(foot,r,-w),line(foot,r,w),line(last,r,-w*.36),line(last,r,w*.36)],bark,[.4,.48,.9,1],shoot]);
    for(let i=0;i<8;i++){
     const t=.32+i*.091,dir=a+(i%2?1:-1)*(.48+rnd()*1.34);
     const f=horizontal(dir),ax=horizontal(dir+PI*.5);
     const base=foot.clone().lerp(last,t),v=h*(.16+.22*rnd());
     const tip=line(base,f,v).addScaledVector(up,v*(.32+rnd()*.59));
     const mid=base.clone().lerp(tip,.55).addScaledVector(up,v*.08);
     const width=v*(.21+rnd()*.25),col=new T.Color(hue).multiplyScalar((.54+.7*rnd())*(.63+t*.61));
     if(keep)leaves.push([[base,line(mid,ax,-width),line(mid,ax,width),tip],col,[.5,1.18,.85,1.27],flake]);
    }
   }
  }
  function pebble(p,r){
   const angle=rnd()*tau,f=horizontal(angle),v=horizontal(angle+PI*.5),sy=.29+.5*rnd(),sz=.43+rnd()*.54;
   const tint=new T.Color([0xa3a194,0xb5af9c,0xaba79e,0xbcbab1,0x99978c][Math.floor(rnd()*5)]);
   const pts=[],shade=[],tri=[];
   for(let level=0;level<2;level++)for(let k=0;k<6;k++){
    const a=tau*k/6,rad=r*(level?.53+.32*rnd():.79+rnd()*.29);
    const q=line(p,f,cos(a)*rad+level*.144*r).addScaledVector(v,sin(a)*rad*sz);
    q.y+=r*(level?sy*(.32+rnd()*.64):-.46);
    pts.push(q);shade.push(level?.72+rnd()*.38:.29);
    const j=(k+1)%6;
    if(level)tri.push(k,k+6,j,j,k+6,j+6,12,j+6,k+6);
   }
   pts.push(line(p,up,r*sy));shade.push(1.09);
   if(clear(p,1.08*r))chips.push([pts,tint,shade,tri]);
  }
  const gate=id==='jinsuo',wide=id==='west',stone=id==='south'||id==='east';
  const rot={north:2.9,middle:.3,east:1.55,west:-.6,south:.79,jinsuo:3}[id]||0;
  const C=cos(rot),S=sin(rot);
  const inner=gate?4.7:wide?8:stone?5.9:6.16;
  function scatter(x,z,k,onStairs=false){
   const u=x*C-z*S,v=z*C+x*S;
   if(id==='south'&&u>-3.64&&u<3.81&&v<-4.33&&v>-13.15)return;
   const pathWidth=gate?2.16:wide?2.49:1.47;
   const path=v>0&&Math.abs(u)<pathWidth;
   const dist=Math.hypot(u,v);
   if(!onStairs&&(path||dist<inner-.12||avoid(x+origin.x,z+origin.z)))return;
   const p=originAt(x,z);
   if(Math.abs(height(origin.x+x+.3,origin.z+z+.3)-origin.y-p.y)>.75)return;
   const dry=rnd()<.24,shrub=rnd()<.37;
   const size=k*(.161+rnd()*.21);
   if(shrub)bush(p,size*(1.11+rnd()*.92));
   for(let i=0;i<6;i++){
    const a=tau*rnd(),radius=k*(.075+rnd()*.58);
    const q=originAt(x+radius*cos(a),z+radius*sin(a));
    const lateral=Math.abs(q.x*C-q.z*S);
    if(!onStairs&&q.z*C+q.x*S>0&&lateral<pathWidth-.1)continue;
    if(i===2||i===5)pebble(q,k*(.045+rnd()**2*.225));
    else grass(q,size*(.58+rnd()*.54),dry);
   }
  }
  if(id==='ridge'){
   // The nearest plant roots stay outside the stone shoulders. The ridge
   // centreline and 1.2 m collision strip are independent of decoration.
   for(let j=0;j<124;j++){
    const s=ridge.sample(3+rnd()*(ridge.steps-8)),x=s.position[0]-origin.x,z=s.position[2]-origin.z;
    const d=(j%2?1:-1)*(1.77+rnd()*1.57);
    scatter(x+d*s.right[0],z+d*s.right[2],.80+rnd()*.22,true);
   }
   // Build soil pockets and roots in the actual grade at the foot of each
   // planted ledge pine. No flat frustum-facing patch, even on near-vertical
   // rock. Keep the reach under 1.6 m from the trunk and off the stairs.
   const library=typeof module==='object'?require('./pines.js'):MountainPines;
   for(const tree of library.ridgePines(ridge,height,avoid)){
    const x=tree.x-origin.x,z=tree.z-origin.z;
    const base=originAt(x,z);
    const dx=(originAt(x+.374,z).y-originAt(x-.374,z).y)/.748;
    const dz=(originAt(x,z+.374).y-originAt(x,z-.374).y)/.748;
    const downhill=Math.atan2(-dz,-dx),grade=Math.hypot(dx,dz);
    const scale=Math.min(1.14,.51+tree.width*.069);
    const across=horizontal(downhill+PI*.5),fall=horizontal(downhill);
    const anchor=(u,v)=>{
      const off=line(line(base,across,u*scale),fall,v*scale/Math.max(1,.69*grade));
      return originAt(off.x,off.z);
    };
    const pointAt=(u,v,h)=>{
     const p=anchor(u,v);
     return p.addScaledVector(fall,h*.75).addScaledVector(up,h*.76);
    };
    const verts=[pointAt(0,0,.175)],tint=[.384],faces=[];
    const n=15;
    for(let level=1;level<=3;level++)for(let j=0;j<n;j++){
     const a=tau*j/n,r=(.72+rnd()*.441)*level/3;
     const q=pointAt(cos(a)*r*1.13,sin(a)*r*.363,level===3?-.128:(.233+.198*rnd())*(1-.255*level));
     const b=verts.length,c=(level-1)*n+1+(j+1)%n;
     if(level===1)faces.push(0,b,c);
     else faces.push(b-n,b,c,c,c-n,b-n);
     verts.push(q);tint.push((.41+.52*rnd())*(.44+.49*level));
    }
    chips.push([verts,new T.Color(0x9b907a),tint,faces]);
    for(let j=0;j<6;j++){
     const a=1.042*j+rnd()*.54,l=.58+.552*rnd();
     const p=pointAt(cos(a)*l*.81,sin(a)*l*.54,.045);
     if(avoid(p.x+origin.x,p.z+origin.z))continue;
     if(j%2===1)pebble(p,Math.min(.48,.122+rnd()*.32)*scale);
     else if(rnd()<.42)bush(p,(.33+.383*rnd())*scale);
     else grass(p,(.18+.264*rnd())*scale,rnd()<.263);
    }
    for(let k=0;k<5;k++){
     const a=(k+rnd()*.56)*tau/5,dir=horizontal(downhill+PI*.5-a);
     const right=vec(-dir.z,0,dir.x);
     const points=[],shades=[],tri=[];
     for(let j=0;j<=6;j++){
      const t=j/6,f=(.591+.242*tree.tint)*t,u=f*cos(a)+.067*sin(t*5)*sin(a);
      const p=pointAt(u,f*sin(a)*.633,.212*(1-t*t)+.13*(1-t)-.068*t+.034*sin(9*t));
      for(let b=0;b<5;b++){
       const theta=b*tau/5,r=(.015+.089*(1-t))*scale,idx=j*5+b,next=j*5+(b+1)%5;
       points.push(line(line(p,right,r*sin(theta)),up,r*cos(theta)));
       shades.push(.53+.219*rnd()+.23*cos(theta));
       if(j)tri.push(idx-5,idx,next,next,next-5,idx-5);
      }
     }
     leaves.push([points,new T.Color(0x634937),shades,tri]);
    }
   }
  }else{
   for(let j=0;j<58;j++){
    const a=tau*rnd(),d=inner+.24+rnd()**1.41*7.7;
    const k=(.62+.72*rnd())*(gate?1.32:1);
    scatter(sin(a)*d,cos(a)*d,k);
   }
   // A scattering of gravel, concentrated at the ends of the rock shelves.
   for(let i=0;i<94;i++){
    const a=tau*rnd(),d=inner-.48+rnd()*5.13;
    const x=sin(a)*d,z=cos(a)*d;
    if(id==='south'&&C*z+S*x<-4.36&&Math.abs(x*C-z*S)<3.73)continue;
    if((C*z+S*x>0&&Math.abs(x*C-z*S)<(wide?2.42:gate?2.22:1.57))||avoid(x+origin.x,z+origin.z))continue;
    const k=.032+rnd()**2*.126;
    pebble(originAt(x,z),k);
    if(k>.11)pebble(originAt(x+.17,z+.089),k*.49);
   }
   if(gate)for(const d of [-1,1])for(let i=0;i<38;i++){
    const x=d*(3.25+rnd()*4.9),z=2.7+rnd()*9;
    const px=x*C+z*S,pz=z*C-x*S;
    if(avoid(px+origin.x,pz+origin.z))continue;
    pebble(originAt(px,pz),.18+rnd()**2*1.12);
   }
  }
  geometry(chips,'花岗岩碎块');
  geometry(leaves,'岩缝草木');
  return group;
 }
 if(typeof module!=='undefined'&&module.exports)module.exports=groundCover;
 else window.huashanGroundCover=groundCover;
})();
