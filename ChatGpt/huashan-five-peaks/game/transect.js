// Align the continuous video record to the bidirectional game graph. A tie
// is [video second, horizontal station in metres] on an existing graph edge.
// A reversed edge uses distance travelled from its far end. This deliberately
// does not turn the camera's clock, lagging grade or odometer into a GPS trace.
(function(root,make){
 if(typeof module==='object'&&module.exports)module.exports=make(require('../data/hike.js'));
 else root.HuaTransect=make(root.HuaReadings);
})(globalThis,rows=>{
 'use strict';
 const {min,max,abs,round,floor,ceil,sin,cos,PI}=Math;
 const lerp=(a,b,t)=>a+(b-a)*t,sat=t=>max(0,min(t,1)),ease=t=>sat(t)**2*(3-2*sat(t));
 const duration=7896;
 // Both the ridge stair and the gate are rigid. Shift the local height grid
 // before placing them so the grade is shared by treads, terrain and trees.
 // This is performed on the game copy only, in decimetres. Away from the
 // ridge and the gate the two corrections vanish before reaching any summit.
 function anchors(field,routes,profile){
  const {X,Z,Y}=field,{ramp}=profile;
  const [x,,z]=ramp[0],[u,,v]=ramp.at(-1),dx=u-x,dz=v-z;
  const {lon,lat}=routes.nodes.find(n=>n.id==='jinsuo'),gate=field.point(lon,lat);
  const lift=round(10*(1946.65-gate.y)),drop=235;
  for(let j=0;j<Z.length;j++){
   if(Z[j]<z-138||Z[j]>gate.z+151)continue;
   for(let i=0;i<X.length;i++){
    if(X[i]<gate.x-151||X[i]>u+138)continue;
    const a=X[i]-x,b=Z[j]-z,t=sat((a*dx+b*dz)/(dx*dx+dz*dz));
    const ridge=Math.hypot(a-dx*t,b-dz*t),door=Math.hypot(X[i]-gate.x,Z[j]-gate.z);
    Y[j*X.length+i]+=round(lift*ease((151-door)/127)-drop*ease((138-ridge)/96));
   }
  }
  for(const p of ramp)p[1]-=drop*.1;
 }
 // end, edge, interior ties. Entries shared on a return are not new trails.
 const legs=[
  [8,'start-yuquan'],
  [210,'yuquan-gate',[[30,81],[60,148],[120,281],[150,347],[180,437]]],
  [780,'gate-wuli',[[270,171],[420,630],[510,887],[600,1046],[630,1107],[660,1147],[690,1187],[720,1226],[750,1288]]],
  [1470,'wuli-shaluo',[[870,196],[960,365],[1110,628],[1140,679],[1200,765],[1290,882],[1350,961],[1380,1002]]],
  [2130,'shaluo-maonv',[[1560,161],[1590,204],[1680,406],[1726,466],[1770,523],[1860,651],[1950,752],[2070,922]]],
  [2820,'maonv-qingke',[[2190,36],[2217,46],[2220,49.5],[2224,58.6],[2250,86],[2280,122],[2310,147],
   [2340,167],[2370,209],[2400,237],[2430,281],[2460,322],[2490,358],[2520,383],[2610,462],[2700,538],[2790,626]]],
  [3250,'qingke-huixin',[[2850,20],[2910,52],[3000,117],[3090,176],[3180,230],[3240,268]]],
  [3410,'huixin-qianchi',[[3270,7],[3300,18],[3360,37],[3390,48]]],
  [3556,'qianchi-baichi',[[3420,3],[3450,11],[3480,21],[3510,32],[3540,46]]],
  [3914,'baichi-laojun',[[3570,17],[3600,58],[3660,147],[3690,200],[3720,226],[3780,261],[3840,284],[3870,305]]],
  [4254,'laojun-north',[[3930,7],[3990,33],[4050,57],[4080,85],[4110,115],[4140,138.5],[4200,206],[4230,241]]],
  [4264,'north-nStair'],
  [4374,'northRidge',[[4290,35],[4320,77],[4350,136]]],
  [4710,'caier-canglong',[[4380,9],[4410,46],[4470,109],[4530,206],[4560,241],[4590,263],[4620,325],[4680,412]]],
  [4760,'canglong-cfoot',[[4740,11.9]]],
  [5112,'ridge',[[4770,4],[4830,29],[4890,56],[4950,79],[5040,113]]],
  [5310,'ctop-wuyun',[[5160,43],[5190,71],[5220,99],[5250,137],[5280,188]]],
  [5676,'wuyun-jinsuo',[[5370,41],[5460,94],[5550,150],[5610,193],[5640,213],[5670,235]]],
  [5805,'jinsuo-fork',[[5681,5],[5700,24],[5730,48],[5760,84]]],
  [5973,'fork-mBase',[[5850,44],[5910,130],[5940,158],[5970,188]]],
  [6026,'middle',[[6000,12]]],
  [6066,'-middle'],
  [6256,'mBase-eBase',[[6090,32],[6120,79],[6150,127],[6180,161],[6210,190],[6240,236]]],
  [6273,'east',[[6270,24]]],[6290,'-east'],
  [6416,'eBase-court',[[6300,13],[6330,53],[6360,103],[6390,144]]],
  [6456,'court-eastGate',[[6420,6],[6450,50.7]]],
  [6580,'eastRidge',[[6480,12],[6510,43],[6540,76],[6570,109]]],
  [6950,'eFoot-southFork',[[6600,28],[6630,65],[6656,115],[6690,149],[6720,177],[6810,244],[6900,324]]],
  [7284,'southFork-sth',[[6960,12],[7020,90],[7080,141],[7140,204],[7170,265],[7230,311],[7260,339]]],
  [7333,'sth-south',[[7290,4],[7320,32]]],
  [7389,'-sth-south',[[7350,7],[7380,28]]],
  [7675,'sth-blade',[[7410,26],[7470,89],[7500,115],[7530,151],[7560,193],[7590,234],[7620,278],[7650,327]]],
  [7818,'blade',[[7680,14],[7710,63],[7740,121],[7770,179],[7800,204]]],
  [duration,'west',[[7830,5],[7860,15],[7890,27]]]
 ].map(([end,key,ties=[]],i,a)=>({start:i?a[i-1][0]:0,end,ties,id:key.replace(/^-/,''),
  sign:key[0]==='-'?-1:1}));
 function reading(t,index){
  const k=min(rows.length-1,floor(t/30));
  return lerp(rows[k][index],rows[min(k+1,rows.length-1)][index],t/30-k);
 }
 function stations(leg,L){
  const knots=[[leg.start,0],...leg.ties,[leg.end,L]];
  // Mix the distance fraction and time fraction only between neighbouring
  // visual ties. A stalled odometer (e.g. final three samples) falls back
  // to elapsed time. Stops, repeated passages and changing pace stay local.
  return t=>{
   let i=1;
   while(i<knots.length-1&&knots[i][0]<t)i++;
   const [l,a]=knots[i-1],[r,b]=knots[i];
   const km=reading(l,1),span=reading(r,1)-km,dt=sat((t-l)/(r-l));
   const u=span>.025?lerp(dt,sat((reading(t,1)-km)/span),.66):dt;
   return leg.sign===1?lerp(a,b,u):L-lerp(a,b,u);
  };
 }
 // Between fixed sightings, allocate more of the available time to the
 // steep portions. Ease the physical speed across every timing boundary.
 // At a summit out-and-back, slow to zero before reversing direction.
 function walkingClock(track){
  const slices=[];
  for(const leg of track){
   const {edge,start,end,station}=leg;
   const times=new Set([start,end,...leg.ties.map(p=>p[0])]);
   for(let t=30*ceil(start/30);t<end;t+=30)times.add(t);
   const keys=[...times].sort((a,b)=>a-b),parts=[];
   for(let j=1;j<keys.length;j++){
    const from=keys[j-1],to=keys[j],span=to-from,a=station(from),b=station(to);
    const n=max(1,ceil(abs(b-a)/.42)),ds=abs(b-a)/n,cost=[0];
    for(let i=0;i<n;i++){
     const s=lerp(a,b,(i+.5)/n),p=edge.at(s-1.55),q=edge.at(s+1.55);
     const grade=abs(q.y-p.y)/(q.s-p.s);
     cost.push(cost[i]+ds*(1+.61*grade+1.18*grade*grade));
    }
    const head=cost[1]/ds,tail=(cost[n]-cost[n-1])/ds;
    const part={from,to,span,head,tail,speed:cost[n]/span,inlet:0,outlet:0};
    const prev=slices.at(-1);
    if(prev&&!(from===start&&leg.sign<0)){
     const v=2/(prev.tail/prev.speed+head/part.speed);
     prev.outlet=v*prev.tail;
     part.inlet=v*head;
    }
    // Integrate a trapezoidal velocity profile in effort space. Its area
    // is exactly the cost of this interval, even for a three-second tie.
    const ramp=min(2.8,span*.26);
    part.sample=t=>{
     if(t<=from)return a;
     if(t>=to)return b;
     const {inlet,outlet}=part;
     const cruise=(cost[n]-.5*ramp*(inlet+outlet))/(span-ramp);
     const d=t-from,r=to-t;
     const u=d<ramp?d*(inlet+.5*(cruise-inlet)*d/ramp):
      r<ramp?cost[n]-r*(outlet+.5*(cruise-outlet)*r/ramp):cruise*d+.5*ramp*(inlet-cruise);
     let l=0,h=n;
     while(h-l>1){const m=(l+h)>>1;if(cost[m]<u)l=m;else h=m}
     return lerp(a,b,(l+sat((u-cost[l])/(cost[h]-cost[l])))/n);
    };
    parts.push(part);slices.push(part);
   }
   leg.station=t=>parts.find(p=>p.to>=t).sample(t);
  }
 }
 function align(edges){
  let chainage=0,length3=0;
  const track=legs.map(leg=>{
   const edge=edges.find(e=>e.id===leg.id);
   if(!edge||leg.ties.some(t=>t[1]>=edge.length))throw Error('Invalid reference tie '+leg.id);
   const startDistance=chainage,start3=length3;
   chainage+=edge.length;length3+=edge.length3;
   return {...leg,edge,startDistance,start3,station:stations(leg,edge.length)};
  });
  walkingClock(track);
  function at(time){
   time=max(0,min(duration,time));
   const leg=track.find(l=>time<=l.end),{edge,sign}=leg,s=leg.station(time);
   const distance=leg.startDistance+(sign===1?s:edge.length-s);
   return {time,edge,sign,s,distance,from:sign===1?edge.a:edge.b,to:sign===1?edge.b:edge.a};
  }
  const log=rows.map(([time,km,alt,slope,note],index)=>{
   const location=at(time),{edge,sign,s}=location;
   const p=edge.at(s),a=edge.at(s-2.5),b=edge.at(s+2.5);
   const grade=sign*100*(b.y-a.y)/(b.s-a.s);
   // Measure the sloped centreline through all intervening treads, not
   // the much shorter chord between two widely spaced sightings.
   let arc=0;
   for(let i=1;i<edge.points.length;i++){
    const a=edge.points[i-1],b=edge.points[i];
    if(b.s>=s){arc+=Math.hypot(s-a.s,p.y-a.y);break}
    arc+=Math.hypot(b.s-a.s,b.y-a.y);
   }
   const distance3=track.find(l=>time<=l.end).start3+(sign===1?arc:edge.length3-arc);
   return {...location,index,km,alt,slope,note,level:p.y,grade,distance3,
    floor:p.floor,lane:p.lane,stairs:p.stairs,width:2*p.w};
  });
  // A few sights sit across the track or just before a turning point.
  // Cues are [start, hold from, hold until, fade out, bearing, tilt].
  // Radians in the local scene, never headings for real navigation.
  const sights=[
   [4131,4139,4141,4146,2.78,.078],     // service window under the colonnade
   [4313,4319,4321,4325,-.32,-.286],    // return staircase by the station
   [4732,4739,4741,4746,.643,.163],      // courtyard beneath the ridge
   [6264,6269,6273,6279,2.08,.209],     // pillar, then turn back east
   [6448,6450,6451,6456,.32,-.138],     // view through the open gate
   [7162,7169,7171,7178,1.08,.012],     // look across the main court
   [7880,7889,duration,duration+1,-.781,-.133] // panorama over the ribbons
  ];
  function view(t){
   const cue=sights.find(c=>t>=c[0]&&t<=c[3]);
   if(!cue)return null;
   const [a,b,c,d,yaw,pitch]=cue;
   return {yaw,pitch,weight:ease(min((t-a)/(b-a),(d-t)/(d-c)))};
  }
  return {log,at,duration,view,length3};
 }
 // Vertical control. Distances are in the game, heights are tied to the
 // local mesh. Short noisy runs and close-ups are pinned manually. The
 // longer uninterrupted approaches use the recorded elevation series.
 const levels={
  'huixin-qianchi':[[3,1336.6],[11,1344.5],[25,1359.4],[42,1374.8],[49,1380.4]],
  'qianchi-baichi':[[5,1381.5],[19,1392.3],[32,1406.7],[44,1418.4],[51,1421.9]],
  'baichi-laojun':[[17,1430],[44,1435],[84,1440],[123,1443],[152,1446],[175,1451],[211,1453],[225,1456],[245,1467],[263,1476],[282,1487],[290,1487.4],[314,1503.5]],
  'laojun-north':[[14,1523],[43,1547],[56,1555],[63,1555.3],[100,1575],[122,1578],[146,1584],[194,1595],[215,1602],[232,1607],[255,1612]],
  'caier-canglong':[[16,1578.6],[46,1586],[94,1602],[119,1611],[152,1616],[191,1621],[218,1627],[241,1633],[266,1630],[313,1634],[348,1638],[390,1646],[436,1658]],
  'canglong-cfoot':[[9,1658.7],[17,1656.8],[22,1657]],
  'ctop-wuyun':[[17,1790],[57,1804],[71,1810],[100,1819],[127,1827],[151,1828],[197,1839]],
  'wuyun-jinsuo':[[36,1859],[63,1870],[92,1886],[126,1903],[149,1913],[171,1922],[193,1931],[212,1936],[230,1943],[241,1946.8]],
  'jinsuo-fork':[[3,1947],[12,1950.5],[36,1960],[53,1963],[79,1968],[101,1975],[120,1982]],
  'fork-mBase':[[28,1991],[53,1999],[109,2009],[142,2013],[161,2016],[181,2025]],
  'mBase-eBase':[[16,2027],[29,2025],[58,2027],[81,2030],[121,2040],[162,2052],[188,2065],[213,2072],[245,2085]],
  'eBase-court':[[18,2088],[58,2090],[92,2091],[111,2093],[139,2086],[159,2080]],
  'eFoot-southFork':[[29,2015],[63,1999],[113,1986],[145,1991],[177,2000],[218,2015],[258,2029],[295,2041],[338,2056]],
  'southFork-sth':[[16,2066],[74,2073],[88,2072],[145,2086],[185,2108],[201,2115],[215,2118],[236,2119],[256,2121],[266,2123.1],[281,2123.3],[315,2127],[349,2141]],
  'sth-south':[[6,2151],[23,2154.4],[29,2155]],
  'sth-blade':[[21,2146],[59,2128],[90,2114],[121,2097],[149,2087],[178,2079],[196,2075],[225,2065],[247,2060],[288,2040],[331,2021]]
 };
 // Width in this file is half the full width. Transitions are eased, so
 // side steps never disappear into a shoulder in the middle of a stride.
 const widths={
  'yuquan-gate':[[12,118,1.68],[145,237,1.86],[409,474,1.71]],
  'shaluo-maonv':[[461,520,1.29],[521,540,1.32],[555,960,1.22]],
  'maonv-qingke':[[13,420,1.15],[431,574,1.08],[602,639,1.33]],
  'qingke-huixin':[[28,166,1.12],[182,257,1.08]],
  'huixin-qianchi':[[9,43,.827]],'qianchi-baichi':[[8,35,.92]],
  'baichi-laojun':[[13,135,1.01],[269,326,.89]],
  'laojun-north':[[7,45,.93],[142,189,1.1]],
  'caier-canglong':[[10,121,.885],[184,234,.98],[252,264,.89],[286,362,.92]],
  'wuyun-jinsuo':[[101,156,1.12],[207,243,1.78]],'mBase-eBase':[[100,173,.99]],
  'eBase-court':[[10,76,1.06],[118,161,1.02]],'southFork-sth':[[79,150,1.12],[333,360,1.01]],
  'sth-blade':[[53,71,1.03],[221,237,1.12]]
 };
 // Interval followed by a landing. Shorter runs alternate with longer runs
 // from Shaluoping up. A suppressed run redistributes its gain nearby.
 const flights={
  'shaluo-maonv':[5,1.6],'maonv-qingke':[10,1.8],'qingke-huixin':[11,1.5],
  'baichi-laojun':[9,1.8],'laojun-north':[10,1.53],'caier-canglong':[9,1.4],
  'ctop-wuyun':[10,1.84],'wuyun-jinsuo':[6,2.5],'jinsuo-fork':[13,1.4],
  'fork-mBase':[6,1.8],'mBase-eBase':[9,1.7],'eBase-court':[5,2.8],
  'eFoot-southFork':[7,1.9],'southFork-sth':[9,2.2],'sth-south':[7,2.3],'sth-blade':[11,1.65]
 };
 const rests={
  'shaluo-maonv':[[518,537],[546,563],[678,681],[786,792],[912,918]],
  'maonv-qingke':[[42,54],[62,67],[104,110],[163,182],[198,202],[212,215],[233,237],[277,283],
   [349,368],[379,383],[460,466],[522,526],[538.5,542.5],[610,632]],
  'qingke-huixin':[[18,26],[65,70],[100,104],[126,129],[144,147],[201,205],[254,259]],
  'huixin-qianchi':[[49,52]],'qianchi-baichi':[[0,5],[50,54]],
  'baichi-laojun':[[37,42],[135,146],[193,204],[218,224],[281,287]],
  'laojun-north':[[55,63],[112,121],[137,144],[186,190],[236,241]],
  'canglong-cfoot':[[5,11.3]],
  'caier-canglong':[[14,17],[108,111],[205,211],[236,239],[257,269],[427,438]],
  'ctop-wuyun':[[41,44],[69,75],[131,149],[183,187]],
  'wuyun-jinsuo':[[36,40],[86,89],[146,151],[184,188],[210,213]],
  'jinsuo-fork':[[44,49],[70,77]],'fork-mBase':[[22,26],[120,125],[155,161]],
  'mBase-eBase':[[25,32],[76,81],[121,124],[185,194]],
  'eBase-court':[[53,75],[93,100],[147,153]],
  'eFoot-southFork':[[107,117],[175,178],[244,247],[306,312]],
  'southFork-sth':[[9,16],[78,87],[135,141],[201,206],[237,242],[265,281],[297,301]],
  'sth-blade':[[56,66],[88,92],[117,120],[150,156],[191,200],[227,242],[318,326]]
 };
 const within=(s,a,b)=>a<=s&&s<b;
 const inRanges=(s,ranges)=>ranges?.some(([a,b])=>within(s,a,b));
 // The junction area of the timber run and the twin/single stone bridges
 // use the same floor classification in the renderer, controller and sound.
 function surface(id,s){
  if(id==='start-yuquan')return 'court';
  if(id==='yuquan-gate')return s<240?'court':'cobble';
  if(id==='gate-wuli'||id==='wuli-shaluo')return id==='wuli-shaluo'&&within(s,189,205)?'span':'cobble';
  if(id==='shaluo-maonv'&&s<466)return 'cobble';
  if(id==='maonv-qingke'&&inRanges(s,[[42,54],[163,182],[349,368],[610,632]]))return 'span';
  if(id==='north-nStair'||id==='eBase-court'&&within(s,5,90)||id==='southFork-sth'&&s>=344||
    id==='sth-south'&&s<23||id==='sth-blade'&&(s<15||within(s,219,242)||s>=308))return 'wood';
  if(id==='huixin-qianchi'||id==='qianchi-baichi'||id==='baichi-laojun'&&s>268||
     id==='laojun-north'&&s<52)return 'cut';
  return 'stone';
 }
 // Plan stations, category, side and optional sign and awning colour.
 // Foundations, shoulders and guardrail openings all use this table.
 const bays={
  'yuquan-gate':[[149,'rest',1],[216,'bin',-1],[277,'house',-1],[313,'rest',1],[354,'rest',1],[383,'stall',1,'茶水',true],[405,'bin',-1]],
  'gate-wuli':[[247,'bin',1],[493,'rest',-1],[686,'bin',1],[982,'bin',-1],[1161,'rest',1],[1271,'bin',1]],
  'wuli-shaluo':[[104,'house',1],[295,'rest',-1],[545,'bin',1],[662,'house',1],[855,'bin',-1],[890,'house',1],[954,'house',-1],[967,'stall',1,'山泉',true],[1113,'bin',-1]],
  'shaluo-maonv':[[103,'bin',1],[364,'bin',-1],[531,'house',-1],[548,'stall',1,'茶水'],[557,'rest',-1,'',true],[682,'bin',1],[789,'rest',-1]],
  'maonv-qingke':[[107,'rest',-1],[280,'rest',-1],[462,'stall',1],[463,'rest',-1],[527,'bin',-1]],
  'qingke-huixin':[[67.5,'rest',-1],[201,'house',-1],[256,'rest',-1]],
  'baichi-laojun':[[138,'rest',-1],[206,'house',1],[242,'bin',1]],
  'laojun-north':[[115,'rest',1],[140.8,'stall',1,'云台驿站'],[188,'rest',-1]],
  'northRidge':[[82.25,'stall',1,'云台驿站']],
  'caier-canglong':[[260,'house',1],[431,'rest',1]],
  'canglong-cfoot':[[9,'stall',-1],[8,'rest',1]],
  'ctop-wuyun':[[72,'stall',1,'平安锁'],[143,'house',1],[146,'rest',-1]],
  'wuyun-jinsuo':[[88,'rest',1],[146,'bin',1],[187,'rest',-1]],
  'jinsuo-fork':[[48,'stall',-1,'茶水',true]],
  'mBase-eBase':[[78.5,'rest',1],[186,'bin',-1]],
  'eFoot-southFork':[[45,'bin',-1],[112,'rest',1],[193,'bin',1],[309,'rest',1]],
  'southFork-sth':[[82,'rest',1],[143,'bin',1],[204,'rest',-1]],
  'sth-blade':[[90,'rest',-1],[152,'house',1],[234,'stall',-1],[241,'stall',1],[241,'rest',-1]]
 };
 const narrowSteps={
  'gate-wuli':[[1084,1134,1],[1167,1254,-1],[1282,1325,1]],
  'wuli-shaluo':[[702,786,1],[849,906,1]],'shaluo-maonv':[[180,247,1]]
 };
 function sideLane(id,s){
  for(const [a,b,side] of narrowSteps[id]||[])if(within(s,a,b))return side;
  return 0;
 }
 // Per-interval support below. All end heights coincide with their nodes.
 function fit(id,points,ds){
  const leg=legs.find(l=>l.id===id);
  if(!leg||id==='court-eastGate')return points;
  const n=points.length-1,L=ds*n,start=points[0].y,end=points[n].y;
  const station=stations(leg,L),bases=[[0,start],...(levels[id]||[]),[L,end]];
  const y0=reading(leg.start,2),y1=reading(leg.end,2);
  const target=s=>{
   let j=1;
   while(j<bases.length-1&&bases[j][0]<s)j++;
   const [a,h]=bases[j-1],[b,k]=bases[j];
   return lerp(h,k,sat((s-a)/(b-a)));
  };
  const knots=[[0,start]];
  for(const [t,,h] of rows){
   if(t<=leg.start||t>=leg.end)continue;
   const s=station(t),goal=target(s);
   const raw=y1===y0?goal:lerp(start,end,(h-y0)/(y1-y0));
   // When the reference and the landmark mesh have very different vertical
   // datums, keep the local tie and use only a bounded share of the residual.
   const y=levels[id]?goal+.26*max(-3,min(3,raw-goal)):raw;
   knots.push([s,y]);
  }
  if(levels[id])knots.push(...levels[id]);
  knots.push([L,end]);knots.sort((a,b)=>a[0]-b[0]);
  // Bin the noisy readings into monotone reaches. Genuine descents have
  // explicit high and low points instead of being smoothed out of existence.
  const extrema={
   'shaluo-maonv':[[466,892],[539,908]],
   'maonv-qingke':[[42,1044.8],[62,1046.5],[281,1120],[357,1101],[383,1106],[626,1195.5]],
   'caier-canglong':[[241,1633],[263,1630]],'canglong-cfoot':[[17,1656.8]],
   'mBase-eBase':[[28,2025]],'eBase-court':[[108,2093]],
   'southFork-sth':[[74,2073],[88,2072],[265,2123.06]],
   'sth-south':[[25.3,end]],
   'eFoot-southFork':[[114,1986]]
  };
  const reaches=[[0,start],...(extrema[id]||[]),[L,end]].map(([s,h])=>[round(s/ds),h]);
  const weights=new Float64Array(n),rest=new Uint8Array(n);
  const schedule=flights[id];
  let next=0,flight=0;
  for(let i=0;i<=n;i++){
   const p=points[i],s=i*ds,m=s+.5*ds;
   const d=min(m,L-m);
   const originalWidth=p.w;
   for(const [a,b,w] of widths[id]||[])p.w=lerp(p.w,w,ease(min(s-a,b-s)/5));
   if(p.w<originalWidth)p.oldW=originalWidth;
   p.floor=surface(id,m);p.lane=sideLane(id,m);
   for(const [a,b] of narrowSteps[id]||[])
    p.w=lerp(p.w,max(1.94,p.w),ease(min(s-a+5,b-s+5)/4.5));
   if(i===n)break;
   const road=p.floor==='court'||p.floor==='cobble';
   const shelf=p.floor==='span'||inRanges(m,rests[id]);
   const junction=(id==='mBase-eBase'||id==='fork-mBase')&&d<8||id==='eBase-court'&&s<8;
   const pad=junction?4.2:id==='yuquan-gate'&&s<10?5:id==='jinsuo-fork'&&s<8||id==='wuyun-jinsuo'&&L-s<8?2.25:1.23;
   if(road||shelf||d<pad){
    rest[i]=shelf||d<pad?2:0;next=i+1;
   }else if(schedule){
    if(i>=next){
     const [stride,pause]=schedule;
     // A succession of flights, each with a level start. Vary the length
     // rather than drawing a uniform comb up an entire mountain.
     const span=stride*(1+.32*sin(++flight*2.15+id.length)+.13*cos(flight*4.8));
     const flat=pause*(1+.29*cos(flight*1.68));
     next=i+max(4,round(span/ds));
     if(flight>1&&p.floor!=='cut'&&i>6&&d>4){
      const count=min(next-i-3,max(2,round(flat/ds)));
      for(let k=i;k<min(i+count,n);k++)rest[k]=1;
     }
    }
   }
  }
  for(let r=1;r<reaches.length;r++){
   const [i0,y0]=reaches[r-1],[i1,y1]=reaches[r],dir=Math.sign(y1-y0);
   const a=i0*ds,b=i1*ds,span=b-a;
   const sample=[[a,y0]];
   for(const [s,y] of knots){
    if(s<=a+.35||s>=b-.35||s-sample.at(-1)[0]<.2)continue;
    const last=sample.at(-1)[1];
    sample.push([s,dir>0?min(y1,max(last,y)):max(y1,min(last,y))]);
   }
   sample.push([b,y1]);
   function elevation(s){
    s=max(a,min(b,s));
    let k=1;
    while(k<sample.length-1&&sample[k][0]<s)k++;
    const [l,h]=sample[k-1],[u,q]=sample[k];
    return lerp(h,q,(s-l)/(u-l));
   }
   const mean=abs(y1-y0)/span,window=min(span*.23,id==='gate-wuli'||id==='wuli-shaluo'?32:id==='yuquan-gate'?21:11);
   let run=0;
   for(let i=i0;i<i1;i++)if(!rest[i])run+=ds;
   // On a steep or very short reach keep intentional rests and omit an
   // automatic one before inflating the rise of an individual tread.
   if(run<abs(y1-y0)*1.03||run<span*.26)
    for(let i=i0;i<i1;i++)if(rest[i]===1){rest[i]=0;run+=ds}
   if(run<ds*.5){run=span;rest.fill(0,i0,i1)}
   for(let i=i0;i<i1;i++){
    const s=ds*(i+.5),l=max(a,s-window),h=min(b,s+window);
    const g=abs(elevation(h)-elevation(l))/(h-l);
    weights[i]=rest[i]?0:max(mean*.16,g);
   }
   // Cap local pitch and solve for a common multiplier. No missing rise
   // accumulates into the last few centimetres before a gate or a turn.
   const limit=max(abs(y1-y0)/run+.007,mean<.03?.12:
    id==='yuquan-gate'?.19:id==='gate-wuli'||id==='wuli-shaluo'?.295:
    id==='huixin-qianchi'||id==='qianchi-baichi'?1.27:id==='qingke-huixin'?.9:1.04);
   const cap=i=>points[i].floor==='cobble'?min(.307,limit):limit;
   let lo=0,hi=64;
   for(let k=0;k<34;k++){
    const f=(lo+hi)*.5;
    let gain=0;
    for(let i=i0;i<i1;i++)gain+=ds*min(cap(i),weights[i]*f);
    if(gain<abs(y1-y0))lo=f;else hi=f;
   }
   let y=y0;
   for(let i=i0;i<i1;i++){
    const p=points[i],grade=min(cap(i),weights[i]*hi);
    p.y=y;p.stairs=grade>=.128&&p.floor!=='cobble'&&p.floor!=='court'&&p.floor!=='span'&&
     !(p.floor==='wood'&&(id==='eBase-court'||id==='sth-blade'&&grade<.19));
    y+=dir*ds*grade;
   }
   if(abs(y-y1)>.001)throw Error('Cannot close grade '+id);
   points[i1].y=y1;
  }
  // Resample a complete flight at common rise intervals. The old renderer
  // rounded every independent 48 cm track sample to a whole number of steps.
  // That made riser heights oscillate on a nearly constant incline.
  const fitted=[];
  for(let i=0;i<n;){
   const p=points[i];
   if(!p.stairs&&!p.lane){fitted.push(p);i++;continue}
   const dy=points[i+1].y-p.y,sign=Math.sign(dy);
   let j=i+1;
   while(j<n&&points[j].stairs===p.stairs&&points[j].floor===p.floor&&points[j].lane===p.lane&&
    Math.sign(points[j+1].y-points[j].y)===sign)j++;
   const gain=points[j].y-p.y;
   const steps=max(1,ceil(abs(gain)/.191),round(abs(gain)/(p.floor==='cut'?.186:p.lane?.145:.157)));
   let u=i;
   for(let k=0;k<steps;k++){
    const y=p.y+gain*(k/steps);
    while(u<j-1&&(points[u+1].y-y)*sign<0)u++;
    const a=points[u],b=points[u+1],t=sat((y-a.y)/(b.y-a.y||1));
    const point={...a,x:lerp(a.x,b.x,t),y,z:lerp(a.z,b.z,t),w:lerp(a.w,b.w,t)};
    fitted.push(point);
   }
   i=j;
  }
  fitted.push(points[n]);
  // Above the last landing both sides are stone stairs. Split the wide
  // approach after matching tread heights, then merge before the arch.
  if(id==='wuyun-jinsuo')for(const p of fitted){
   const s=Math.hypot(p.x-points[n].x,p.z-points[n].z);
   if(s>=4.92&&s<30.2)p.lane=-1;
  }
  return fitted;
 }
 return {align,fit,anchors,rows,duration,legs,bays};
});
