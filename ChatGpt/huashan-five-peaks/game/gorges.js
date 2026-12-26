// Interpret the three steep passes as split monoliths and a pair of wedged
// rocks. The inner profile stays outside the actual tread envelope.
(function(root){
 'use strict';
 root.HuaGorges=function(T,scene,road,stone,detail,height){
  const {sin,cos,min,max,abs,PI}=Math,objects=[];
  const clamp=t=>min(1,max(0,t));
  const rock=new T.MeshStandardMaterial({map:stone,bumpMap:detail,bumpScale:.113,
   vertexColors:true,roughness:.96,side:T.DoubleSide});
  // Break up the damp channels and moss margins with the existing granite
  // maps. Only exposed wet rock is glossy. Both masks follow the mesh.
  rock.onBeforeCompile=shader=>{
   const varyings='varying vec3 vWeather;varying vec3 vBank;varying vec3 vRockNormal;\n';
   shader.vertexShader='attribute vec3 weather;'+varyings+
    shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvWeather=weather;vBank=position;vRockNormal=normal;');
   // A single UV plane smears strata around an overhang. Blend projections
   // in metres so a vertical fracture can continue onto the underside.
   shader.fragmentShader=varyings+
    shader.fragmentShader.replace('#include <map_fragment>',`
     #ifdef USE_MAP
      vec3 w=pow(abs(vRockNormal),vec3(4.));
      w/=max(.001,w.x+w.y+w.z);
      vec3 r=vBank*.283;
      vec4 stoneDiffuse=texture2D(map,r.zy)*w.x+texture2D(map,r.xz)*w.y+texture2D(map,r.xy)*w.z;
      diffuseColor*=stoneDiffuse;
     #endif`).replace('#include <roughnessmap_fragment>',`
     #include <roughnessmap_fragment>
     #ifdef USE_MAP
      float streak=texture2D(map,vMapUv*vec2(1.37,.149)).g;
      float fleck=stoneDiffuse.r;
      vec2 p=vec2(.843*vBank.x+.564*vBank.z,vBank.y+.247*vBank.x);
      float vein=.44*p.y+.31*p.x+.18*sin(.63*p.y-1.03*p.x)+.15*streak+.047*fleck;
      float joint=fract(vein)-.5;
      float broken=smoothstep(.17,.79,.42+.42*sin(p.x*.91+p.y*.67)+.51*(streak-.77));
      float edge=max(.007,fwidth(vein));
      float hairline=1.-smoothstep(.003,.014+edge,abs(joint));
      float lip=1.-smoothstep(.0,.048+edge,abs(joint+.027));
      float sheetTone=mix(.68,1.07,smoothstep(-.5,.5,joint));
      float spall=(1.-.68*hairline+.19*lip)*sheetTone;
      diffuseColor.rgb*=mix(1.,spall,broken*(1.-smoothstep(.04,.17,edge)));
      float damp=smoothstep(.24,.84,vWeather.x+.67*(.77-streak));
      float moss=smoothstep(.43,.74,vWeather.y+.91*(.78-fleck));
      // Fine rivulets split and rejoin along the rock face at arm's
      // length. The third component is zero away from the two clefts.
      if(vWeather.z>.001){
       vec2 water=vMapUv*vec2(3.19,.093);
       water.x+=.038*(streak-.74)+.015*(fleck-.77);
       float trails=texture2D(map,water).g;
       float wet=vWeather.z*smoothstep(.27,.82,.36+2.28*(.83-trails)+.91*(.76-streak));
       diffuseColor.rgb*=mix(vec3(1.),vec3(.23,.25,.27),wet);
       damp=max(damp,wet);
       moss*=1.-wet;
      }
      diffuseColor.rgb*=mix(vec3(1.),vec3(.49,.51,.54),damp);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.109,.138,.048)*(.37+fleck),.73*moss);
      roughnessFactor-=.53*damp*(1.-moss);
     #endif`);
  };
  function add(geom,name){
   geom.computeVertexNormals();geom.computeBoundingSphere();
   if(!geom.index){
    // Share most of the normal across faces of the same eroded block,
    // retaining a small amount of visible fracture along each facet.
    const {position:v,normal:n}=geom.attributes,groups=new Map();
    const key=i=>[v.getX(i),v.getY(i),v.getZ(i)].map(t=>Math.round(t*500)).join(',');
    const a=new T.Vector3();
    for(let i=0;i<n.count;i++){
     const k=key(i);
     if(!groups.has(k))groups.set(k,new T.Vector3());
     groups.get(k).add(a.fromBufferAttribute(n,i));
    }
    for(let i=0;i<n.count;i++){
     a.fromBufferAttribute(n,i).lerp(groups.get(key(i)).normalize(),.82).normalize();
     n.setXYZ(i,a.x,a.y,a.z);
    }
   }
   const mesh=new T.Mesh(geom,rock);mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;
   scene.add(mesh);objects.push(mesh);return mesh;
  }
  function cleft(id,start,end,h,name,sides=[-1,1]){
   const edge=road.edges.find(e=>e.id===id);
   const slot=id==='huixin-qianchi',round=id==='qianchi-baichi',narrow=slot||round;
   // The approach flares past the inscription, then the cut closes
   // over the wall bolts, leaving a pocket behind the loaded handhold.
   const hand=narrow?edge.points.reduce((r,p)=>min(r,p.gripLine??Infinity),Infinity):Infinity;
   const rake=id==='laojun-north'||id==='baichi-laojun',width=end-start;
   for(const side of sides){
    const xyz=[],indices=[],uv=[],rgb=[],weather=[],roots=[];
    const sections=32,blocks=Math.ceil(width/1.88),n=blocks*8;
    const foot=id==='qianchi-baichi'&&side<0?15:8;
    const phase=h*4.14+side*1.73;
    let seed=Math.floor(phase*9703);
    const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    // Concentrate samples at the lips of slanted fractures. Each column
    // shares its seam with the next, even as it leans above the climb.
    const cuts=Array.from({length:blocks+1},(_,i)=>start+width*i/blocks+
     (i&&i<blocks?(random()-.5)*.96:0));
    const profile=[0,.034,.121,.317,.552,.777,.918,.975];
    for(let i=0;i<=n;i++){
     const k=Math.floor(i/8),u=profile[i%8],m=cuts[k]+u*((cuts[k+1]??end)-cuts[k]);
     const entrance=m-start,exit=end-m;
     const blend=clamp(min(entrance/(slot?2.74:round?3.4:4.8),exit/(slot?3.36:4.8)));
     // Close over the cut before raising the skyline. A linear flare
     // here used to expose a dark triangular wedge beside the first steps.
     const flare=clamp(1-min(entrance,exit)/2.16)**3;
     const gap=1-blend,fracture=i%8===0?1:i%8===7?.24:0;
     const drift=(.129*side+.076*cos(.34*m+phase))*h;
     for(let j=0;j<=sections;j++){
      const t=clamp((j-2)/24),back=max(0,(j-26)/6);
      const bend=.126*sin(t*19+m*.58)+.057*cos(39*t+m*.94);
      const s=m+blend*blend*(drift*t+bend*sin(PI*t));
      const p=edge.at(s);
      const relief=h*(.98+.11*sin(s*.44+phase)+.13*sin(.14*s+phase)+.055*cos(s*1.35+side));
      // The slot opens briefly overhead, the second gorge wraps round
      // a single outcrop and the furrow has a low, exposed right lip.
      const arch=(c,r)=>Math.exp(-(((s-c)/r)**2));
      const shape=slot?1-(side<0?.41*arch(16,4)+.76*arch(38,5):.49*arch(26,6)):
       round?(side<0?.23+.84*arch(11,7)+.41*arch(27,5):1-.57*clamp((s-35)/10)):
       rake?(side<0?.74+.29*sin(.4*s):.29+.19*cos(.47*s)):1;
      const top=relief*blend*shape+(rake?.21:.5);
      const rise=top*(t-.18*t*(1-t));
      const y=p.y-.07-1.31*gap+rise-(j===0?foot:j===1?.49:0)-back*back*(top+foot);
      const rift=fracture*clamp(.74+.51*sin(m*.84+y*.38+phase));
      const across=abs(sin(.943*y-.32*s+.257*sin(.77*s+phase)+phase));
      const flake=clamp(1-across*3.5)*clamp(.69+.53*cos(.592*s+.58*y));
      const ledge=.054*sin(.937*s+phase)+.061*cos(.459*y+.115*s)+.032*cos(2.51*s-1.17*y);
      const crown=clamp((t-.81)/.19);
      // The slope behind the cleft rises sharply at the outer edge of
      // the kerb. Keep the toe inside that bank and open the joints as
      // they rise. The uphill side of Baichi has the deepest excavation.
      const limit=.016+rise*(id==='qianchi-baichi'&&side>0?.02:.062);
      const reliefDepth=(narrow?0:.17)+max(0,.094+ledge+.048*sin(.38*s+phase))+
       .192*rift+.09*flake;
      const crag=.41*sin(s*.51+side+.12*y)+.28*cos(.907*s-.22*rise)+.33*sin(2.1*rise+.47*s);
      // The left wall folds over the passage near 55:30. Keep a clear
      // pocket behind both hands up to shoulder height, then lean across.
      const over=clamp((y-p.y-2.42)/1.11);
      const reach=slot?-(side<0?.61*arch(26,3.8)+.29*arch(39,1.96):
       .33*arch(13,5.1)+.46*arch(32,2.91))*archHeight(rise*.43,1.76):
       round&&side<0?-.48*arch(11,6)*archHeight(rise*.53,1.76):0;
      const upper=clamp((rise-1.06)/1.86);
      const raw=.04+limit*Math.tanh(reliefDepth/limit)+.43*crown*crown+2.61*back+1.6*flare;
      const clearance=(narrow?max(.056-.54*over,raw+.045+reach*over+crag*(.061+.23*upper)+.075*upper):
       raw+max(-.1,.21*crag)+rise*(rake?.49:.032));
      const inset=round&&side<0?.424*arch(5.19,1.21)*archHeight(rise*.46,.64):
       slot&&side<0?1.16*clamp((s-49.27)/.74):0;
      const toe=round&&side>0?min(clearance,.226+.053*ledge+.28*clamp((rise-4)/2)):clearance;
      const arm=slot?1-(side>0?clamp((1.46-abs(s-4.28))/.71):0):
       round&&side>0?clamp((s-4.1)/1.24)*clamp((49-s)/1.1):0;
      const lift=slot&&s<4.7?clamp((y-p.y-.38)/.5):clamp((y-p.y+.09)/.48);
      const draw=arm*lift*(1-over)*max(0,p.w-hand-.132);
      const r=side*(p.w+toe+inset-draw);
      xyz.push(p.x+p.rx*r,y,p.z+p.rz*r);
      const grain=(.322+.165*t+.038*side+.063*cos(.763*s+phase)+.028*sin(y*3.88)+.041*crag)*
       (1-.68*rift)*(1-.38*flake)*(narrow?1-.28*clamp(1.25-rise):1);
      const rust=clamp(.37+.64*cos(.528*s+.51*sin(y*.9)+phase));
      const runoff=.47*cos(s*1.79+.114*sin(y*1.24)+phase)+.29*sin(4.64*s+phase);
      const wet=clamp(.18+runoff+.43*rift-.29*t+(slot?arch(7.4,1.8)*.73:0));
      const moss=clamp((.11+wet*.36+.46*flake+.24*rift+.18*sin(3*s+.984*y))*
       (.52+.83*clamp(1-rise*.46)+.58*crown));
      rgb.push(grain*(1+.085*rust),grain*(.965-.065*rust),grain*(.916-.171*rust));
      const seep=slot?(side>0?.23+.84*arch(7.8,2.5)+.69*arch(21,3.2)+.6*arch(36,1.85):
       .18+.52*arch(14.9,2)+.63*arch(27,2.5)):round?.08+.47*arch(18,4)+.56*arch(29,2.4):0;
      weather.push(wet,moss,clamp(seep+.26*rift*(narrow?1:0))*clamp(1.66-rise*.32));
      uv.push(s*.302+phase,(y-edge.points[0].y)*.28);
      if(blend===1&&j>2&&j<27&&moss>.36&&random()<.2&&toe-draw>.087)
       roots.push({index:xyz.length-3,p,clearance:toe-draw});
      if(i&&j){
       const q=i*(sections+1)+j,b=q-sections-1;
       indices.push(q-1,b-1,b,q-1,b,q);
      }
     }
    }
    // Small arcing leaves grow from actual seams. The tip cannot reach
    // the tread or its chain. Batch them into the wall's draw call.
    for(const {index,p,clearance} of roots){
     const reach=min(.20,clearance-.034),size=.08+.17*random();
     for(let i=0;i<6;i++){
      const k=xyz.length/3,L=size*(.64+.75*random()),dx=(random()-.5)*L;
      const depth=reach*(.57+.43*random()),bend=.32+.81*random();
      for(const [t,w] of [[0,-.006],[0,.006],[.58,-.015],[.58,.015],[1,0]]){
       const d=side*(.012-t*depth),a=dx*t+w;
       xyz.push(xyz[index]+p.rx*d+p.rz*a,xyz[index+1]+L*t*(1-bend*t)-.013,
        xyz[index+2]+p.rz*d-p.rx*a);
       const light=.51+t*.82;
       rgb.push(light*.125,light*.203,light*.048);weather.push(0,0,0);uv.push(w,t*.061);
      }
      indices.push(k,k+1,k+2,k+1,k+3,k+2,k+2,k+3,k+4);
     }
    }
    const g=new T.BufferGeometry();
    for(const [key,buf,n] of [['position',xyz,3],['uv',uv,2],['color',rgb,3],['weather',weather,3]])
     g.setAttribute(key,new T.Float32BufferAttribute(buf,n));
    g.setIndex(indices);add(g,name);
   }
  }
  function archHeight(y,c){return Math.exp(-(((y-c)/.72)**2))}
  cleft('huixin-qianchi',.12,52,9.8,'千尺幢 · 石隙');
  cleft('qianchi-baichi',.86,43,8.7,'百尺峡 · 双壁',[-1]);
  cleft('qianchi-baichi',.86,51.5,8.7,'百尺峡 · 双壁',[1]);
  cleft('baichi-laojun',274,328,3.1,'老君犁沟 · 沟口与低坎');
  cleft('laojun-north',.18,54,1.64,'老君犁沟 · 凿痕与石脊');
  cleft('maonv-qingke',51,72,6.1,'毛女洞上方 · 夹石');
  cleft('caier-canglong',13,82,7.2,'擦耳崖 · 西壁',[1]);
  cleft('caier-canglong',289,352,5.4,'上天梯 · 岩肩',[1]);
  cleft('qingke-huixin',188,242,5.7,'回心石下 · 峭壁',[1]);
  cleft('ridge',16,45,5.6,'苍龙岭 · 东侧壁',[1]);
  cleft('ridge',48,66,3.14,'苍龙岭 · 绕岩段',[-1]);
  cleft('ridge',98,117,3.31,'苍龙岭 · 上段岩肩',[1]);
  // A granite block is formed in trail coordinates. Its sole follows the
  // bend while the strata and the broad upper planes cross the grade.
  // The closest rock stays beyond the chain or above a 2.6 m headroom.
  function outcrop(id,s,side,along,depth,rise,lip,name,offset=0){
   const path=road.edges.find(e=>e.id===id),base=path.at(s);
   const narrow=id==='huixin-qianchi'||id==='qianchi-baichi';
   const g=new T.DodecahedronGeometry(1,4),v=g.attributes.position,tex=g.attributes.uv;
   const colours=[],weather=[],phase=s*.714;
   for(let i=0;i<v.count;i++){
    let x=v.getX(i),y=v.getY(i),z=v.getZ(i);
    const seam=clamp(1-abs(.285+y+.41*z-.24*x+.041*sin(5*x+phase))/.104);
    const line=clamp(1-abs(.09+.84*z-.52*x+.27*y+.12*cos(4.17*y))/.054);
    const mod=1+.089*sin(4.16*y+3.38*z+phase)+.08*cos(6*x-3.1*y)+.039*sin(10*z+phase)-.095*seam-.057*line;
    // Truncate a few planes, soften the rest. Under a leaning block the
    // largest projection is above head height, with a visible quartz lip.
    const a=along*(z*mod+.159*y+.09*x),p=path.at(s+a);
    const sy=max(-.911,min(.853,y*mod));
    const h=rise*(.33+.73*sy-.094*z)+.36*(base.y-p.y);
    const leaning=clamp((h-1.96)/1.37);
    const cut=clamp((.29-sy)*2);
    const sidewall=depth*(1+max(-1,(x-.113*y+.061*z)*mod));
    const limit=narrow?.075-.58*clamp((h-2.61)/1.11):h>2.91?-.38:-.076;
    const gap=max(limit,offset+sidewall-lip*leaning+.14*cut);
    const distance=(p.w+gap)*side;
    const px=p.x+p.rx*distance,pz=p.z+p.rz*distance;
    // A boulder on the outer edge of a steep ridge needs a foot that
    // reaches the face below it. Keep the upper planes independent of
    // the cliff's slope. This also anchors the toe on the far side.
    const sink=height?max(0,p.y+h-height(px,pz)+1.2)*clamp((-.214-sy)/.398)**2:0;
    v.setXYZ(i,px,p.y+h-sink,pz);
    const shade=(.318+.063*sin(5*x+7*y-2*z+phase)+.048*cos(11*z+4*y)+.139*y)*
     (1-.54*seam)*(1-.34*line);
    colours.push(shade*1.11,shade*1.048,shade*.95);
    weather.push(clamp(.23+.49*seam+.24*cos(9*z+phase)-.12*y),
     clamp(.09+.56*seam+.27*line+.54*clamp((.49-y)*1.2)+.13*sin(17*z+phase)));
    tex.setXY(i,(a+.61*gap)*.296,(h+gap*.38)*.287);
   }
   g.setAttribute('weather',new T.Float32BufferAttribute(weather,2));
   g.setAttribute('color',new T.Float32BufferAttribute(colours,3));add(g,name);
  }
  function cluster(id,name,blocks){
   for(const [s,side,a,d,h,lip=.21,gap=0] of blocks)outcrop(id,s,side,a,d,h,lip,name,gap);
  }
  // Scatter embedded cobbles and deposited granite in the cut stream bed.
  // Share vertices within a block and batch each reach for shadow culling.
  let riverSeed=311;
  const rand=()=>((riverSeed=Math.imul(riverSeed,1664525)+1013904223>>>0)/4294967296);
  for(const e of road.edges)if(e.creek)for(let from=0;from<e.length;from+=61){
   const xyz=[],uv=[],rgb=[],weather=[],indices=[];
   function boulder(s,bank,r){
    const p=e.at(s),Y=e.water(p),stretch=.78+rand()*.77,angle=rand()*PI;
    const h=r*(.42+.57*rand()),lean=.43*rand()-.21,shade=.33+.34*rand();
    const y0=Y+Math.max(0,abs(bank-3)-1.36)*.69-.044;
    const k=xyz.length/3,N=7;
    const rings=[[-1,.69],[.12,1],[.83,.72],[1,.32]];
    for(let j=0;j<rings.length;j++)for(let i=0;i<N;i++){
     const [y,w]=rings[j],a=angle+i*PI*2/N+.18*rand();
     const u=cos(a)*w*r*(.79+.35*rand()),v=sin(a)*w*r*(.87+.28*rand())*stretch;
     const d=p.w+bank+u+r*y*lean;
     const z=y0+(j===0?-Math.max(.84,h):y*h)+.17*v+.106*u+.145*h*rand();
     xyz.push(p.x-p.rx*d+p.rz*v,z,p.z-p.rz*d-p.rx*v);uv.push(.37*u,.37*(v+z));
     const light=shade*(.59+.38*y+.15*rand());
     rgb.push(light*1.019,light*.992,light*.928);
     weather.push(clamp(.84-1.44*(z-Y)),clamp((abs(bank-3)-.95)*.48+.19*rand()));
     if(j){
      const l=k+j*N+i,m=k+j*N+(i+1)%N;
      indices.push(l-N,l,m,m,m-N,l-N);
     }
    }
    for(let i=1,c=k+3*N;i<N-1;i++)indices.push(c,c+i+1,c+i);
   }
   for(let s=from+.19;s<Math.min(e.length,from+61);s+=.65+rand()*.88){
    if(e.creek(s)<.944)continue;
    const p=e.at(s),dropping=e.water(e.at(s+.64))-e.water(p)>.16;
    const bank=rand()<.5?1.14:4.8;
    boulder(s,bank+.53*rand()-.26,.35+rand()**2*1.18);
    boulder(s+.4,bank===1.14?4.56:1.33,.36+.59*rand());
    if(dropping||rand()<.22)boulder(s,2.44+1.33*rand(),.27+.76*rand());
    for(let j=0;j<3;j++)boulder(s+.52*rand(),bank+(bank===1.14?1:-1)*rand()*.99,.12+.24*rand());
   }
   if(!indices.length)continue;
   const g=new T.BufferGeometry();
   for(const [key,buf,n] of [['position',xyz,3],['uv',uv,2],['color',rgb,3],['weather',weather,2]])
    g.setAttribute(key,new T.Float32BufferAttribute(buf,n));
   g.setIndex(indices);add(g,'华山峪 · 水蚀乱石');
  }
  cluster('huixin-qianchi','千尺幢 · 壁间断岩',[
   [5.2,-1,4.3,1.48,4.15,.83],[17,1,2.7,1.94,5,.72],[28.9,-1,2.26,1.48,5.8,1.49],
   [29,-1,1.8,1.56,3.86,.61],[36.8,1,3.1,1.18,3.9,.62],[43.6,-1,3.8,2.63,3.66,.79]
  ]);
  cluster('qianchi-baichi','百尺峡 · 夹道巨石',[
   [10.8,-1,8.2,5.35,6.83,1.59,-.066],[15.7,-1,3.78,2.7,3.7,.58],[19.6,1,3.77,3.3,5.2,1.2],
   [29.5,-1,5.04,2.58,4.44,.69],[35.9,1,5.2,2.33,5.36,.72]
  ]);
  cluster('baichi-laojun','百尺峡出口 · 腰崖',[
   [25,1,11,4.8,6.3,1.07],[52,1,14,3.21,5.7,.71],[89,1,12,3.16,3.18,.36],
   [108,1,6.8,4.27,3],[116,1,6.5,2.42,2.6],[295,-1,8.67,4.85,5.9,.92],[307,-1,5.2,2.6,3.66,.4]
  ]);
  cluster('laojun-north','老君犁沟 · 斜岩',[
   [7,-1,3,3.5,2.17],[12,1,4.4,2.72,1.68],[24,-1,5.2,4.89,3.4],[35,1,9.2,4.07,5.35,1.12],
   [48,-1,7.6,4.5,1.7],[71,1,8,3.6,5.75,.87],[94,1,9.5,5.6,4]
  ]);
  cluster('caier-canglong','擦耳崖 · 贴壁挑岩',[
   [21,1,9,5.5,7.9,1.02],[42,1,12,4.4,7.4,1.74],[57,1,7.4,3.4,6,1.35],
   [86,1,8.7,3.9,2.9],[104,1,7.9,3.41,2.29],[213,1,7.9,3.41,1.8],
   [231,-1,5.2,4.2,4.26,.88],[234,1,5.91,3.25,7.52,1.04],[270,1,5.2,3.2,2.1],
   [294,1,13.3,5.47,6.4,1.67],[326,1,15.2,5.3,7.2,1.38],[346,1,8.9,5.21,4.2,1.1]
  ]);
  cluster('maonv-qingke','毛女洞至青柯坪 · 崩积石',[
   [21,1,5.33,3.47,4.8],[56,-1,6.48,5.7,7.35,.68,.47],[59,1,5.24,2.9,4.12,.3,.23],
   [64,1,4.24,4.2,5.96,.47],[67,-1,4.7,4.09,4.5,.58],[136,1,7.6,5.9,5.7,.95],
   [188,1,4.12,2.67,4,.3,.49],[247,1,7,4.7,6.4],[318,1,7.6,4.3,5.42,.93],
   [338,1,8.7,3.9,4.82,1.31],[386,-1,6.2,3.8,5.16,1.19],[404,1,7.51,4.6,4.11,.66],
   [498,-1,12,6.4,7.62,1.8],[529,1,6.7,5.11,4.08],[582,-1,7.25,4.81,4.1]
  ]);
  cluster('qingke-huixin','回心石 · 上段斜壁',[
   [8,1,4.97,4.17,3.12],[48,-1,5.3,3.14,3.95],[137,-1,9,4.53,4.92,.78],
   [191,1,6.77,4.52,5.33,.91],[207,1,9.65,5.85,5.87,1.36],[232,1,7.86,5.9,6.12,.64],
   [245,-1,6.7,4.1,3.05],[265,1,5.2,4.5,5.12,.83]
  ]);
  cluster('shaluo-maonv','莎萝坪 · 覆岩与崩积块',[
   [281,1,6.48,4.5,4.92,.65],[598,1,10.12,4.65,5.4,.65],[749,1,9.7,5.2,4.5,.67],
   [840,1,13,6.7,6.4,1.37],[856,1,7.1,3.8,4.9,.77],[969,1,7.8,4.8,5.9,.86]
  ]);
  cluster('gate-wuli','华山峪 · 探岩',[
   [280,1,6.8,3.9,3.1],[396,1,8.2,3.62,4.13],[711,1,13,5.5,7.6,1.61],[724,1,11.6,5.1,5.7,1.21],
   [922,1,13,6.7,6.4,1.37],[996,1,11.17,5.2,6.39,1.52],[1010,1,8.43,3.95,5.74,.78],
   [1092,1,12.09,4.55,5.81,.68]
  ]);
  cluster('wuli-shaluo','华山峪 · 溪谷块岩',[
   [51,-1,5.8,3.96,2.04],[89,1,7.5,3.8,3.1],[113,-1,6.3,3.75,2.81],[325,1,10,6.3,6.37,.94],
   [658,1,7.6,4.13,3.8,.51],[718,1,9.5,4.22,5.32,1.18],[806,1,14.5,6.2,7.13,1.53]
  ]);
  cluster('southFork-sth','金天宫下 · 苔石',[[43,-1,8.8,4.4,4.7],[137,-1,7.3,3.67,4.38]]);
  cluster('court-eastGate','东峰山门前 · 巷口圆岩',[
   [9.5,-1,5.32,3.86,3.08,.46],[15.67,-1,4.87,3.38,2.33,.24],[19,-1,2.72,2.08,1.36,.14]
  ]);
  cluster('ridge','苍龙岭 · 岩脊与迎风石',[
   [13,1,4.2,3.1,2.8],[24.2,1,7.1,4.73,6.1,1.17],[34.3,1,5.47,3.6,5.23,.73],
   [54,-1,7.3,4.6,5.33,.83],[61,-1,4.3,3.7,2.12,.22],
   [77,1,5.3,2.8,1.92],[108,1,6.32,4.2,4.67,.68],[131,-1,4.1,3.3,1.48]
  ]);
  cluster('eFoot-southFork','东峰南坡 · 石肩',[[76,1,7.72,4.92,2.41],[253,1,11.7,5.2,5.8,1.12]]);
  // At 37:00 the camera passes UNDER a slanting triangular plug. Model
  // a closed, irregular solid, including its underside and the far opening.
  {
   const path=road.edges.find(e=>e.id==='maonv-qingke');
   const xyz=[],uv=[],weather=[],rgb=[],indices=[];
   const outline=[[-4.62,2.28],[-2.4,2.53],[-.61,2.91],[.56,3.08],[1.31,3.29],
    [3.88,3.86],[3.64,4.62],[1.13,5.92],[-1.67,7.57],[-2.85,7.78],[-4.21,5.75]];
   const m=outline.length;
   const slices=[[-3.43,.43],[-3.15,.71],[-2.76,.96],[-2.35,1],[-1.1,1.07],
    [.55,.98],[1.55,1.03],[2.27,.95],[2.72,.73],[3.03,.45]];
   for(let i=0;i<slices.length;i++){
    const [z,scale]=slices[i];
    for(let j=0;j<m;j++){
     const [u,v]=outline[j],r=u*scale-.65*(1-scale)+.11*sin(j*3+i*.72);
     const s=58.26+z+.17*r-.16*v+.13*sin(i*.74+j*.67),p=path.at(s);
     const h=max(2.65,4.6+(v-4.6)*scale+.17*sin(i*.77-j*2.1)-.102*z-.26*r);
     xyz.push(p.x+p.rx*r,p.y+h,p.z+p.rz*r);uv.push(.32*r,.26*(z+.67*h));
     const grain=.24+.078*cos(j*2+i)+.13*clamp((h-2.6)/1.4);
     rgb.push(grain,grain*.967,grain*.884);
     weather.push(.18+.36*clamp(3.4-h),.07+.72*clamp(h-5.6));
     if(i){
      const l=i*m+j,k=i*m+(j+1)%m;
      indices.push(l-m,k-m,l,l,k-m,k);
     }
    }
   }
   for(let i=1,k=m*(slices.length-1);i<m-1;i++)indices.push(0,i+1,i,k,k+i,k+i+1);
   const g=new T.BufferGeometry();
   for(const [key,buf,n] of [['position',xyz,3],['uv',uv,2],['color',rgb,3],['weather',weather,2]])
    g.setAttribute(key,new T.Float32BufferAttribute(buf,n));
   g.setIndex(indices);add(g,'毛女洞上方 · 斜压巨石');
  }
  const pass=road.edges.find(e=>e.id==='qianchi-baichi');
  for(const [s,width,h,depth,tilt] of [[24.2,2.33,1.61,1.69,.59],[27.1,2.05,.96,1.25,-.27]]){
   const p=pass.at(s),g=new T.DodecahedronGeometry(1,3),v=g.attributes.position,c=[],weather=[];
   // Shape and angle the boulders in the frame of the stairs. The underside
   // follows the grade of the pass and stays well above the camera.
   for(let i=0;i<v.count;i++){
    const x=v.getX(i),y=v.getY(i),z=v.getZ(i);
    const joint=clamp(1-abs(y-.29*x+.22*z+.11*sin(4*z+s))/.19);
    const vein=clamp(1-abs(.32+y+.17*x-.31*z+.02*cos(5*x))/.069);
    const grain=(.388+.067*sin(7*x-2*y)+.062*cos(z*7)+.134*y)*(1-.53*joint+.37*vein);
    const wobble=.98+.09*sin(4*z+2*y)*cos(x*5.9)+.081*cos(6*y+z*9)-.077*joint;
    // Opposing planar breaks form the point of a wedge. Leave a dark
    // underside with a quartz seam just above the gap between the walls.
    const a=x*width*wobble,b=z*depth*wobble+.29*x;
    const foot=max(y*wobble,-.91+.34*x+.09*z,-1.07-.5*x-.29*z);
    v.setXYZ(i,p.x+p.rx*a+p.rz*b,pass.at(s+b).y+4.51+h*foot+tilt*x,p.z+p.rz*a-p.rx*b);
    c.push(grain,grain*.931,grain*.832);
    weather.push(.29+.19*sin(x*14+s)+.38*joint,clamp(y*.52+.36*joint));
    g.attributes.uv.setXY(i,.33*a,.31*(b+.18*y));
   }
   g.setAttribute('weather',new T.Float32BufferAttribute(weather,2));
   g.setAttribute('color',new T.Float32BufferAttribute(c,3));add(g,'百尺峡 · 惊心石');
  }
  return (x,z)=>{
   for(const mesh of objects){
    const b=mesh.geometry.boundingSphere;
    mesh.visible=(x-b.center.x)**2+(z-b.center.z)**2<(420+b.radius)**2;
   }
  };
 };
})(window);
