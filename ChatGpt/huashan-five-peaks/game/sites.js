// Spatial catalogue shared by the browser, glTF scene, cameras and an engine.
// x is east, z is south. Heights always come from the corresponding terrain.
// A mapped point constrains the plan location only. Local forms are estimates.
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.HuashanSites=api;
})(typeof window==='undefined'?globalThis:window,()=>{
 'use strict';
 const buildings=[
  {id:'jinsuoGate',area:'jinsuo',kind:'gate',name:'金锁关',yaw:3,refs:['06-12','06-13','06-14']},
  {id:'yunu',area:'middle',kind:'shrine',name:'玉女祠',x:67.2,z:99,yaw:0,refs:['05-04','05-06']},
  {id:'cuiyun',area:'west',kind:'temple',name:'翠云宫廊楼',x:-285.5,z:14,yaw:-.065,refs:['02-05','02-08','02-11','01-09','02-16','03-11']},
  {id:'chess',area:'east',kind:'chess',name:'下棋亭',x:303.89,z:351.61,yaw:-2.73,refs:['01-01','01-10','01-11','06-16'],mapped:true},
  {id:'jintian',area:'south',kind:'gold',name:'金天宫院落',x:-128.6,z:323.15,yaw:-1.55,refs:['03-02','03-03']},
  {id:'zhenwu',area:'north',kind:'hall',name:'真武殿',x:118,z:-1265,yaw:-.065,refs:['04-04','04-15','04-20']},
  {id:'caier',area:'north',kind:'arch',name:'擦耳崖石门',x:112,z:-1169.2,yaw:0,refs:['06-01','06-02','04-15']},
  {id:'memorial',area:'north',kind:'pavilion',name:'北峰纪念亭',x:119,z:-1169.2,yaw:0,refs:['06-02','04-15']},
  {id:'eastGate',area:'east',kind:'eastGate',name:'东峰山门',x:236.67,z:262.75,yaw:.1,refs:['05-09','05-07','05-15']},
  {id:'southGate',area:'south',kind:'southGate',name:'南天门与东侧崖台',x:12.17,z:461.5,yaw:Math.PI,refs:['03-14','03-15','05-14'],mapped:true}
 ];
 const forms=[
  {id:'north',area:'north',name:'云台峰 · 峰碑与论剑石',refs:['04-02','04-16','04-18']},
  {id:'middle',area:'middle',name:'玉女峰 · 槽状崖壁与院落',refs:['05-02','05-03','05-06']},
  {id:'east',area:'east',name:'朝阳台 · 四面杨公塔',refs:['01-02','01-03','01-04','01-13','01-22']},
  {id:'south',area:'south',name:'落雁峰 · 极顶碑与迎客松',refs:['03-04','03-05','03-06','03-13']},
  {id:'west',area:'west',name:'莲花峰 · 斧劈石',x:-303.72,z:-14.84,refs:['02-14','02-17','02-18','01-09','02-16']},
  {id:'westTower',area:'west',name:'西石楼峰 · 六面杨公塔',x:-280.54,z:-93.35,refs:['02-13']},
  {id:'blade',area:'west',name:'屈岭 · 西峰南脊',x:-296.8,z:70,refs:['02-05','02-07','02-08','02-09','02-11','02-24','03-01']},
  {id:'chessRock',area:'east',name:'下棋亭 · 孤峰山道',x:303.89,z:351.61,refs:['01-10','01-11','06-16','06-17']},
  {id:'northRidge',area:'north',name:'北峰南脊 · 石阶',x:116.4,z:-1170,refs:['04-15','06-02','06-21']},
  {id:'eastRidge',area:'east',name:'东峰南侧 · 临崖石坡',x:236.67,z:262.75,refs:['05-07','05-09','05-15']},
  {id:'southPass',area:'south',name:'南天门 · 过门石级',x:12.17,z:461.5,refs:['03-14','03-15','05-14','03-16']}
 ];
 // Each view targets a point in the named site's local frame.
 // [target east, up, south, azimuth in degrees, elevation in degrees, range].
 const views=[
  ['north','峰顶碑','north',[0,1.26,-.5,160,8,11.8]],
  ['north','擦耳崖','northRidge',[-.7,3.54,-.2,-4,-1.7,19.5]],
  ['north','真武殿','zhenwu',[0,2.25,1.2,-19,8,19.5]],
  ['east','朝阳台','east',[.4,2.95,0,33,9,23]],
  ['east','下棋亭','chess',[0,1.56,-.56,-131,19,17.92]],
  ['east','孤峰远眺','chess',[0,-6,0,-155,36,117]],
  ['middle','玉女祠','yunu',[2.4,2.65,1.4,-4,4,19.8]],
  ['middle','岩壁','middle',[17.6,9.94,-5.9,-4,-19,21.13]],
  ['south','极顶碑','south',[0,1.2,0,49,10,12.4]],
  ['south','金天宫','jintian',[0,4.07,4.3,-101,5.3,27.8]],
  ['west','斧劈石','west',[.314,2.536,1.4,3,-7.95,10.07]],
  ['west','屈岭','blade',[-.08,6.34,-19,-2,-1.73,81.65]],
  ['west','翠云宫','cuiyun',[0,3.8,2,-33,8,25]],
  ['west','杨公塔','westTower',[0,3.05,0,142,8,20.5]],
  ['jinsuo','金锁关','jinsuoGate',[0,2.25,0,160,8,22]],
  ['jinsuo','关楼背面','jinsuoGate',[0,3,0,-9,16,19]],
  ['west','摩崖题刻','blade',[-5.74,23.95,-47.7,-16,-11,28.17]],
  ['east','东峰山门','eastGate',[3.22,2.38,1.14,7,-17.49,26.24]],
  ['east','南坡远望','eastRidge',[-16,-12,-12,-53,8.4,282]],
  ['west','东侧远眺','cuiyun',[0,-4,12,69,-4,142]],
  ['south','南天门','southGate',[0,4.056,-1,176.1,-19.05,20.11]],
  ['south','崖台远望','southPass',[8,-1,1,130,4,74]],
  // Dedicated view directions for the main wall from North Peak, the
  // South Peak shoulder and the east-facing cliff at Lotus Peak.
  ['north','望主峰','north',[-7.3556,.074,103.858,171,-8,34],true],
  ['east','望南峰','east',[-56.4405,-11.171,142.9262,121,-5,25],true],
  ['west','绝壁','west',[390.614,-290.151,-444.054,135,-17,46],true],
  ['south','迎客松','south',[-5.5438,1.79,-4.9743,80,16,8.7]],
  ['north','苍龙岭侧望','north',[115.9114,141.1,682.603,-90,6,137],true]
 ].map(([area,name,site,frame,vista=false])=>({area,name,site,frame,vista}));
 function locate(nodes,height){
  return Object.fromEntries([...buildings,...forms].map(p=>{
   const {x,z}=p.x==null?nodes[p.area]:p;
   return [p.id,{...p,x,z,y:height(x,z)}];
  }));
 }
 function camera(sites,view,scale=1){
  const p=sites[view.site],[u,v,w,a,e,r]=view.frame;
  return [p.x+u,p.y+v,p.z+w,a,e,r*(view.vista?1:scale)];
 }
 function shade(id,group,records){
  if(!records?.[id])return group;
  const buffer=atob(records[id]);
  const meshes=group.children.filter(o=>o.isMesh&&o.material.vertexColors&&o.geometry.attributes.color);
  if(meshes.reduce((n,m)=>n+m.geometry.attributes.color.count,0)!==buffer.length)return group;
  let k=0;
  for(const mesh of meshes){
   if(mesh.geometry.userData.baked)throw Error('Repeated lighting on '+id);
   const col=mesh.geometry.attributes.color;
   for(let j=0;j<col.count;j++){
    const a=buffer.charCodeAt(k++)/255;
    col.array[j*3]*=a;col.array[j*3+1]*=a;col.array[j*3+2]*=.974*a+.026;
   }
   mesh.geometry.userData.baked=true;col.needsUpdate=true;
  }
  return group;
 }
 const extraCharts=['chess','jintian','westTower','northRidge','zhenwu','blade','eastGate','southGate'];
 // Swept stone wall from the shrine courtyard back into the eastern hillside.
 // This surface also provides exact root positions for the windswept pines.
 function rib(u,t){
  const {sin,cos,abs,pow}=Math;
  const ease=x=>{x=Math.max(0,Math.min(x,1));return x*x*(3-2*x)};
  const w=Math.min(t/.66,1),v=Math.max(0,(t-.66)/.34);
  const q=1.5*ease(u/.355);
  const along=u+.0029*sin(38*u+2.2*w)+.0023*sin(17*u+2.9*w);
  const phase=76*along+1.461*sin(13*u+.34*w)+.619*cos(24*u+1.878*w)+.34*sin(45*u)+.68*w+1.07*sin(8*u-1.2*w)
     +.173*sin(31*u+6*w)+.066*cos(12*w+8*u+.64*sin(33*u+31*w));
  const field=phase+.21*sin(u*46.8+w*.17)+.419*sin(u*37.08+w*.41)+.34*cos(u*77.34-.352*w);
  const joint=abs(sin(field)),deep=abs(sin(phase*.407+2.3*u));
  const fork=abs(sin(field+.375+.307*sin(u*32.7)+.417*w));
  const part=ease((.58+.47*cos(34*u-2.51*w)+.321*sin(14*u-5*w)-.382)*2.436);
  const scale=.628+.195*sin(31*u+1.17*w)+.182*cos(92*u-w)+.132*sin(83*u-2.7*w);
  // Flat exfoliated plates separated by deep, tapering joints (05-02/03).
  // Let a few seams start or fade part-way down the rock face.
  const fade=.34+.66*ease(.62+sin(31*u-.7*w)+.865*sin(14*u+1.73*w));
  const edge=.087+.163*(.5+.5*cos(31*u+.375*w))+.096*(1-w)+.081*part;
  const groove=1-(.831*Math.exp(-joint*joint/(edge*edge))+.169*(1-joint))*fade-.091*part*Math.exp(-61*fork*fork);
  const cleavage=sin(257*u+21.55*w+2.69*sin(41*u)-1.43*sin(35*u+22*w));
  const rough=.078*sin(67*u+23*t)+.037*sin(269*u+63*t)+.025*sin(531*u-38*t)+.042*cleavage;
  const split=(w-.549+.115*sin(19*u+2.47)+.08*cos(28*u)+.39*(u-.517)+rough*.087);
  const step=ease((split+.018)*26)*ease((u-.291)*8)*ease((.672-u)*9);
  const ledge=.084*ease((sin(48*u+16*w+.36*cleavage)+.17)*5)*ease((u-.35)*15);
  const d=5.61*w*w+1.157*pow(w,5)+18*v+(1-.37*w)*(scale*(.563-.873*groove)+.59*sin(27*u+1.747*t)+rough+.313*(1-deep))+.187*step+ledge;
  const x=6.342+31.7*pow(u,1.61)+d*cos(q)-1.912*w*w+(.63*sin(19*u+1.7)+1.21*sin(7*u+1.18))*(w-.483);
  const z=-19.64+18.928*ease(u/.309)-5.68*u*u-d*sin(q)-.29*w*w;
  const crest=11.24+1.365*sin(6*u+.43)+.627*cos(22*u+1.41)+.321*cos(37*u)+.183*sin(119*u)-.261*(1-groove);
  const taper=ease(u/.162)*ease((1-u)/.203);
  const y=-6.54+(6.54+crest)*taper*(w*(1.4-.4*w))*(1-pow(v,1.7))+
        .56*sin(17*u+4*w)+.298*sin(37*u+4.332*t)+rough;
  const roughness=sin(182*u-4*w+2.3*sin(17*u+w))+.44*sin(436*u+2*t)+.28*cleavage;
  const crack=1-.43*Math.exp(-2359*split*split)*ease((u-.31)*7)*ease((.687-u)*9);
  const line=(1-(.531+.308*fade)*Math.exp(-106*joint*joint))*(1-.392*part*Math.exp(-167*fork*fork));
  const capillary=ease((.89*sin(u*248.4+1.7*w+sin(u*78))+.37*sin(u*361.7+w*2.321)-.19)*1.371);
  const runoff=ease((.917*roughness-.49+.413*cleavage)*1.71);
  const soil=ease((w-.976+.067*cos(17*u+.61)+rough*.23+.042*roughness+(1-groove)*.078)*10.8);
  const tint=(.32+.68*groove)*(.84+.24*w)*line*crack*(1-.19*capillary*(.41+.59*part))*
   (1+.133*roughness-.156*(1-deep)+.092*sin(88*u+17*w))*(1-.26*runoff)*(1-.628*soil);
  return {x,y,z,tint,soil};
 }
 return {buildings,forms,views,locate,camera,extraCharts,shade,rib};
});
