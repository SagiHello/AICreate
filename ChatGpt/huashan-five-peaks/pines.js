// Deterministic branching for both the distant texture atlas and the close-up meshes.
const MountainPines=(()=>{
 function rng(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 }
 function specimen(index){
  const rand=rng(30571+index*718828),pi=Math.PI,cos=Math.cos,sin=Math.sin;
  const wood=[],tips=[];
  // Branch origins follow a curved trunk. Dimensions are fractions of full height.
  const windswept=[1,3,5,7].includes(index);
  const wind=(rand()-.5)*.246+(windswept?.131:0),lean=(rand()-.5)*.31,bend=.017+rand()*.043;
  const width=[.29,.389,.307,.389,.376,.411,.31,.37][index];
  const base=[.131,.356,.079,.347,.112,.479,.097,.486][index];
  function center(t){
   return [wind*t*t+bend*sin(t*9+index)*t,t,lean*t+sin(t*16)*.016+.021*sin(t*6.3+index)*t];
  }
  for(let j=0;j<12;j++){
   let t=j/12;
   wood.push([center(j===0?-.2:.95*t),center(.95*(j+1)/12),.0177*(1-t)+.0017,.0177*(1-t-1/12)+.0017]);
  }
  const count=(windswept?21:26)+Math.floor(rand()*7);
  for(let j=0;j<count;j++){
   const k=j/(count-1),level=windswept?(Math.floor(k*5)*.2+k*.17)/1.17:k;
   const t=base+(.937-base)*level;
   const a=j*2.39996+rand()*.641,tall=(index===0);
   let dist=width*(.72+rand()*.51)*(tall?1-.87*k:Math.pow(1-Math.pow(k,3),.65)*.87+.09);
   if(windswept)dist*=.771+.21*sin(a+1.847)+.44*rand();
   if(j===count-1)dist=.012;
   const start=center(t),lift=windswept?(-.051+rand()*.134)*(1-.73*k):(rand()*.122-.047)*(1-.57*k)+.035*k;
   const bend=rand()-.5;
   const pos=(u,off=0,dy=0)=>[start[0]+u*dist*cos(a+bend*u)-sin(a)*off,t+lift*u+dy-.02*sin(u*pi),start[2]+u*dist*sin(a+bend*u)+cos(a)*off];
   const mid=pos(.52),end=pos(.95);
   wood.push([start,mid,.007*(1.3-k*.73),.004],[mid,end,.004,.0016]);
   const number=(windswept?9:7)+Math.round(rand()*4);
   for(let q=0;q<number;q++){
    let u=.26+.74*(q+rand()*.5)/number;
    let spread=dist*(.16+.32*(1-u))*(q%2?1:-1)*(.51+rand());
    const end=pos(u,spread,rand()*.031-.002),origin=pos(.777*u);
    const size=(windswept?.06:.069)*(.531+rand()*.662)*(1-.128*k);
    wood.push([origin,end,.0031,.00072]);
    tips.push({begin:origin,p:end,r:size,a:a+(q%2?1:-1)*.86,shade:.511+.398*k+.216*rand()});
   }
  }
  return {wood,tips};
 }
 // Low branch count on individual stems is balanced by crossed needle sprays.
 function geometry(T,i){
  const data=specimen(i),rngLocal=rng(191+i),V=(...v)=>new T.Vector3(...v);
  const position=[],color=[],normal=[],uv=[],index=[],vertices=(p,n,c,s,t)=>{
   position.push(...p.toArray());color.push(c.r,c.g,c.b);normal.push(...n.toArray());uv.push(s,t);
  };
  const make=()=>{
   const g=new T.BufferGeometry();
   for(const [name,arr,items] of [['position',position,3],['normal',normal,3],['color',color,3],['uv',uv,2]])
    g.setAttribute(name,new T.Float32BufferAttribute(arr,items));
   g.setIndex(index.slice());
   for(const arr of [position,color,normal,uv,index])arr.length=0;
   return g;
  };
  const up=V(0,1,0),brown=new T.Color(0x756253);
  for(const [aa,bb,r1,r2] of data.wood){
   const a=V(...aa),b=V(...bb),dir=b.clone().sub(a).normalize();
   if(r1<.003)continue;
   a.addScaledVector(dir,-r1*.51);b.addScaledVector(dir,r2*.41);
   const n=r1>.01?7:4,offset=position.length/3,ax=dir.clone().cross(V(1,0,0)).normalize(),az=dir.clone().cross(ax);
   for(let j=0;j<n;j++){
    const u=j/n*Math.PI*2;
    const perp=ax.clone().multiplyScalar(Math.cos(u)).addScaledVector(az,Math.sin(u));
    const tint=brown.clone().multiplyScalar(.69+rngLocal()*.6);
    vertices(a.clone().addScaledVector(perp,r1),perp,tint,0,0);
    vertices(b.clone().addScaledVector(perp,r2),perp,tint,1,1);
    const f=offset+j*2,q=offset+(j+1)%n*2;
    index.push(f,q,f+1,f+1,q,q+1);
   }
  }
  const trunk=make();
  for(let k=0;k<data.tips.length;k++){
   const {p,r,a,shade,begin}=data.tips[k];
   const anchor=V(...begin),tip=V(...p),along=tip.clone().sub(anchor).normalize();
   const side=V(-Math.sin(a),0,Math.cos(a));
   const size=r*(.62+.634*rngLocal());
   const tint=new T.Color([0x59724d,0x536c4b,0x66783d,0x4b674b,0x687741,0x5a764f,0x6c824d,0x465e49][i])
      .multiplyScalar(shade*(.683+.839*rngLocal()));
   // Pine buds silhouette in little groups. Roll the two fans independently,
   // using a basis local to the twig instead of aligning every spray to Y.
   const cross=along.clone().cross(up).normalize(),arch=cross.clone().cross(along).normalize();
   const roll=2.53*(rngLocal()-.5);
   for(let j=0;j<2;j++){
    const theta=roll+j*(.92+1.23*rngLocal());
    const axis=cross.clone().multiplyScalar(Math.cos(theta)).addScaledVector(arch,Math.sin(theta));
    const lift=axis.clone().cross(along).normalize();
    const front=tip.clone().addScaledVector(along,size*(.33+.43*rngLocal()))
     .addScaledVector(up,size*(.021+.52*rngLocal())).addScaledVector(side,size*(rngLocal()-.5)*.62);
    const back=anchor.clone().lerp(tip,.08+.29*rngLocal()).addScaledVector(along,-size*.339);
    const n=up.clone().addScaledVector(along,.766).addScaledVector(side,(rngLocal()-.5)*.51).normalize();
    const tile=Math.floor(4*rngLocal()),flipped=rngLocal()>.5;
    const id=position.length/3;
    for(let row=0;row<3;row++)for(let s=0;s<2;s++){
     const t=row*.5;
     const sun=tint.clone().multiplyScalar(.65+t*.854);
     const norm=n.clone().addScaledVector(axis,(s-.5)*.853).addScaledVector(along,(t-.5)*.628).normalize();
     const p=back.clone().lerp(front,t).addScaledVector(axis,(s*2-1)*size*(.711+.26*t+.263*rngLocal()));
     p.addScaledVector(lift,size*((row===1?.26:-.072)+(rngLocal()-.5)*.34));
     vertices(p,norm,sun,(tile%2+(flipped?1-s:s))*.5,(Math.floor(tile/2)+t)*.5);
    }
    for(const l of [id,id+2])index.push(l,l+1,l+3,l+3,l+2,l);
   }
  }
  return [trunk,make()];
 }
 // Middle distance. Each tree has a swept trunk and separate, flat sprays
 // distributed around that trunk. The reference sprites contain a *single*
 // limb. No plane carries the silhouette of the entire tree at this range.
 function middleGeometry(T,id){
  const rnd=rng(3819+id*23111),pos=[],norm=[],color=[],uv=[],tri=[];
  const {wood}=specimen(id),V=(...a)=>new T.Vector3(...a);
  const sun=V(0,1,0);
  const add=(v,n,c,a=0,b=0)=>{
    pos.push(v.x,v.y,v.z);norm.push(n.x,n.y,n.z);color.push(c.r,c.g,c.b);uv.push(a,b);
  };
  const flush=()=>{
   const g=new T.BufferGeometry();
   for(const [key,v,s] of [['position',pos,3],['normal',norm,3],['color',color,3],['uv',uv,2]])
    g.setAttribute(key,new T.Float32BufferAttribute(v,s));
   g.setIndex(tri.slice());
   for(const v of [pos,norm,color,uv,tri])v.length=0;
   return g;
  };
  const bark=new T.Color(0x655042);
  for(let j=0;j<=4;j++){
    const p=V(...(j?wood[j*3-1][1]:wood[0][0]));
    const r=[.024,.019,.014,.009,.0028][j];
    for(let i=0;i<5;i++){
     const a=i*1.256637+.26*j,n=V(Math.cos(a),.057,Math.sin(a)).normalize();
     add(p.clone().addScaledVector(n,r),n,bark.clone().multiplyScalar(.62+.58*rnd()));
     if(j){
      const k=j*5+i,b=j*5+(i+1)%5;
      tri.push(k-5,k,b,b,b-5,k-5);
     }
    }
  }
  const trunk=flush();
  const species=[0x546e50,0x4a6046,0x647942,0x49644a,0x686f3f,0x5d713d,0x626f42,0x526a42];
  let j=12;
  while(j<wood.length){
   const p=V(...wood[j][0]),q=V(...wood[j+1][1]);
   j+=2;
   while(j<wood.length&&wood[j][3]<.002)j++;
   const v=q.clone().sub(p),side=V(-v.z,0,v.x);
   if(side.lengthSq()<.00002)side.set(1,0,0);
   side.normalize();
   const m=Math.max(.132,v.length()),branch=v.clone().normalize();
   // One main spray follows the real limb. Separate ascending shoots branch
   // from the elbow and from a different level near the tip. The three planes
   // never share a straight tip edge, particularly when viewed from below.
   const tone=new T.Color(species[id]).multiplyScalar((.618+p.y*.583)*(.74+.502*rnd()));
   const light=sun.clone().addScaledVector(branch,.744).normalize();
   const bend=rnd()-.5,waft=(rnd()-.51)*.09;
   for(let face=0;face<3;face++){
    const r=face===0?0:face===1?-1:1;
    const turn=r===0?(rnd()-.5)*.83:r*(.49+rnd()*.943);
    const cross=side.clone().multiplyScalar(Math.cos(turn)).addScaledVector(sun,Math.sin(turn));
    const lift=(r?.117:.041)+rnd()*.074+waft;
    const panel=Math.floor(4*rnd()),a=panel%2,b=Math.floor(panel/2),f=pos.length/3;
    const width=(.318+.28*rnd())*(m*.42+.173)*(r?.72:1.095);
    const t0=r?(.149+.31*rnd()):-.017;
    const t1=r?(.686+.369*rnd()):1.106;
    const start=p.clone().addScaledVector(v,t0);
    const end=p.clone().addScaledVector(v,t1).addScaledVector(sun,lift)
      .addScaledVector(branch,.058+.036*rnd()).addScaledVector(side,.105*bend+r*(m*.28+.049)*(.71+.53*rnd()));
    const skew=(rnd()-.5)*.093;
    const angle=cross.clone().addScaledVector(branch,r*-.4).normalize();
    for(let row=0;row<2;row++){
     const c=row?end:start;
     for(let s=0;s<2;s++){
      const u=s*2-1;
      const x=c.clone().addScaledVector(angle,(row?1.06:.626)*width*u);
      if(row)x.addScaledVector(branch,u*skew).addScaledVector(sun,(rnd()-.5)*.071);
      const length=Math.hypot(x.x,x.z);
      if(length>.723){x.x*=.723/length;x.z*=.723/length}
      const normal=light.clone().addScaledVector(side,u*.53+r*.357).addScaledVector(branch,.44*row-.22).normalize();
      add(x,normal,tone.clone().multiplyScalar((.51+row*.891)*(.78+rnd()*.41)),(a+s)*.5,(b+row)*.5);
     }
    }
    tri.push(f,f+1,f+3,f,f+3,f+2);
   }
  }
  return [trunk,flush()];
 }
 // Wind-shaped groups growing in fissures on the steep side of the ridge.
 // Share the exact locations with the GLB and leave the tread corridor clear.
 function ridgePines(ridge,ground,avoid){
  const trees=[],rnd=rng(6521);
  for(const [step,side,scale] of [[15,-1,.86],[53,1,1.08],[115,-1,.75],[138,1,.95],[215,-1,1.22],
      [249,1,.77],[284,-1,1.12],[328,1,.97],[370,1,.8],[415,-1,1.13],[457,1,.84],[511,-1,.79]]){
   for(let j=0;j<7;j++){
    const s=ridge.sample(step+34*(rnd()-.5)),dx=(3.35+4.4*rnd())*side;
    const x=s.position[0]+dx*s.right[0],z=s.position[2]+dx*s.right[2];
    if(avoid(x,z)||trees.some(t=>(t.x-x)**2+(t.z-z)**2<4.2))continue;
    const h=ground(x,z)-.23,size=scale*(3.28+4.83*rnd()),width=(.84+.42*rnd())*size;
    trees.push({x,y:h,z,size,width,variant:Math.floor(8*rnd()),tint:rnd()});
   }
  }
  return trees;
 }
 // Deliberate, rooted hero trees. Their positions are shared by both exports.
 // Crown heights over the sculpted Yunu buttress include its local elevation.
 function summitPines(height,avoid){
  const rand=rng(278941),list=[];
  function tree(x,z,h,w,a,id=3,offset=0){
   if(avoid(x,z))return;
   if(z>398&&z<500&&x>-52&&x<11){
    // Avoid the bare vertical wall directly above the raised terrace.
    const delta=Math.hypot(height(x+.98,z)-height(x-.98,z),height(x,z+.98)-height(x,z-.98));
    if(delta>4.03)return;
   }
   if(x>-290&&x<-271&&z>41.3&&z<61.03)return;
   if(x>-296.8&&x<-278.3&&z>-26&&z<-5)return;
   list.push({x,y:height(x,z)-.13+offset,z,size:h,width:w,variant:id,tint:(a%6.283185+6.283185)%6.283185/6.283185});
  }
  for(const p of [
   [-307.74,-18.46,7,10.3,1.3,3],[-299.05,-19.94,7.8,10.55,3.8,5],
   [-291.38,-15.21,6.2,8.2,4.35,7],[-310.36,-11.67,4.95,7.44,2.1,1],
   [-307.88,21.32,7.98,10.8,1.68,3,4.58],[-293.09,12.42,6.17,8.73,3.56,7],
   [-293.01,16.58,4.17,6.84,.311,5],[-298.36,8.23,7.11,9.91,.956,1],
   [-276.63,19.18,7.82,10.641,3.29,5],[-281.32,31.58,4.71,6.86,1.873,3],
   [-292.91,-4.331,6.271,8.472,4.132,7],[-284.4,-3.82,6.04,8.723,4.652,1],
   [-278.087,-11.511,5.338,7.112,4.71,3],[-281.031,-4.837,6.529,8.318,.619,3],
   [-273.021,19.66,8.45,12.476,3.909,3],[-272.195,17.322,7.963,9.271,2.1,1],
   [-269.431,13.037,7.344,9.879,1.79,7],[-269.402,10.285,5.866,7.918,3.09,3],
   [-269.16,4.292,8.161,10.732,1.513,1],[-271.472,2.61,8.983,10.472,1.572,7],
   [-276.154,25.448,8.271,10.255,5.24,3],[-278.373,37.147,9.511,11.132,2.81,5],
   [-284.431,38.85,8.124,10.343,4.86,3],[-272.541,38.62,8.744,12.264,1.28,7],
   [-270.501,45.21,6.417,9.174,4.21,7],[-270.112,49.311,5.732,7.781,.65,1],
   [-262.786,52.382,6.312,7.448,4.436,3],[-271.461,66.84,8.563,10.652,4.794,7],
   [182.67,47.26,6.04,9.141,4.41,3],[181.71,53.79,4.91,8.31,1.615,1],
   [183.86,43.89,5.86,9.46,.871,7],[179.72,57.07,5.13,8.97,.116,3],
   [297.81,348.96,2.12,4.37,2.814,5],[297.57,352.97,2.91,3.84,4.76,7],
   [309.82,353.38,2.15,4.21,.214,3],[306.85,343.36,3.39,4.81,.911,7],
   [58.75,99.81,7.45,9.57,1.84,3],[71.67,93.13,7.95,11.65,4.439,1],
   [112.3,-1266.11,6.84,9.32,1.59,3],[129.45,-1262.16,6.19,9.413,4.155,1],
   [127.81,-1174.38,4.837,7.369,.591,7],[105.893,-1175,4.614,7.535,2.731,5],
   [129.18,-1324.8,4.35,6.542,.641,3],[-180.68,411.976,3.72,7.663,2.242,5],
   [-121.48,311.516,7.334,8.423,4.391,3],[-137.59,337.128,8.174,10.326,1.96,5],
   [128.268,-161.632,6.873,8.571,2.151,1],[108.231,-167.161,7.386,9.511,5.661,7],
   [243.413,267.421,10.815,6.83,4.52,3],[248.454,269.713,11.202,10.785,4.813,3],
   [253.885,267.37,11.683,9.269,1.458,5],[221.781,266.48,10.14,10.53,5.033,0],
   [6.22,441.64,9.47,8.379,.15,3],[21.52,448.68,6.627,8.176,2.1,1],
   [4.23,438.17,10.64,11.38,.83,7],[20.7,452.31,7.41,6.831,2.93,5],
   [-3.02,445.91,8.517,9.41,3.86,3],[2.65,465.3,9.731,9.6,1.66,1],
   [16.473,456.132,5.08,4.63,.19,7],[20.75,457.03,5.251,5.663,2.24,3],
   [23.38,455.3,6.852,8.225,1.93,1],[27.637,454.328,7.413,6.472,4.249,5],
   [20.319,448.807,5.392,8.26,4.12,3],[-1.137,464.24,8.257,10.272,.4,7],
   [-1.642,467.51,7.473,9.239,2.42,3],[-3.457,464.61,8.467,10.426,1.9,1],
   [41.79,462.24,2.247,3.271,3.521,3],[39.846,459.917,2.63,3.765,4.194,5],
   [245.83,289.16,7.675,9.35,5.76,3],[236.081,310.34,6.647,8.673,5.469,1]
  ])tree(...p);
  const api=typeof module==='object'?require('./game/sites.js'):window.HuashanSites;
  for(let i=0;i<62;i++){
   const p=api.rib(.152+.738*rand(),.588+.218*rand());
   const x=69.3359+p.x,z=102.8747+p.z;
   const h=2.618+3.438*rand(),w=1.543*h;
   tree(x,z,h,w,rand()*6.28,1+2*Math.floor(rand()*4),2042.5+p.y-height(x,z)-.423);
  }
  // The rock lip in 05-03 has young pines in front of the taller trunks.
  const stand=rng(52161);
  for(const [u,t,h,form] of [
   [.37,.587,2.24,2],[.432,.646,4.55,0],[.482,.594,1.58,4],
   [.526,.618,2.51,6],[.567,.581,2.39,3],[.605,.616,3.98,2],
   [.653,.593,2.53,7],[.692,.65,6.85,4],[.728,.626,3.57,6],
   [.757,.662,7.23,1],[.782,.581,3.37,0],[.809,.636,5.84,2]
  ]){
   const p=api.rib(u,t);
   const x=69.3359+p.x,z=102.8747+p.z;
   tree(x,z,h,h*(1.12+.46*stand()),stand()*6.28,form,2042.5+p.y-height(x,z)-.213);
  }
  for(let i=0;i<80;i++){
   const z=24+rand()*169,x=-297-.125*(z-71)+7.2+rand()*11;
   if(z<58&&x<-283)continue;
   const h=2+rand()*5;
   tree(x,z,h,h*(1.042+.58*rand()),rand()*6.28,1+2*Math.floor(rand()*4));
  }
  for(let i=0;i<34;i++){
   const z=-1197-rand()*64,x=123+(i%2?.97:-1.02)*(9+rand()*8.5);
   tree(x,z,3+rand()*5,5+rand()*5,rand()*6.28,Math.floor(rand()*8));
  }
  for(let i=0;i<16;i++){
   const z=289+rand()*56,x=299.46+.061*(z-279)+1.85*Math.sin((z-279)*.0865)+(i%2?-1:1)*(4.32+rand()*2.9);
   tree(x,z,1.725+rand()*3.712,3.772+rand()*3.87,rand()*6.28,1+2*Math.floor(rand()*4));
  }
  // Dense pockets on the shoulder below the Yunu courtyard (05-01).
  // Keep the side walk, temple entry and the vertical joint face exposed.
  const pocket=rng(731528);
  for(const [x0,z0,rx,rz,count,base] of [
   [53,96,10,16,17,5.1],[48,115,13,9,21,6.1],[65,135,17,11,23,4.7],
   [82,124,10,11,21,4.8],[99,115,7,9,16,4.3],[104,95,6,9,12,4.5],
   [80,81,18,8,18,6.3],[96,87,10,10,11,4.5],[47,128,12,12,12,4.7],
   [105,-1278,7,11,9,5.3],[133,-1251,6,15,12,5.2],[132,-1296,6,12,10,4.7],
   // Pine crowns break up the bare slab in 05-07, 05-09 and 05-15.
   [183,197,24,17,26,6.6],[153,225,18,42,37,6.5],[169,263,18,28,30,6.85],
   [186,265,14,24,23,5.58],[210,296,7.9,9,12,5.4],[200,311,15,12,17,5.88],
   [164,175,27,23,21,6.2],[193,222,10,8,7,5.5],[197,317,10,13,16,6.7],
   // A narrow row behind the crest reads as a continuous skyline from
   // the south, while keeping the western slabs bare and the stairs clear.
   [-287,-30,12,4.5,14,7.42],[-271,30,9,8,11,5.3],[-271,65,10,8,11,4.27],
   [-257,2,12,15,13,5.71],[-265,-38,11,19,10,7.43],[-245,45,11,23,13,5.89],
   [-45,429,20,24,41,7.47],[-23,412,16,19,27,6.63],[-10,427,12,12,22,6.98],
   [-8,450,9,25,34,8.17],[-12.5,464,8.42,11,22,6.98],[-8,430,10,14,26,6.32],[1,433,8,7.6,13,7.5],[23,446,6,5.6,16,4.77],
   [30,453,9.4,4.2,12,3.81],[41,461,2.41,8,5,2.176],[33,449,5.38,4,8,3.252]
  ]){
   for(let i=0;i<count;i++){
    const theta=pocket()*6.283185,r=Math.sqrt(pocket());
    const x=x0+rx*r*Math.cos(theta),z=z0+rz*r*Math.sin(theta);
    if(z>0&&x>59&&x<94&&z<117&&z>90)continue;
    if(z>0&&x>60&&x<74&&z>90&&z<124)continue;
    if(x>189&&z>232&&z<296&&(x-219)**2+(z-264)**2<781)continue;
    if(list.some(t=>(t.x-x)**2+(t.z-z)**2<4.48))continue;
    const h=base*(.71+.874*pocket());
    tree(x,z,h,h*(1.07+pocket()*.56),pocket()*6.28,Math.floor(pocket()*8),-.242);
   }
  }
  return list;
 }
 return {rng,specimen,geometry,middleGeometry,ridgePines,summitPines};
})();
if(typeof module!=='undefined')module.exports=MountainPines;
