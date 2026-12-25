'use strict';
window.setupUI=function(w){
 const {field,scene,mat,routes}=w;
 const guides=Object.keys(w.approaches).map(site=>{
  const g=w.approaches[site].path;
  return {site,width:g.width,centres:Array.from({length:g.steps+1},(_,i)=>g.atStep(i).position)};
 });
 const road=HuaTrail.create(routes,field.height,guides,w.ridge.data.ramp);
 const {nodes}=road;
 const paving=HuaPaving(T,scene,road,window.huashanMasonry,field.height);
 const cut=HuaCuttings(T,w,road),scenery=HuaTrailScenery(T,scene,road.stops);
 const gorge=HuaGorges(T,scene,road,window.huashanMasonry,mat.uniforms.rock_04.value);
 const menu=$('#menu'),atlas=$('#atlas'),finish=$('#finish'),touch=matchMedia('(pointer:coarse)').matches;
 const key='huashan.trail.v1',keys=new Set(),peaks=HuaTrail.peaks;
 const h=HuaHiker.create(road,event);
 const map=HuaTrailMap(road,h,field);
 let paused=false,restoreAuto=false,ready=false,stickX=0,stickY=0,quick=false,zoom=0,choice='',drag=null;
 let saved=null,notifyTimer,dirty=false,lastSave=0,lastMap=0,moving=false;
 const length=x=>x<1000?Math.round(x)+' m':(x/1000).toFixed(2)+' km';
 const duration=s=>[Math.floor(s/3600),Math.floor(s/60)%60,Math.floor(s%60)].map(n=>('0'+n).slice(-2)).join(':');
 function toast(caption,message){
  const t=$('#toast');t.querySelector('small').textContent=caption;t.querySelector('strong').textContent=message;
  t.hidden=false;clearTimeout(notifyTimer);notifyTimer=setTimeout(()=>t.hidden=true,2450);
 }
 function event(kind,id){
  dirty=true;
  if(kind==='won'){
   $('#toast').hidden=true;
   $('#summary').textContent='从玉泉院出发，已走过 '+length(h.metres)+'。累计爬升 '+Math.round(h.uphill)+' m，用时 '+duration(h.elapsed)+'。';
   open(finish);save();return;
  }
  if(kind==='return')toast('回到路标',nodes[id].name);
  else if(kind==='blocked')toast('请自行调整方向','行走暂停');
  else if(kind==='visit'&&!['nStair','cfoot','eFoot','mBase','eBase','wBase','sth','court'].includes(id)){
   const summit=routes.peaks.find(n=>n.id===id);
   toast(summit?'登顶 · '+summit.elevation+' m':'途经 · '+Math.round(nodes[id].y)+' m',summit?summit.name+' · '+summit.alias:nodes[id].name);
  }
 }
 function save(){
  if(!ready)return;
  try{localStorage.setItem(key,JSON.stringify({...h.save(),light:w.state.light}));$('#saveStatus').textContent='已自动保存到此浏览器 · '+nodes[h.checkpoint].name}
  catch{$('#saveStatus').textContent='浏览器限制存储，本次进度仅在当前页面有效'}
  lastSave=performance.now();dirty=false;
 }
 function light(i){
  w.state.light=i;
  mat.setLight(i);w.key.position.copy(mat.uniforms.sun.value);
  w.key.color.set([0xffe6be,0xfff6e1,0xffb67d][i]);w.ambient.intensity=[1.22,1.44,.99][i];
  w.key.intensity=[3.04,3.32,2.92][i];
  all('[data-light]').forEach(b=>b.classList.toggle('active',+b.dataset.light===i));
  w.refresh();
 }
 for(const b of all('[data-light]'))b.onclick=()=>{light(+b.dataset.light);save()};
 function initStamps(){
  for(const id of peaks)for(const entry of ['#badges','#seals']){
   const box=document.createElement('span');box.textContent=nodes[id].name[0];box.title=nodes[id].name;$(entry).appendChild(box);
  }
 }
 initStamps();
 function update(force=false){
  const now=performance.now(),p=h.pos,n=nodes[h.checkpoint],to=nodes[h.goal],g=h.guide();
  const where=n;
  const el=Math.round(p.y);
  $('#zone').textContent=el<1150?'华山峪 · 山麓':el<1570?'华山峪 · 险道':el<1880?'北峰 · 山脊':'五峰 · 峰顶环线';
  $('#place').textContent=where.name;
  $('#elevation').textContent=el.toLocaleString('en-US');
  $('#count').textContent=peaks.filter(k=>h.marks.has(k)).length+' / 5';
  all('#badges span').forEach((s,i)=>s.classList.toggle('active',h.marks.has(peaks[i])));
  $('#mileage').textContent=length(h.metres);
  $('#energy').style.transform='scaleX('+h.energy+')';
  $('#target').textContent=to.name;
  $('#distance').textContent=length(g.remaining);
  $('#ahead').textContent=(g.via!==h.goal?'经 ':'去 ')+nodes[g.via].name;
  $('#follow span').textContent=h.auto?'停止行走':'沿路行走';
  $('#follow').classList.toggle('active',h.auto);
  $('#pace').textContent=h.pace+'×';$('#pace').classList.toggle('active',h.pace>1);
  map.heading(g.aim);
  if(force||now-lastMap>140){lastMap=now;map.mini()}
  if(ready&&(dirty||now-lastSave>3300))save();
 }
 function clearKeys(){
  keys.clear();drag=null;quick=false;stickX=stickY=0;$('#stick div').style.transform='';
 }
 function open(dialog){
  if(paused)return;
  clearKeys();paused=true;restoreAuto=h.auto;h.auto=false;save();
  $('#newGame').textContent='重新登山';$('#newGame').dataset.confirm='';
  $('#stats').textContent=length(h.metres)+'　·　爬升 '+Math.round(h.uphill)+' m　·　'+duration(h.elapsed);
  dialog.showModal();w.refresh();
 }
 function close(dialog,resume=true){
  dialog.close();paused=false;h.auto=resume&&restoreAuto;restoreAuto=false;
  viewport.focus({preventScroll:true});update(true);w.refresh();
 }
 for(const d of [atlas,menu,finish]){
  d.oncancel=e=>{e.preventDefault();close(d)};
  const x=d.querySelector('.x');if(x)x.onclick=()=>close(d);
 }
 const stopIds=['yuquan','gate','wuli','shaluo','maonv','qingke','huixin','qianchi','baichi','laojun','north','caier','canglong','ctop','wuyun','jinsuo','fork','middle','east','eastGate','chess','southPass','south','blade','west','tower'];
 function pick(id,refocus=false){
  choice=id;
  if(refocus)zoom=nodes[id].z> -695?1:0;
  for(const b of all('[data-map]'))b.classList.toggle('active',+b.dataset.map===zoom);
  for(const b of all('#stops button')){
   b.classList.toggle('active',b.dataset.id===id);
   b.classList.toggle('checked',h.marks.has(b.dataset.id));
   b.querySelector('small').textContent=length(road.navigate(h.pos,b.dataset.id).remaining);
  }
  const d=road.navigate(h.pos,id).remaining;
  $('#navigate').disabled=d<=1.3;
  $('#navigate').textContent=d<=1.3?'已在此处':'前往'+nodes[id].name+' · '+length(d);
  map.large(zoom,id);
 }
 for(const id of stopIds){
  const b=document.createElement('button');b.dataset.id=id;
  b.innerHTML='<span></span><small></small>';b.querySelector('span').textContent=nodes[id].name;
  b.onclick=()=>pick(id,true);$('#stops').appendChild(b);
 }
 function chart(){
  open(atlas);pick(h.goal,true);
  $('#stops .active')?.scrollIntoView({block:'center'});
 }
 for(const b of all('[data-map]'))b.onclick=()=>{zoom=+b.dataset.map;pick(choice)};
 $('#chart').onclick=$('#radar').onclick=chart;
 $('#navigate').onclick=()=>{h.select(choice);close(atlas,false);save();toast('目的地已设置','前往'+nodes[choice].name)};
 $('#pause').onclick=()=>open(menu);
 $('#resume').onclick=()=>close(menu);
 $('#explore').onclick=()=>close(finish,false);
 function reset(dialog){h.reset();close(dialog,false);save();toast('重新出发','玉泉院')}
 $('#newGame').onclick=e=>{
  if(e.currentTarget.dataset.confirm)reset(menu);
  else{e.currentTarget.dataset.confirm='yes';e.currentTarget.textContent='确认重登'}
 };
 $('#again').onclick=()=>reset(finish);
 $('#resetPos').onclick=()=>{h.respawn();close(menu,false);save()};
 $('#fullscreen').onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
  catch{$('#fullscreen').textContent='暂不支持'}
 };
 function follow(){h.auto=!h.auto;update(true);w.refresh()}
 $('#follow').onclick=follow;
 function pace(){h.cycle();if(!h.auto)h.auto=true;update(true);w.refresh()}
 $('#pace').onclick=pace;
 $('#orient').onclick=()=>{h.aim();update(true);w.touch()};
 function hide(){const hud=$('#hud');hud.hidden=!hud.hidden;$('#recoverHud').hidden=!hud.hidden||!touch}
 $('#recoverHud').onclick=hide;
 function stop(){clearKeys();h.auto=false;restoreAuto=false;save();if(ready)update(true)}
 addEventListener('blur',stop);addEventListener('pagehide',save);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
 addEventListener('resize',()=>{if(atlas.open)map.large(zoom,choice);if(ready)update(true)});
 addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey||!ready)return;
  const k=e.code;
  if(paused){if(k==='KeyM'&&atlas.open&&!e.repeat){e.preventDefault();close(atlas)}return}
  if(k==='Escape'){e.preventDefault();if($('#hud').hidden)hide();else open(menu);return}
  if(k==='Space'&&e.target.tagName==='BUTTON')return;
  if(!['KeyW','KeyS','KeyA','KeyD','KeyQ','KeyF','KeyT','KeyM','KeyH','KeyR','ShiftLeft','ShiftRight','ArrowUp','ArrowDown','ArrowRight','ArrowLeft','Space'].includes(k))return;
  e.preventDefault();if(e.repeat)return;keys.add(k);
  if(k==='KeyF'||k==='Space')follow();
  if(k==='KeyT')pace();
  if(k==='KeyQ')h.aim();
  if(k==='KeyH')hide();
  if(k==='KeyR')h.respawn();
  if(k==='KeyM')chart();
  if(/^Key[WASD]$/.test(k)){h.auto=false;move(.042)}
  update(true);w.touch();
 });
 addEventListener('keyup',e=>keys.delete(e.code));
 viewport.oncontextmenu=e=>e.preventDefault();
 viewport.onpointerdown=e=>{
  if(paused||drag)return;
  viewport.setPointerCapture(e.pointerId);viewport.focus({preventScroll:true});
  drag={id:e.pointerId,x:e.clientX,y:e.clientY};
 };
 viewport.onpointermove=e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const t=e.pointerType==='touch'?.0065:.0041;
  h.look((drag.x-e.clientX)*t,(drag.y-e.clientY)*t);
  drag.x=e.clientX;drag.y=e.clientY;update();w.touch();
 };
 viewport.onpointerup=viewport.onpointercancel=viewport.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null};
 const stick=$('#stick'),run=$('#run');
 function steer(e){
  const r=stick.getBoundingClientRect(),x=e.clientX-r.x-r.width/2,y=e.clientY-r.y-r.height/2;
  const factor=Math.max(Math.hypot(x,y),r.width*.34);
  stickX=x/factor;stickY=-y/factor;h.auto=false;
  $('#stick div').style.transform='translate('+stickX*r.width*.27+'px,'+(-stickY*r.height*.27)+'px)';
 }
 stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);steer(e)};
 stick.onpointermove=e=>{if(stick.hasPointerCapture(e.pointerId))steer(e)};
 stick.onpointerup=stick.onlostpointercapture=stick.onpointercancel=()=>{stickX=stickY=0;$('#stick div').style.transform=''};
 run.onpointerdown=e=>{run.setPointerCapture(e.pointerId);quick=true};
 run.onpointerup=run.onpointercancel=run.onlostpointercapture=()=>quick=false;
 if(touch)$('#instructions').textContent='左下摇杆控制方向，拖动画面环视。按住快走可加速。点罗盘箭头对准目标，点沿路行走可跟随山道，摇杆随时可接管移动。';
 const pressed=k=>+keys.has(k);
 function move(dt){
  return h.tick(dt,{forward:pressed('KeyW')-pressed('KeyS')+stickY,right:pressed('KeyD')-pressed('KeyA')+stickX,
    turnBy:(pressed('ArrowLeft')-pressed('ArrowRight'))*1.79,tiltBy:(pressed('ArrowUp')-pressed('ArrowDown'))*1.31,
    sprint:!!(quick||pressed('ShiftLeft')||pressed('ShiftRight'))});
 }
 function tick(dt){
  if(!ready||paused)return;
  const d=h.metres,e=h.energy;
  if(move(dt)){
   moving=h.metres>d;w.touch();update();
  }else if(moving||h.energy!==e){
   moving=false;update();w.refresh();
  }
 }
 function view(cam){
  const {x,y,z}=h.pos;
  const bob=moving&&!h.auto?.022*Math.sin(h.wave):0;
  const elevation=y+1.635+bob;
  cam.position.set(x,elevation,z);
  cam.lookAt(x+Math.sin(h.yaw)*Math.cos(h.pitch),elevation+Math.sin(h.pitch),z+Math.cos(h.yaw)*Math.cos(h.pitch));
  paving(x,z);cut(x,z);scenery(x,z);gorge(x,z);
 }
 try{saved=JSON.parse(localStorage.getItem(key))}catch{}
 const restored=saved&&h.restore(saved);
 light(restored&&[0,1,2].includes(saved.light)?saved.light:1);
 w.game={road,hiker:h,map,view,paving,get paused(){return paused},save,update};
 // The base renderer first installs its initial orbit. Acquire the camera after
 // that frame so the shared scene loader never overrides the player position.
 queueMicrotask(()=>{
  w.startWalker();ready=true;update(true);w.refresh();viewport.focus({preventScroll:true});
  if(restored&&h.metres>1)toast('继续上次行程',nodes[h.checkpoint].name);
 });
 return {sync(){},draw(){},walk:{view,tick,leave:()=>{}},openView(){}};
};
