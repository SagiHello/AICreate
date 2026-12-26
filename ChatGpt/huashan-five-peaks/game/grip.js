// Shared by the ironwork, the walking controller and the two hands.
// Coordinates are metres along the route. Chains use a shallow parabola
// between eyes. A loaded strand moves inwards, taking up some of its sag.
(function(root){
 'use strict';
 const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(n,b));
 const ease=n=>clamp(n)**2*(3-2*clamp(n));
 function create(){
  const spans=new Map(),moving=new Set();
  function span(id,side,start,end,A,B,sag,kind){
   const key=id+':'+side;
   if(!spans.has(key))spans.set(key,new Set());
   const set=spans.get(key),D=B.clone().sub(A),length=D.length();
   const inward=D.clone().setY(0).normalize();
   inward.set(side*inward.z,0,-side*inward.x);
   const seg={id,side,start,end,A,B,D,length,sag,kind,set,inward,force:0,speed:0};
   set.add(seg);
   return seg;
  }
  function remove(seg){
   seg.set.delete(seg);moving.delete(seg);seg.binding=null;
  }
  // Retain only the vertex ranges that move. Both stair builders use
  // translated groups, with no scale or rotation on the metal geometry.
  function bind(seg,mesh,first,end){
   mesh.updateWorldMatrix(true,false);
   const pos=mesh.geometry.attributes.position,base=pos.array.slice(3*first,3*end);
   const weight=new Float32Array(end-first);
   const dx=mesh.matrixWorld.elements[12]-seg.A.x,dz=mesh.matrixWorld.elements[14]-seg.A.z;
   const {x,z}=seg.D;
   for(let i=0;i<weight.length;i++){
    const t=clamp(((base[3*i]+dx)*x+(base[3*i+2]+dz)*z)/(x*x+z*z));
    weight[i]=4*t*(1-t);
   }
   seg.binding={pos,base,weight,first};
  }
  function offset(seg){
   return seg.inward.clone().multiplyScalar(Math.min(.052,seg.sag*.59))
    .setY(seg.sag*.42).multiplyScalar(seg.force);
  }
  function point({seg,t}){
   return seg.A.clone().addScaledVector(seg.D,t)
    .addScaledVector(offset(seg).add({x:0,y:-seg.sag,z:0}),4*t*(1-t));
  }
  function tangent({seg,t}){
   return seg.D.clone().addScaledVector(offset(seg).add({x:0,y:-seg.sag,z:0}),4-8*t).normalize();
  }
  function bend(seg){
   const {pos,base,weight,first}=seg.binding,d=offset(seg);
   for(let i=0,j=0;i<weight.length;i++,j+=3){
    const w=weight[i];
    pos.setXYZ(first+i,base[j]+w*d.x,base[j+1]+w*d.y,base[j+2]+w*d.z);
   }
   pos.addUpdateRange?.(3*first,base.length);
   pos.needsUpdate=true;
  }
  function update(dt,hand){
   const active=hand?.grip.seg;
   if(active?.binding)moving.add(active);
   if(!moving.size)return false;
   for(const seg of moving){
    const load=seg===active?hand.force:0;
    // Short, damped ring on release. Substeps keep it stable on mobiles.
    for(let t=dt;t>0;t-=1/160){
     const d=Math.min(t,1/160);
     seg.speed+=d*((load-seg.force)*780-seg.speed*(load?42:18));
     seg.force+=d*seg.speed;
    }
    if(!load&&Math.abs(seg.speed)*.03+Math.abs(seg.force)<.002){
     seg.force=seg.speed=0;moving.delete(seg);
    }
    bend(seg);
   }
   return true;
  }
  function clear(){
   for(const seg of moving){seg.force=seg.speed=0;bend(seg)}
   moving.clear();
  }
  // Do not put knuckles through a post or a rock eye. Clamp the reach at
  // the elbow, then choose a point on a real rendered span on this side.
  function find(loc,side){
   if(loc.bay)return null;
   const list=spans.get(loc.edge.id+':'+side);
   if(!list)return null;
   // ground() can return the landing when both edges share the first
   // riser. Probe the next few cm in the actual direction of travel.
   if(loc.edge.at(loc.s+.1).y-loc.y<.005)return null;
   let best=null,error=Infinity;
   const reach=clamp(.57-.16*(loc.grade-.75),.44,.59);
   for(const seg of list){
    if(seg.end<loc.s+.26||seg.start>loc.s+.724)continue;
    const width=seg.end-seg.start;
    if(seg.length<.245)continue;
    const margin=Math.min(.44,(seg.kind==='rail'?.087:.137)/seg.length);
    const t=clamp((loc.s+reach-seg.start)/width,margin,1-margin);
    const ahead=seg.start+t*width-loc.s;
    if(ahead<.248||ahead>.724)continue;
    const d=Math.abs(reach-ahead)+(ahead>reach?.023:0);
    if(d<error){error=d;best={seg,t,side,kind:seg.kind}}
   }
   return best;
  }
  // Only a downward drag starting on the nearby, visible upper line is
  // a pull. Leave the centre of the stairs and distant rails for looking.
  function pick(loc,cam,x,y,width,height){
   if(!loc.edge.points[0].gripLine)return 0;
   let hit=0,best=Math.max(21,Math.min(width,height)*.035);
   for(const side of [-1,1]){
    const set=spans.get(loc.edge.id+':'+side);
    if(!set)continue;
    for(const seg of set){
     if(seg.end<loc.s+.16||seg.start>loc.s+2.65)continue;
     let prev;
     for(let i=0;i<=14;i++){
      const t=i/14,p=point({seg,t}).project(cam);
      if(p.z>1||p.z< -1){prev=null;continue}
      const u=(1+p.x)*width/2,v=(1-p.y)*height/2;
      if(prev){
       const dx=u-prev.u,dy=v-prev.v;
       const f=clamp(((x-prev.u)*dx+(y-prev.v)*dy)/(dx*dx+dy*dy||1));
       const error=Math.hypot(x-prev.u-f*dx,y-prev.v-f*dy);
       if(error<best){hit=side;best=error}
      }
      prev={u,v};
     }
    }
   }
   return hit;
  }
  return {span,bind,remove,find,point,tangent,update,clear,pick};
 }
 // Resolve one planted foot on the next tread. Use the same stations as
 // the ramp so a held key cannot cut a corner or skip a short last step.
 function stroke(loc,grip,last,energy){
  const {edge,s}=loc,p=edge.points;
  let i=1;
  while(i<p.length-1&&p[i].s<=s+.000001)i++;
  // The video can start halfway across a tread. Carry that fraction onto
  // the next one so the first step is as high as the following steps.
  const f=clamp((s-p[i-1].s)/(p[i].s-p[i-1].s));
  const next=p[i+1],end=next&&next.y>p[i].y+.05?
   edge.at(p[i].s+f*(next.s-p[i].s)):p[i],rise=end.y-loc.y;
  const same=last===grip.side;
  const cost=(.004+.021*rise)*(same?1.33:1)*(grip.kind==='rail'?.86:1);
  const duration=(.435+.19*loc.grade+.055*same)*(1+.55*(1-energy)**2);
  return {edge,grip,side:grip.side,kind:grip.kind,from:s,to:end.s,lateral:loc.lateral,
   duration,cost,progress:0,force:0,phase:'reach',strength:clamp(.53+.28*loc.grade+.16*energy)};
 }
 function phase(t){
  return t<.24?'reach':t<.36?'catch':t<.84?'load':'release';
 }
 const force=t=>ease((t-.218)/.225)*(1-ease((t-.69)/.245));
 const api={create,stroke,phase,force,ease};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.HuaGrip=api;
})(globalThis);
