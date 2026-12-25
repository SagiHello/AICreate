'use strict';
window.setupUI = function(w){
 const {path,field,mat,state,ids,nodes,routes}=w, stops=path.stops;
 const glyphs={
  mountain:'M2 19l7-13 4 7 3-5 6 11ZM6.6 10.6l2.2 1.6 2.4-1.6M13 13l1.5 2.5',
  route:'M7 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM23 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM17 6H9a2.8 2.8 0 0 0 0 5.6h6a2.8 2.8 0 0 1 0 5.6H7',
  sunrise:'M2 17h20M6 21h12M6.5 17a5.5 5.5 0 0 1 11 0M12 7V2m-3 3 3-3 3 3M5 10 3 8m16 2 2-2',
  sunset:'M2 17h20M6 21h12M6.5 17a5.5 5.5 0 0 1 11 0M12 7V2m-3 3 3 3 3-3M5 10 3 8m16 2 2-2',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4',
  chevron:'M5 9l7 7 7-7',layers:'m2 8 10-5 10 5-10 5ZM2 12l10 5 10-5M2 16l10 5 10-5',
  expand:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
  shrink:'M9 3v6H3m12-6v6h6M3 15h6v6m6 0v-6h6',
  plus:'M4 12h16M12 4v16',minus:'M4 12h16',reset:'M4 11a8 8 0 1 1 2.8 7M4 4v7h7',
  camera:'M3 6h4l2-3h6l2 3h4q1 0 1 1v12q0 1-1 1H3q-1 0-1-1V7q0-1 1-1ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9.4 9a2.7 2.7 0 1 1 4.2 2.2Q12 12 12 14m0 3h.01',
  close:'m5 5 14 14m0-14L5 19',play:'M7 4 20 12 7 20Z',pause:'M6 5h4v14H6ZM14 5h4v14h-4Z',
  locate:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM12 1v6m0 10v6M1 12h6m10 0h6'
  ,steps:'M3 19h6v-5h6V9h6V4M3 9l5-5M4 4h4v4'
  ,turn:'M7 6 2 11l5 5M3 11h12a5 5 0 0 1 0 10h-3'
 };
 const icon=id=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+glyphs[id]+'" fill="'+(['play','pause'].includes(id)?'currentColor':'none')+'"/></svg>';
 all('[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon));
 const names=Object.fromEntries(routes.nodes.map(n=>[n.id,n.name]));
 const peak=id=>routes.peaks.find(p=>p.id===id);
 const descriptions={
  north:'北望渭河平原，南接苍龙岭。',east:'朝阳台临崖而立，是华山观日之地。',
  middle:'玉女峰倚东峰而立，峰顶坐落玉女祠。',south:'华山最高峰，俯瞰秦岭群山。',west:'峰顶巨石如莲，绝壁之上坐落翠云宫。'
 };
 const buttons=ids.map((id,i)=>{
  const b=document.createElement('button');
  b.innerHTML='<span>'+(i?names[id]:'五峰全景')+'</span>';
  b.style.setProperty('--pic','url(assets/view'+i+'.jpg)');
  b.title=i?names[id]+' · '+peak(id).alias:'五峰全景';
  b.onclick=()=>w.select(i);
  $('#views').appendChild(b);return b;
 });
 const line=document.createElement('canvas'),ctx=line.getContext('2d');
 line.id='trail';line.hidden=true;$('#marks').appendChild(line);
 const pinMap={};
 for(const n of routes.nodes){
  const pin=document.createElement('div');
  pin.className='pin';pin.hidden=true;
  pin.innerHTML='<svg><path/></svg><b></b><button>'+n.name+(n.elevation?'<small>'+n.elevation.toFixed(1)+' m</small>':'')+'</button>';
  pin.querySelector('button').onclick=()=>state.route?jump(stops.findIndex(p=>p.id===n.id)):w.select(ids.indexOf(n.id));
  $('#marks').appendChild(pin);pinMap[n.id]={pin,btn:pin.querySelector('button'),lead:pin.querySelector('path')};
 }
 const seek=$('#seek'),station=$('#station'),play=$('#play');
 const project=(vec,cam,tmp=v3())=>{
  tmp.copy(vec).project(cam);tmp.x=(1+tmp.x)*innerWidth*.5;tmp.y=(1-tmp.y)*innerHeight*.5;return tmp;
 };
 const km=m=>(m/1000).toFixed(2);
 let close=false,following=false,nearest=-1,fitView=false,gateView=false,backOfGate=false;
 function layoutPins(camera){
  const mobile=innerWidth<700,overview=state.index===0&&!state.route;
  const placements=[],entries=[],top=mobile?129:96;
  const limits=innerHeight-(state.route?$('#trip').offsetHeight+52:mobile?101:130);
  const upright=state.route&&fitView&&innerWidth/innerHeight<.95;
  const desired=state.route?
   (following?[path.segments[nearest].from,path.segments[nearest].to]:
    mobile?['yuquan','wuli','north','south']:upright?['yuquan','wuli','qingke','north','south','west']:['yuquan','wuli','qingke','north','canglong','south','west']):
   overview?ids.slice(1):(close?[]:[ids[state.index]]);
  for(const [id,p] of Object.entries(pinMap)){
   p.pin.hidden=true;
   if(!state.labels||!desired.includes(id))continue;
   const v=project(nodes[id],camera);
   if(v.z>1||v.z<-1||v.x<8||v.x>innerWidth-8||v.y<top-12||v.y>limits+35)continue;
   entries.push({id,v,...p});
  }
  entries.sort((a,b)=>a.v.x-b.v.x);
  const gap=state.route?mobile?66:92:mobile?64:99;
  // Constrained left-to-right packing keeps leader lines from crossing.
  const pad=gap*.5+4, maxX=innerWidth-pad-(mobile?0:56);
  let minX=pad;
  for(let i=0;i<entries.length;i++){
   const p=entries[i],prev=entries[i-1];
   const preferred=clamp(p.v.x,pad,maxX);
   p.x=Math.max(preferred,minX);
   minX=p.x+gap;
   if(p.x>maxX){
    p.x=maxX;
    for(let j=i-1;j>=0;j--)entries[j].x=Math.min(entries[j].x,entries[j+1].x-gap);
   }
   if(prev&&prev.x<pad)break;
  }
  for(let i=entries.length-2;i>=0;i--){
   let p=entries[i],q=entries[i+1];
   if(q.x-p.x<=gap+1&&q.x>q.v.x){
    const shift=Math.min(q.x-q.v.x,(q.x-p.v.x-gap)*.46,entries[i].x-(i?entries[i-1].x+gap:pad));
    if(shift>0){p.x-=shift;q.x-=shift}
   }
  }
  for(let i=0;i<entries.length;i++){
   const p=entries[i],{v,btn,lead,pin,id}=p;
   let x=clamp(p.x??v.x,pad,maxX);
   let lift=state.route?(i%2===1?73:34):mobile?40:61;
   if(overview&&entries.length>3&&(id==='middle'||id==='south'))lift*=1.8;
   if(!overview&&!state.route)lift=mobile?60:92;
   let y=v.y-lift;
   if(upright){
    const side=['north','yuquan','south','wuli'].includes(id)?-1:1;
    x=clamp(v.x+side*Math.min(116,innerWidth*.22),pad,maxX);
    y=v.y+({north:-8,yuquan:0,south:28,west:49,wuli:10,qingke:39}[id]||0);
   }
   const h=mobile?40:54;
   if(upright)y=Math.max(y,top+h);
   else if(y<top+h&&v.y>top+h+22)y=top+h;
   else if(y<top+h&&v.y+h+45<limits)y=v.y+h+35;
   for(const e of placements)if(Math.abs(e.x-x)<gap*.95&&Math.abs(e.y-y)<h+6)y=e.y-h-8;
   if(y<top+h&&v.y>top+h+12)y=top+h;
   if(y<top-6||y>limits+12)continue;
   placements.push({x,y});
   const ax=x-v.x,ay=y-v.y;
   pin.style.transform='translate('+v.x+'px,'+v.y+'px)';
   btn.style.left=ax+'px';btn.style.top=ay+'px';
   const end=ay>0?ay-h:ay;
   if(upright)lead.setAttribute('d','M0 0 L'+(ax-Math.sign(ax)*(pad-5))+' '+(ay-(peak(id)?20:12)));
   else lead.setAttribute('d','M0 0 L'+ax+' '+(end*.65)+' V'+end);
   pin.hidden=false;
  }
 }
 function profile(){
  let d='';
  for(let i=0;i<=800;i++){
   const p=path.sample(path.length*i/800);
   d+=(i?'L':'M')+i+','+clamp(58-(p.y-390)*.0305,2,59).toFixed(1);
  }
  $('.profile svg').innerHTML='<defs><linearGradient id="heightTint" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#f8d4a0" stop-opacity=".5"/><stop offset="1" stop-color="#f8d4a0" stop-opacity=".06"/></linearGradient></defs><path d="'+d+'L800 60H0Z" fill="url(#heightTint)"/><path d="'+d+'" stroke="#f8d4a0" stroke-width="1.5" fill="none"/>';
  station.add(new Option('选择途经点','-1'));station.options[0].disabled=true;
  stops.forEach((s,i)=>station.add(new Option(names[s.id]+(i===stops.length-1?' · 终点':''),i)));
  seek.max=Math.ceil(path.length);
 }
 profile();
 function renderPath(camera){
  const dpr=Math.min(devicePixelRatio,2);
  if(line.width!==Math.round(innerWidth*dpr)||line.height!==Math.round(innerHeight*dpr)){
   line.width=Math.round(innerWidth*dpr);line.height=Math.round(innerHeight*dpr);
   ctx.setTransform(dpr,0,0,dpr,0,0);
  }
  const W=innerWidth,H=innerHeight;
  ctx.clearRect(0,0,W,H);ctx.lineJoin='round';ctx.lineCap='round';
  let prev=null,active=true;
  const todo=new Path2D(),done=new Path2D(),tmp=v3();
  const stride=w.cam[5]>3000?6:2;
  for(let i=0;i<path.points.length;i+=stride){
   const {p,distance}=path.points[i];
   const q=project(p,camera,tmp);
   if(q.z>1||q.z<-1||q.x<-80||q.x>W+80||q.y<-80||q.y>H+80){prev=null;continue}
   const part=distance<=state.track?done:todo;
   if(!prev||active!==part)part.moveTo(q.x,q.y);
   else part.lineTo(q.x,q.y);
   prev=true;active=part;
  }
  ctx.lineWidth=6;ctx.strokeStyle='#1c2531a3';ctx.stroke(todo);ctx.stroke(done);
  ctx.lineWidth=3.2;ctx.strokeStyle='#ffd992';ctx.stroke(todo);
  ctx.strokeStyle='#9ce1d7';ctx.stroke(done);
  const q=project(path.sample(state.track),camera);
  if(q.z<=1&&q.z>=-1){
   for(const [radius,color] of [[15,'#ffb35a55'],[8,'white'],[5,'#e58d23']]){
    ctx.beginPath();ctx.arc(q.x,q.y,radius,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
   }
  }
 }
 function displayStep(){
  const m=state.track,progress=w.course.sample(m+1e-6);
  nearest=progress.segmentIndex;
  const leg=path.segments[nearest],pos=path.sample(m);
  $('#leg').textContent=m>=path.length?'抵达金锁关':names[leg.from]+' → '+names[leg.to];
  $('#meter').textContent=km(m)+' / '+km(path.length)+' km  ·  '+Math.round(pos.y)+' m'+(progress.sketched?' · 补绘':'');
  seek.value=m>=path.length?seek.max:m;
  seek.setAttribute('aria-valuetext',km(m)+' 公里，海拔 '+Math.round(pos.y)+' 米');
  if(following)station.value=m>=path.length?stops.length-1:nearest;
 }
 function playButton(){
  play.innerHTML='<i>'+icon(state.playing?'pause':'play')+'</i>';
  const text=state.playing?'暂停路线':state.track>=path.length?'重新播放':'播放路线';
  play.setAttribute('aria-label',text);play.title=text;
 }
 function stop(){
  if(state.playing){state.playing=false;playButton()}
 }
 function follow(instant=false){
  following=true;fitView=false;gateView=false;
  const p=path.sample(state.track);
  // Smooth the eye over small stair flights while tracking the actual surface below.
  let height=0;
  for(let j=-4;j<=4;j++)height+=path.sample(state.track+j*8).y/9;
  const overviewRatio=clamp((state.track-4950)/2000,0,1);
  const r=lerp(730,480,overviewRatio);
  const tilt=lerp(50,45,overviewRatio);
  w.move([p.x,height-24,p.z,-102,tilt,r],instant,850);
  displayStep();
 }
 function jump(index){
  if(index<0)return;
  stop();state.track=stops[index].distance;
  if(stops[index].id==='jinsuo'){
   following=gateView=true;fitView=false;
   backOfGate=false;
   switchGate();
   displayStep();playButton();return;
  }
  follow();
 }
 function switchGate(){
  const views=HuashanSites.views.filter(v=>v.area==='jinsuo');
  $('#gateFlip').textContent=backOfGate?'看关楼正面':'看关楼背面';
  w.move(HuashanSites.camera(w.places,views[Number(backOfGate)],innerWidth<700?1.16:1),false,1080);
 }
 $('#gateFlip').onclick=()=>{backOfGate=!backOfGate;switchGate()};
 // Fit projected route bounds to unobscured pixels. Solve distance and target
 // together, since the nearest trailhead is kilometres closer than the crest.
 function fittedCamera(){
  const W=innerWidth,H=innerHeight,portrait=W/H<.95,mobile=W<700;
  const az=portrait?179:-92,el=portrait?58:38,sa=Math.sin(rad(az)),ca=Math.cos(rad(az)),se=Math.sin(rad(el)),ce=Math.cos(rad(el));
  const focal=H/(2*Math.tan(rad(w.camera.fov*.5)));
  const marginX=mobile?32:Math.max(58,W*.066);
  const x1=(marginX-W*.5)/focal,x2=(W*.5-marginX-(portrait?5:28))/focal;
  const y1=(H*.5-$('#trip').getBoundingClientRect().top+Math.min(50,H*.055))/focal;
  const y2=(H*.5-Math.min(mobile?159:143,H*.245))/focal;
  const coords=[];
  for(let i=0;i<path.points.length;i+=7){
   const {x,y,z}=path.points[i].p,d=sa*x+ca*z;
   coords.push([ca*x-sa*z,ce*y-se*d,ce*d+se*y]);
  }
  let low=300,high=20000,bx,by;
  for(let i=0;i<22;i++){
   const r=(low+high)*.5;
   let a=-Infinity,b=Infinity,c=-Infinity,d=Infinity;
   for(const [x,y,z] of coords){
    a=Math.max(a,x-x2*(r-z));b=Math.min(b,x-x1*(r-z));
    c=Math.max(c,y-y2*(r-z));d=Math.min(d,y-y1*(r-z));
   }
   if(a<=b&&c<=d){high=r;bx=(a+b)*.5;by=(c+d)*.5}else low=r;
  }
  const anchor=ce*(sa*-90+ca*-2200)+se*1140;
  const radial=ce*anchor-se*by;
  return [ca*bx+sa*radial,ce*by+se*anchor,-sa*bx+ca*radial,az,el,high-anchor];
 }
 function whole(reset=false,instant=false){
  if(state.walking)walk.leave(false);
  state.route=true;following=false;fitView=true;gateView=false;stop();
  if(reset)state.track=0;
  station.value=-1;
  displayStep();sync();
  w.move(fittedCamera(),instant);
 }
 addEventListener('resize',()=>{if(state.route&&fitView)whole(false,true)});
 function playFrame(dt){
  const distance=w.course.toModel(state.track)+dt*128;
  state.track=distance>=w.course.modelLength?path.length:w.course.toHorizontal(distance);
  follow(true);
  if(state.track>=path.length)stop();
 }
 play.onclick=()=>{
  if(state.playing){stop();return}
  if(state.track>=path.length)state.track=0;
  state.playing=true;playButton();follow();
 };
 seek.oninput=()=>{
  stop();state.track=Math.min(path.length,+seek.value);follow(true);w.touch();
 };
 station.onchange=()=>jump(+station.value);
 $('#alltrip').onclick=()=>whole();
 $('#route').onclick=()=>whole(true);
 $('#overview').onclick=()=>w.select(0);
 const walk=window.setupRidgeWalk(w,()=>{
  stop();following=false;fitView=false;state.route=true;sync();
 },()=>{sync();follow(true)});
 const walkSites={north:'northRidge',northRidge:'northRidge',zhenwu:'northRidge',east:'east',chess:'chessRock',
  west:'west',blade:'blade',cuiyun:'blade',eastGate:'eastRidge',eastRidge:'eastRidge',
  middle:'middle',yunu:'middle',southGate:'southPass',southPass:'southPass'};
 $('#localWalk').onclick=()=>{if(close&&!close.vista&&walkSites[close.site])walk.enter(walkSites[close.site])};
 function drawer(){
  const p=peak(ids[state.index]);
  $('#focus').hidden=state.route||!p;
  if(state.route||!p)return;
  const title=p.name+' · '+p.alias;
  const views=HuashanSites.views.filter(v=>v.area===p.id);
  const trail=close&&!close.vista&&w.approaches[walkSites[close.site]];
  $('#localWalk').hidden=!trail;
  if(trail)$('#localWalk').title='第一人称试走 · '+trail.name;
  $('#elevation').textContent=close?title:p.elevation.toFixed(1)+' m';
  $('#focus h2').textContent=close?close.name:title;
  $('#focus p').textContent=close?'':descriptions[p.id];
  $('#focus').classList.toggle('near',!!close);
  $('#closer').innerHTML='<i>'+icon(close?'mountain':'locate')+'</i>'+(close?'拉远':'近看峰顶');
  const menu=$('#sites');menu.replaceChildren();
  for(const [i,v] of views.entries()){
   if(!close&&!i)continue;
   const b=document.createElement('button');b.textContent=v.name;
   b.classList.toggle('selected',close===v);b.setAttribute('aria-pressed',String(close===v));
   b.title=v.vista?'远景 · '+v.name:w.places[v.site].name;
   b.onclick=()=>focusSite(v);menu.appendChild(b);
  }
 }
 function focusSite(v,instant=false){
  leavePrint();close=v;
  const dest=HuashanSites.camera(w.places,v,!state.referencePane&&innerWidth<680?1.18:1);
  drawer();w.move(dest,instant,1160);
 }
 let printView=null,restoreLabels=false;
 function leavePrint(){
  if(!printView)return;
  if(restoreLabels)state.labels=$('#labels').checked=true;
  $('#framing').value='';printView=null;restoreLabels=false;
 }
 function sync(){
  leavePrint();close=false;
  document.body.classList.toggle('travelling',state.route);
  $('#overview').classList.toggle('active',!state.route);
  $('#route').classList.toggle('active',state.route);
  $('#trip').hidden=line.hidden=!state.route;
  $('#views').hidden=state.route;
  buttons.forEach((b,i)=>{
   b.classList.toggle('active',i===state.index);
   b.setAttribute('aria-pressed',String(i===state.index));
  });
  const selected=buttons[state.index];
  if(!state.route&&selected)$('#views').scrollTo({left:selected.offsetLeft-$('#views').offsetWidth*.5+selected.offsetWidth*.5,behavior:'smooth'});
  drawer();playButton();
  w.refresh();
 }
 $('#closer').onclick=()=>{
  if(close){w.select(state.index);return}
  focusSite(HuashanSites.views.find(v=>v.area===ids[state.index]));
 };
 function draw(camera,cam){
  $('#gateFlip').hidden=!(state.route&&gateView&&!state.walking&&!state.playing&&cam[5]<80);
  if(state.walking)return;
  if(state.route&&gateView&&cam[5]<80){
   ctx.clearRect(0,0,line.width,line.height);
   Object.values(pinMap).forEach(({pin})=>pin.hidden=true);
   return;
  }
  $('#north svg').style.transform='rotate('+cam[3]+'deg)';
  if(state.route)renderPath(camera);
  layoutPins(camera);
 }
 // Mouse, touch and keyboard use the same orbit and pan operations.
 function adjust(fn){
  stop();fitView=false;w.touch();fn(w.cam);
  // Keep the initial upward gaze at the wall and gate while zooming.
  w.cam[4]=clamp(w.cam[4],close||gateView?-29:2,87);w.cam[5]=clamp(w.cam[5],close||gateView?4.5:14,10500);
 }
 function zoom(mult){adjust(c=>{c[5]*=mult})}
 function orbit(dx,dy){adjust(c=>{c[3]-=dx*.24;c[4]+=dy*.21})}
 function pan(dx,dy){
  adjust(c=>{
   const a=rad(c[3]),s=c[5]*2*Math.tan(rad(w.camera.fov*.5))/innerHeight;
   const x=clamp(c[0]-s*(dx*Math.cos(a)+dy*Math.sin(a)),-5200,5200);
   const z=clamp(c[2]+s*(dx*Math.sin(a)-dy*Math.cos(a)),-7800,3850);
   c[1]=clamp(c[1]+(field.height(x,z)-field.height(c[0],c[2]))*clamp(1-c[5]/1100,0,1),250,2470);
   c[0]=x;c[2]=z;
  });
 }
 let pointers=new Map();
 viewport.oncontextmenu=e=>e.preventDefault();
 viewport.onpointerdown=e=>{
  viewport.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);stop();
 };
 viewport.onpointermove=e=>{
  const prev=pointers.get(e.pointerId);
  if(!prev)return;
  const now=[e.clientX,e.clientY],dx=now[0]-prev[0],dy=now[1]-prev[1];
  if(state.walking){walk.look(dx,dy);pointers.set(e.pointerId,now);return}
  if(pointers.size===2){
   const other=[...pointers].find(([id])=>id!==e.pointerId)[1];
   const dist=pair=>Math.max(12,Math.hypot(pair[0]-other[0],pair[1]-other[1]));
   zoom(dist(prev)/dist(now));pan(dx/2,dy/2);
  }else if(e.buttons===2||e.shiftKey||e.buttons===4)pan(dx,dy);
  else orbit(dx,dy);
  pointers.set(e.pointerId,now);
 };
 viewport.onpointerup=viewport.onpointercancel=viewport.onlostpointercapture=e=>pointers.delete(e.pointerId);
 viewport.addEventListener('wheel',e=>{
  e.preventDefault();
  if(state.walking)walk.wheel(e);
  else zoom(Math.exp(clamp(e.deltaY*(e.deltaMode===1?.036:e.ctrlKey?.009:.0012),-.55,.55)));
 },{passive:false});
 $('#plus').onclick=()=>zoom(.75);$('#minus').onclick=()=>zoom(1/.75);
 $('#reset').onclick=()=>state.route?whole():w.select(state.index);
 $('#north').onclick=()=>{stop();fitView=false;const cam=w.cam.slice();cam[3]=0;cam[4]=Math.max(36,cam[4]);w.move(cam,false,700)};
 function menus(except=''){
  for(const [button,panel] of [['light','lighting'],['layers','layerlist']]){
   const open=button===except&&$('#'+panel).hidden;
   $('#'+panel).hidden=!open;$('#'+button).setAttribute('aria-expanded',String(open));
  }
 }
 $('#light').onclick=()=>menus('light');$('#layers').onclick=()=>menus('layers');
 document.addEventListener('pointerdown',e=>{if(!e.target.closest('.pop,.actions'))menus()});
 for(const b of all('[data-light]'))b.onclick=()=>{
  const idx=state.light=+b.dataset.light;
  mat.setLight(idx);w.key.position.copy(mat.uniforms.sun.value);
  w.key.color.set([0xffe6be,0xfff6e1,0xffb67d][idx]);w.ambient.intensity=[1.17,1.42,.98][idx];
  w.key.intensity=[3.04,3.32,2.92][idx];
  $('#light i').innerHTML=b.querySelector('i').innerHTML;$('#light span').textContent=b.textContent;
  all('[data-light]').forEach(o=>o.classList.toggle('chosen',b===o));menus();w.refresh();
 };
 $('#labels').onchange=e=>{restoreLabels=false;state.labels=e.target.checked;w.refresh()};
 for(const item of HuashanFrames)$('#framing').add(new Option(item.name,item.id));
 function framePhoto(item,light=item.light){
  w.select(item.peak,true);
  printView=item;
  $('#framing').value=item.id;
  restoreLabels=state.labels;
  state.labels=$('#labels').checked=false;
  document.querySelector('[data-light="'+light+'"]').click();
  if(item.frame)w.move(item.frame,true);
  if(item.view===25){close=HuashanSites.views[25];drawer()}
  w.refresh();
 }
 $('#framing').onchange=e=>{
  const item=HuashanFrames.find(f=>f.id===e.target.value);
  e.target.blur();
  if(item)framePhoto(item);
  else{leavePrint();menus();w.refresh()}
 };
 $('#mist').onchange=e=>{mat.uniforms.mist.value=+e.target.checked;w.refresh()};
 $('#woods').onchange=e=>{mat.forest.visible=e.target.checked;w.refresh()};
 $('#printChoice').hidden=!w.optics.canPrint;
 $('#save').onclick=async()=>{
  const button=$('#save');
  if(button.disabled)return;
  const initial=button.innerHTML,fine=$('#finePrint').checked&&w.optics.canPrint;
  const link=document.createElement('a');
  link.download='华山·'+(printView?printView.name:state.walking?walk.name:state.route?'登山沿途':buttons[state.index].title)+(fine?'·精细':'')+'.jpg';
  button.disabled=true;button.setAttribute('aria-busy','true');
  button.textContent=fine?'精细出图中 · 4×…':'正在渲染风景图…';
  $('#saveError').hidden=true;
  try{
   await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
   const ratio=innerWidth/innerHeight;
   const scale=Math.min(3840/Math.max(ratio,1),Math.sqrt(8294400/ratio));
   const blob=await w.renderStill(Math.round(scale*ratio),Math.round(scale),null,true,fine);
   const url=URL.createObjectURL(blob);
   link.href=url;document.body.append(link);link.click();link.remove();
   setTimeout(()=>URL.revokeObjectURL(url),60000);menus();
  }catch(err){
   $('#saveError').textContent=fine?'显存不足或保存失败，请关闭精细出图后重试。':'保存失败，请重试。';
   $('#saveError').hidden=false;console.error(err);
  }finally{
   button.disabled=false;button.removeAttribute('aria-busy');button.innerHTML=initial;
  }
 };
 const full=$('#full');
 if(!document.fullscreenEnabled&&!document.webkitFullscreenEnabled)full.hidden=true;
 full.onclick=async()=>{
  menus();
  if(document.fullscreenElement||document.webkitFullscreenElement)await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
  else await (document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen).call(document.documentElement);
 };
 document.onfullscreenchange=document.onwebkitfullscreenchange=()=>{
  const out=!!(document.fullscreenElement||document.webkitFullscreenElement);
  full.querySelector('i').innerHTML=icon(out?'shrink':'expand');full.title=out?'退出全屏':'全屏';full.setAttribute('aria-label',full.title);
 };
 const help=$('#instructions');
 // The print comparisons and the reference page share the same view ids.
 $('#help').onclick=()=>{
  stop();walk.reset();
  const link=$('#referenceLink');
  let view=null;
  if(state.walking)view=walk.site==='ridge'?(walk.back?'return':'climb'):'walk-'+walk.site;
  else if(state.route&&gateView)view=HuashanSites.views.indexOf(HuashanSites.views.filter(v=>v.area==='jinsuo')[Number(backOfGate)]);
  else if(!state.route&&close)view=HuashanSites.views.indexOf(close);
  else if(!state.route&&state.index)view='peak-'+ids[state.index];
  link.textContent=view===null?'查看照片核对记录 ↗':'对照此处实景 ↗';
  link.href='华山五峰·照片核对.html'+(view===null?'':'?live&v='+encodeURIComponent(view));
  const comparison=view;
  $('#compareLink').href='华山五峰·前后对照.html'+(comparison===null?'':'#'+comparison);
  help.showModal();
  help.scrollTop=0;
 };
 $('#close').onclick=()=>help.close();
 help.onclick=e=>{
  const {left,right,top,bottom}=help.getBoundingClientRect();
  if(e.target===help&&(e.clientX<left||e.clientX>right||e.clientY<top||e.clientY>bottom))help.close();
 };
 addEventListener('keydown',e=>{
  if(help.open||e.altKey||e.metaKey||e.ctrlKey)return;
  if(state.referencePane){
   if(e.key==='Escape'){e.preventDefault();window.parent.postMessage({scope:'huashan-photo',action:'close'},'*');return}
   if(e.code==='KeyH'||/^[0-5]$/.test(e.key))return;
  }
  if(e.code==='KeyH'&&!e.repeat){document.body.classList.toggle('clean-view');return}
  if(e.key==='Escape'&&document.body.classList.contains('clean-view')){document.body.classList.remove('clean-view');return}
  if(state.walking){walk.keydown(e);return}
  if(e.target.matches('select,input'))return;
  if(/^[0-5]$/.test(e.key))w.select(+e.key);
  else switch(e.key){
   case 'Escape':menus();break;
   case 'ArrowLeft':orbit(-24,0);break;case 'ArrowRight':orbit(24,0);break;
   case 'ArrowUp':orbit(0,18);break;case 'ArrowDown':orbit(0,-18);break;
   case '+':case '=':zoom(.85);break;case '-':zoom(1/.85);break;
   case ' ':if(state.route&&!e.target.matches('button')){e.preventDefault();play.click()}break;
  }
 });
 function openView(value,light,step=0){
  const item=HuashanFrames.find(f=>value==='photo-'+f.id);
  if(item){
   framePhoto(item,[0,1,2].includes(light)?light:item.light);
   return;
  }
  if(![0,1,2].includes(light))light=1;
  if([0,1,2].includes(light))document.querySelector('[data-light="'+light+'"]').click();
  if(value==='climb'||value==='return'){
   if(state.walking)walk.leave(false);
   walk.enter();walk.seek(value==='climb'?265:440);
   if(value==='return')$('#turnAround').click();
   return;
  }
  if(value.startsWith('peak-')){
   const index=ids.indexOf(value.slice(5));
   if(index>0)w.select(index,true);
   return;
  }
  const local=value.startsWith('walk-')?value.slice(5):'';
  if(local&&Object.hasOwn(w.approaches,local)){
   const v=HuashanSites.views[HuashanApproach.tours[local].view];
   w.select(ids.indexOf(v.area),true);focusSite(v,true);walk.enter(local);
   if(Number.isFinite(step))walk.seek(step);return;
  }
  const view=HuashanSites.views[Number(value)];
  if(!view||!Number.isInteger(Number(value)))return;
  if(view.area==='jinsuo'){
   whole(true,true);
   const k=stops.findIndex(s=>s.id==='jinsuo');
   jump(k);backOfGate=view===HuashanSites.views.filter(v=>v.area==='jinsuo')[1];switchGate();
   w.move(HuashanSites.camera(w.places,view,!state.referencePane&&innerWidth<700?1.16:1),true);
  }else{
   w.select(ids.indexOf(view.area),true);focusSite(view,true);
  }
 }
 return {sync,draw,playFrame,walk,openView};
};
