// Horizontal movement is integrated in world space. Only height and the
// walkable boundary come from the path. Guidance is optional.
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./trail.js'),require('./grip.js'));
 else root.HuaHiker=factory(root.HuaTrail,root.HuaGrip);
})(globalThis,({peaks,dist,clamp,itinerary},grips)=>{

 const turn=a=>Math.atan2(Math.sin(a),Math.cos(a));
 const gatePitch=.162;
 // Horizontal metres/second. A vertical metre costs more on the way up,
 // while steep descents shorten the stride to find each worn tread.
 function walkingSpeed(g,loc,assisted,sprint){
  const slope=Math.min(1.43,Math.abs(g)),up=g>0;
  const load=1+slope*((up?1.52:.92)+slope*(up?1.94:2.16));
  const footing=loc.floor==='cut'?1+.24*slope:loc.floor==='wood'?1.038:
   loc.stairs?1.067:loc.floor==='cobble'?1.017:1;
  const normal=assisted?1.96:loc.floor==='court'?1.88:1.74;
  const boost=sprint?1+1.19*Math.max(0,1-slope*1.28)**1.7:1;
  return normal*boost/(load*footing);
 }
 // The left-hand side stair has a continuous low chain. The right-hand
 // stair has a drain, which can be crossed at walking speed.
 const inChain=q=>q.lane===-1&&Math.abs(q.lateral+q.w-1.091)<.205;
 const aside=(p,x)=>({x:p.x+x*p.rx,z:p.z+x*p.rz});
 function create(road,onEvent=()=>{},onGrip=()=>{}){
  const {nodes,ground,navigate}=road;
  let pulling=null,lastSide=0,waiting=0;
  function release(){
   pulling=null;waiting=lastSide=0;
  }
  let videoTime=null;
  let loc,yaw,pitch,goal,pace,auto,marks,checkpoint,won,targeted,elapsed,metres,uphill,energy,wave,rest,manualLook;
  function fix(n){
   release();
   videoTime=null;
   loc=ground(n.x,n.z);
   if(!loc)throw Error('Missing walking surface '+n.id);
   wave=0;manualLook=0;pitch=n.id==='start'?gatePitch:0;
  }
  function advance(id){
   if(targeted)auto=false;
   targeted=false;
   goal=itinerary.find(n=>!marks.has(n))||'jinsuo';
   if(goal===id){goal='start';auto=false;targeted=true}
  }
  function reset(){
   auto=targeted=won=false;pace=1;energy=1;uphill=metres=elapsed=0;rest=false;
   marks=new Set(['start']);goal='yuquan';checkpoint='start';fix(nodes.start);
   yaw=Math.atan2(nodes.yuquan.x-loc.x,nodes.yuquan.z-loc.z);
  }
  function trailPitch(a){
   const slope=Math.atan2(a.y-loc.y,Math.max(.01,dist(a,loc)));
   // Hold the opening view of the plaque, then ease back to the trail grade.
   const lift=loc.edge.a==='start'&&goal!=='start'?gatePitch*clamp((loc.edge.length-loc.s)/6,0,1):0;
   const toe=loc.edge.a==='start'?0:.101+.069*Math.max(0,-slope);
   return clamp(slope*(slope<0?.91:.82)+lift-toe,-1.12,1);
  }
  function aim(assist=true){
   const {aim,remaining}=navigate(loc,goal,3.5);
   yaw=Math.atan2(aim.x-loc.x,aim.z-loc.z);
   pitch=remaining>1?trailPitch(aim):0;
   if(assist)manualLook=0;
  }
  function revisit(id){
   if(!marks.has(id)||!Object.hasOwn(nodes,id))return false;
   auto=false;checkpoint=id;fix(nodes[id]);
   if(goal===id)advance(id);
   aim();onEvent('return',id);return true;
  }
  function respawn(){
   energy=1;rest=false;revisit(checkpoint);
  }
  function select(id){
   if(!nodes[id])return false;
   if(dist(nodes[id],loc)<1.3)return false;
   release();goal=id;targeted=true;auto=false;videoTime=null;aim();return true;
  }
  // On wide landings the projected distance alone may be zero even when
  // standing several metres to the side of a selected destination.
  function reached(n,d){
   return d<=1.1&&(!auto||n.id!==goal||dist(loc,n)<1.3);
  }
  function arrive(){
   for(const n of road.stops){
    if(n.id==='start'||(loc.edge.a!==n.id&&loc.edge.b!==n.id))continue;
    const d=loc.edge.a===n.id?loc.s:loc.edge.length-loc.s;
    if(!reached(n,d))continue;
    const fresh=!marks.has(n.id),isGoal=n.id===goal;
    marks.add(n.id);
    if(n.id!==checkpoint){checkpoint=n.id;onEvent(fresh?'visit':'pass',n.id)}
    if(isGoal&&!(videoTime!==null&&n.id==='west'))advance(n.id);
    if(!won&&peaks.every(k=>marks.has(k))){
     won=true;auto=videoTime!==null;targeted=false;goal=auto?'west':'jinsuo';onEvent('won',n.id);
    }
   }
   if(goal==='start'&&loc.edge.a==='start'&&reached(nodes.start,loc.s)){
    checkpoint='start';auto=false;advance('start');onEvent('pass','start');
   }
  }
  function move(dx,dz,guide,running){
   const tryAt=(x,z)=>{
    const q=ground(x,z);
    if(!q||inChain(q)||Math.abs(q.y-loc.y)>.58)return false;
    const d=dist(loc,q);
    if(d<1e-6)return false;
    const rise=q.y-loc.y;
    metres+=d;uphill+=Math.max(0,rise);
    // Count a footfall by actual travel, including sideways movement. On
    // steep fitted stairs match the real tread interval, not a fixed timer.
    const stride=running?1.05:q.stairs?.63:q.floor==='cobble'?.705:.754;
    const vertical=q.stairs&&q.run<.63&&Math.abs(q.grade)>.24?
     Math.abs(rise)/Math.max(.115,Math.abs(q.grade*q.run)):Math.abs(rise)/.203;
    wave+=Math.PI*Math.max(d/stride,vertical);
    loc=q;arrive();return true;
   };
   if(tryAt(loc.x+dx,loc.z+dz))return true;
   const p=loc.edge.at(loc.s),dot=dx*p.rz-dz*p.rx;
   if(loc.lane===-1&&Math.abs(dot)>.0001){
    // Slide parallel to the divider. Preserve the chosen side in a bend.
    const a=loc.edge.at(loc.s+dot),b=aside(a,loc.sideStep?Math.min(loc.lateral,1.091-a.w-.218):
     Math.max(loc.lateral,1.091-a.w+.218));
    const k=Math.min(1,Math.hypot(dx,dz)/(dist(b,loc)||1));
    if(tryAt(loc.x+(b.x-loc.x)*k,loc.z+(b.z-loc.z)*k))return true;
   }
   if(guide){
    // A chord across a tight bend can leave the walkable strip. Shorten the
    // lead, then try just the lateral correction, still within one step.
    const step=Math.hypot(dx,dz);
    for(const a of [guide.at(step*.5),p]){
     const k=Math.min(1,step/(dist(a,loc)||1));
     if(tryAt(loc.x+(a.x-loc.x)*k,loc.z+(a.z-loc.z)*k))return true;
    }
   }
   // Manual movement can slide along a parapet without being pulled inwards.
   if(Math.abs(dot)>.0001&&tryAt(loc.x+p.rz*dot,loc.z-p.rx*dot))return true;
   return false;
  }
  // Only an isolated notebook visit can opt into the recorded pace. Follow
  // the marked course between samples, including the three return legs.
  // Route changes and free walking give control back to the ordinary hiker.
  function sync(time){
   if(!Number.isFinite(time)||time<0||time>road.reference.duration)return false;
   const {edge,s}=road.reference.at(time);
   if(dist(edge.at(s),loc)>.15)return false;
   release();videoTime=time;aim();
   const sight=road.reference.view(time);
   if(sight){
    yaw+=turn(sight.yaw-yaw)*sight.weight;
    pitch+=(sight.pitch-pitch)*sight.weight;
   }
   return true;
  }
  function followRecord(seconds){
   const finish=road.reference.duration,end=Math.min(videoTime+seconds,finish);
   while(videoTime<end){
    const next=Math.min(videoTime+.032,end),{edge,s}=road.reference.at(next);
    const p=edge.at(s),d=dist(p,loc);
    if(d>.000001&&!move(p.x-loc.x,p.z-loc.z,null,d>2.36*(next-videoTime))){
     auto=false;videoTime=null;onEvent('blocked',checkpoint);break;
    }
    videoTime=next;
   }
   if(videoTime===finish){auto=false;goal='jinsuo';onEvent('endRecord','west');videoTime=null}
  }
  // A tap commits exactly one tread. A second hand can queue the next
  // reach. Only the loaded part of a stroke raises the player's body.
  function available(side){
   if(!road.grips||!loc.edge.points[0].gripLine)return null;
   const p=loc.edge.at(loc.s);
   if(p.rz*Math.sin(yaw)-p.rx*Math.cos(yaw)<.48)return null;
   return road.grips.find(loc,side);
  }
  function grasp(side=2){
   if(pulling){waiting=side;return true}
   if(rest)return false;
   const which=side===2?(lastSide?-lastSide:loc.lateral>.12?1:-1):side;
   const g=available(which)||(side===2&&available(-which));
   if(!g)return false;
   auto=false;videoTime=null;
   pulling=grips.stroke(loc,g,lastSide,energy);
   lastSide=g.side;manualLook=0;
   return true;
  }
  function climb(dt,held,boost,draw){
   let t=dt;
   while(t>1e-6&&pulling){
    const a=pulling,speed=(1+.38*clamp(boost,0,1))/a.duration;
    // Dragging the actual chain takes up the slack first. The foot stays
    // low until the user pulls down. A partial stroke can pause under load.
    const stop=draw==null?1:.29+.71*clamp(draw,0,1);
    const slice=Math.min(t,Math.max(0,stop-a.progress)/speed);
    if(slice<1e-9){elapsed+=t;break}
    elapsed+=slice;t-=slice;
    const old=a.progress,u=a.progress=Math.min(1,old+slice*speed);
    a.force=grips.force(u)*a.strength;a.phase=grips.phase(u);
    for(const [threshold,phase] of [[.24,'catch'],[.36,'load'],[.84,'release']]){
     if(old<threshold&&u>=threshold)onGrip(a.kind,phase,a.side,a.strength);
    }
    const point=grips.ease((u-.322)/.54),p=a.edge.at(a.from+(a.to-a.from)*point);
    const target=aside(p,a.lateral*(1-.67*point));
    if(point>0&&dist(loc,target)>.000002&&!move(target.x-loc.x,target.z-loc.z,null,false)){
     release();return true;
    }
    if(manualLook<=0){
     const turnBy=turn(Math.atan2(p.rz,-p.rx)-yaw);
     yaw+=clamp(turnBy*(1-Math.exp(-slice*6)),-slice*1.78,slice*1.78);
     pitch+=(trailPitch(a.edge.at(loc.s+2.4))-pitch)*(1-Math.exp(-slice*4));
    }
    energy=Math.max(0,energy-a.cost*(point-grips.ease((old-.322)/.54)));
    if(u<.999999)break;
    pulling=null;
    const next=waiting||held;waiting=0;
    if(energy===0){rest=true;break}
    if(next)grasp(next);
   }
   return true;
  }
  function tick(dt,input={}){
   let {forward=0,right=0,turnBy=0,tiltBy=0,sprint=false}=input;
   const mag=Math.hypot(forward,right);
   if(mag>.01){auto=false;videoTime=null}
   if(turnBy||tiltBy)look(turnBy*dt,tiltBy*dt);
   manualLook=Math.max(0,manualLook-dt);
   if(pulling&&(forward<-.05||Math.abs(right)>.15))release();
   if(input.pull&&!pulling&&forward>=0&&Math.abs(right)<=.15)grasp(input.pull);
   if(pulling)return climb(dt,input.pull,input.tug||0,input.draw);
   if(mag>.01||auto)lastSide=0;
   const run=sprint&&!rest&&mag>.05;
   const moving=auto||mag>.01,before=metres,oldY=loc.y;
   if(!moving){energy=Math.min(1,energy+dt*(loc.bay?.32:.18));if(energy>.25)rest=false}
   if(!auto&&mag<=.01)return !!(turnBy||tiltBy);
   const assisted=auto;
   elapsed+=dt;
   let time=dt*(assisted?pace:1),n=0;
   if(auto&&manualLook<=0){
    const {aim:a,remaining}=navigate(loc,goal,Math.min(6,3.4+.1*pace));
    const sight=videoTime!==null&&road.reference.view(videoTime);
    if(remaining>.65||sight){
     let heading=remaining>.65?Math.atan2(a.x-loc.x,a.z-loc.z):yaw;
     let angle=remaining>.65?trailPitch(a):pitch;
     if(sight){
      heading+=turn(sight.yaw-heading)*sight.weight;
      angle+=(sight.pitch-angle)*sight.weight;
     }
     // A summit can move the next target directly behind the walker.
     // Bound the angular speed independently of framerate, including the
     // first frame after returning from free look.
     const limit=dt*1.52*Math.sqrt(pace);
     yaw+=clamp(turn(heading-yaw)*(1-Math.exp(-dt*(7+pace*.9))),-limit,limit);
     pitch+=clamp((angle-pitch)*(1-Math.exp(-dt*(4+.54*pace))),-.75*limit,.75*limit);
    }
   }
   if(assisted&&videoTime!==null){
    followRecord(time);return true;
   }
   while(time>1e-5&&n++<240){
    let dx,dz,guide;
    if(assisted){
     if(!auto)break;
     guide=navigate(loc,goal,.32);
     if(guide.remaining<=1.1){const before=goal;arrive();if(!auto||before!==goal)continue}
     if(loc.lane===-1&&loc.sideStep&&guide.aim.lane===-1){
      const p=guide.aim;
      Object.assign(p,aside(p,.561-p.w));
     }
     const d=dist(guide.aim,loc);
     if(d<1e-5){auto=false;break}
     dx=(guide.aim.x-loc.x)/d;dz=(guide.aim.z-loc.z)/d;
    }else{
     const k=1/Math.max(1,mag);
     dx=(Math.sin(yaw)*forward-Math.cos(yaw)*right)*k;
     dz=(Math.cos(yaw)*forward+Math.sin(yaw)*right)*k;
    }
    const l=loc.edge.at(loc.s-.81),r=loc.edge.at(loc.s+.81),ds=r.s-l.s;
    const g=(r.y-l.y)*((r.x-l.x)*dx+(r.z-l.z)*dz)/(ds*ds);
    const speed=walkingSpeed(g,loc,assisted,run);
    const d=Math.min(.15,speed*time);
    if(d<1e-6)break;
    const moved=move(dx*d,dz*d,guide,run);
    time-=d/speed;
    if(!moved){if(assisted){auto=false;onEvent('blocked',checkpoint)}break}
   }
   const gain=loc.y-oldY,travel=metres-before;
   if(run&&travel>.00001){
    energy=Math.max(0,energy-.087*dt-.071*Math.max(0,gain)-.026*Math.max(0,-gain));
    if(energy===0)rest=true;
   }else{
    energy=Math.min(1,energy+dt*(travel>.00001?.064:.18));
    if(energy>.25)rest=false;
   }
   if(!assisted&&travel>.001&&manualLook<=0&&Math.abs(forward)>.13){
    const p=loc.edge.at(loc.s);
    const direction=p.rz*Math.sin(yaw)-p.rx*Math.cos(yaw);
    if(Math.abs(direction)>.59){
     const ahead=loc.edge.at(loc.s+3.38*Math.sign(direction)),bearing=trailPitch(ahead);
     pitch+=(bearing-pitch)*(1-Math.exp(-dt*2.55));
    }
   }
   return true;
  }
  function look(dx,dy){
   yaw=turn(yaw+dx);pitch=clamp(pitch+dy,-1.39,1.39);manualLook=2.4;
  }
  function save(){return {v:1,x:loc.x,z:loc.z,yaw,pitch,goal,checkpoint,marks:[...marks],targeted,won,elapsed,metres,uphill,energy,rest,pace}}
  function restore(r){
   if(r?.v!==1||!Object.hasOwn(nodes,r.goal)||!Object.hasOwn(nodes,r.checkpoint)||!Array.isArray(r.marks)||
    !r.marks.includes(r.checkpoint)||!r.marks.every(id=>Object.hasOwn(nodes,id))||
    ![r.x,r.z,r.yaw,r.pitch,r.metres,r.elapsed,r.uphill,r.energy].every(Number.isFinite)||
    Math.min(r.metres,r.elapsed,r.uphill)<0)return false;
   let place=ground(r.x,r.z)||road.recover?.(r.x,r.z);
   if(!place)return false;
   if(inChain(place)){
    const p=place.edge.at(place.s),q=aside(p,place.sideStep?.57-p.w:1.48-p.w);
    place=ground(q.x,q.z)||ground(p.x,p.z);
   }
   reset();loc=place;marks=new Set(r.marks);yaw=turn(r.yaw);pitch=clamp(r.pitch,-1.39,1.39);
   goal=r.goal;targeted=!!r.targeted;won=peaks.every(k=>marks.has(k));
   checkpoint=r.checkpoint;energy=clamp(r.energy,0,1);rest=energy===0||(energy<=.25&&r.rest===true);
   metres=r.metres;elapsed=r.elapsed;uphill=r.uphill;pace=[1,4,12,24].includes(r.pace)?r.pace:1;
   return true;
  }
  reset();
  return {tick,save,restore,reset,select,revisit,respawn,look,aim,sync,grasp,release,available,
   get pull(){return pulling},
   get videoTime(){return videoTime},
   get pos(){return loc},get yaw(){return yaw},get pitch(){return pitch},
   get energy(){return energy},get rest(){return rest},get wave(){return wave},get goal(){return goal},
   get auto(){return auto},set auto(v){if(v)release();auto=!!v;manualLook=0},
   get pace(){return pace},cycle(){pace=({1:4,4:12,12:24,24:1})[pace];return pace},
   get marks(){return marks},get checkpoint(){return checkpoint},get won(){return won},
   get metres(){return metres},get elapsed(){return elapsed},get uphill(){return uphill},
   guide:()=>navigate(loc,goal)};
 }
 return {create,turn};
});
