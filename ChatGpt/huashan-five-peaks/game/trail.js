// The graph is independent of the renderer. Positions are east / up / south in metres.
// All edges are bidirectional. Shared out-and-back legs exist only once.
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./transect.js'));
 else root.HuaTrail=factory(root.HuaTransect);
})(globalThis,transect=>{
 'use strict';
 const min=Math.min,max=Math.max,clamp=(x,a,b)=>min(b,max(a,x)),lerp=(a,b,t)=>a+(b-a)*t;
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 const mix=(a,b,t)=>({x:lerp(a.x,b.x,t),z:lerp(a.z,b.z,t),y:lerp(a.y,b.y,t)});
 const peaks=['north','middle','east','south','west'];
 const titles={start:'玉泉院外',shaluo:'莎萝坪',maonv:'毛女洞',huixin:'回心石',caier:'擦耳崖',nStair:'北峰南脊',
  cfoot:'苍龙岭石阶',ctop:'苍龙岭顶',wuyun:'五云峰',fork:'三峰口岔道',mBase:'玉女祠岔道',eBase:'朝阳台岔道',
  court:'东峰后岔',eastGate:'东峰山门',chessBase:'孤峰山道',chess:'下棋亭',eFoot:'东峰南坡',southFork:'南天门岔道',templeSteps:'南天门阶前',southPass:'南天门',
  sth:'落雁峰岔道',blade:'屈岭',wBase:'翠云宫岔道',tower:'西石楼峰'};
 const itinerary=['yuquan','gate','wuli','shaluo','maonv','qingke','huixin','qianchi','baichi','laojun','north','caier','canglong','wuyun','jinsuo','middle','east','south','west'];
 // Leave room for the post caps, sloping handrails and the player's shoulders.
 const inset=.32,gridPad=1.8,key=(x,z)=>Math.floor(x/8)+Math.floor(z/8)*8192;
 function interpolate(e,s){
  const a=e.points;
  let lo=0,hi=a.length-1;
  while(hi-lo>1){const i=(hi+lo)>>1;if(a[i].s<s)lo=i;else hi=i}
  const l=a[lo],r=a[hi],t=clamp((s-l.s)/(r.s-l.s),0,1);
  return {...mix(l,r,t),s:lerp(l.s,r.s,t),w:lerp(l.w,r.w,t),rx:lerp(l.rx,r.rx,t),rz:lerp(l.rz,r.rz,t),
   floor:l.floor||'stone',lane:l.lane||0,stairs:l.stairs??e.original};
 }
 function create(routes,height,guides,ramp){
  const xy=(x,z,y=height(x,z)+.17)=>({x,z,y});
  const coord=([lon,lat])=>xy((lon-110.08)*91860,(34.4815-lat)*110940);
  const trails=routes.trails.map(l=>l.coordinates.map(coord));
  const nodes={},edges=[],grid=new Map(),yards=new Map(),names={...titles};
  for(const n of routes.nodes)names[n.id]=n.name;
  function node(id,p){
   if(nodes[id])throw Error('Repeated junction '+id);
   return nodes[id]={id,name:names[id],x:p.x,y:p.y,z:p.z,adj:[]};
  }
  function span(id,raw,w){
   const points=raw.map(([x,y,z])=>({x,y,z,w}));
   return {id,points};
  }
  const existing=Object.fromEntries(guides.map(g=>[g.site,span(g.site,g.centres,g.width*.5)]));
  existing.ridge=span('ridge',ramp,.78);
  function stitch(a,b,segment,rev=false){
   const points=existing[segment].points.slice();
   if(rev)points.reverse();
   if(!nodes[a])node(a,points[0]);
   if(!nodes[b])node(b,points.at(-1));
   const p=nodes[a],q=nodes[b];
   if(dist(points[0],p)>.5||dist(points.at(-1),q)>.5)throw Error('Stair gap '+segment);
   if(dist(points[0],p)>.01)points.unshift({...points[0],x:p.x,y:p.y,z:p.z});
   if(dist(points.at(-1),q)>.01)points.push({...points.at(-1),x:q.x,y:q.y,z:q.z});
   finish(a,b,points,true,segment);
  }
  function finish(a,b,points,original,id){
   let s=0,length3=0;
   for(let j=0;j<points.length;j++){
    const p=points[j],l=points[j-1];
    if(j){const h=dist(p,l);s+=h;length3+=Math.hypot(p.y-l.y,h);if(h<1e-5)throw Error('Degenerate path '+id)}
    p.s=s;
   }
   const e={id:id||a+'-'+b,a,b,points,length:s,length3,original};
   e.at=m=>interpolate(e,m);
   const streams=e.id==='wuli-shaluo'?[[221,282],[304,503],[571,644],[688,841],[1011,1132]]:
    e.id==='shaluo-maonv'?[[63,164],[291,451]]:[];
   // Blend the carved channel back into the unmodified bank at both ends.
   if(streams.length)e.creek=s=>{
    for(const [a,b] of streams)if(s>a&&s<b){
     const u=min(1,(s-a)/16,(b-s)/16);return u*u*(3-2*u);
    }
    return 0;
   };
   // Nearly level pools linked by short drops, with a small residual pitch.
   // Use the same waterline for the stream bed, gravel and the wet rock band.
   if(streams.length)e.water=p=>{
    const a=p.y/.624,f=a-Math.floor(a),t=clamp((f-.32)/.31,0,1);
    return p.y-1.88+.55*(t*t*(3-2*t)-f);
   };
   for(const p of points){
    const l=e.at(p.s-.91),r=e.at(p.s+.91),d=dist(l,r)||1;
    p.rx=-(r.z-l.z)/d;p.rz=(r.x-l.x)/d;
    p.open=e.id==='north-nStair'?p.s<2.6||s-p.s<.98:p.s<4.6||s-p.s<4.6;
    // The ironwork projects inwards from the cut wall. Keep a shoulder
    // inside the hand line even when rounding the two flared entrances.
    if(e.id==='huixin-qianchi'||e.id==='qianchi-baichi'){
     const slot=e.id==='huixin-qianchi',at=slot?1.27:4.13,end=slot?49.7:50.6;
     p.gripLine=lerp(p.w-.127,slot?.477:.537,clamp(min(p.s-at+2,end-p.s+2)/2,0,1));
     p.open=p.s<at||p.s>end;
    }
    if(e.id==='ridge')p.gripLine=.55;
   }
   e.bays=(transect.bays[e.id]||[]).map(([s,kind,side,label,blue])=>{
    const p=e.at(s),rest=kind==='rest',bin=kind==='bin';
    const setback=p.w+(rest?1.53:bin?.487:2.75);
    const x=p.x+side*setback*p.rx,z=p.z+side*setback*p.rz;
    return {s,kind,side,label,blue,x,z,y:p.y,rx:p.rx,rz:p.rz,setback,
     half:bin?.68:rest?2.06:kind==='stall'?2.82:3.56,depth:bin?.35:rest?1.21:2.48};
   });
   // A recess is walkable only where the frontage sits on a landing.
   // Keep the bench, counter and flower boxes outside the player's reach.
   for(const b of e.bays){
    const rest=b.kind==='rest';
    if(!(rest||b.kind==='stall')||e.original)continue;
    b.lip=rest?1.207:2.354;
    b.level=rest?.051:.168;
    if([-1.25,0,1.25].some(u=>Math.abs(e.at(b.s+u).y-b.y)>.034))continue;
    b.enter=(x,z)=>{
     const dx=x-b.x,dz=z-b.z,u=dx*b.rz-dz*b.rx,v=-(dx*b.rx+dz*b.rz)*b.side;
     if(Math.abs(u)>1.075||v<(rest?.197:1.98)||v>b.lip+1.48)return null;
     const p=e.at(b.s+u),lateral=(x-p.x)*p.rx+(z-p.z)*p.rz;
     const d=b.side*lateral-p.w+.014;
     if(d< -inset-.04)return null;
     const f=clamp(d/max(.05,d+v-b.lip),0,1);
     return {edge:e,bay:b,x,z,y:lerp(p.y,b.y+b.level,f),s:p.s,w:p.w,oldW:p.w,
      offset:Math.abs(lateral),lateral,lane:0,grade:0,run:.4,floor:'stone',sideStep:false,stairs:false};
    };
   }
   const clear=e.bays.slice();
   for(const [a,b] of streams)for(let s=a+3;s<b;s+=3){
    const p=e.at(s),r=p.w+3.17;
    clear.push({x:p.x-r*p.rx,y:p.y-2,z:p.z-r*p.rz,rx:p.rx,rz:p.rz,depth:3.11,half:1.68,kind:'creek'});
   }
   for(const bay of clear){
    const r=Math.hypot(bay.half,bay.depth)+gridPad+.36;
    for(let x=Math.floor((bay.x-r)/8);x<=Math.floor((bay.x+r)/8);x++)
     for(let z=Math.floor((bay.z-r)/8);z<=Math.floor((bay.z+r)/8);z++){
      const k=x+8192*z;
      if(!yards.has(k))yards.set(k,[]);
      yards.get(k).push(bay);
     }
   }
   edges.push(e);nodes[a].adj.push(e);nodes[b].adj.push(e);
   for(let i=0;i<points.length-1;i++){
    const p=points[i],q=points[i+1],r=max(p.w,q.w)+gridPad;
    const line={p,q,e,dx:q.x-p.x,dz:q.z-p.z,inv:1/((q.s-p.s)**2)};
    for(let x=Math.floor((min(p.x,q.x)-r)/8);x<=Math.floor((max(p.x,q.x)+r)/8);x++)
     for(let z=Math.floor((min(p.z,q.z)-r)/8);z<=Math.floor((max(p.z,q.z)+r)/8);z++){
      const k=x+8192*z;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(line);
     }
   }
   return e;
  }
  function layout(raw){
   const start=raw[0],end=raw.at(-1);
   let path=[start];
   for(let i=1;i<raw.length-1;i++){
    const p=raw[i],l=raw[i-1],r=raw[i+1];
    if(dist(p,l)<.02||dist(p,r)<.02)continue;
    const trim=min(6.2,.42*dist(l,p),.42*dist(r,p)),u=mix(p,l,trim/dist(l,p)),v=mix(p,r,trim/dist(r,p));
    for(let j=0;j<=12;j++){const f=j/12;path.push(mix(mix(u,p,f),mix(p,v,f),f))}
   }
   path.push(end);
   const arc=[0];for(let i=1;i<path.length;i++)arc.push(arc[i-1]+dist(path[i],path[i-1]));
   const L=arc.at(-1),count=Math.ceil(L/.48),ds=L/count,points=[];
   for(let j=0,k=1;j<=count;j++){
    const s=j*ds;
    while(k<path.length-1&&arc[k]<s)k++;
    const p=mix(path[k-1],path[k],(s-arc[k-1])/(arc[k]-arc[k-1]));
    points.push(p);
   }
   return {L,count,ds,points};
  }
  function build(a,b,controls=[],width=1.32,options={}){
   const start=nodes[a],end=nodes[b],raw=[start,...controls,end];
   const {L,count,ds,points}=layout(raw),rawY=points.map(p=>height(p.x,p.z)+.21);
   // Grade a continuous walking surface through the coarse elevation samples.
   // Pin both ends at the actual mesh heights of the adjoining stage or stair.
   const R=Math.max(2,Math.ceil((options.radius||12)/ds)),falloff=Math.min(L*.45,options.blend||14);
   for(let j=0;j<=count;j++){
    const p=points[j],s=j*ds;
    let sum=0,weight=0;
    for(let k=Math.max(0,j-R);k<=Math.min(j+R,count);k++){
     const w=(1-((k-j)/(R+1))**2)**2;
     sum+=rawY[k]*w;weight+=w;
    }
    const d=min(s,L-s),near=s<L/2?start:end;
    const pad=(near.id==='jinsuo'?2.1:near.id==='start'||near.id==='yuquan'?5:options.pad??1.05);
    const f=clamp((d-min(pad,falloff*.7))/(falloff-min(pad,falloff*.7)),0,1);
    p.y=options.linear?lerp(start.y,end.y,j/count):lerp(near.y,sum/weight,f*f*(3-2*f));
    p.w=width;
    if(width>1.05&&['gate','wuli','qingke','yuquan','shaluo','maonv'].includes(near.id))p.w+=max(0,1-d/9)*max(0,2.46-width);
    if(near.id==='jinsuo')p.w=lerp(.96,width,clamp((d-2)/6,0,1));
   }
   // Two bounded passes preserve all junction heights, including steep ladders.
   const step=ds*max(options.grade||1.08,Math.abs(end.y-start.y)/L+.02);
   for(let j=1;j<count;j++){
    const p=points[j],last=points[j-1].y;
    p.y=clamp(p.y,max(last-step,end.y-(count-j)*step),min(last+step,end.y+(count-j)*step));
   }
   for(let pass=0;pass<5;pass++){
    const v=points.map(p=>p.y);
    for(let i=1;i<count;i++)points[i].y=.25*(v[i-1]+v[i+1])+.5*v[i];
   }
   return finish(a,b,transect.fit(a+'-'+b,points,ds),false);
  }
  const a=trails[0][0],b=trails[0][1];
  const back=mix(a,b,-9/dist(a,b));back.y=a.y;
  node('start',back);node('yuquan',a);
  build('start','yuquan',[],2.45,{linear:true});
  for(let i=0;i<6;i++)node(routes.trails[i].to,trails[i].at(-1));
  const lower=(i,a,b,w)=>build(a,b,trails[i].slice(1,-1),w,{radius:32,blend:33,grade:.71});
  lower(0,'yuquan','gate',2.21);lower(1,'gate','wuli',1.93);
  // These intermediate locations are approximate along the mapped valley trail.
  node('shaluo',trails[2][30]);node('maonv',trails[2][58]);
  for(const [u,v,i,j]of [['wuli','shaluo',0,30],['shaluo','maonv',30,58]])
   build(u,v,trails[2].slice(i+1,j),1.74,{radius:28,blend:29,grade:.85});
  // Replace one long straight chord with the staggered bridge and two
  // traverses visible at 38:57. Keep the old chord for v1 saves only.
  const valley=trails[2];
  const bends=build('maonv','qingke',[...valley.slice(59,66),xy(-477,-1261),
   xy(-456,-1252),xy(-467,-1241),...valley.slice(66,100)],1.74,{radius:28,blend:29,grade:.85});
  node('huixin',trails[3][17]);
  build('qingke','huixin',trails[3].slice(1,17),1.3);
  build('huixin','qianchi',trails[3].slice(18,-1),1.05,{grade:1.59});
  build('qianchi','baichi',trails[4].slice(1,-1),1.03,{grade:1.45});
  build('baichi','laojun',trails[5].slice(1,-1),1.21);
  const peak=(id,x,z,lift=.15)=>node(id,xy(x,z,routes.peaks.find(v=>v.id===id).elevation+lift));
  peak('north',120.87,-1320.44);
  const n=trails[6];
  build('laojun','north',[...n.slice(1,6),xy(102,-1207),xy(100,-1255),xy(100,-1274),...n.slice(9,11),xy(115,-1316)],1.25);
  stitch('nStair','caier','northRidge',true);
  build('north','nStair',[xy(120.6,-1315)],1.07);
  node('canglong',trails[8][0]);
  build('caier','canglong',trails[7].slice(9,-1),1.26);
  stitch('cfoot','ctop','ridge');
  build('canglong','cfoot',[],1.12);
  // Most of the rise is on the approach to the gate. Keep a short landing
  // at Wuyun and a much gentler branch on the far side of the arch.
  node('wuyun',{...trails[8][20],y:1845});
  build('ctop','wuyun',[xy(249.36,-571.5),...trails[8].slice(8,20)],1.16);
  const gate=trails[9][0];gate.y+=.18;
  node('jinsuo',gate);
  build('wuyun','jinsuo',[...trails[8].slice(21,-1),xy(gate.x+1.27,gate.z-9)],1.31);
  node('fork',{...trails[9][5],y:1983});
  build('jinsuo','fork',[xy(gate.x-1.3,gate.z+9),...trails[9].slice(1,5)],1.45);
  stitch('mBase','middle','middle',true);
  build('fork','mBase',[...trails[9].slice(6,10),xy(39,117),xy(41,123.5)],1.32);
  // Spurs return to their own junction. No duplicate treads under the return leg.
  stitch('eBase','east','east',true);
  build('mBase','eBase',[xy(42,132),xy(81,129),...trails[10].slice(1,10),xy(170,78),xy(180,79)],1.18);
  stitch('eastGate','eFoot','eastRidge');
  node('court',{...trails[11][10],y:2077});
  build('eBase','court',trails[11].slice(4,10),1.21);
  const court=build('court','eastGate',[xy(210,258),xy(219,261.1),xy(236.03,259.38)],1.01,{linear:true});
  for(const p of court.points){
   const d=court.length-p.s,t=clamp((d-19)/10,0,1);
   p.y=lerp(nodes.eastGate.y,p.y,t);
   if(d<22)p.open=true;
  }
  stitch('chessBase','chess','chessRock',true);
  const chess=build('court','chessBase',[xy(241,235),xy(259,246),xy(280,269),xy(298,275)],1.06);
  // Keep the two exits of the same court level until they clear one another.
  const shoulder=chess.at(21.4);
  for(const p of chess.points)if(p.s<shoulder.s)p.y=lerp(nodes.court.y,shoulder.y,clamp((p.s-7)/(shoulder.s-7),0,1)**3);
  stitch('templeSteps','southPass','southPass');
  node('southFork',xy(12.38,427.8,nodes.templeSteps.y));
  build('southFork','templeSteps',[],.94,{linear:true});
  build('eFoot','southFork',trails[11].slice(21,36),1.27);
  node('sth',trails[11][53]);
  build('southFork','sth',[xy(8.5,426.5),...trails[11].slice(37,53)],1.3);
  peak('south',-174.72,413.95);
  build('sth','south',[xy(-186,416),xy(-172,421.4)],1.23);
  stitch('blade','wBase','blade',true);
  stitch('wBase','west','west',true);
  build('sth','blade',trails[12].slice(3,28),1.35);
  node('tower',xy(-271.5,-98.4));
  const bypass=build('west','tower',[xy(-306.77,-11.28),xy(-307.46,-8.7),xy(-314,-7.6),xy(-316,-31),xy(-293,-59),xy(-271,-69)],1.14);
  for(const p of bypass.points)if(p.s<7){
   p.y+=min(1.24,max(0,p.s-.797)*1.4,(7-p.s)*.48);
   p.oldW=.66+.48*clamp((p.s-2)/4,0,1);
   p.w=p.oldW-.106*clamp((2.1-p.s)/.87,0,1);
  }
  const returnPath=build('tower','fork',trails[13].slice(2,34),1.23);
  // The two arms of 三峰口 share paving until they have diverged by
  // a whole tread width. Approach the lowered fork from the west as well.
  const westRise=returnPath.at(returnPath.length-54).y;
  for(const p of returnPath.points){
   const d=returnPath.length-p.s;
   if(d<54)p.y=lerp(nodes.fork.y,westRise,max(0,(d-4.2)/49.8));
  }
  // Curated approaches can change grade after the initial interpolation.
  for(const e of edges){
   e.length3=e.points.reduce((len,p,i,a)=>len+(i?Math.hypot(p.s-a[i-1].s,p.y-a[i-1].y):0),0);
  }
  for(const n of Object.values(nodes)){
   const e=n.adj.find(e=>e.a===n.id)||n.adj[0],p=e.at(e.a===n.id?1.5:e.length-1.5),d=dist(n,p);
   n.fx=(p.x-n.x)/d;n.fz=(p.z-n.z)/d;
  }
  function ground(x,z,pad=0,legacy=false){
   const lines=grid.get(key(x,z));if(!lines)return null;
   let best=null,D=Infinity;
   for(const l of lines){
    const {p,q,dx,dz}=l,u=clamp(((x-p.x)*dx+(z-p.z)*dz)*l.inv,0,1);
    const a=x-p.x-dx*u,b=z-p.z-dz*u,d=a*a+b*b;
    if(d>=D)continue;
    // At a fork the closest centreline need not own the former shoulder.
    // Compare against the old footprint before selecting a candidate.
    if(legacy&&l.e.original)continue;
    const w=lerp(p.w,q.w,u),oldW=lerp(p.oldW||p.w,q.oldW||q.w,u);
    // The return bends of the ridge rails project onto the top landing.
    const room=p.gripLine?min(w-inset,lerp(p.gripLine,q.gripLine,u)-.208):
     l.e.id==='ctop-wuyun'?min(w-inset,.342+max(0,lerp(p.s,q.s,u)-.59)*.75):w-inset;
    const width=legacy?oldW-.13:room+pad;
    if(d>width*width)continue;
    const lateral=(b*dx-a*dz)/(q.s-p.s),lane=p.lane||0,grade=(q.y-p.y)/(q.s-p.s);
    const sideStep=!!lane&&lane*lateral>w-1.11;
    D=d;best={x,z,y:lerp(p.y,q.y,u),w,s:lerp(p.s,q.s,u),offset:Math.sqrt(d),edge:l.e,
     floor:sideStep?'stone':p.floor||'stone',lane,lateral,sideStep,grade,run:q.s-p.s,room,
     stairs:sideStep||(p.stairs??Math.abs(grade)>.15),oldW};
   }
   if(!best&&!legacy&&!pad){
    const nearby=yards.get(key(x,z));
    if(nearby)for(const b of nearby)if(b.enter){
     const q=b.enter(x,z);
     if(q)return q;
    }
   }
   return best;
  }
  // Scenery can span several grid cells and several arms of a switchback.
  // Clip each segment to the requested range of trail elevations before
  // taking its horizontal distance. Include the full paved width here.
  function overlaps(x,z,radius,lo,hi){
   const pad=max(0,radius-gridPad);
   for(let i=Math.floor((x-pad)/8);i<=Math.floor((x+pad)/8);i++)
    for(let j=Math.floor((z-pad)/8);j<=Math.floor((z+pad)/8);j++){
     const cell=i+j*8192;
     const areas=yards.get(cell);
     if(areas)for(const b of areas){
      if(b.y>hi||b.y+(b.kind==='house'?2.2:b.kind==='stall'?.59:b.kind==='creek'?3:0)<lo)continue;
      const dx=x-b.x,dz=z-b.z;
      const u=max(0,Math.abs(dx*b.rx+dz*b.rz)-b.depth-.16);
      const v=max(0,Math.abs(dx*b.rz-dz*b.rx)-b.half-.16);
      if(u*u+v*v<=radius*radius)return true;
     }
     const lines=grid.get(cell);if(!lines)continue;
     for(const {p,q,dx,dz,inv} of lines){
      if(min(p.y,q.y)>hi||max(p.y,q.y)<lo)continue;
      let t=clamp(((x-p.x)*dx+(z-p.z)*dz)*inv,0,1);
      if(q.y!==p.y)t=(clamp(lerp(p.y,q.y,t),lo,hi)-p.y)/(q.y-p.y);
      if((x-p.x-dx*t)**2+(z-p.z-dz*t)**2<=(max(p.w,q.w)+radius)**2)return true;
     }
    }
   return false;
  }
  const cache=new Map();
  function distances(goal){
   if(cache.has(goal))return cache.get(goal);
   const cost={[goal]:0},next={},open=new Set([goal]);
   while(open.size){
    const cur=Array.from(open).sort((a,b)=>cost[a]-cost[b])[0];open.delete(cur);
    for(const e of nodes[cur].adj){
     const n=e.a===cur?e.b:e.a,c=cost[cur]+e.length;
     if(c<(cost[n]??Infinity)){cost[n]=c;next[n]=e;open.add(n)}
    }
   }
   const v={cost,next};cache.set(goal,v);return v;
  }
  function navigate(loc,goal,look=4){
   const {cost,next}=distances(goal),e=loc.edge;
   const viaA=cost[e.a]+loc.s,viaB=cost[e.b]+e.length-loc.s;
   const forward=viaB<=viaA,route=[{e,start:loc.s,end:forward?e.length:0}];
   let n=forward?e.b:e.a;
   while(n!==goal&&route.length<edges.length+2){
    const edge=next[n],f=edge.a===n;
    route.push({e:edge,start:f?0:edge.length,end:f?edge.length:0});n=f?edge.b:edge.a;
   }
   const at=offset=>{
    for(const r of route){
     const length=Math.abs(r.end-r.start);
     if(offset<=length)return r.e.at(r.start+Math.sign(r.end-r.start)*offset);
     offset-=length;
    }
    return nodes[goal];
   };
   return {route,at,aim:at(look),remaining:min(viaA,viaB),via:forward?e.b:e.a};
  }
  function recover(x,z){
   // A v1 position can lie in a new shoulder or on the former straight.
   // Only accept points close to a former walkable surface.
   const q=ground(x,z,0,true);
   // Re-spacing the treads also changes the chords across tight bends.
   // Allow up to 10 cm for the old outer shoulder on such a chord.
   if(q){
    const p=q.edge.at(q.s),limit=q.room-.028;
    const t=clamp(q.lateral,-limit,limit);
    return ground(p.x+p.rx*t,p.z+p.rz*t)||ground(p.x,p.z);
   }
   // Original stair meshes did not use the old shoulder lookup.
   const stair=ground(x,z,.19);
   if(stair?.edge.id==='ridge'&&stair.offset<=stair.w-inset+.001){
    const p=stair.edge.at(stair.s),t=clamp(stair.lateral,-stair.room+.028,stair.room-.028);
    return ground(p.x+p.rx*t,p.z+p.rz*t)||ground(p.x,p.z);
   }
   if(x<-480||x>-452||z<-1288||z>-1215)return null;
   const old=layout(valley.slice(64,68));
   let station=-1,radius=1.54;
   for(let i=1;i<old.points.length;i++){
    const a=old.points[i-1],b=old.points[i],dx=b.x-a.x,dz=b.z-a.z;
    const t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz),0,1);
    const d=Math.hypot(x-a.x-t*dx,z-a.z-t*dz);
    if(d>=radius)continue;
    radius=d;station=(i-1+t)*old.ds;
   }
   if(station<0)return null;
   const p=bends.at(157+clamp((station-10)/68,0,1)*84);
   return ground(p.x,p.z);
  }
  const reference=transect.align(edges);
  return {nodes,edges,stops:Object.values(nodes),inset,ground,overlaps,navigate,distances,recover,reference,log:reference.log};
 }
 return {create,peaks,itinerary,dist,clamp};
});
