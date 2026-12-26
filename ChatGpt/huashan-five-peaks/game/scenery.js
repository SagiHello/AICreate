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
   if(stop.station!=null)g.userData.draw=stop.id==='lamp'||stop.id==='bin'?160:360;
   g.position.set(stop.x,stop.y,stop.z);
   g.rotation.y=Math.atan2(-stop.fx,-stop.fz);
   let seed=183+stop.id.charCodeAt(0)*397+Math.floor(stop.station||0);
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
   function lantern(x,y,z,s=1,cord=.59){
    const len=cord*s;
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
    if(yuquan){
     // Continue the paving into two side aprons. Preserve the principal
     // clear line of sight up to the plaque, even on a portrait screen.
     for(const side of sides){
      box(side*6.72,-1.476,7.08,9.04,2.83,12.43,grey);
      for(let i=0;i<9;i++)for(let j=0;j<16;j++)
       box(side*(2.958+i*.936),-.068,1.306+j*.769,.928,.046,.762,stone,.78+.24*rand());
     }
     for(let i=0;i<6;i++)box(-6.12-i*.363,.084*i-.052,7.99,.39,.168*i+.128,5.56,grey);
     for(const z of [5.24,10.647]){
      rod([-6.04,.881,z],[-8.145,1.84,z],.051,slate);
      for(let i=0;i<4;i++)post(-6.04-i*.702,z,.161*i,.861+.151*i,.066,ink);
     }
     umbrella(4.911,4.82,true);umbrella(7.55,5.88,false);
     bench(4.91,4.45,2.11);
     box(7.31,.442,5.467,1.91,.912,.66,wood);
     for(let i=0;i<9;i++)post(6.52+i*.171,5.524,.912,.334,.064,i%2?azure:edge,.056,7);
     garden(-4.41,4.17,2.16);
    }
    for(const side of sides){
     for(const a of piers){
      const x=side*a;
      for(const z of [-.91,.91]){col(x,z,y-.93,.289);bracket(x,y-.874,z)}
      box(x,y-.42,0,.374,.47,3.86,red);
      if(a===3.24){
       // Fit the framed couplets below the lintel and hang the lanterns
       // beyond the projecting tiles of the side wings.
       if(yuquan)board(side>0?'莲峰收残云灵秀天赋':'玉泉隐高士大道自然',x,2.86,1.29,.403,3.76,'#15483f','#ffe4a1');
       for(const z of sides)lantern(x+side*.92,y-1.33,z*(yuquan?2.16:1.712),1.06,yuquan?.92:.59);
      }
     }
     const X=side*(yuquan?5.67:9.91);
     masonry(X,0,3.993,2.25,.842);
     box(X,2.482,0,4.002,3.07,2.25,yuquan?0xab3627:0xc8b99d);
     for(const t of sides)lattice(X+t*.919,2.48,1.145,1.63,1.978);
     box(X,4.04,0,yuquan?4.21:4.345,.277,2.77,wood);
     roof(X+side*(yuquan?.30:0),0,yuquan?4.6:5.29,3.45,4.431,.849,false);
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
   // Wayside lamps, rests and service bays are placed by station. The
   // façade of a bay faces the path. A sign or a lamp faces the climber.
   function lamp(side,form){
    const small=form==='low',twin=form==='twin',light=0xe9dfc9,paint=0xc8c5b7;
    const x=side*(stop.w+(small?.177:.36));
    box(x,-1.456,0,.33,3.12,.33,grey);
    box(x,.155,0,.285,.126,.285,stone);
    if(small){
     post(x,0,.202,.686,.105,slate,.086,10);
     post(x,0,.874,.316,.117,light,.116,10);
     for(const y of [.89,1.17])post(x,0,y,.039,.129,ink,.132,10);
     for(const t of sides)box(x+t*.105,1.034,0,.025,.28,.037,slate);
     post(x,0,1.205,.089,.158,slate,.06,10);
     return;
    }
    const h=twin?4.43:3.78;
    post(x,0,.174,h,.076,paint,.053,10);
    post(x,0,.185,.534,.124,ink,.095,10);
    for(const y of [.205,.65,.713,h-.12,h+.105])post(x,0,y,.045,y<1?.13:.072,grey);
    for(const dir of twin?sides:[-side]){
     const a=[x,h-.07,0],b=[x+.211*dir,h+.146,0],c=[x+.563*dir,h+.187,0],d=[x+.73*dir,h+.11,0];
     rod(a,b,.045,paint);rod(b,c,.043,paint);rod(c,d,.043,paint);
     rod([x,h-.372,0],c,.024,slate);
     const u=d[0];
     post(u,0,h-.059,.177,.034,grey);
     post(u,0,h-.247,.194,.247,slate,.066,12);
     post(u,0,h-.283,.059,.259,ink,.258,12);
     post(u,0,h-.425,.148,.104,light,.171,12);
     post(u,0,h-.504,.083,.046,light,.108,12);
     post(u,0,h-.553,.069,.081,slate,.094,12);
    }
   }
   function bench(x,z,w,tint=0x80432d){
    for(const sign of sides){
     box(x+sign*w*.387,.24,z,.123,.458,.47,ink);
     rod([x+sign*w*.387,.19,z-.12],[x+sign*w*.387,.934,z-.29],.036,grey);
    }
    for(let i=-1;i<=1;i++)box(x,.48,z+i*.144,w,.074,.134,tint);
    for(const y of [.726,.889])box(x,y,z-.227,w,.133,.063,tint);
   }
   function bin(side){
    const x=side*(stop.w+.487);
    box(x,-1.174,0,.67,2.49,1.32,grey);
    box(x,.122,0,.649,.12,1.23,ink);
    for(const d of sides){
     const z=d*.27;
     box(x,.563,z,.424,.816,.522,d>0?0x455048:0x575451);
     box(x,.724,z,.451,.125,.306,0x1c2420);
     box(x-side*.222,.539,z,.029,.117,.243,d>0?teal:azure);
     for(let j=-2;j<=2;j++)box(x-side*.219,.336,z+j*.076,.036,.27,.061,0x735541);
    }
    for(const d of [-.575,0,.575])box(x,.623,d,.531,.963,.066,wood);
    box(x,1.079,0,.657,.1,1.32,0x555248);
   }
   function umbrella(x,z,blue=true,H=2.92){
    const shade=blue?0x396b91:0xa25034;
    post(x,z,-.196,H+.279,.036,0xcac6b6);
    box(x,.13,z,.53,.24,.53,slate);
    for(let i=0;i<10;i++){
     const point=(u,r,h)=>[x+r*cos(u*PI*.2),h,z+r*sin(u*PI*.2)];
     const a=point(i,1.49,H-.51),b=point(i+1,1.49,H-.51);
     face([x,H,z],a,b,null,i%2?shade:blue?0x4b81ad:0xb96341);
     face(a,b,add(b,[0,-.191,0]),add(a,[0,-.191,0]),shade,.84);
     rod([x,H-.09,z],a,.018,edge,.014,5);
    }
   }
   function outpost(kind){
    const side=stop.side||1,stand=kind==='stall',seats=kind==='rest';
    const {bay,path}=stop;
    g.position.set(bay.x,bay.y,bay.z);
    g.rotation.y-=side*PI*.5;
    // Bridge the last few decimetres to the actual outside of the bend,
    // not a straight tangent. +Z is now towards the walking surface.
    const lip=bay.lip??2.354,level=bay.level??.168;
    const internal=(u,h)=>[u,h,lip-.012];
    const atRoad=u=>{
     const p=path.at(stop.station-side*u);
     const dx=p.x-bay.x+side*p.rx*(p.w-.014),dz=p.z-bay.z+side*p.rz*(p.w-.014);
     return [-side*(dx*stop.rz-dz*stop.rx),p.y-bay.y-.005,-side*(dx*stop.rx+dz*stop.rz)];
    };
    for(let i=-4;i<4;i++){
     const u=i*.403,v=u+.403,a=atRoad(u),b=atRoad(v);
     face(a,b,internal(v,level),internal(u,level),stone,.89+.24*rand());
     if(i===-4||i===3){
      const c=i<0?a:b,d=internal(i<0?u:v,level);
      face(c,d,add(d,[0,-1.3,0]),add(c,[0,-1.3,0]),grey);
     }
    }
    if(seats){
     masonry(0,0,4.05,2.39,-.061,-6);
     bench(-.24,-.379,2.88,stop.blue?0x456479:0x75533c);
     for(const k of sides){
      box(1.79*k,.263,-.34,.416,.45,1.49,stone);
      leafCluster(1.79*k,.452,-.34,.633,true);
      post(k*1.76,-.891,.07,1.03,.079,wood);
     }
     for(const y of [.39,.93])rod([-1.78,y,-.886],[1.78,y,-.886],.047,wood);
     return;
    }
    const W=stand?4.86:6.38,w=W*.5,h=stand?2.73:3.28;
    masonry(0,-.092,W+.71,4.86,.057,-10);
    box(0,h*.51,-1.63,W,h,.301,stand?0x735444:0xcfbfab);
    for(const k of sides){
     box(k*(w-.18),h*.5,-.46,.29,h,2.49,stand?0x59382a:0xc4b499);
     post(k*(w-.265),1.084,.12,h,.123,red,.104);
     box(k*(w-.265),.21,1.084,.361,.35,.36,grey);
     box(k*(w-.265),h-.086,.284,.201,.201,2.243,wood);
     if(!stand)lattice(k*1.824,1.672,.78,1.7,1.686);
    }
    box(0,h,1.231,W+.18,.224,.246,red);
    if(stand){
     box(0,h+.154,0,W+.59,.144,3.777,0x635342);
     for(let i=-10;i<=10;i++)box(i*.259,h+.245,0,.15,.11,3.653,0x655245);
     box(-.13,.566,1.278,3.749,.846,.72,wood);
     box(-.13,1.016,1.278,3.83,.089,.79,0xb69d7e);
     for(let i=0;i<19;i++){
      const x=-1.65+i*.17,z=1.417-.246*rand(),t=rand()*.08;
      post(x,z,1.056,.257+t,.057,0x9abdbc,.053,7);
      post(x,z,1.101,.113,.059,i%4===0?red:teal,.057,7);
      post(x,z,1.296+t,.043,.048,edge,.024,7);
      post(x,z,1.332+t,.032,.023,azure,.023,7);
     }
     if(stop.blue)umbrella(1.52,1.07,true,3.19);
    }else{
     box(0,h*.5,.654,W-.43,h-.21,.207,0xc2b299);
     box(0,1.49,.817,1.78,2.8,.24,wood);
     for(const k of sides){
      box(k*.42,1.42,.944,.78,2.46,.079,red);
      post(k*.154,.998,1.17,.195,.049,gold);
      lantern(k*1.932,h-.803,1.594,.64,.855);
     }
     roof(0,-.024,W+.774,4.322,h+.206,.82,false);
    }
    if(stop.label)board(stop.label,0,h-.394,1.397,1.842,.44,'#463227','#ffebc2');
    if(path.id==='laojun-north'||path.id==='northRidge'){
     // Two views of the hillside service area. Carry the stone portico
     // across the level ascent only. The return side faces a steep flight.
     const covered=path.id==='laojun-north';
     const outer=bay.setback+stop.w+.48;
     const end=covered?outer+.49:2.33;
     const z=(end-1.92)*.5,depth=end+1.92;
     box(0,3.286,z,6.211,.167,depth,0x433d34);
     box(0,3.409,z,6.272,.113,depth+.13,slate);
     for(let i=-15;i<=15;i++){
      box(.202*i,3.48,z,.035,.045,depth+.106,0x848585);
      if(i%2===0)box(.202*i,3.154,z,.076,.125,depth-.04,wood);
     }
     for(const side of sides){
      const x=side*2.47;
      box(x,2.964,z,.254,.271,depth-.23,0x634335);
      box(x,2.853,z,.272,.036,depth-.21,0xbe9b62);
      // A recessed window and a sill on the previously blank gable.
      box(side*2.442,1.568,-.486,.091,1.374,1.598,0x333936);
      for(let j=-3;j<=3;j++)box(side*2.496,1.568,-.486+j*.244,.054,1.397,.038,0x83614c);
      for(const dy of [-.68,0,.68])box(side*2.513,1.568+dy,-.486,.102,.065,1.568,0x84634b);
      box(side*2.508,.826,-.486,.268,.069,1.816,stone);
      if(!covered)continue;
      box(x,-2.86,outer,.55,6.001,.55,grey);
      box(x,.217,outer,.638,.179,.638,stone);
      box(x,1.48,outer,.384,2.36,.384,edge);
      box(x,2.646,outer,.486,.149,.486,stone);
      box(x,2.78,outer,.632,.123,.65,edge);
      for(let j=-2;j<=2;j++)box(x,1.49,outer+j*.052,.397,2.123,.018,stone);
      box(x,1.47,2.058,.228,2.97,.228,stone);
      box(x,.181,2.058,.39,.348,.39,grey);
     }
     for(const i of [-1,1]){
      const d=covered?bay.setback:1.46;
      box(i*1.14,3.063,d,1.073,.081,.283,0xe8dbb5);
     }
     if(covered)box(0,2.965,outer,5.37,.27,.274,wood);
    }
   }
   function gorgeEntry(path){
    // Local +X points right. Fit the inscription to the actual graded curb,
    // keeping it below the first chain post and clear of the stair treads.
    const x=stop.w-.128;
    post(x,0,.128,1.19,.026,0x85847b,.026,10);
    box(x,1.197,.037,.387,.243,.025,0x503522);
    for(const s of sides)box(x,1.197+s*.074,.006,.083,.023,.057,0xa39e8c);
    if(typeof document==='undefined')return;
    function lettering(name,w,h,geo,draw){
     const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
     const ctx=canvas.getContext('2d');if(!ctx)return;
     ctx.textAlign='center';ctx.textBaseline='middle';draw(ctx);
     const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
     const label=new T.Mesh(geo,new T.MeshStandardMaterial({map,transparent:true,
      side:T.DoubleSide,depthWrite:false,roughness:.86,polygonOffset:true,polygonOffsetFactor:-1,
      emissive:0xffffff,emissiveMap:map,emissiveIntensity:.11}));
     label.name=name;g.add(label);
    }
    lettering('上行',640,400,new T.PlaneGeometry(.38,.2375).translate(x,1.197,.051),ctx=>{
     ctx.fillStyle='#643b28';ctx.fillRect(0,0,640,400);
     ctx.fillStyle=ctx.strokeStyle='#fff6df';
     for(const r of [14,28]){ctx.lineWidth=r===14?7:3;ctx.strokeRect(r,r,640-2*r,400-2*r)}
     ctx.lineWidth=22;ctx.beginPath();ctx.moveTo(142,296);ctx.lineTo(142,112);
     ctx.moveTo(73,182);ctx.lineTo(142,106);ctx.lineTo(211,182);ctx.stroke();
     ctx.font='bold 157px "Microsoft YaHei",sans-serif';ctx.fillText('上行',411,207);
    });
    const vertices=[],uv=[],index=[];
    // One stone spans two consecutive sections. Put a row of vertices at
    // the pitch change to avoid clipping the strokes when looking down.
    const start=path.points.findIndex((p,i)=>i%2===0&&p.s>2.7);
    const a=path.points[start].s+.036,b=a+.74;
    const cuts=[a,...path.points.filter(p=>p.s>a&&p.s<b).map(p=>p.s),b];
    for(const [i,s] of cuts.entries()){
     const t=(s-a)/(b-a),p=path.at(s);
     for(const side of sides){
      vertices.push(.108*side-(p.w-.132),p.y-stop.y+.191,stop.s-s);
      uv.push((side+1)*.5,t);
     }
     const j=i*2;if(i)index.push(j-2,j-1,j,j,j-1,j+1);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setIndex(index);geo.computeVertexNormals();
    lettering('千尺幢',224,840,geo,ctx=>{
     ctx.font='bold 205px "KaiTi","Kaiti SC","Noto Serif CJK SC",serif';
     Array.from('千尺幢').forEach((ch,i)=>{
      ctx.fillStyle='#e8d9be';ctx.fillText(ch,114,148+280*i);
      ctx.fillStyle='#49352b';ctx.fillText(ch,111,143+280*i);
     });
    });
   }
   function marker(){
    const {side,labels,form}=stop;
    const rock=form==='stone',wall=form==='wall',x=side*(stop.w+(rock?-.021:wall?.023:.533));
    g.position.x+=stop.rx*x;g.position.z+=stop.rz*x;
    g.rotation.y-=side*(wall?PI*.5:.27);
    if(rock){
     box(0,-.401,0,.382,1.771,.296,grey);
     board(labels[0],0,1.201,0,.284,1.28,'#d0c9ae','#275647');
     box(0,1.916,0,.422,.071,.189,stone);
    }else if(wall){
     board(labels[0],0,1.531,.012,1.28,.364,'#4a3329','#ffedca');
    }else{
     box(0,-1.74,0,.313,3.93,.318,grey);
     post(0,0,.19,1.85,.071,0x4c382a,.065,10,true);
     post(0,0,2.038,.063,.092,0x967c46,.077,10,true);
     labels.forEach((label,i)=>board(label,0,1.736-.42*i,.103,.972,.266,'#513528','#ffedca'));
    }
   }
   // The small red entrance just before the exposed spine has an open
   // central bay. Keep its lintel and the far eaves clear of the rising stair.
   function ridgeCourt(){
    for(const side of sides){
     masonry(side*2.61,0,2.47,2.46,.19,-12);
     box(side*2.64,1.97,0,2.34,3.37,1.47,0x953522);
     for(const x of [1.61,3.59])for(const z of [-.77,.77]){
      col(x*side,z,3.62,.153);bracket(x*side,3.59,z);
     }
     for(let j=0;j<2;j++)lattice(side*(2.21+j*.79),2.15,.742,.763,1.81);
     lantern(side*1.62,2.83,1.494,.6,.66);
    }
    for(const z of [-.83,.83]){
     box(0,3.37,z,7.14,.19,.21,red);
     box(0,3.62,z,7.14,.29,.24,teal);
     for(let i=-9;i<=9;i++)box(.342*i,3.62,z*1.153,.194,.09,.024,gold);
    }
    box(0,4,0,7.74,.446,2.59,wood);
    roof(0,0,8.86,3.72,4.319,1.41,true);
   }
   if(stop.id==='marker')marker();
   else if(stop.id==='ridgeCourt')ridgeCourt();
   else if(stop.id==='lamp')lamp(stop.side,stop.form);
   else if(stop.id==='bin')bin(stop.side);
   else if(['rest','stall','house'].includes(stop.id))outpost(stop.id);
   else if(stop.id==='qianchi-entry')gorgeEntry(stop.path);
   else if(stop.id==='yuquan'||stop.id==='gate')gatehouse(stop.id==='yuquan');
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
   if(stop.id==='qianchi'){
    const path=stop.adj.find(e=>e.id==='huixin-qianchi');
    if(path){
     const p=path.at(4.28);
     build({...p,path,id:'qianchi-entry',name:'千尺幢入口',fx:p.rz,fz:-p.rx});
    }
   }
   if(['yuquan','gate','wuli','qingke'].includes(stop.id))build(stop);
   if(['shaluo','maonv','huixin','qianchi','baichi','laojun','wuyun','fork'].includes(stop.id)){
    build({...stop,side:['huixin','wuyun','baichi','qianchi'].includes(stop.id)?-1:1});
   }
  }
  const paths=Object.fromEntries(stops.flatMap(n=>n.adj).map(e=>[e.id,e]));
  function put(key,id,s,side,extra={}){
   const p=paths[key].at(s);
   build({...p,station:s,id,side,fx:p.rz,fz:-p.rx,name:extra.label||
    ({lamp:'引路灯',bin:'分类箱',house:'灰瓦山房',rest:'歇脚石台',stall:'补给棚',marker:'引路牌'})[id],...extra});
  }
  // Negative values are on the left as seen walking from 玉泉院.
  const standard={
   'yuquan-gate':[-23,-76,-132,170,-208,-259,307,-352,-399,-453],
   'gate-wuli':[-39,-102,-174,-221,-286,-343,-404,-465,-529,-591,-647,-714,-768,-828,-892,-954,
    -1007,-1066,-1129,1186,1250,-1302],
   'wuli-shaluo':[-35,92,-146,-211,-269,-316,-384,-453,-507,-570,-638,-694,-749,-816,-874,-932,-997,-1057,-1129,-1182],
   'shaluo-maonv':[-54,-111,-178,-242,-302,-369,-433,-494,-564,-617,-674,-722,-795,-843,-925,-963],
   'maonv-qingke':[-26,74,-138,228,-275,-323,-371,-438,501,-534,604,-633],
   'qingke-huixin':[-28,79,-111,-171,-210,-250]
  };
  const short={
   'baichi-laojun':[-38,-72,-115,144,-190,-230,278,308],
   'laojun-north':[52,-88,131,-178,-212],
   'caier-canglong':[-67,-148,202,-271,-347,-394],
   'ridge':[-74,-93,-112,124],
   'ctop-wuyun':[19,-45,95,-126,-183,-221],
   'wuyun-jinsuo':[-15,-41,-62,-89,-118,-137,-164,-193,-218],
   'jinsuo-fork':[29,-63,103],'fork-mBase':[-26,68,-107,144,-171],
   'mBase-eBase':[-38,73,121,153,192,-229],'eBase-court':[122,-153],
   'eFoot-southFork':[-50,-97,138,174,-204,-243,-293,339],
   'southFork-sth':[25,77,115,166,215,289,-327],
   'sth-blade':[33,-66,113,-183,-218,279,-335]
  };
  for(const [edges,low] of [[standard,false],[short,true]])for(const [id,stations] of Object.entries(edges))
   for(const v of stations)put(id,'lamp',abs(v),Math.sign(v),{form:low?'low':id==='yuquan-gate'&&abs(v)>120?'twin':'single'});
  for(const path of Object.values(paths))for(const bay of path.bays||[]){
   const {s,kind,side,label,blue}=bay;
   put(path.id,kind,s,side,{label,blue,path,bay});
  }
  put('canglong-cfoot','ridgeCourt',18.5,1,{label:'苍龙岭前 · 过门'});
  // Captions give directions on this game's graph. The video establishes
  // the type and position of the wayfinding, not the exact text.
  for(const [key,s,side,labels,form] of [
   ['maonv-qingke',540.74,-1,['青柯坪 ↑','北峰 ↑']],
   ['qingke-huixin',56.5,-1,['回心石 ↑']],
   ['qianchi-baichi',5.19,-1,['百尺峡'],'stone'],
   ['laojun-north',119,-1,['北峰 ↑']],
   ['ridge',103,-1,['五云峰 ↑']],
   ['jinsuo-fork',115,1,['三峰口 ↑']],
   ['fork-mBase',162,1,['中峰 ↑','东峰 ↑']],
   ['court-eastGate',12.3,1,['南峰方向'],'wall'],
   ['eFoot-southFork',348,1,['南天门 ↑','南峰 ↑']],
   ['southFork-sth',136,1,['南峰 ↑']],
   ['southFork-sth',268,1,['西峰 ↑','南峰 ↑']]
  ])put(key,'marker',s,side,{labels,form,label:labels[0]});
  return function update(x,z){
   for(const g of groups)g.visible=(g.position.x-x)**2+(g.position.z-z)**2<(g.userData.draw||620)**2;
  };
 };
})(window);
