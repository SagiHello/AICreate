// Foot-of-the-mountain architecture, built in metres. +Z faces the arriving
// climber. These are interpretive gates, not surveyed temple reconstructions.
// Batch the opaque surfaces once per stop; all paintwork is generated locally.
(function(root){
 'use strict';
 root.HuaTrailScenery=function(T,scene,stops){
  const groups=[],palette=new Map(),map=root.huashanMasonry||null;
  const finish=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.015,
   vertexColors:true,side:T.DoubleSide,roughness:.86});
  const {sin,cos,PI,abs,pow,max,min}=Math;
  const grey=0x7e7a70,stone=0xb2a996,edge=0xd2c7af,slate=0x535a5d,ink=0x293337;
  const red=0xa93021,vermilion=0xba3823,wood=0x5e2920,teal=0x237069,azure=0x204967,gold=0xd9a14a;
  const sides=[-1,1],sub=(a,b)=>a.map((v,i)=>v-b[i]),add=(a,b,s=1)=>a.map((v,i)=>v+s*b[i]);
  const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u],norm=a=>a.map(v=>v/(Math.hypot(...a)||1));
  function build(stop){
   const g=new T.Group(),pos=[],rgb=[],uv=[],indices=[];
   g.name='山麓 · '+stop.name;
   g.position.set(stop.x,stop.y,stop.z);
   g.rotation.y=Math.atan2(-stop.fx,-stop.fz);
   let seed=183+stop.id.charCodeAt(0)*397;
   const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
   function face(a,b,c,d,tint,lum=1){
    const n=cross(sub(b,a),sub(c,a)),ax=n.map(abs),axis=ax.indexOf(max(...ax));
    if(ax[axis]<1e-10)return;
    if(!palette.has(tint))palette.set(tint,new T.Color(tint));
    const color=palette.get(tint),base=pos.length/3;
    for(const q of d?[a,b,c,d]:[a,b,c]){
     const [x,y,z]=q;
     pos.push(x,y,z);
     const light=lum*(.68+.32*min(1,max(0,y*1.3)))*(.97+.03*cos(2.85*y+1.73*x+2.17*z));
     rgb.push(color.r*light,color.g*light,color.b*light);
     uv.push((axis===0?z:x)*.51,(axis===1?z:y)*.51);
    }
    indices.push(base,base+1,base+2);
    if(d)indices.push(base,base+2,base+3);
   }
   function box(x,y,z,w,h,d,c,l=1){
    const a=x-w*.5,b=x+w*.5,t=y+h*.5,u=y-h*.5,v=z+d*.5,q=z-d*.5;
    const A=[a,u,v],B=[b,u,v],C=[b,t,v],D=[a,t,v],E=[a,u,q],F=[b,u,q],G=[b,t,q],H=[a,t,q];
    face(A,B,C,D,c,l);face(F,E,H,G,c,l);face(B,F,G,C,c,l);face(E,A,D,H,c,l);
    face(D,C,G,H,c,l);face(E,F,B,A,c,l*.77);
   }
   function rod(a,b,r,c,r2=r,n=8,cap=false){
    const f=norm(sub(b,a)),u=norm(cross(f,abs(f[1])>.98?[1,0,0]:[0,1,0])),v=cross(f,u);
    let p=add(a,u,r),q=add(b,u,r2);
    for(let i=1;i<=n;i++){
     const t=i*2*PI/n,w=u.map((s,j)=>cos(t)*s+sin(t)*v[j]);
     const P=add(a,w,r),Q=add(b,w,r2);
     face(p,P,Q,q,c);
     if(cap){face(a,P,p,null,c,.72);face(b,q,Q,null,c)}
     p=P;q=Q;
    }
   }
   const post=(x,z,y,h,r,c,t=r,n=14)=>rod([x,y,z],[x,y+h,z],r,c,t,n,true);
   function board(text,x,y,z,w,h,back,paint,reverse=false){
    const s=reverse?-1:1,portrait=h>w,stoneBoard=paint==='#275647';
    box(x,y,z,w+.14,h+.14,.122,stoneBoard?grey:wood);
    box(x,y,z+s*.057,w+.082,h+.082,.051,stoneBoard?stone:gold);
    box(x,y,z+s*.086,w+.034,h+.034,.04,stoneBoard?edge:ink);
    if(typeof document==='undefined')return;
    const canvas=document.createElement('canvas');
    canvas.width=portrait?160:1024;canvas.height=Math.round(canvas.width*h/w);
    const ctx=canvas.getContext('2d');
    if(!ctx)return;
    const W=canvas.width,H=canvas.height;
    ctx.fillStyle=back;ctx.fillRect(0,0,W,H);
    const rng=(()=>{let n=2843;return ()=>((n=Math.imul(n,1103515245)+12345>>>0)/4294967296)})();
    for(let i=0;i<2600;i++){
     ctx.fillStyle=rng()<.45?'rgba(248,223,169,.033)':'rgba(18,15,5,.084)';
     ctx.fillRect(rng()*W,rng()*H,rng()*45+1,rng()*3+1);
    }
    if(!stoneBoard){
     ctx.strokeStyle='#bd8e4d';
     const a=Math.min(W,H);
     for(const t of [.035,.057]){ctx.lineWidth=t===.035?a*.013:a*.004;ctx.strokeRect(t*a,t*a,W-2*t*a,H-2*t*a)}
     for(const l of sides)for(const k of sides){
      ctx.save();ctx.translate(l<0?W:0,k<0?H:0);ctx.scale(l,k);ctx.lineWidth=.009*a;
      ctx.strokeRect(.03*a,.03*a,.116*a,.116*a);ctx.strokeRect(.075*a,.075*a,.04*a,.04*a);ctx.restore();
     }
    }
    const size=portrait?min(H/text.length*.907,W*.81):min(H*.81,W/text.length*.83);
    ctx.font='bold '+size+'px "Kaiti SC","STKaiti","KaiTi","Songti SC","Noto Serif CJK SC",serif';
    ctx.textAlign='center';ctx.textBaseline='middle';
    Array.from(text).forEach((ch,i)=>{
     const u=(i+.5)/text.length,X=portrait?W*.5:W*(.056+.888*u),Y=portrait?H*(.024+.952*u):H*.522;
     ctx.fillStyle=stoneBoard?'#f1e6c9':'#321a0f';ctx.fillText(ch,X+2,Y+size*.027);
     ctx.fillStyle=paint;ctx.fillText(ch,X,Y);
    });
    const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
    const plaque=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({
      map:tex,roughness:.71,emissiveMap:tex,emissive:0xffffff,emissiveIntensity:stoneBoard?.075:.36}));
    plaque.name=text;plaque.position.set(x,y,z+s*.11);plaque.rotation.y=reverse?PI:0;
    g.add(plaque);
   }
   // Paired paper lanterns, compressed silk gores, wire hoops and a fringe.
   function lantern(x,y,z,s=1){
    const len=.59*s;
    post(x,z,y+.36*s,len,.016,wood);
    let previous;
    for(let j=0;j<=8;j++){
     const a=PI*(j/8-.5),r=s*(.115+.221*pow(max(0,cos(a)),.64));
     const yy=y+.365*sin(a)*s,ring=[];
     for(let i=0;i<=32;i++){
      const t=i*PI/16,R=r*(i%2?1:.96);
      ring.push([x+cos(t)*R,yy,z+sin(t)*R]);
      if(i&&j)face(previous[i-1],ring[i-1],ring[i],previous[i],i%2?0xec3d19:0xd51e10,1.11-.48*abs(sin(a)));
      if(j&&i%4===0&&i<32)rod(previous[i],ring[i],.005*s,0xe89638,.005*s,4);
     }
     previous=ring;
    }
    for(const dy of [-.417,.352]){post(x,z,y+dy*s,.065*s,.123*s,wood);post(x,z,y+(dy+.02)*s,.026*s,.13*s,gold)}
    post(x,z,y-.548*s,.143*s,.041*s,gold);
    for(let i=-4;i<=4;i++)rod([x,y-.51*s,z],[x+.013*i*s,y-(.82+.039*rand())*s,z+.02*s*rand()],.011*s,i%3?red:gold,.008*s,4);
   }
   // Swept tile courses laid on a rising hip. The corners turn upward
   // independently from the central ridge. Keep the cut tile ends in relief.
   function roof(x,z,width,depth,y,rise,elaborate){
    const W=width/2,D=depth/2,hip=Math.min(D*.76,W*.34),n=Math.ceil(width/.184);
    const grid=(u,t,side)=>[x+u*(W-hip*(1-t)),y+rise*pow(1-t,1.65)+pow(abs(u),5)*(.115+.32*t)*min(1,rise),z+side*t*D];
    const shift=(p,h)=>[p[0],p[1]+h,p[2]];
    const steps=elaborate?6:4;
    for(const side of sides){
     for(let j=0;j<n;j++){
      const u=2*j/n-1,v=2*(j+1)/n-1;
      const col=rand()<.5?0x575d60:0x616467;
      for(let k=0;k<steps;k++){
       const p=grid(u,k/steps,side),q=grid(v,k/steps,side),r=grid(v,(k+1)/steps,side),s=grid(u,(k+1)/steps,side);
       face(p,q,r,s,col,.89+.16*rand());
       const a=shift(p,.046),b=shift(s,.046),h=.043;
       face(p,[a[0]+h,p[1],a[2]],[b[0]+h,s[1],b[2]],s,ink);
       face([a[0]-h,p[1],a[2]],a,b,[b[0]-h,s[1],b[2]],0x697074);
       face(a,[a[0]+h,p[1],a[2]],[b[0]+h,s[1],b[2]],b,0x424c52);
       if(k===steps-1){
        face(s,r,shift(r,-.143),shift(s,-.143),ink);
        rod(s,[s[0],s[1]-.02,s[2]+side*.066],.062,slate,.061,8,true);
        if(elaborate)rod([s[0],s[1]-.02,s[2]+side*.065],[s[0],s[1]-.024,s[2]+side*.08],.03,0x959281,.027,6,true);
        const B=shift(s,-.17),C=shift(r,-.17);
        face(B,C,shift(C,-.12),shift(B,-.12),elaborate?teal:wood);
        face(shift(s,-.143),shift(r,-.143),C,B,gold);
        if(!(j%2))rod([s[0],s[1]-.34,z],[s[0],s[1]-.34,s[2]-side*.127],.067,red,.062,6,true);
       }
      }
     }
     for(const sx of sides){
      const end=grid(sx,0,side);
      for(let j=0;j<steps;j++){
       const a=grid(sx,j/steps,side),b=grid(sx,(j+1)/steps,side);
       rod(shift(a,.066),shift(b,.066),.125,slate,.122,8,true);
       face(a,b,[b[0],b[1]-.23,z],[a[0],a[1]-.23,z],slate);
       face([a[0],a[1]-.23,z],[b[0],b[1]-.23,z],[b[0],y-.29,z],[a[0],y-.29,z],wood);
      }
      const tip=grid(sx,1,side);
      rod(shift(tip,.077),[tip[0]+.097*sx,tip[1]+.255,tip[2]+.076*side],.123,slate,.043,8,true);
      if(elaborate){
       const A=shift(end,.132),B=[end[0]+.25*sx,end[1]+.39,z],C=[end[0]+.17*sx,end[1]+.572,z];
       rod(A,B,.165,ink,.123);rod(B,C,.126,slate,.052,8,true);
      }
     }
    }
    box(x,y+rise+.115,z,width-hip*2+.202,.253,.258,slate);
    box(x,y+rise+.249,z,width-hip*2+.223,.047,.313,0x989b97);
    if(elaborate)for(const t of [-3,-1,1,3])post(x+t*.119,z,y+rise+.232,.154,.082,slate,.046,7);
   }
   function masonry(x,z,w,d,top,bottom=-4.7){
    box(x,(top+bottom)*.5,z,w,top-bottom,d,0x625e56);
    const h=.283;
    for(let j=0,yy=top-h/2;yy>max(bottom,-1.77);j++,yy-=h){
     let m=x-w/2;
     while(m<x+w/2-.01){
      const q=min(x+w/2-m,(j%2===0&&m===x-w/2?.37:.66)+rand()*.17);
      box(m+q/2,yy,z,q-.008,h-.012,d+.022+.042*rand(),rand()<.37?grey:stone,.75+.289*rand());
      m+=q;
     }
    }
    box(x,top+.056,z,w+.13,.113,d+.176,edge);
   }
   function col(x,z,h,r){
    box(x,-2,z,r*3.28,4.41,r*3.28,grey);
    box(x,.244,z,r*3.14,.132,r*3.14,stone);
    post(x,z,.299,.136,r*1.42,edge,r*1.24);
    post(x,z,.426,.187,r*1.248,grey,r*1.058);
    post(x,z,.61,.09,r*1.2,stone);
    post(x,z,.69,h-.69,r,red,r*.85,20);
    for(const y of [.715,.836,h-.535,h-.16])post(x,z,y,.057,r*(y<2?1.022:.907),y===.715?wood:gold);
   }
   function bracket(x,y,z){
    for(const sx of sides){
     for(const side of sides)rod([x,y-.41,z],[x+.61*sx,y+.048,z+.35*side],.087,red,.119,6);
     box(x+.28*sx,y+.012,z,.309,.197,.51,teal);
     box(x+.28*sx,y+.135,z,.377,.042,.553,gold);
    }
    for(let j=0;j<3;j++)box(x,y+.24+j*.156,z,.5+j*.24,.159,.591+j*.441,[azure,red,teal][j]);
   }
   function leafCluster(x,y,z,scale,kind){
    for(let i=0;i<42;i++){
     const t=rand()*2*PI,s=scale*(.43+.66*rand()),A=[x+.11*cos(t),y-.015,z+.11*sin(t)];
     const B=add(A,[cos(t)*.34,.834,sin(t)*.34],s),C=add(B,[cos(t)*.68,rand()-.56,sin(t)*.68],s);
     const d=[-sin(t)*.071*s,0,cos(t)*.071*s];
     const c=[0x54662c,0x647638,0x839447,0x34522d][i%4];
     face(A,add(B,d),B,add(B,d,-1),c,.73);face(add(B,d,-1),add(B,d),C,null,c,1.07);
     if(kind&&i%5===0){
      const q=add(B,[0,.22,0],s);
      rod(A,q,.007,0x627939,.006,4);
      for(let j=0;j<5;j++){
       const a=PI*2*j/5,o=[cos(a),.38+rand()*.35,sin(a)],D=[-sin(a)*.023,0,cos(a)*.023];
       face(q,add(add(q,o,.031),D),add(q,o,.057),add(add(q,o,.031),D,-1),i%2?0xdc713f:0xf3c360);
      }
     }
    }
   }
   function garden(x,z,length){
    masonry(x,z,length,1.06,.25);
    box(x,.38,z,length-.13,.081,.913,0x4f5035);
    for(let i=0;i<12;i++){
     const X=x+length*(rand()-.5)*.924,Z=z+.592*(rand()-.5),r=.12+.31*rand();
     post(X,Z,.382,.63*r,r,grey,r*.69,7);
     post(X,Z,.382+.62*r,.31*r,r*.69,stone,r*.26,7);
     if(!(i%2))leafCluster(X,.394,Z,.337+.327*rand(),true);
    }
   }
   function lattice(x,y,z,w,h){
    box(x,y,z,w,h,.23,wood);
    box(x,y,z+.114,w-.13,h-.14,.041,0x2a3330);
    const count=Math.ceil(w/.208);
    for(let j=1;j<count;j++)box(x-w*.5+j*w/count,y,z+.145,.032,h-.131,.04,red);
    for(let j=-2;j<=2;j++)box(x,y+j*h*.149,z+.15,w-.063,.051,.043,red);
    for(const t of sides)box(x,y+t*h*.469,z+.166,w,.076,.096,0x935240);
   }
   function gatehouse(yuquan){
    const wide=yuquan?10.8:16.8,y=yuquan?6.33:6.54,piers=yuquan?[3.24]:[3.24,6.83];
    for(const side of sides){
     for(const a of piers){
      const x=side*a;
      for(const z of [-.91,.91]){col(x,z,y-.93,.289);bracket(x,y-.874,z)}
      box(x,y-.42,0,.374,.47,3.86,red);
      if(a===3.24){
       if(yuquan)board(side>0?'莲峰收残云灵秀天赋':'玉泉隐高士大道自然',x,2.994,1.29,.403,3.991,'#15483f','#ffe4a1');
       for(const z of sides)lantern(x+side*.92,y-1.33,z*1.712,1.06);
      }
     }
     const X=side*(yuquan?5.67:9.91);
     masonry(X,0,3.993,2.25,.842);
     box(X,2.482,0,4.002,3.07,2.25,yuquan?0xab3627:0xc8b99d);
     for(const t of sides)lattice(X+t*.919,2.48,1.145,1.63,1.978);
     box(X,4.04,0,4.345,.277,2.77,wood);
     roof(X,0,5.29,3.45,4.431,.849,false);
     const U=side*(yuquan?11.33:15.57);
     masonry(U,0,7.4,.58,.479);
     box(U,1.59,0,7.4,2.063,.58,yuquan?0x983129:0xbeb59f);
     for(const offset of [-3.59,0,3.59])box(U+offset,1.516,0,.279,2.37,.714,wood);
     roof(U,0,7.754,1.073,2.887,.27,false);
     if(yuquan)garden(side*6.34,2.264,4.69);
     if(!yuquan){
      for(const t of sides){
       const x=side*5.033+t*.815;
       post(x,1.213,-1.56,2.583,.068,slate);
       post(x,.747,-1.56,2.583,.068,slate);
       box(x,.969,1,.226,.21,.728,ink);box(x,1.081,1,.169,.023,.373,teal);
      }
     }
    }
    for(const side of sides){
     box(0,y-.918,side*.937,wide-1.622,.99,.61,vermilion);
     box(0,y-.92,side*1.265,wide-1.81,.513,.083,azure);
     for(const k of [-1,1]){
      box(0,y-.92+k*.298,side*1.262,wide-1.93,.062,.136,gold);
      box(0,y-.92+k*.415,side*1.262,wide-1.81,.139,.118,teal);
     }
     for(let i=-7;i<=7;i++){
      const x=i*(wide-2.71)/15;
      if(abs(x)<1.84)continue;
      for(const sx of sides)for(const dir of sides){
       rod([x+sx*.25,y-.933,side*1.314],[x,y-.933+.213*dir,side*1.314],.023,gold,.025,5);
      }
      rod([x,y-.933,side*1.315],[x,y-.933,side*1.368],.088,teal,.06,8,true);
     }
     board(yuquan?'玉泉院':'华山门',0,y-.874,side*1.376,3.57,1.039,yuquan?'#182d37':'#42261c','#ffda7d',side<0);
     box(0,y-.25,side*1.445,wide-1.008,.245,.27,wood);
    }
    box(0,y-.235,0,wide-1.068,.263,3.25,0x5c332b);
    roof(0,0,wide,4.67,y,1.509,true);
   }
   function pass(){
    // A segmental vault in a defensive wall. Individual radial voussoirs
    // frame an open passage and continue all the way through the barrel.
    const R=3.11,spring=3.776,top=7.18;
    for(const s of sides){
     masonry(s*(R+3.7),0,7.4,2.664,top,-10);
     masonry(s*(R+.27),0,.54,2.865,spring,-5);
     garden(s*5.63,2.212,3.48);
    }
    const p=(a,r,z)=>[r*cos(a),spring+.524*r*sin(a),z];
    for(let i=0;i<33;i++){
     const a=i*PI/33,b=(i+1)*PI/33;
     const c=rand()<.7?stone:grey;
     for(const s of sides){
      const z=1.463*s,A=p(a,R,z),B=p(b,R,z),C=p(b,R+.612,z),D=p(a,R+.612,z);
      face(A,B,C,D,c);
      face(A,B,p(b,R,0),p(a,R,0),c,.734);
      face(C,D,p(a,R+.612,s*1.319),p(b,R+.612,s*1.319),grey);
      const P=p(a,R,s*1.319),Q=p(b,R,s*1.319);
      face(P,Q,[Q[0],top,Q[2]],[P[0],top,P[2]],0x90897b,.92+.143*rand());
     }
    }
    box(0,top+.045,0,6.464,.139,2.852,edge);
    for(const s of sides){
     board('五里关',0,6.344,s*1.49,2.766,.808,'#ccc4ae','#275647',s<0);
     for(let i=-7;i<=7;i++)box(i*1.327,top+.523,s*1.066,.864,.826,.532,grey);
    }
    for(const s of sides){
     for(const z of sides)post(2.84*s,1.102*z,top+.074,2,.174,wood);
    }
    box(0,8.053,0,5.797,2.096,2.12,red);
    for(let j=-1;j<=1;j++)lattice(j*1.71,8.02,1.09,1.506,1.532);
    box(0,9.191,0,6.105,.323,2.613,wood);
    roof(0,0,7.891,4,9.575,1.161,false);
   }
   function terrace(){
    // Qingkeping sits at a bend. Leave the centre clear with a small
    // open timber shelter on one side and a planted stone tablet opposite.
    const x=-6.127;
    masonry(x,0,4.934,3.36,.176,-14);
    for(const i of sides)for(const j of sides){
     col(x+1.83*i,1.216*j,3.193,.159);
     bracket(x+1.83*i,3.213,1.216*j);
    }
    for(const i of sides){
     box(x,3.476,i*1.23,4.531,.299,.405,wood);
     box(x+i*1.875,3.426,0,.317,.289,3.78,red);
    }
    box(x,.814,-.796,3.487,.092,.619,wood);
    for(const s of sides)box(x+s*1.275,.57,-.796,.279,.504,.429,grey);
    roof(x,0,5.853,4.43,3.921,1.125,false);
    masonry(6.52,0,6.34,1.508,3.257,-12);
    board('青柯坪',5.369,2.156,.867,2.799,.909,'#cdc7ae','#275647');
    garden(6.618,1.591,5.899);
    for(let j=0;j<18;j++){
     const sx=3.69+5.77*rand();
     let p=[sx,3.422,.904];
     const n=3+Math.floor(rand()*(sx>7?16:4));
     for(let i=0;i<n;i++){
      const q=add(p,[(rand()-.5)*.137,-.091,.006]);
      rod(p,q,.009,0x50532c,.008,4);
      const sign=i%2===0?1:-1;
      face(p,add(p,[.131*sign,-.031,.03]),add(p,[.094*sign,-.157,.045]),q,0x56702e,.71+rand()*.49);
      p=q;
     }
    }
   }
   if(stop.id==='yuquan'||stop.id==='gate')gatehouse(stop.id==='yuquan');
   else if(stop.id==='wuli')pass();
   else if(stop.id==='qingke')terrace();
   else{
    // The waystones are set into the unrailed shoulder on approach.
    const path=stop.adj.find(e=>e.b===stop.id);
    const p=path.at(path.length-2.8);
    g.rotation.y=Math.atan2(-p.rz,p.rx);
    const side=stop.side||1,offset=side*(p.w+.28);
    g.position.set(p.x+offset*p.rx,p.y,p.z+offset*p.rz);
    box(0,-.27,0,.76,1.05,.76,grey);
    box(0,.268,0,.68,.17,.69,slate);
    box(0,1.08,0,.562,1.52,.392,stone);
    box(0,1.864,0,.614,.114,.46,grey);
    box(0,1.948,0,.48,.074,.319,edge);
    for(const reverse of [true,false])
     board(stop.name,0,1.1,reverse?-.172:.172,.35,1.21,'#bdb7a2','#275647',reverse);
    for(const s of sides)box(0,1.785,s*.199,.31,.036,.023,red);
   }
   const geom=new T.BufferGeometry();
   geom.setAttribute('position',new T.Float32BufferAttribute(pos,3));
   geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
   geom.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
   geom.setIndex(indices);geom.computeVertexNormals();geom.computeBoundingSphere();
   const shell=new T.Mesh(geom,finish);
   shell.name=g.name+' · 建筑与庭植';
   shell.receiveShadow=shell.castShadow=true;
   g.add(shell);g.visible=false;scene.add(g);groups.push(g);
  }
  for(const stop of stops){
   if(['yuquan','gate','wuli','qingke'].includes(stop.id))build(stop);
   if(['shaluo','maonv','huixin','qianchi','baichi','laojun','wuyun','fork'].includes(stop.id)){
    build({...stop,side:['huixin','wuyun','baichi','qianchi'].includes(stop.id)?-1:1});
   }
  }
  return function update(x,z){
   for(const g of groups)g.visible=(g.position.x-x)**2+(g.position.z-z)**2<620**2;
  };
 };
})(window);
