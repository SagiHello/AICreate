// Bake eight projections of procedural trees. Run once before packaging.
const {createCanvas}=require('@napi-rs/canvas');
const sharp=require('sharp');
const {rng,specimen}=require('../pines.js');
const N=616,atlas=createCanvas(N*4,N*2),sprig=createCanvas(768,768);
const ctx=atlas.getContext('2d'),rand=rng(6953);
const gray=l=>'rgb('+Array(3).fill(Math.min(255,Math.round(l))).join(',')+')';
function stroke(ctx,x,y,u,v,w,color){
 ctx.strokeStyle=color;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();
}
// These eight distant crowns share stems with the three-dimensional pines.
// View a few from slightly above, so a sloping bough does not become a flat
// line. A different prevailing wind moves each top away from its root.
function crownTile(i){
 const data=specimen(i),r=rng(78233+i*712311),{cos,sin}=Math;
 const bush=i===2||i===4||i===6;
 const a=[.21,-.61,1.97,2.5,-1.47,1.34,.7,-2.68][i];
 const lift=bush?.395+.26*r():.256+.22*r();
 const wind=(i%2?1:-1)*(.032+.08*r());
 const xy=([x,y,z])=>{
  const depth=x*sin(a)+z*cos(a);
  let h=y-lift*depth+.013*sin(x*11.3+i);
  // Turn the low boughs up before they hit the ground plane. The resulting
  // lower contour follows the forks instead of the boundary of the tile.
  if(y>0){
   const floor=(bush?.117:.072)+.19*Math.hypot(x,z)+.036*sin(18*x+i+7*z);
   h=.5*(h+floor+Math.sqrt((h-floor)**2+.009));
  }
  return [x*cos(a)-z*sin(a)+wind*y*y,h,depth];
 };
 let wide=.35,tall=1;
 const items=[];
 for(const [a,b,lo,hi] of data.wood){
  const p=xy(a),q=xy(b);
  items.push({p,q,lo,hi,z:(p[2]+q[2])*.5});
 }
 for(const t of data.tips){
  const p=xy(t.p),b=xy(t.begin);
  const tilt=Math.atan2(p[1]-b[1],p[0]-b[0]);
  const direction=tilt+Math.PI*(p[0]<b[0]?-1:0);
  const u=1.42*sin(t.a*4+i)+1.74*t.p[1]+2.07*p[0];
  const shade=.83+.25*sin(3.36*u)+.25*p[2]+.221*r();
  const scale=t.r*(bush?1.264:1.11)*(.87+.247*cos(2.46*u)+r()*.27);
  if(r()<(bush?.14:.04)+(bush?.192:.11)*(.5+.5*sin(2.65*u)))continue;
  wide=Math.max(wide,Math.abs(p[0])+scale*1.49);
  tall=Math.max(tall,p[1]+scale*1.26);
  items.push({p,u,angle:.35*sin(1.5*direction)+.23*sin(2.66*u),size:scale,
    tone:Math.min(241,202*t.shade*shade),z:p[2]+scale*.37});
 }
 const sx=N*Math.min(1.16,.456/wide),sy=N*.884/tall;
 ctx.save();ctx.translate(N*((i%4)+.5),N*(Math.floor(i/4)+.943));
 ctx.scale(1,-1);ctx.beginPath();ctx.rect(-N*.493,-N*.035,N*.986,N*.963);ctx.clip();
 ctx.lineCap='round';
 items.sort((a,b)=>a.z-b.z);
 for(const e of items){
  const x=e.p[0]*sx,y=e.p[1]*sy;
  if(e.q){
   const u=e.q[0]*sx,v=e.q[1]*sy;
   stroke(ctx,x,y,u,v,Math.max(1,(e.lo+e.hi)*N*.79),gray(47+rand()*29));
   if(e.lo>.005)stroke(ctx,x+e.lo*N*.446,y,u+e.hi*N*.374,v,e.lo*N*.443,gray(111));
   continue;
  }
  const span=e.size*Math.min(sx,sy*1.2),angle=e.angle;
  const boxes=[];
  for(let j=0;j<(bush?11:9);j++){
   const a=j*2.3999+r()*.7,l=Math.sqrt(r())*span;
   const dx=cos(a)*l,dy=sin(a)*l*(bush?.704:.464);
   const px=x+dx*cos(angle)-dy*sin(angle),py=y+dx*sin(angle)+dy*cos(angle);
   const light=e.tone*(.765+.39*r()+.45*dy/span);
   const radius=span*(.135+.261*r());
   boxes.push([px,py,light,radius,a]);
   stroke(ctx,x,y,px,py,Math.max(.93,span*.055),gray(light*.48));
  }
  boxes.sort((a,b)=>a[1]-b[1]);
  for(const [u,v,l,radius,a] of boxes){
   // Small coherent fans remain visible after mip filtering. Sprays at the
   // bottom of each limb turn down, thinning out the scalloped silhouette.
   ctx.fillStyle=gray(l*.75);
   ctx.beginPath();ctx.ellipse(u,v,radius*.74,radius*(bush?.61:.391),angle,0,Math.PI*2);ctx.fill();
   const d=angle+.32+.71*sin(a)+.26*r();
   for(let band=0;band<3;band++){
    ctx.lineWidth=1.9-.22*band;
    ctx.strokeStyle=gray(l*(.58+.224*band+.25*r()));
    ctx.beginPath();
    for(let s=0;s<(bush?13:11);s++){
     const dir=d+(r()-.5)*2.64+(s%2?0:Math.PI-.624);
     const h=radius*(.46+1.126*r()),oy=radius*(.146*band-.15);
     const xx=u+radius*(r()-.5)*.66,yy=v+oy+radius*(r()-.5)*.56;
     ctx.moveTo(xx,yy);ctx.lineTo(xx+h*cos(dir),yy+h*sin(dir)*(bush?.94:.728));
    }
    ctx.stroke();
   }
  }
 }
 ctx.restore();
}
for(let i=0;i<8;i++)crownTile(i);
// Four crowns of unequal length. Needles radiate from individual buds along
// the sunward side of a crooked twig, leaving small gaps at the branch tips.
const ar=sprig.getContext('2d');
ar.lineCap='round';
function pineSpray(id){
 const {sin,cos,pow}=Math;
 const random=rng(257918+id*1298),sway=random()-.5;
 const stem=u=>[sway*57*u*u+8*sin(u*5+id)*u,321*u];
 ar.save();ar.translate(192+384*(id%2),372+384*Math.floor(id/2));ar.scale(.935,-.937);
 ar.beginPath();ar.rect(-198,-6,396,395);ar.clip();
 const buds=[];
 for(let i=0;i<20;i++){
  const u=i/20;
  stroke(ar,...stem(u),...stem(u+.05),5.5-3.85*u,gray(71+38*u));
 }
 const n=[12,15,13,16][id];
 for(let i=0;i<n;i++){
  const side=i%2?-1:1, u=.062+i/n*.83;
  const [a,b]=stem(u);
  const reach=side*(.66+.48*random())*142*pow(1-u,.496);
  const lift=32+random()*54+23*u;
  const at=t=>[a+reach*t*(1+.11*sin(t*3.1)),b+lift*t*(1-.38*sin(t*3.1))];
  const hue=109+67*random()+37*u;
  for(let j=0;j<9;j++){
   const k=j/9;
   stroke(ar,...at(k),...at(k+1/9),2.88-1.6*k,gray(hue*.512));
   const [x,y]=at(k+.079);
   const angle=side*(j%2?.1+random()*.59:1.04+random()*.73);
   const span=9+random()*25+6*k;
   const px=x+sin(angle)*span,py=y+cos(angle)*span;
   stroke(ar,x,y,px,py,1.52,gray(hue*.71));
   buds.push([px,py,angle,hue*(.83+random()*.32),k]);
   if(j%2)buds.push([x,y,.411*side,hue*.73,k]);
  }
 }
 for(let j=0;j<16;j++)buds.push([...stem(.69+random()*.32),1.121*(random()-.5),164+random()*62,.68]);
 for(const [x,y,heading,brightness,k] of buds){
  const radius=(.81+random()*.35)*(23+random()*13);
  for(let j=0;j<40;j++){
   const angle=heading+(random()-.5)*(j<27?2.38:3.58);
   const span=radius*(.37+random()*.68);
   const q=random()*10-7,dx=x+q*sin(heading),dy=y+q*cos(heading);
   const endX=dx+span*sin(angle),endY=dy+span*cos(angle);
   if(Math.abs(endX)>194||endY>380)continue;
   const l=brightness*(.46+.64*random()+.21*k+.099*cos(angle));
   stroke(ar,dx,dy,endX,endY,1.13+random()*1.08,gray(l));
  }
 }
 ar.restore();
}
for(let i=0;i<4;i++)pineSpray(i);
// Mid-distance crowns use horizontal sprays on small, fully 3D skeletons.
// Each tile represents one branch, with a bare base, split tips, gaps and
// illuminated young shoots. UV bottom centre is the start of the branch.
const limbChart=createCanvas(1024,1024);
function plume(id){
 const ctx=limbChart.getContext('2d'),r=rng(95311+id*961);
 const {cos,sin}=Math;
 ctx.save();ctx.translate((id%2)*512+256,Math.floor(id/2)*512+502);
 ctx.scale(.728,-.761);ctx.beginPath();ctx.rect(-342,0,684,642);ctx.clip();
 // Needle tufts gather at the outer shoots. Preserve openings between forks
 // so overlapping boughs cast broken shadows instead of stacked green discs.
 const skew=[-53,42,-33,68][id],phase=6.28*r();
 const stem=u=>[skew*u+sin(u*8+phase)*19*u,433*u];
 for(let j=0;j<26;j++)stroke(ctx,...stem(j/26),...stem((j+1)/26),11.1-j*.331,gray(56));
 const groups=[];
 const shoot=(a,b,reach,pale)=>{
  for(let j=0;j<6;j++){
   const t=.32+.65*(j+.87*r())/6,angle=2.4*j+.9*r();
   const width=reach*(.29+.71*Math.sqrt(r()));
   const x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t;
   const dx=width*cos(angle),dy=width*(.21+.61*sin(angle));
   stroke(ctx,x,y,x+dx,y+dy,2.31,gray(73));
   groups.push([x+dx,y+dy,reach*(.471+.41*r()),pale*(.75+.35*t)*(.79+.41*r())]);
  }
 };
 // Large, separated horizontal forks, skipping a different side on each tree.
 const forks=[[.173,-193,78],[.218,152,119],[.316,-123,152],[.391,200,96],
  [.52,-203,92],[.575,151,151],[.663,-108,120],[.697,105,115],[.767,-69,125],[.843,43,98]];
 for(let i=0;i<forks.length;i++){
  if(i===id+1||i===7-id%3)continue;
  const [t,v,w]=forks[i],base=stem(t-.028+.042*r());
  const dx=v*(.782+.311*r()),dy=w*(.81+.35*r());
  const b=[base[0]+dx*.64,base[1]+dy*.588],tip=[base[0]+dx,base[1]+dy];
  stroke(ctx,...base,...b,5.72-2.39*t,gray(62));
  stroke(ctx,...b,...tip,2.921,gray(81));
  const pale=111+t*71+r()*26;
  for(let j=0;j<4;j++){
   const u=.245+.201*j+r()*.138;
   const q=[base[0]+dx*u,base[1]+dy*u];
   const end=[q[0]+(j%2===0?1:-1)*(32+r()*48)*Math.sign(dx),q[1]+23+r()*53];
   end[0]=Math.max(-216,Math.min(216,end[0]));
   stroke(ctx,...q,...end,3.5,gray(66));
   if(j!==1||r()>.54)shoot(q,end,33+20*r(),pale);
  }
  shoot(b,tip,39+19*r(),pale+13);
 }
 for(let i=0;i<4;i++){
  const tip=stem(.88+i*.034);
  shoot(tip,[tip[0]+(i%2?1:-1)*(24+r()*59),tip[1]+31+r()*49],38+18*r(),178+31*r());
 }
 groups.sort((a,b)=>(a[1]+a[3]*.318)-(b[1]+b[3]*.318));
 for(const [x,y,w,light] of groups){
  for(let j=0;j<7;j++){
   const a=2.4*j+r()*1.11,rr=Math.sqrt(r())*w;
   const dx=rr*cos(a),dy=rr*sin(a)*.73;
   const thickness=w*(.19+r()*.263),br=light*(.792+.351*r()+.394*dy/w);
   ctx.fillStyle=gray(br*.673);ctx.beginPath();
   ctx.ellipse(x+dx,y+dy,thickness*.676,thickness*.505,a,0,6.283185);ctx.fill();
   ctx.lineWidth=1.17+1.52*r();
   for(let d=0;d<3;d++){
    ctx.strokeStyle=gray(br*(.61+r()*.664));
    ctx.beginPath();
    for(let n=0;n<13;n++){
     const b=(d===0?a:1.57)+(r()-.5)*3.96,l=thickness*(.77+r()*1.593);
     ctx.moveTo(x+dx,y+dy);ctx.lineTo(x+dx+l*cos(b),y+dy+l*sin(b));
    }
    ctx.stroke();
   }
  }
 }
 ctx.restore();
}
for(let i=0;i<4;i++)plume(i);
Promise.all([
 sharp(limbChart.toBuffer('image/png')).webp({quality:92,alphaQuality:97}).toFile('assets/bough.webp'),
 sharp(atlas.toBuffer('image/png')).resize(2048,1024).webp({quality:93,alphaQuality:94}).toFile('assets/trees.webp'),
 sharp(sprig.toBuffer('image/png')).webp({quality:93,alphaQuality:96}).toFile('assets/sprig.webp')
]).then(()=>console.log('Pine textures baked'));
