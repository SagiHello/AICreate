'use strict';
window.setupUI=function(w){
 const {field,scene,mat,routes,road}=w;
 const {nodes}=road;
 const paving=HuaPaving(T,scene,road,window.huashanMasonry,field.height);
 const cut=HuaCuttings(T,w,road),scenery=HuaTrailScenery(T,scene,road.stops);
 const gorge=HuaGorges(T,scene,road,window.huashanMasonry,mat.uniforms.rock_04.value,field.height);
 const menu=$('#menu'),atlas=$('#atlas'),finish=$('#finish'),touch=matchMedia('(pointer:coarse)').matches;
 const journal=$('#journal');
 const key='huashan.trail.v1',keys=new Set(),peaks=HuaTrail.peaks;
 const sound=HuaSound($('#sound'));
 const h=HuaHiker.create(road,event,sound.grip);
 const arms=HuaArms(T,scene,h,road.grips,sound);
 const clasp=$('#clasp'),pads=all('[data-pull]'),holds=new Map();
 const normalHint=$('#hint').innerHTML;
 const gripText={reach:'探手',catch:'握紧',load:'上拉',release:'落脚'};
 const gripLabels={'huixin-qianchi':'千尺幢','qianchi-baichi':'百尺峡',ridge:'苍龙岭'};
 const gripKeys={KeyZ:-1,KeyX:1,Space:2};
 const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
 // Keep the names, notes and list order together. The summit elevations and
 // aliases are taken from the same dataset as the five seals.
 const notes={
  start:'山门初启，松影落在石径上。',
  yuquan:'朱门一开，石径便入华山峪。',
  gate:'抬头过山门，两壁渐合。',
  wuli:'石关掩映，松声一路入谷。',
  shaluo:'山路稍宽，树影在石板上交叠。',
  maonv:'洞前松深，山风穿林而过。',
  qingke:'檐下可歇脚，前路渐入险关。',
  huixin:'回首来时路，仰面已是千尺幢。',
  qianchi:'两壁如削，一线天光照石级。',
  baichi:'惊心石悬在双崖之间。',
  laojun:'石沟直上，恰似犁过山脊。',
  north:'论剑石旁，回望苍龙岭。',
  caier:'贴崖过石门，山风近在耳边。',
  canglong:'钢栏沿石脊上行，绕岩处换扶铁链。',
  ctop:'回望长阶，北峰落在身后。',
  wuyun:'云影过峰头，关楼已在前方。',
  jinsuo:'一锁系一愿，红绸随山风翻飞。',
  fork:'山径在此分岔，东西皆可登峰。',
  middle:'玉女祠藏在峰巅的松影里。',
  east:'朝阳台临崖，塔影迎来第一缕光。',
  eastGate:'穿过山门，南坡石级依崖而下。',
  chess:'孤峰托一亭，云间留一局。',
  southPass:'石门外，悬崖托起一方小台。',
  south:'落雁峰为五峰之巅，松伴极顶碑。',
  blade:'狭长的石脊一路伸向莲花峰。',
  west:'斧劈石前，莲花峰尽收眼底。',
  tower:'六面杨公塔，独立西石楼峰。'
 };
 const summits=Object.fromEntries(routes.peaks.map(p=>[p.id,p]));
 const map=HuaTrailMap(road,h,field,id=>{pick(id);revealChoice()});
 let paused=false,restoreAuto=false,ready=false,stickX=0,stickY=0,quick=false,zoom=0,choice='',drag=null;
 let saved=null,notifyTimer,dirty=false,lastSave=0,lastMap=0,moving=false,summitUntil=0;
 let trip=null,record=null;
 const length=x=>x<1000?Math.round(x)+' m':(x/1000).toFixed(2)+' km';
 const duration=s=>[Math.floor(s/3600),Math.floor(s/60)%60,Math.floor(s%60)].map(n=>('0'+n).slice(-2)).join(':');
 function toast(caption,message,note='',duration=2450){
  const t=$('#toast');t.querySelector('small').textContent=caption;t.querySelector('strong').textContent=message;
  t.querySelector('span').textContent=note;
  t.classList.remove('summit');
  t.hidden=false;clearTimeout(notifyTimer);notifyTimer=setTimeout(()=>t.hidden=true,duration);
 }
 function event(kind,id){
  if(trip){
   if(kind==='endRecord')toast('已走完实景路书','西峰 · '+HuaJournal.clock(HuaTransect.duration),'可继续探索或返回原进度');
   else if(kind==='won'||kind==='visit'&&peaks.includes(id))toast('试走 · 不计入正式进度',nodes[id].name);
   return;
  }
  dirty=true;
  if(kind==='won'){
   sound.chime('finish');
   $('#toast').hidden=true;
   $('#lastPeak').textContent=nodes[id].name+' · '+notes[id];
   $('#summary').textContent='从玉泉院出发，已走过 '+length(h.metres)+'。累计爬升 '+Math.round(h.uphill)+' m，用时 '+duration(h.elapsed)+'。';
   open(finish);save();return;
  }
  if(kind==='return')toast('回到路标',nodes[id].name,notes[id]);
  else if(kind==='blocked')toast('请自行调整方向','行走暂停');
  else if(kind==='visit'&&notes[id]){
   const peak=summits[id];
   if(peak){
    $('#badges').children[peaks.indexOf(id)].classList.add('stamped');
    if(!peaks.every(k=>h.marks.has(k)))sound.chime('peak');
   }else{
    // At 24×, a nearby pass can arrive while the summit seal is still visible.
    if(h.elapsed<summitUntil&&$('#toast.summit:not([hidden])'))return;
    sound.chime('visit');
   }
   toast(peak?'登顶 · '+peak.elevation+' m':'途经 · '+Math.round(nodes[id].y)+' m',
    peak?peak.name+' · '+peak.alias:nodes[id].name,notes[id],peak?4800:3200);
   if(peak){$('#toast').classList.add('summit');summitUntil=h.elapsed+4.8}
  }
 }
 function save(){
  if(!ready||trip)return;
  try{localStorage.setItem(key,JSON.stringify({...h.save(),light:w.state.light}));$('#saveStatus').textContent='已自动保存到此浏览器 · '+nodes[h.checkpoint].name}
  catch{$('#saveStatus').textContent='浏览器限制存储，本次进度仅在当前页面有效'}
  lastSave=performance.now();dirty=false;
 }
 const lights=[
  {sun:0xffe6be,power:3.04,sky:0xe6eeff,ground:0xf4c093,ambient:1.39,fill:[.102,.056,.022]},
  {sun:0xfff6e1,power:3.32,sky:0xc9e0ff,ground:0xd7b594,ambient:1.44,fill:[0,0,0]},
  {sun:0xffb67d,power:2.92,sky:0xffebd6,ground:0xffb585,ambient:1.52,fill:[.31,.17,.058]}
 ];
 function light(i){
  w.state.light=i;
  mat.setLight(i);w.key.position.copy(mat.uniforms.sun.value);
  const l=lights[i];
  w.key.color.set(l.sun);w.key.intensity=l.power;
  w.ambient.color.set(l.sky);w.ambient.groundColor.set(l.ground);w.ambient.intensity=l.ambient;
  mat.uniforms.trailFill.value.set(...l.fill);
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
 $('#badges').onanimationend=e=>e.target.classList.remove('stamped');
 function zone(id){
  if(['start','yuquan','gate','wuli','shaluo','maonv'].includes(id))return '华山峪 · 山麓';
  if(['qingke','huixin','qianchi','baichi','laojun'].includes(id))return '华山峪 · 险道';
  if(['north','nStair','caier','canglong','cfoot','ctop','wuyun'].includes(id))return '北峰 · 山脊';
  return '五峰 · 峰顶环线';
 }
 function update(force=false){
  const now=performance.now(),p=h.pos,n=nodes[h.checkpoint],to=nodes[h.goal],g=h.guide();
  const el=Math.round(p.y);
  $('#zone').textContent=zone(n.id);
  $('#place').textContent=p.bay?(p.bay.label||(p.bay.kind==='rest'?'歇脚台':'补给点')):n.name;
  $('#elevation').textContent=el.toLocaleString('en-US');
  $('#count').textContent=peaks.filter(k=>h.marks.has(k)).length+' / 5';
  all('#badges span').forEach((s,i)=>s.classList.toggle('active',h.marks.has(peaks[i])));
  $('#mileage').textContent=length(h.metres);
  $('#energy').style.transform='scaleX('+h.energy+')';
  $('#energy').classList.toggle('resting',h.rest);$('#rest').hidden=!h.rest;
  sound.walk(h);
  $('#target').textContent=to.name;
  $('#distance').textContent=length(g.remaining);
  $('#ahead').textContent=(g.via!==h.goal?'经 ':'去 ')+nodes[g.via].name;
  if(trip){
   const t=h.videoTime;
   if(t!==null)record=Math.min(road.log.length-1,Math.floor(t/30));
   $('#reviewAt').textContent=t===null?'自由试走 · 路书':(h.auto?'跟走 · ':'试走 · ')+HuaJournal.clock(Math.floor(t));
   $('#stepBack').disabled=record===0;
   $('#stepNext').disabled=record===road.log.length-1;
  }
  $('#follow span').textContent=h.videoTime!==null?(h.auto?'暂停跟走':'跟随路书'):h.auto?'停止行走':'沿路行走';
  $('#follow').title=h.videoTime!==null?'按原片时间跟走，手动移动可接管 F':'沿当前目标自动步行 F';
  $('#follow').classList.toggle('active',h.auto);
  $('#pace').textContent=h.pace+'×';$('#pace').classList.toggle('active',h.pace>1);
  map.heading(g.aim);
  if(force||now-lastMap>140){lastMap=now;map.mini()}
  if(ready&&!trip&&(dirty||now-lastSave>3300))save();
 }
 function gripHud(){
  const L=h.available(-1),R=h.available(1),active=h.pull;
  const show=!!(L||R||active);
  if(show===clasp.hidden){
   clasp.hidden=!show;$('#hud').classList.toggle('gripping',show);
   $('#hint').innerHTML=show?'下拉铁链或扶手　点按迈一级　按住空格连续换手':normalHint;
  }
  if(!show)return;
  $('#place').textContent=gripLabels[h.pos.edge.id];
  for(const b of pads){
   const side=+b.dataset.pull,g=side===-1?L:R;
   const text=side===2?(h.rest?'恢复体力':active?gripText[active.phase]:'交替上攀'):
    (side<0?'左':'右')+(g?.kind==='rail'?'扶手':'链');
   if(b.querySelector('span').textContent!==text)b.querySelector('span').textContent=text;
   b.disabled=side!==2&&!g&&!active;
   b.classList.toggle('active',active?.side===side);
   b.style.setProperty('--load',active&&(side===2||side===active.side)?active.force:0);
  }
 }
 function clearKeys(){
  holds.clear();h.release();arms.clear();viewport.style.cursor='';
  keys.clear();drag=null;quick=false;stickX=stickY=0;$('#stick div').style.transform='';
 }
 function open(dialog){
  if(paused)return;
  clearKeys();paused=true;restoreAuto=h.auto;h.auto=false;save();
  $('#newGame').textContent=trip?'重走此段':'重新登山';$('#newGame').dataset.confirm='';
  $('#stats').textContent=length(h.metres)+'　·　爬升 '+Math.round(h.uphill)+' m　·　'+duration(h.elapsed);
  sound.pause(true);dialog.showModal();w.refresh();
 }
 function close(dialog,resume=true){
  dialog.close();paused=false;h.auto=resume&&restoreAuto;restoreAuto=false;
  sound.pause(false);viewport.focus({preventScroll:true});update(true);w.refresh();
 }
 for(const d of [atlas,menu,finish,journal]){
  d.oncancel=e=>{e.preventDefault();close(d)};
  const x=d.querySelector('.x');if(x)x.onclick=()=>close(d);
 }
 // The visit is ephemeral. All save paths (blur, pagehide, periodic
 // save, pause and reset) share the guard above until the trip is restored.
 const notebook=HuaJournal.mount(road,tryRecord);
 function book(){
  if(!ready||paused)return;
  open(journal);notebook.show(h,h.videoTime!==null?record:null);
 }
 function clearNotice(){
  moving=false;summitUntil=0;clearTimeout(notifyTimer);$('#toast').hidden=true;
  all('#badges span').forEach(b=>b.classList.remove('stamped'));
  clearKeys();
 }
 function tryRecord(index){
  const r=road.log[index];
  if(!r||!ready)return;
  if(!trip)trip={save:h.save(),light:w.state.light,auto:journal.open?restoreAuto:h.auto};
  record=index;clearNotice();
  const p=r.edge.at(r.s),marks=new Set(['start']);
  for(const leg of HuaTransect.legs){
   if(leg.end>r.time)break;
   const e=road.edges.find(e=>e.id===leg.id);
   marks.add(leg.sign===1?e.b:e.a);
  }
  marks.add(r.from);
  const done=r.to!=='west'&&HuaTrail.dist(p,nodes[r.to])<=1.1;
  if(done)marks.add(r.to);
  const next=HuaTrail.itinerary.find(id=>!marks.has(id));
  const goal=next||(done?'blade':r.to);
  h.restore({...trip.save,x:p.x,z:p.z,goal,marks:[...marks],checkpoint:done?r.to:r.from,
   targeted:false,elapsed:0,metres:0,uphill:0,energy:1,rest:false,pace:1});
  h.sync(r.time);
  if($('#hud').hidden)hide();
  $('#hud').classList.add('preview');$('#reviewBar').hidden=false;
  $('#saveStatus').textContent='正在试走，进度不会写入存档。点击「返回原进度」回到原处。';
  if(journal.open)close(journal,false);
  else{update(true);w.refresh();viewport.focus({preventScroll:true})}
 }
 $('#notebook').onclick=$('#reviewAt').onclick=book;
 for(const b of all('#ascents button'))b.onclick=()=>tryRecord(+b.dataset.start/30);
 $('#stepBack').onclick=()=>tryRecord(record-1);
 $('#stepNext').onclick=()=>tryRecord(record+1);
 $('#restoreTrip').onclick=()=>{
  if(!trip)return;
  clearNotice();
  h.restore(trip.save);light(trip.light);h.auto=trip.auto;
  trip=null;record=null;
  $('#reviewBar').hidden=true;$('#hud').classList.remove('preview');
  save();update(true);w.refresh();viewport.focus({preventScroll:true});
  toast('已返回原进度',nodes[h.checkpoint].name);
 };
 function pick(id,refocus=false){
  choice=id;
  if(refocus)zoom=nodes[id].z>=nodes.canglong.z?1:0;
  for(const b of all('[data-map]'))b.classList.toggle('active',+b.dataset.map===zoom);
  for(const b of all('#stops button')){
   const key=b.dataset.id,visited=h.marks.has(key);
   b.classList.toggle('active',key===id);b.setAttribute('aria-pressed',String(key===id));
   b.classList.toggle('checked',visited);
   if(summits[key])b.querySelector('em').textContent=visited?'已盖印':'主峰';
  }
  const n=nodes[id],peak=summits[id],here=HuaTrail.dist(h.pos,n)<1.3;
  $('#selection strong').textContent=n.name+(peak?' · '+peak.alias:'');
  $('#selection small').textContent=(peak?.elevation??Math.round(n.y))+' m';
  $('#selection div').textContent=notes[id]||'';
  $('#navigate').disabled=here;
  $('#navigate').textContent=here?'已在此处':'设为目标';
  $('#revisit').hidden=here||!h.marks.has(id);
  map.large(zoom,id);
 }
 for(const id of Object.keys(notes)){
  const b=document.createElement('button');b.dataset.id=id;
  b.innerHTML='<span></span><small></small>';
  if(summits[id]){
   b.className='peak';
   b.prepend(document.createElement('em'));
  }
  b.querySelector('span').textContent=nodes[id].name;
  b.onclick=()=>pick(id,true);$('#stops').appendChild(b);
 }
 function revealChoice(){
  const list=$('#stops'),b=list.querySelector('.active');
  if(b)list.scrollTop=b.offsetTop-(list.clientHeight-b.offsetHeight)*.5;
 }
 function chart(){
  open(atlas);
  for(const b of all('#stops button')){
   const id=b.dataset.id,d=Math.max(HuaTrail.dist(h.pos,nodes[id]),road.navigate(h.pos,id).remaining);
   b.querySelector('small').textContent=d<1.3?'此处':length(d);
  }
  pick(h.goal,true);revealChoice();
 }
 for(const b of all('[data-map]'))b.onclick=()=>{zoom=+b.dataset.map;pick(choice)};
 $('#chart').onclick=$('#radar').onclick=chart;
 $('#navigate').onclick=()=>{h.select(choice);close(atlas,false);save();toast('目的地已设置','前往'+nodes[choice].name)};
 $('#revisit').onclick=()=>{if(h.revisit(choice)){close(atlas,false);save()}};
 $('#pause').onclick=()=>open(menu);
 $('#resume').onclick=()=>close(menu);
 $('#explore').onclick=()=>close(finish,false);
 function reset(dialog){h.reset();close(dialog,false);save();toast('重新出发','玉泉院')}
 $('#newGame').onclick=e=>{
  if(trip){close(menu,false);tryRecord(record)}
  else if(e.currentTarget.dataset.confirm)reset(menu);
  else{e.currentTarget.dataset.confirm='yes';e.currentTarget.textContent='确认重登'}
 };
 $('#again').onclick=()=>reset(finish);
 $('#resetPos').onclick=()=>{h.respawn();close(menu,false);save()};
 $('#fullscreen').onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
  catch{$('#fullscreen').textContent='暂不支持'}
 };
 function follow(){holds.clear();drag=null;h.auto=!h.auto;update(true);w.refresh()}
 $('#follow').onclick=follow;
 function pace(){holds.clear();drag=null;h.cycle();if(!h.auto)h.auto=true;update(true);w.refresh()}
 $('#pace').onclick=pace;
 $('#orient').onclick=()=>{h.aim();update(true);w.touch()};
 function hide(){const hud=$('#hud');hud.hidden=!hud.hidden;$('#recoverHud').hidden=!hud.hidden}
 $('#recoverHud').onclick=hide;
 for(const b of all('#controls button,#recoverHud,#run')){
  b.addEventListener('click',()=>viewport.focus({preventScroll:true}));
 }
 function stop(){clearKeys();h.auto=false;restoreAuto=false;save();if(ready){update(true);w.refresh()}}
 addEventListener('blur',stop);addEventListener('pagehide',save);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
 addEventListener('resize',()=>{if(atlas.open)map.large(zoom,choice);if(ready)update(true)});
 function hold(id,side,y=0){
  holds.set(id,{side,y,tug:0});
  h.grasp(side);w.touch();
 }
 for(const b of pads){
  b.onpointerdown=e=>{
   if(e.button||paused)return;
   e.preventDefault();b.setPointerCapture(e.pointerId);
   hold(e.pointerId,+b.dataset.pull,e.clientY);
   viewport.focus({preventScroll:true});
  };
  b.onpointermove=e=>{
   const grip=holds.get(e.pointerId);
   if(grip)grip.tug=Math.max(0,Math.min(1,(e.clientY-grip.y)/74));
  };
  b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>holds.delete(e.pointerId);
  b.onclick=e=>{if(e.detail===0&&!paused)h.grasp(+b.dataset.pull)};
 }
 addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey||!ready)return;
  const k=e.code;
  if(k==='KeyJ'&&e.target.tagName!=='INPUT'&&!e.repeat){
   e.preventDefault();
   if(journal.open)close(journal);else if(!paused)book();
   return;
  }
  if(paused){if(k==='KeyM'&&atlas.open&&!e.repeat){e.preventDefault();close(atlas)}return}
  if(k==='Escape'){e.preventDefault();if($('#hud').hidden)hide();else open(menu);return}
  if(k==='Space'&&e.target.tagName==='BUTTON')return;
  if(gripKeys[k]&&(!clasp.hidden||holds.has(k))&&!(k==='Space'&&h.auto)){
   e.preventDefault();
   if(!e.repeat)hold(k,gripKeys[k]);
   return;
  }
  if(!['KeyW','KeyS','KeyA','KeyD','KeyQ','KeyF','KeyT','KeyM','KeyH','KeyR','ShiftLeft','ShiftRight','ArrowUp','ArrowDown','ArrowRight','ArrowLeft','Space'].includes(k))return;
  e.preventDefault();if(e.repeat)return;keys.add(k);
  if(k==='KeyF'||k==='Space')follow();
  if(k==='KeyT')pace();
  if(k==='KeyQ')h.aim();
  if(k==='KeyH')hide();
  if(k==='KeyR'){clearKeys();h.respawn()}
  if(k==='KeyM')chart();
  if(/^Key[WASD]$/.test(k)){h.auto=false;move(.042)}
  update(true);w.touch();
 });
 addEventListener('keyup',e=>{keys.delete(e.code);holds.delete(e.code)});
 viewport.oncontextmenu=e=>e.preventDefault();
 function underPointer(e){
  if(clasp.hidden||h.auto||h.pull||paused)return 0;
  const side=road.grips.pick(h.pos,w.camera,e.clientX,e.clientY,innerWidth,innerHeight);
  return side&&h.available(side)?side:0;
 }
 viewport.onpointerdown=e=>{
  if(paused||drag)return;
  viewport.setPointerCapture(e.pointerId);viewport.focus({preventScroll:true});
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,side:e.button?0:underPointer(e)};
 };
 viewport.onpointermove=e=>{
  if(!drag){
   if(e.pointerType==='mouse')viewport.style.cursor=underPointer(e)?'ns-resize':'';
   return;
  }
  if(e.pointerId!==drag.id)return;
  if(drag.side){
   const down=e.clientY-drag.y,dx=e.clientX-drag.x;
   if(drag.draw==null&&Math.hypot(dx,down)<7)return;
   if(drag.draw==null&&(down<=Math.abs(dx)*.7||!h.grasp(drag.side)))drag.side=0;
   if(drag.side){
    const limit=Math.max(28,Math.min(115,innerHeight*.17,(innerHeight-drag.y)*.76));
    drag.draw=Math.max(drag.draw||0,(down-7)/limit);
    w.touch();return;
   }
  }
  const t=e.pointerType==='touch'?.0065:.0041;
  h.look((drag.x-e.clientX)*t,(drag.y-e.clientY)*t);
  drag.x=e.clientX;drag.y=e.clientY;update();w.touch();
 };
 viewport.onpointerup=viewport.onpointercancel=viewport.onlostpointercapture=e=>{
  if(drag?.id!==e.pointerId)return;
  if(drag.draw!=null&&(drag.draw<.1||e.type==='pointercancel')&&h.pull?.progress<.32)h.release();
  drag=null;viewport.style.cursor='';
 };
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
 if(touch)$('#instructions').textContent='用左下摇杆移动，拖动画面环视。按住快走加速，进入歇脚台停步可加快恢复。点罗盘箭头对准目标，点沿路行走跟随山道，摇杆可随时接管。';
 const pressed=k=>+keys.has(k);
 function move(dt){
  const grip=holds.size?[...holds.values()].at(-1):null;
  return h.tick(dt,{pull:grip?.side,tug:grip?.tug??drag?.draw,draw:drag?.draw,
    forward:pressed('KeyW')-pressed('KeyS')+stickY,right:pressed('KeyD')-pressed('KeyA')+stickX,
    turnBy:(pressed('ArrowLeft')-pressed('ArrowRight'))*1.79,tiltBy:(pressed('ArrowUp')-pressed('ArrowDown'))*1.31,
    sprint:!!(quick||pressed('ShiftLeft')||pressed('ShiftRight'))});
 }
 function tick(dt){
  if(!ready||paused)return;
  const d=h.metres,e=h.energy,y=h.pos.y;
  const moved=move(dt),animating=arms.tick(dt,h.metres-d,h.pos.y-y);
  if(moved||animating){
   moving=h.metres>d;w.touch();update();
  }else if(moving||h.energy!==e){
   moving=false;update();w.refresh();
  }
 }
 function view(cam){
  const {x,y,z}=h.pos;
  const motion=!moving||reduceMotion.matches||h.auto&&h.pace!==1?0:(h.auto?.36:1)*(1-arms.blend);
  const amplitude=h.pos.stairs?.026:.017;
  const bob=motion*amplitude*(.83*Math.sin(2*h.wave)+.17*Math.cos(h.wave));
  const lean=motion*.013*Math.sin(h.wave),cx=x-lean*Math.cos(h.yaw),cz=z+lean*Math.sin(h.yaw);
  const elevation=y+1.635+bob;
  cam.position.set(cx,elevation,cz);
  cam.lookAt(cx+Math.sin(h.yaw)*Math.cos(h.pitch),elevation+Math.sin(h.pitch),cz+Math.cos(h.yaw)*Math.cos(h.pitch));
  paving(x,z);cut(x,z);scenery(x,z);gorge(x,z);
  arms.view(cam,reduceMotion.matches);gripHud();
 }
 try{saved=JSON.parse(localStorage.getItem(key))}catch{}
 const restored=saved&&h.restore(saved);
 light(restored&&[0,1,2].includes(saved.light)?saved.light:1);
 w.game={road,hiker:h,map,view,paving,arms,get paused(){return paused},save,update};
 // The base renderer first installs its initial orbit. Acquire the camera after
 // that frame so the shared scene loader never overrides the player position.
 queueMicrotask(()=>{
  w.startWalker();ready=true;update(true);w.refresh();viewport.focus({preventScroll:true});
  const at=new URLSearchParams(location.hash.slice(1)).get('t');
  if(at!==null&&/^\d+$/.test(at)&&+at<=HuaTransect.duration)
   tryRecord(Math.min(road.log.length-1,Math.round(+at/30)));
  else if(location.hash==='#journal')book();
  else if(restored&&h.metres>1)toast('继续上次行程',nodes[h.checkpoint].name);
 });
 return {sync(){},draw(){},walk:{view,tick,leave:()=>{}},openView(){}};
};
