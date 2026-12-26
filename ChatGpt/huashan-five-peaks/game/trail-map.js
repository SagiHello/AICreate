// Shaded relief and wayfinding are drawn directly from the live height grid.
window.HuaTrailMap=function(road,h,field,select){
 'use strict';
 const pi=Math.PI,tau=pi*2,turn=HuaHiker.turn,labels=['北','东北','东','东南','南','西南','西','西北'];
 const compass=document.querySelector('#compass'),mini=document.querySelector('#mini'),big=document.querySelector('#bigmap');
 const gold='#ffda8a',ink='#082627',cache=new Map();
 function line(ctx,points,color,width){
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();
  points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();
 }
 function dot(g,x,y,r,c){
  g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,tau);g.fill();
 }
 function type(g,x,y,s,size,c='#fff8e4'){
  g.font='500 '+size+'px "PingFang SC",sans-serif';g.textAlign='center';
  g.lineWidth=4;g.strokeStyle='#0c2024cc';g.strokeText(s,x,y);g.fillStyle=c;g.fillText(s,x,y);
 }
 function heading(a){
  const g=compass.getContext('2d'),W=compass.width,L=W/2;
  g.clearRect(0,0,W,118);
  const course=pi-h.yaw;
  for(let k=0;k<72;k++){
   const d=turn(k*pi/36-course),x=L+305*d;
   if(Math.abs(x-L)>L)continue;
   g.globalAlpha=Math.min(1,(L-Math.abs(x-L))/95);
   if(k%9===0)type(g,x,50,labels[k/9],23,k===0?gold:'#fff9ed');
   line(g,[[x,65],[x,65+(k%9? k%3?9:16:22)]],'#fff6dcdf',2);
  }
  g.globalAlpha=1;
  const bearing=Math.atan2(a.x-h.pos.x,a.z-h.pos.z);
  const v=turn(h.yaw-bearing),x=L+Math.max(-L+20,Math.min(L-20,305*v));
  line(g,[[L-7,86],[L,94],[L+7,86]],gold,4);
  g.fillStyle=gold;g.beginPath();
  if(Math.abs(v)>1.17){const s=Math.sign(v);g.moveTo(x+s*10,60);g.lineTo(x-s*6,47);g.lineTo(x-s*6,73)}
  else{g.moveTo(x,51);g.lineTo(x+10,65);g.lineTo(x,79);g.lineTo(x-10,65)}
  g.closePath();g.fill();
 }
 function shade(w,h,x,z,s,tag){
  const id=tag+':'+w+':'+h;
  if(cache.has(id))return cache.get(id);
  const c=document.createElement('canvas');c.width=Math.floor(w*.55);c.height=Math.floor(h*.55);
  const g=c.getContext('2d'),map=g.createImageData(c.width,c.height),stride=w/c.width/s;
  for(let j=0,k=0;j<c.height;j++)for(let i=0;i<c.width;i++){
   const a=x+(i-c.width*.5)*stride,b=z+(j-c.height*.5)*stride;
   const height=field.height(a,b),hill=(height-field.height(a-stride,b-stride))/stride;
   const contour=height%50<Math.min(5,stride*.65);
   const l=Math.min(1,Math.max(0,(height-420)/1690))*.34+Math.min(.36,Math.max(-.24,hill*.25))+(contour?.13:0);
   map.data[k++]=13+62*l;map.data[k++]=45+71*l;map.data[k++]=48+55*l;map.data[k++]=255;
  }
  g.putImageData(map,0,0);
  if(cache.size>=4)cache.delete(cache.keys().next().value);
  cache.set(id,c);return c;
 }
 // Lay labels out on either side of the route. Keep the true dot and its
 // offset label as separate hit targets, especially in the narrow summit loop.
 const overview=['yuquan','gate','wuli','shaluo','maonv','qingke','north','canglong','jinsuo','west','middle','east','south'];
 const upper=['canglong','ctop','wuyun','jinsuo','fork','middle','east','south','west','southPass','chess','eastGate','tower','blade'];
 const left=new Set(['start','yuquan','wuli','maonv','qingke','huixin','qianchi','baichi','wuyun','tower','west','blade','south']);
 let pins=[],hover='',currentZoom=0,choice='';
 function markers(g,screen,w,H,zoom,target){
  const compact=H<650,size=compact?22:25,halfWidth=size*2+12;
  const tags=zoom?upper:overview;
  pins=[];
  for(const id of new Set([...tags,target])){
   const node=road.nodes[id],[x,y]=screen(node);
   if(x<0||y<0||x>w||y>H)continue;
   const peak=HuaTrail.peaks.includes(id),visited=h.marks.has(id);
   const side=left.has(id)?-1:1;
   const width=size*node.name.length+(peak?34:0)+22;
   pins.push({id,x,y,side,peak,visited,width,hot:id===target||id===hover});
  }
  for(const side of [-1,1]){
   const group=pins.filter(p=>p.side===side).sort((a,b)=>a.y-b.y);
   const offset=Math.max(halfWidth+33,...pins.map(p=>side*(p.x-w/2)+33));
   const gap=Math.min(compact?44:54,(H-50)/Math.max(1,group.length-1));
   let prev=25-gap;
   // The second pass shifts a crowded column back into the map from below.
   for(const p of group){
    p.ty=prev=Math.max(p.y,prev+gap);
    p.tx=w/2+side*Math.min(w/2-p.width-9,offset);
   }
   let next=H-25+gap;
   for(const p of group.reverse()){
    p.ty=next=Math.min(p.ty,next-gap);
    line(g,[[p.x,p.y],[p.tx,p.ty]],p.hot?gold:'#d6e5d18a',p.hot?3:1.8);
   }
  }
  for(const p of pins){
   const {id,x,y,side,peak,visited,hot,width,tx,ty}=p;
   const color=hot||peak?gold:visited?'#a4e9ce':'#f6f4e3';
   if(hot)dot(g,x,y,19,'#ffda8a55');
   dot(g,x,y,hot?12:8,ink);dot(g,x,y,hot?8:5,peak&&visited?'#ed7954':color);
   const cx=tx+side*width/2;
   if(hot||peak){
    g.fillStyle=peak&&visited?'#862f24':hot?'#102c2f':'#112c2fcd';
    g.strokeStyle=hot?gold:'#ffdb9788';g.lineWidth=hot?2.6:1.5;
    g.beginPath();g.roundRect(cx-width/2,ty-19,width,38,8);g.fill();g.stroke();
   }
   if(peak){
    const a=cx-width/2+23;
    line(g,visited?[[a-9,ty],[a-2,ty+7],[a+10,ty-7]]:[[a-11,ty+8],[a,ty-10],[a+11,ty+8],[a-11,ty+8]],gold,3);
   }
   type(g,cx+(peak?16:0),ty+size*.33,road.nodes[id].name,size,color);
  }
 }
 function hit(e){
  const rect=big.getBoundingClientRect();
  const x=(e.clientX-rect.left)*big.width/rect.width,y=(e.clientY-rect.top)*big.height/rect.height;
  let id='',nearest=25;
  for(const p of pins){
   if(Math.abs(x-p.tx-p.side*p.width/2)<=p.width/2&&Math.abs(y-p.ty)<=21)return p.id;
   const d=Math.hypot(x-p.x,y-p.y);
   if(d<nearest){nearest=d;id=p.id}
  }
  return id;
 }
 function highlight(id){
  if(hover===id)return;
  hover=id;big.style.cursor=id?'pointer':'';
  plot(big,currentZoom,choice);
 }
 big.onpointermove=e=>highlight(hit(e));
 big.onpointerleave=()=>highlight('');
 big.onclick=e=>{const id=hit(e);if(id)select(id)};
 function plot(canvas,zoom,target){
  const g=canvas.getContext('2d'),small=canvas===mini,p=h.pos;
  if(!small){canvas.width=canvas.clientWidth*2;canvas.height=canvas.clientHeight*2}
  const w=canvas.width,H=canvas.height;
  if(w<1||H<1)return;
  const x=small?p.x:zoom?0:-130,z=small?p.z:zoom? -129:-2250;
  const s=small?2.1:Math.min(Math.max(50,w-320)/(zoom?660:930),H/(zoom?1370:6120));
  const screen=q=>[w/2+(q.x-x)*s,H/2+(q.z-z)*s];
  g.clearRect(0,0,w,H);g.save();g.lineCap='round';g.lineJoin='round';
  if(small){
   g.beginPath();g.arc(182,182,180,0,tau);g.clip();
   g.fillStyle='#102e30cc';g.fillRect(0,0,w,H);
   for(let i=1;i<=3;i++)line(g,Array.from({length:65},(_,j)=>[182+52*i*Math.cos(j*pi/32),182+52*i*Math.sin(j*pi/32)]),'#ecf8ce38',1);
   for(let i=0;i<36;i++){
    const q=i*pi/18,l=i%9?170:158;
    line(g,[[182+177*Math.sin(q),182+177*Math.cos(q)],[182+l*Math.sin(q),182+l*Math.cos(q)]],'#eee1bda1',2);
   }
  }else g.drawImage(shade(w,H,x,z,s,zoom),0,0,w,H);
  const guide=road.navigate(p,target);
  for(const e of road.edges){
   if(small&&!e.points.some((v,i)=>!(i%45)&&Math.abs(v.x-x)<141&&Math.abs(v.z-z)<141))continue;
   const poly=e.points.filter((v,i)=>i%4===0||i===e.points.length-1).map(screen);
   line(g,poly,'#0513189e',small?13:7);
   line(g,poly,'#c3d8ccbd',small?7:3);
  }
  for(const {e,start,end}of guide.route){
   const path=[e.at(start)];
   const d=end>start?1:-1;
   for(let j=start+d*1.5;(end-j)*d>0;j+=d*1.5)path.push(e.at(j));
   path.push(e.at(end));line(g,path.map(screen),gold,small?7:4);
  }
  if(!small)markers(g,screen,w,H,zoom,target);
  else for(const id of new Set([...overview,target])){
   const [i,j]=screen(road.nodes[id]);
   if(i<0||j<0||i>w||j>H)continue;
   const a=id===target?gold:h.marks.has(id)?'#92e0ca':'#f2ebd8';
   dot(g,i,j,id===target?12:7,ink);dot(g,i,j,id===target?8:4,a);
  }
  const [u,v]=screen(p);
  g.save();g.translate(u,v);g.rotate(-h.yaw+pi);
  dot(g,0,0,small?22:17,'#132628');
  g.fillStyle='#fcf5df';g.beginPath();g.moveTo(0,-20);g.lineTo(14,14);g.lineTo(0,8);g.lineTo(-14,14);g.fill();
  g.restore();
  if(small)type(g,182,40,'N',25,gold);
  else{type(g,41,51,'北',21,gold);line(g,[[41,66],[41,102]],gold,2);line(g,[[34,78],[41,66],[48,78]],gold,2)}
  g.restore();
 }
 function large(zoom,target){
  currentZoom=zoom;choice=target;hover='';big.style.cursor='';
  plot(big,zoom,target);
 }
 return {heading,mini:()=>plot(mini,0,h.goal),large};
};
