// All sources are local. Keep the wind running between steps, even when the
// renderer stops drawing at rest. The context is created only on a gesture.
window.HuaSound=function(button){
 'use strict';
 const key='huashan.trail.sound',Audio=window.AudioContext||window.webkitAudioContext;
 let enabled=true,ctx,master,noise,wind,breeze,altitude=-1,lastStep=-1,quiet=false;
 let brook,pan,amount=0,side=0;
 try{enabled=localStorage.getItem(key)!=='off'}catch{}
 function label(){
  button.textContent=button.disabled?'声音不可用':enabled?'声音开':'已静音';
  button.setAttribute('aria-pressed',String(enabled&&!button.disabled));
 }
 function unavailable(){
  button.disabled=true;label();
  try{ctx?.close().catch(()=>{})}catch{}
  ctx=null;
 }
 function volume(){
  if(!ctx)return;
  const t=ctx.currentTime;
  master.gain.setTargetAtTime(enabled&&!document.hidden?1:0,t,.025);
  wind.gain.setTargetAtTime((.048+.067*altitude)*(quiet?.22:1),t,.55);
  brook.gain.setTargetAtTime(amount*(quiet?.016:.071),t,.4);
 }
 function build(){
  ctx=new Audio();
  master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination);
  noise=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate);
  const samples=noise.getChannelData(0);
  for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
  const air=ctx.createBufferSource();air.buffer=noise;air.loop=true;
  breeze=ctx.createBiquadFilter();breeze.type='bandpass';breeze.Q.value=.65;
  wind=ctx.createGain();wind.gain.value=0;
  air.connect(breeze).connect(wind).connect(master);
  // The rush and the splash are two filtered bands of the same local noise.
  // The channel is left of the uphill traveller, right on the way down.
  brook=ctx.createGain();brook.gain.value=0;
  pan=ctx.createStereoPanner?.();
  if(pan)brook.connect(pan).connect(master);else brook.connect(master);
  for(const [hz,q,level] of [[665,.68,1],[2530,1.35,.43]]){
   const band=ctx.createBiquadFilter(),amp=ctx.createGain();
   band.type='bandpass';band.frequency.value=hz;band.Q.value=q;amp.gain.value=level;
   air.connect(band).connect(amp).connect(brook);
  }
  const gust=ctx.createOscillator(),drift=ctx.createGain();
  gust.frequency.value=.083;drift.gain.value=49;
  gust.connect(drift).connect(breeze.frequency);gust.start();air.start();
  altitude=0;breeze.frequency.value=175;volume();
 }
 function unlock(){
  if(!enabled||button.disabled)return;
  try{
   if(!ctx)build();
   if(ctx.state==='suspended'||ctx.state==='interrupted')ctx.resume().catch(()=>{});
  }catch{unavailable()}
 }
 button.disabled=!Audio;label();
 function gesture(e){
  if(e.target!==button)unlock();
 }
 for(const name of ['pointerdown','pointerup','keydown'])addEventListener(name,gesture,{capture:true});
 document.addEventListener('visibilitychange',volume);
 button.onclick=()=>{
  enabled=!enabled;
  try{localStorage.setItem(key,enabled?'on':'off')}catch{}
  label();unlock();volume();
 };
 // Finite sources disconnect after their short attack and exponential decay.
 function strike(source,out,t,peak,duration,offset=0,dest=master,attack=.006){
  const amp=ctx.createGain();
  amp.gain.setValueAtTime(0,t);
  amp.gain.linearRampToValueAtTime(peak,t+attack);
  amp.gain.exponentialRampToValueAtTime(.00001,t+duration);
  out.connect(amp).connect(dest);
  if(source.buffer)source.start(t,offset);else source.start(t);
  source.stop(t+duration+.01);
 }
 function audible(){return enabled&&ctx?.state==='running'&&!document.hidden}
 function contact(dest,t,type,hz,Q,level,duration,attack){
  const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
  source.buffer=noise;filter.type=type;filter.Q.value=Q;
  filter.frequency.value=hz;source.connect(filter);
  strike(source,filter,t,level,duration,Math.random()*3,dest,attack);
 }
 // One event on each change of hand contact. Keep both channels close to
 // the listener and independent of the creek panner, which follows yaw.
 const hands=new Map();
 function grip(kind,phase,side,strength=1){
  if(quiet||!audible()||!Number.isFinite(strength)||strength<=0)return;
  if(kind!=='chain'&&kind!=='rail'||!['catch','load','release'].includes(phase))return;
  const hand=side<0?-1:1,t=ctx.currentTime;
  if(!hands.has(hand)){
   const channel=ctx.createStereoPanner?.();
   if(channel){channel.pan.value=hand*.46;channel.connect(master)}
   hands.set(hand,channel||master);
  }
  const out=hands.get(hand),chain=kind==='chain',load=phase==='load',letGo=phase==='release';
  const force=Math.min(1,strength)*(.91+Math.random()*.09);
  // Cloth dragging briefly over worn metal, with a dull palm impact on
  // closing. Under load the glove damps the link held in the hand.
  const rub=letGo?1860:load?755:1350;
  contact(out,t,'bandpass',rub*(.9+Math.random()*.2),.87,force*(letGo?.034:.059),load?.175:.113,load?.023:.012);
  if(!letGo)contact(out,t,'lowpass',load?550:850,.7,force*(load?.14:.1),.127,.004);
  // Inharmonic impact modes. A rigid rail has a single muffled response.
  // Free links take up slack in sequence, then tap the next link on recoil.
  function knock(delay,gain){
   const pitch=.89+Math.random()*.22,start=t+delay,level=gain*force;
   contact(out,start,'bandpass',3070*pitch,1.1,.049*level,.046,.001);
   const modes=chain?[[1010,.011,.129],[2610,.009,.154],[4720,.005,.083]]:
                     [[436,.008,.107],[1250,.004,.081],[3310,.002,.046]];
   for(const [hz,amp,life] of modes){
    const partial=ctx.createOscillator();partial.frequency.value=hz*pitch;
    strike(partial,partial,start,amp*level,life,0,out,.001);
   }
  }
  knock(.008,load?1:letGo?.41:.64);
  if(chain){
   const delay=(letGo?.048:.022)+Math.random()*.019;
   knock(delay,load?.73:letGo?.52:.34);
   if(letGo)knock(delay+.032+Math.random()*.04,.24);
  }
 }
 function walk(h){
  if(!ctx||!enabled)return;
  const a=Math.max(0,Math.min(1,(h.pos.y-420)/1650));
  if(Math.abs(a-altitude)>.003){
   altitude=a;breeze.frequency.setTargetAtTime(175+385*a,ctx.currentTime,1.1);volume();
  }
  const {edge,s=0}=h.pos,wet=edge?.creek?.(s)||0;
  const level=wet*(.81+.13*Math.sin(.71*s)+.13*Math.sin(.35*s));
  if(Math.abs(level-amount)>.018||!wet&&amount){amount=level;volume()}
  if(wet&&pan){
   const p=edge.at(s),direction=.59*(p.rx*Math.cos(h.yaw)-p.rz*Math.sin(h.yaw));
   if(Math.abs(side-direction)>.018)pan.pan.setTargetAtTime(side=direction,ctx.currentTime,.14);
  }
  const step=Math.floor(h.wave/Math.PI);
  if(step===lastStep)return;
  const first=step===0||lastStep<0;lastStep=step;
  if(first||quiet||!audible()||h.auto&&h.pace>1)return;
  const {floor,stairs,grade}=h.pos,time=ctx.currentTime;
  const foot=(step%2?.96:1.03)*(.93+Math.random()*.14);
  const impact=foot*(stairs?1.08:1)*(.97+.13*Math.min(1,Math.abs(grade)));
  const tread=(type,hz,Q,level,duration,delay=0)=>
   contact(master,time+delay,type,hz*foot,Q,level*impact,duration);
  if(floor==='wood'){
   tread('bandpass',263,2.8,.32,.219);
   tread('bandpass',596,4.2,.106,.133,.008);
   tread('lowpass',1950,.6,.062,.096,.014);
  }else{
   tread('lowpass',floor==='cut'?740:996,.58,.171,.149);
   if(floor==='cobble')tread('bandpass',2680,.94,.048,.171,.041);
   else tread('bandpass',1550,1.09,.052,.099,.018);
   if(floor==='cut')tread('bandpass',862,1.1,.043,.174,.076);
  }
 }
 function chime(kind){
  if(!audible())return;
  const notes=kind==='finish'?[392,587.33,659.26,880,987.77]:kind==='peak'?[523.25,784]:[659.26];
  const now=ctx.currentTime;
  notes.forEach((hz,i)=>{
   for(const [ratio,gain] of [[1,1],[2.01,.23],[3.93,.085]]){
    const partial=ctx.createOscillator();
    partial.frequency.value=hz*ratio;
    strike(partial,partial,now+i*.145,.052*gain,(kind==='visit'?1.15:2.5)/Math.sqrt(ratio));
   }
  });
 }
 return {walk,chime,grip,pause(v){quiet=v;volume()}};
};
