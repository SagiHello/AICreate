// Horizontal movement is integrated in world space. Only height and the
// walkable boundary come from the path. Guidance is optional.
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./trail.js'));
 else root.HuaHiker=factory(root.HuaTrail);
})(globalThis,({peaks,dist,clamp,itinerary})=>{

 const turn=a=>Math.atan2(Math.sin(a),Math.cos(a));
 function create(road,onEvent=()=>{}){
  const {nodes,ground,navigate}=road;
  let loc,yaw,pitch,goal,pace,auto,marks,checkpoint,won,targeted,elapsed,metres,uphill,energy,wave,rest,manualLook,clock;
  function fix(n){
   loc=ground(n.x,n.z);
   if(!loc)throw Error('Missing walking surface '+n.id);
   wave=0;manualLook=0;pitch=n.id==='start'?.162:0;
  }
  function choose(){
   return itinerary.find(n=>!marks.has(n))||'jinsuo';
  }
  function reset(){
   auto=targeted=won=false;pace=1;energy=1;uphill=metres=elapsed=clock=0;rest=false;
   marks=new Set(['start']);goal='yuquan';checkpoint='start';fix(nodes.start);
   yaw=Math.atan2(nodes.yuquan.x-loc.x,nodes.yuquan.z-loc.z);
  }
  function aim(assist=true){
   const {aim,remaining}=navigate(loc,goal,3.5);
   yaw=Math.atan2(aim.x-loc.x,aim.z-loc.z);
   pitch=remaining>1?Math.atan2(aim.y-loc.y,Math.max(dist(aim,loc),.01))*.78-.115:0;
   if(assist)manualLook=0;
  }
  function respawn(){
   auto=false;fix(nodes[checkpoint]);if(checkpoint!=='start')aim();else yaw=Math.atan2(nodes.yuquan.x-loc.x,nodes.yuquan.z-loc.z);
   energy=1;rest=false;onEvent('return',checkpoint);
  }
  function select(id){
   if(!nodes[id])return false;
   if(dist(nodes[id],loc)<1.3)return false;
   goal=id;targeted=true;auto=false;aim();return true;
  }
  function arrive(){
   for(const n of road.stops){
    if(n.id==='start'||(loc.edge.a!==n.id&&loc.edge.b!==n.id))continue;
    const d=loc.edge.a===n.id?loc.s:loc.edge.length-loc.s;
    if(d>1.1)continue;
    const fresh=!marks.has(n.id),isGoal=n.id===goal;
    marks.add(n.id);
    if(n.id!==checkpoint){checkpoint=n.id;onEvent(fresh?'visit':'pass',n.id)}
    if(isGoal){
     if(targeted){auto=false;targeted=false}
     goal=choose();
     if(goal===n.id){goal='start';auto=false;targeted=true}
    }
    if(!won&&peaks.every(k=>marks.has(k))){
     won=true;auto=false;targeted=false;goal='jinsuo';onEvent('won',n.id);
    }
   }
   if(goal==='start'&&loc.edge.a==='start'&&loc.s<=1.1){
    checkpoint='start';auto=false;goal=choose();targeted=false;onEvent('pass','start');
   }
  }
  function move(dx,dz){
   const tryAt=(x,z)=>{
    const q=ground(x,z);
    if(!q||Math.abs(q.y-loc.y)>.58)return false;
    const d=dist(loc,q);
    if(d<1e-6)return false;
    metres+=d;uphill+=Math.max(0,q.y-loc.y);
    wave+=d*4.1;loc=q;arrive();return true;
   };
   if(tryAt(loc.x+dx,loc.z+dz))return true;
   // Slide parallel to the parapet; do not snap the player onto a centreline.
   const p=loc.edge.at(loc.s),dot=dx*p.rz-dz*p.rx;
   if(Math.abs(dot)>.0001&&tryAt(loc.x+p.rz*dot,loc.z-p.rx*dot))return true;
   return false;
  }
  function tick(dt,input={}){
   let {forward=0,right=0,turnBy=0,tiltBy=0,sprint=false}=input;
   const mag=Math.hypot(forward,right);
   if(mag>.01)auto=false;
   if(turnBy||tiltBy)look(turnBy*dt,tiltBy*dt);
   manualLook=Math.max(0,manualLook-dt);
   const run=sprint&&!rest&&mag>.05;
   if(run){energy=Math.max(0,energy-.085*dt);if(energy===0)rest=true}
   else {energy=Math.min(1,energy+dt*(mag>.1?.068:.18));if(energy>.25)rest=false}
   if(!auto&&mag<=.01)return !!(turnBy||tiltBy);
   const assisted=auto,prev=metres;
   elapsed+=dt;
   let time=dt*(assisted?pace:1),n=0;
   if(auto&&manualLook<=0){
    const {aim:a,remaining}=navigate(loc,goal,Math.min(6,3.4+.1*pace));
    const slope=Math.atan2(a.y-loc.y,Math.max(.01,dist(a,loc)));
    if(remaining>.65){
     yaw+=turn(Math.atan2(a.x-loc.x,a.z-loc.z)-yaw)*(1-Math.exp(-dt*(7+pace*.9)));
     const angle=clamp(slope*.91-.117,-1.12,1);
     pitch+=(angle-pitch)*(1-Math.exp(-dt*(4+.54*pace)));
    }
   }
   while(time>1e-5&&n++<240){
    let dx,dz;
    if(assisted){
     if(!auto)break;
     const guide=navigate(loc,goal,.32);
     if(guide.remaining<=1.1){const before=goal;arrive();if(!auto||before!==goal)continue}
     const d=dist(guide.aim,loc);
     if(d<1e-5){auto=false;break}
     dx=(guide.aim.x-loc.x)/d;dz=(guide.aim.z-loc.z)/d;
    }else{
     const k=1/Math.max(1,mag);
     dx=(Math.sin(yaw)*forward-Math.cos(yaw)*right)*k;
     dz=(Math.cos(yaw)*forward+Math.sin(yaw)*right)*k;
    }
    const h=ground(loc.x+dx*.21,loc.z+dz*.21),g=h?Math.abs(h.y-loc.y)/.21:0;
    const speed=(assisted?2.55:run?4.85:2.42)/Math.sqrt(1+g*g*.95);
    const d=Math.min(.15,speed*time);
    if(d<1e-6)break;
    const moved=move(dx*d,dz*d);
    time-=d/speed;
    if(!moved){if(assisted){auto=false;onEvent('blocked',checkpoint)}break}
   }
   if(metres>prev&&clock+.11<elapsed)clock=elapsed;
   return true;
  }
  function look(dx,dy){
   yaw=turn(yaw+dx);pitch=clamp(pitch+dy,-1.39,1.39);manualLook=2.4;
  }
  function save(){return {v:1,x:loc.x,z:loc.z,yaw,pitch,goal,checkpoint,marks:[...marks],targeted,won,elapsed,metres,uphill,energy,pace}}
  function restore(r){
   if(r?.v!==1||!Object.hasOwn(nodes,r.goal)||!Object.hasOwn(nodes,r.checkpoint)||!Array.isArray(r.marks)||
    !r.marks.includes(r.checkpoint)||!r.marks.every(id=>Object.hasOwn(nodes,id))||
    ![r.x,r.z,r.yaw,r.pitch,r.metres,r.elapsed,r.uphill,r.energy].every(Number.isFinite)||
    Math.min(r.metres,r.elapsed,r.uphill)<0||!ground(r.x,r.z))return false;
   reset();loc=ground(r.x,r.z);marks=new Set(r.marks);yaw=turn(r.yaw);pitch=clamp(r.pitch,-1.39,1.39);
   goal=r.goal;targeted=!!r.targeted;won=peaks.every(k=>marks.has(k));
   checkpoint=r.checkpoint;energy=clamp(r.energy,0,1);
   metres=r.metres;elapsed=r.elapsed;uphill=r.uphill;pace=[1,4,12,24].includes(r.pace)?r.pace:1;
   return true;
  }
  reset();
  return {tick,save,restore,reset,select,respawn,look,aim,
   get pos(){return loc},get yaw(){return yaw},get pitch(){return pitch},
   get energy(){return energy},get wave(){return wave},get goal(){return goal},
   get auto(){return auto},set auto(v){auto=!!v;manualLook=0},
   get pace(){return pace},cycle(){pace=({1:4,4:12,12:24,24:1})[pace];return pace},
   get marks(){return marks},get checkpoint(){return checkpoint},get won(){return won},
   get metres(){return metres},get elapsed(){return elapsed},get uphill(){return uphill},
   guide:()=>navigate(loc,goal)};
 }
 return {create,turn};
});
