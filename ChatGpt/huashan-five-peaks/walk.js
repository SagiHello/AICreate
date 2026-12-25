'use strict';
// Each walk follows the same stair profile as the corresponding game asset.
window.setupRidgeWalk=function(w,onEnter,onLeave){
 const {ridge,state,course}=w,ridgeWalker=ridge.walker();
 let walker=ridgeWalker,local=false,steps=ridge.steps;
 const leg=course.legs.find(t=>t.id===ridge.data.segmentId);
 const scrub=$('#stepRange'),hint=$('#walkHint'),turn=$('#turnAround');
 scrub.max=ridge.steps;
 const keys=new Set(),holds=new Map();
 let yaw=0,pitch=0,back=false;
 const canContinue=()=>local&&walker.site==='blade'&&walker.current.finished;
 function advanceWest(){
  if(!canContinue())return false;
  reset();walker=w.approaches.west;steps=walker.steps;
  yaw=pitch=0;back=false;
  show(true);seek(0);w.touch();
  return true;
 }
 const reset=()=>{keys.clear();holds.clear()};
 function display(){
  const s=walker.current;
  if(!local)state.track=leg.start+s.legMetres;
  const n=Math.floor(s.step+.001);
  $('#walkMeter').textContent=n+' / '+steps+' 级 · '+Math.round(s.position[1])+' m';
  scrub.value=n;scrub.setAttribute('aria-valuetext','第 '+n+' 级，共 '+steps+' 级');
  hint.textContent=local?
   (s.finished?'已到达本段终点':n===0?'拖动环视 · 按住 W / S 移动':'已走 '+s.metres.toFixed(1)+' 米'):
   s.finished?'抵达平台 · 上升 122 米':n===0?'拖动环视 · 按住 W / S 移动':'已上升 '+(s.position[1]-ridge.data.ramp[0][1]).toFixed(1)+' 米';
  if(local){
   $('#stepUp span').textContent=canContinue()?'去斧劈石':'前进';
   $('#stepUp').setAttribute('aria-label',canContinue()?'继续前往斧劈石':'按住前进');
   if(canContinue())hint.textContent='到达屈岭尽头 · 再按 W 继续';
  }
  turn.querySelector('span').textContent=local?(back?'转回前方':'转身回望'):(back?'面向上坡':'回望北峰');
  w.refresh();
 }
 function seek(n){
  walker.seek(n);display();
 }
 function show(active){
  document.body.classList.toggle('walking',active);
  document.body.classList.toggle('local-walk',!!(active&&local));
  $('#walkbar').hidden=!active;
  $('#trip').hidden=active||!state.route;
  $('#marks').hidden=active;
  if(!active)return;
  $('#walkName').textContent=local?walker.name:'苍龙岭';
  $('#leaveWalk span').textContent=local?'返回景点':'返回路线';
  for(const [button,action] of [['#stepDown',local?'后退':'下行'],['#stepUp',local?'前进':'上行']]){
   $(button+' span').textContent=action;$(button).setAttribute('aria-label','按住'+action);
  }
  scrub.max=steps;
 }
 function enter(site){
  if(state.walking)return;
  if(site&&!Object.hasOwn(w.approaches,site))throw new Error('Unknown walk');
  local=!!site;walker=local?w.approaches[site]:ridgeWalker;
  steps=local?walker.steps:ridge.steps;
  reset();
  const offset=state.track-leg.start-ridge.data.lead;
  const step=!local&&offset>=0&&offset<=ridge.data.length ? offset/ridge.data.length*ridge.steps:0;
  if(!local)onEnter();
  w.startWalker();show(true);
  yaw=pitch=0;back=false;
  seek(step);viewport.focus({preventScroll:true});
 }
 function leave(refocus=true){
  if(!state.walking)return;
  reset();w.stopWalker();show(false);
  if(refocus&&!local)onLeave();
 }
 function look(dx,dy){
  yaw-=dx*.0046;pitch=clamp(pitch+dy*.0042,-1.85,1.9);w.touch();
 }
 function view(camera){
  const pos=walker.current,k=clamp((pos.step-steps+19)/19,0,1);
  const landing=k*k*(3-2*k);
  const end=local?({east:[-.261,.602],west:[-1.024,.327],chessRock:[.25,.126],northRidge:[.18,.029],eastRidge:[0,-.17],middle:[.014,.235],southPass:[-1.153,-.132]})[walker.site]:null;
  const angle=end?.[0]??0,lift=end?.[1]??0;
  const dir=pos.yaw+yaw+(local?angle:.15)*landing+(back?Math.PI:0);
  const tilt=local?Math.atan(pos.grade)*(back?-1:1)*.86-.142+.121*(back?0:landing)+(back?-1:1)*lift*landing:
   back?-.42:Math.atan(pos.grade)-.21-.79*landing;
  const theta=clamp(pitch+tilt,-1.49,1.49);
  const [x,y,z]=pos.position;
  const bob=w.filmQuality?0:.012*Math.sin(2*Math.PI*pos.step);
  camera.position.set(x,y+1.58+bob,z);
  camera.lookAt(x+Math.sin(dir)*Math.cos(theta),camera.position.y+Math.sin(theta),z+Math.cos(dir)*Math.cos(theta));
 }
 function tick(dt){
  const up=keys.has('w')||keys.has('arrowup'),down=keys.has('s')||keys.has('arrowdown');
  const speed=keys.has('shift')?10:3.4;
  let axis=+up-+down;
  for(const d of holds.values())axis+=d;
  const turnAxis=+(keys.has('a')||keys.has('arrowleft'))-+(keys.has('d')||keys.has('arrowright'));
  if(turnAxis){yaw+=turnAxis*dt*1.28;w.touch()}
  if(axis){
   const old=walker.current.step;
   walker.move(clamp(axis,-1,1)*speed*dt);
   if(walker.current.step!==old){w.touch();display()}
  }
 }
 for(const [id,d] of [['#stepDown',-1],['#stepUp',1]]){
  const button=$(id);
  button.oncontextmenu=e=>e.preventDefault();
  button.onpointerdown=e=>{
   if(d>0&&advanceWest())return;
   button.setPointerCapture(e.pointerId);holds.set(e.pointerId,d);
   walker.move(d);display();w.touch();
  };
  button.onpointercancel=button.onlostpointercapture=button.onpointerup=e=>holds.delete(e.pointerId);
  button.onclick=e=>{if(e.detail===0){if(d>0&&advanceWest())return;walker.move(d);display()}};
 }
 scrub.oninput=()=>{reset();seek(+scrub.value);w.touch()};
 turn.onclick=()=>{yaw=pitch=0;back=!back;display()};
 $('#walkStart').onclick=()=>enter();
 $('#leaveWalk').onclick=()=>leave();
 addEventListener('blur',reset);
 document.addEventListener('visibilitychange',reset);
 addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
 function keydown(e){
  const key=e.key.toLowerCase();
  if(key==='escape'){e.preventDefault();leave();return}
  if(e.target===scrub&&key.startsWith('arrow'))return;
  if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift'].includes(key)){
   e.preventDefault();
   if(!keys.has(key)&&!e.repeat&&['w','s','arrowup','arrowdown'].includes(key)){
    if((key==='w'||key==='arrowup')&&advanceWest())return;
    walker.move(key==='w'||key==='arrowup'?1:-1);display();
   }
   keys.add(key);
  }
 }
 function wheel(e){
  walker.move(clamp(-e.deltaY*.036,-12,12));w.touch();display();
 }
 const controls={enter,leave,view,tick,look,wheel,seek,keydown,reset,
  get current(){return walker.current},save:()=>walker.save(),
  get site(){return local?walker.site:'ridge'},get back(){return back},
  get name(){return local?walker.name:'苍龙岭'},
  restore(saved){
   const site=saved?.kind==='approach-v1'?saved.site:null;
   if(state.walking&&this.site!==(site||'ridge'))leave(false);
   if(!state.walking){
    if(site){
     const v=HuashanSites.views[HuashanApproach.tours[site].view];
     w.select(w.ids.indexOf(v.area),true);
    }
    enter(site);
   }
   walker.restore(saved);display();
  }};
 w.walk=controls;
 return controls;
};
