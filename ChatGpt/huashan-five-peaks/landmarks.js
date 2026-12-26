/*
 * Original, illustrative summit architecture, in metres. +Y up, +Z entrance.
 * All masonry, roof tiles, timber, ribbons and hardware share one draw call.
 * The optional inscription is a separate, flush-mounted, canvas-textured board.
 */
(function () {
  'use strict';
  const T = window.THREE;
  const { PI, sin, cos, abs, min, max } = Math;
  const stone = 0xb5b0a7, base = 0x746e65, trim = 0xdbd3bd, iron = 0x383330;
  const slate = 0x50565a, clay = 0x676c6b, scarlet = 0x942f22, wood = 0x542a20;
  const teal = 0x1c514d, blue = 0x224055, brass = 0xc8923d, red = 0xbe2016;
  const sub = (a,b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
  const add = (a,b) => [a[0]+b[0], a[1]+b[1], a[2]+b[2]];
  const unit = a => a.map(v => v/(Math.hypot(...a) || 1));
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const cache = new Map();

  function build(kind,exitRail) {
    const group = new T.Group();
    group.name = 'Huashan_' + kind;
    let seed = 5393;
    function random() {
      seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    const coordinates = [], colors = [], indices = [], uvs = [], palette = new Map();
    function face(a,b,c,d,hex,shade = 1) {
      // UV projection follows the dominant face axis, so grain stays in metres.
      let n = cross(sub(b,a), sub(c,a));
      if (Math.hypot(...n) < 1e-8) {
        if (!d) return;
        return face(a,c,d,null,hex,shade);
      }
      if (d && Math.hypot(...cross(sub(c,a),sub(d,a))) < 1e-8) d = null;
      const axis = n.map(abs).indexOf(max(...n.map(abs)));
      const start = coordinates.length / 3;
      if (!palette.has(hex)) palette.set(hex, new T.Color(hex));
      const rgb = palette.get(hex);
      for (const p of d ? [a,b,c,d] : [a,b,c]) {
        coordinates.push(...p);
        const [x,y,z]=p;
        const contact=1-min(1,max(.0,y+(kind==='gate'?max(0,z-1.6)*.5:0)));
        const eave=kind==='temple'?4.83:kind==='shrine'?3.48:kind==='pavilion'?3.84:0;
        const shelter=eave&&y<eave?min(1,max(0,1.33-(eave-y)*.57)):0;
        const grime=.95+.043*sin(x*5.7+y*2.7+z*2.3)+.043*cos(8.7*z+x*6.3+y*2.7);
        const k=shade*grime*(1-.37*shelter)*(1-.29*contact);
        colors.push(rgb.r*k,rgb.g*k,rgb.b*k*(1-.07*contact));
        uvs.push((axis===0?z:x)*.49,(axis===1?z:y)*.49);
      }
      indices.push(start,start+1,start+2);
      if (d) indices.push(start,start+2,start+3);
    }
    function box(x,y,z,w,h,d,color,shade = 1) {
      const l=x-w/2, r=x+w/2, b=y-h/2, t=y+h/2, f=z+d/2, k=z-d/2;
      const A=[l,b,f],B=[r,b,f],C=[r,t,f],D=[l,t,f],E=[l,b,k],F=[r,b,k],G=[r,t,k],H=[l,t,k];
      face(A,B,C,D,color,shade); face(F,E,H,G,color,shade);
      face(B,F,G,C,color,shade); face(E,A,D,H,color,shade);
      face(D,C,G,H,color,shade); face(E,F,B,A,color,shade*.6);
    }
    function rod(a,b,r,color,sides=8,top=r,closed=true) {
      const axis = unit(sub(b,a));
      const u = unit(cross(axis,abs(axis[1]) > .9 ? [1,0,0] : [0,1,0]));
      const v = cross(axis,u);
      const ring = Array.from({length:sides},(_,i) => {
        const angle = 2*PI*i/sides;
        const off = u.map((x,j) => x*cos(angle)+v[j]*sin(angle));
        return [add(a,off.map(x=>x*r)),add(b,off.map(x=>x*top))];
      });
      for (let i=0;i<sides;i++) {
        const [p,q] = ring[i], [s,t] = ring[(i+1)%sides];
        face(p,s,t,q,color);
        if (closed) {
          face(a,s,p,null,color,.62);
          face(b,q,t,null,color);
        }
      }
    }
    const post = (x,z,y,h,r,c,t=r,n=12) => rod([x,y,z],[x,y+h,z],r,c,n,t);
    function plaque(text,y,z,w,h,light=false) {
      const dark = kind==='shrine'?0x9d3028:kind==='gold'?0x824426:0x282322;
      box(0,y,z,w+.14,h+.14,.12,light?base:brass);
      box(0,y,z+.04,w+.05,h+.05,.09,light?stone:wood);
      box(0,y,z+.08,w,h,.03,light?trim:dark);
      if (typeof document === 'undefined') return;
      const canvas = document.createElement('canvas');
      canvas.width=768; canvas.height=Math.round(768*h/w);
      const context=canvas.getContext('2d');
      if (!context) return;
      context.fillStyle = light ? '#cdc3aa' : kind==='shrine'?'#9e3026':kind==='gold'?'#804223':(kind==='eastGate'||kind==='southGate')?'#102f6c':'#2e211b';
      context.fillRect(0,0,canvas.width,canvas.height);
      context.fillStyle = light ? '#193f32' : kind==='eastGate'?'#d8cdaa':'#f7cb72';
      context.textAlign = 'center'; context.textBaseline = 'middle';
      const vertical=h>w;
      // Some Songti SC subsets render traditional characters as blank pixels
      // in native canvas. Use a full repertoire for the two traditional signs.
      const family=/[鎖關聖靈華東峯門]/.test(text)
        ? '"STSong","Hiragino Sans GB","PingFang HK","Heiti TC","Noto Serif CJK TC","MingLiU",serif'
        : '"Kaiti SC","STKaiti","KaiTi","Songti SC","Hiragino Sans GB","Noto Serif CJK SC",serif';
      const traditional=/[鎖關聖靈華東峯門]/.test(text);
      context.font = 'bold ' + Math.floor(vertical?Math.min(canvas.height/text.length*.859,621):canvas.height*(traditional?.779:.832)) + 'px '+family;
      Array.from(text).forEach((ch,i) => context.fillText(ch,vertical?384:768*(text.length-.5-i)/text.length,
       vertical?(i+.54)*canvas.height/text.length:canvas.height*(traditional?.487:.518)));
      if(!light){
        context.strokeStyle='rgba(233,189,102,.83)';context.lineWidth=vertical?10:2.1;
        const pad=vertical?19:5;
        context.strokeRect(pad,pad,768-2*pad,canvas.height-2*pad);
      }
      const map = new T.CanvasTexture(canvas);
      map.colorSpace = T.SRGBColorSpace;
      map.anisotropy = 4;
      const sign = new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map,roughness:.88}));
      sign.position.set(0,y,z+.103);
      sign.name = text;
      group.add(sign);
    }
    // Repainted cloud scrolls and square-spiral borders. A single UV
    // rectangle per beam keeps gilt profiles readable at walking distance.
    function frieze(x,y,z,w,h,bays,type='bracket'){
      if(typeof document==='undefined')return;
      const pic=document.createElement('canvas'),s=pic.width=1536,t=pic.height=Math.round(1536*h/w);
      const g=pic.getContext('2d');g.fillStyle='#182951';g.fillRect(0,0,s,t);
      g.scale(s/bays,t);
      function stroke(path,col,line=.009,fill){
        g.beginPath();
        for(const [a,b] of path)g.lineTo(a,b);
        if(fill){g.fillStyle=fill;g.closePath();g.fill()}
        g.lineWidth=line;g.strokeStyle=col;g.stroke();
      }
      function petal(u,v,size){
        g.save();g.translate(u,v);
        for(let i=0;i<8;i++){
          g.rotate(Math.PI/4);
          stroke([[0,0],[.44*size,.19*size],[.75*size,.184*size],[size,0],[.64*size,-.196*size],[.4*size,-.17*size]],'#ffdd85',.006,'#e7b658');
        }
        g.fillStyle='#f6dc90';g.beginPath();g.arc(0,0,size*.28,0,2*PI);g.fill();g.restore();
      }
      const soft=type==='scroll',mint=soft?'#83c3b0':'#49a489',yellow='#edc468';
      for(let i=0;i<bays;i++){
        g.save();g.translate(i,0);
        const outer=[[.046,.075],[.954,.075],[.986,.28],[.986,.72],[.954,.926],[.046,.926],[.014,.72],[.014,.28]];
        stroke(outer,mint,.017,soft?'#2d7a70':'#213578');
        stroke(outer.map(([u,v])=>[.5+(u-.5)*.903,.5+(v-.5)*.85]),'#eee1aa',.022,'#212b5e');
        stroke([[.208,.182],[.792,.182],[.848,.5],[.792,.818],[.208,.818],[.152,.5]],yellow,.021,'#42947e');
        stroke([[.232,.244],[.768,.244],[.811,.5],[.768,.756],[.232,.756],[.189,.5]],'#d3ddc1',.018,'#1e3662');
        for(const flip of [-1,1]){
          g.save();g.translate(.5,.5);g.scale(flip,1);g.translate(-.5,-.5);
          for(let k=0;k<2;k++){
            g.save();g.translate(0,k);g.scale(1,k?-1:1);
            stroke([[.37,.49],[.295,.367],[.232,.424],[.229,.537],[.24,.549],[.263,.491],[.256,.458]],yellow,.023);
            stroke([[.11,.483],[.08,.401],[.091,.281],[.125,.255],[.13,.37],[.11,.382]],yellow,.018);
            g.restore();
          }
          petal(.132,.5,.057);g.restore();
        }
        g.save();g.translate(.5,.5);g.scale(.482,1);petal(0,0,.207);g.restore();
        g.restore();
      }
      for(const v of [.014,.971]){
        g.fillStyle=yellow;g.fillRect(0,v,bays,.016);
        g.fillStyle='#5eab9b';g.fillRect(0,v+.016,bays,.016);
      }
      const map=new T.CanvasTexture(pic);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
      const strip=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map,roughness:.72}));
      strip.name='彩绘额枋 '+type+' '+bays;
      strip.position.set(x,y,z);strip.receiveShadow=false;group.add(strip);
    }
    function brackets(x,y,z,scale=1){
      for(const [j,l] of [[0,.22],[1,.47],[2,.624]]){
        const h=y+j*.097*scale,k=z+j*.071*scale;
        box(x,h,k,l*scale,.106*scale,.24*scale,j%2?teal:blue);
        box(x,h+.064*scale,k+.02,l*scale,.025*scale,.257*scale,0xecc570);
        box(x,h+.031*scale,k+.057,.093*scale,.145*scale,.285*scale,blue);
        box(x,h+.045*scale,k+.201*scale,.054*scale,.054*scale,.015*scale,brass);
        for(const s of [-1,1]){
          const u=x+s*(l-.071)*scale*.5;
          box(u,h+.072*scale,k,.081*scale,.103*scale,.248*scale,0x365574);
          box(u,h+.058*scale,k+.125*scale,.034*scale,.051*scale,.009*scale,0xeac35f);
        }
      }
    }
    function glazedEnds(w,z,eave,rise,curl){
      // Small projecting roof ends above the corner gables.
      for(const s of [-1,1])for(let i=0;i<5;i++){
        const X=s*(w-.018),t=.052+i*.102,Z=z*(1-t),H=eave+rise*(.42*t+.58*t*t)+curl*(1-.6*t)+.132;
        const radius=(i?.069:.113);
        rod([X,H,Z],[X,H+.136,Z-.113],radius,brass,7,radius*.847);
        post(X,Z-.014,H+.089,radius*1.424,radius*.85,0xf5c273,.027,6);
        rod([X,H+.06,Z-.078],[X,H+.172,Z-.2],radius*.64,brass,5,.013);
      }
    }
    function railKnots(x,y,z,width,count){
      for(let j=0;j<count;j++){
        const a=x+width*(j+random()*.952)/count,b=y+random()*.066;
        const c=random()>.11?(random()>.5?0xc41511:0xee4530):0xe9a63d;
        box(a,b,z,.074,.071,.061,c);
        for(const s of [-1,1]){
          const v=b-.108-random()*.232,w=a+s*random()*.07,r=.023+.023*random();
          const d=z+.046+random()*.056;
          face([a-r,b,z+.019],[a+r,b,z+.019],[w+r,v,d],[w-r,v,d],c);
          const f=v-.104-random()*.224,p=w+.034+random()*.096;
          face([w-r,v,d],[w+r,v,d],[p+.017,f,d+.038],[p-.027,f,d+.063],c,.76+random()*.434);
        }
      }
    }
    // A pitched hip roof with turned corners. Tiles keep their real width:
    // each course is cut back where it meets the diagonal hip.
    function roof(X,Z,eave,rise,ridge,curl,pale) {
      const tile = pale ? 0xc3bba9 : slate, rib = pale ? 0xd9cfb8 : clay;
      const ends = [[-X,Z],[X,Z],[X,-Z],[-X,-Z]];
      const span = (a,b,t) => a+(b-a)*t;
      for(let side=0;side<4;side++) {
        const [ax,az] = ends[side], [bx,bz] = ends[(side+1)%4];
        const wide = side%2===0, half=wide?X:Z, cap=wide?ridge:0;
        const extent = t => span(half,cap,t);
        function point(u,t,offset=0) {
          const s = .5+u/(2*max(extent(t),.00001));
          const corner = (2*s-1)**4;
          const y = eave + rise*(.30*t+.70*t*t) + curl*corner*(1-t)**2 + offset;
          return [span(span(ax,bx,s),span(Math.sign(ax)*ridge,Math.sign(bx)*ridge,s),t), y, span(az,bz,s)*(1-t)];
        }
        const count = 2*Math.round(half/.215), pitch=2*half/count;
        const courses = Math.ceil(Z/.38);
        for (let i=0;i<count;i++) {
          const start = i*pitch-half;
          const shade=.91+random()*.16;
          for(let j=0;j<courses;j++) {
            const t=j/courses, next=(j+1)/courses;
            if(start>=extent(t) || start+pitch<=-extent(t)) continue;
            const sample = (u,f,o) => point(max(-extent(f),min(extent(f),u)),f,o);
            for(let k=0;k<4;k++) {
              const u=start+pitch*k/4, v=u+pitch/4;
              if (u>=extent(t) || v<=-extent(t)) continue;
              const a=k===0?.046:0,b=k===3?.046:0;
              face(sample(u,t,a),sample(v,t,b),sample(v,next,b),sample(u,next,a),
                tile,shade*(k===0||k===3?1.19:.90)*(.96+random()*.08));
            }
          }
          const end = start+pitch;
          face(point(start,0,-.17),point(end,0,-.17),point(end,0,.026),point(start,0,.026),rib,shade*.77);
          const tip = point(start,0,.008);
          rod(tip,add(tip,[.055*Math.sign(ax+bx),0,.055*Math.sign(az+bz)]),.053,rib,7);
        }
        for(let i=0;i<16;i++) {
          const s=i/8-1,b=s+.125;
          for(let j=0;j<4;j++) {
            const t=j/4,f=t+.25;
            face(point(s*extent(t),t,-.17),point(s*extent(f),f,-.17),
              point(b*extent(f),f,-.17),point(b*extent(t),t,-.17),pale?base:wood,.52);
          }
        }
        let last = point(-half,0,.08);
        for(let i=1;i<=12;i++) {
          const t=i/12, p=point(-extent(t),t,.08);
          rod(last,p,.093,rib,8,.093,false);
          last=p;
        }
        const tip = point(-half,0,.08);
        const mid = add(tip,[Math.sign(ax)*.13,.14,Math.sign(az)*.13]);
        rod(tip,mid,.115,rib,8,.08);
        rod(mid,add(mid,[Math.sign(ax)*.03,.22,Math.sign(az)*.03]),.081,rib,8,.012);
      }
      if (ridge > 0) {
        const y=eave+rise+.12;
        box(0,y,0,ridge*2,.24,.31,rib);
        box(0,y+.14,0,ridge*2+.09,.08,.36,slate);
        for (const d of [-1,1]) {
          const x=d*ridge;
          rod([x,y,0],[x+d*.16,y+.43,0],.22,clay,10,.155);
          rod([x+d*.16,y+.43,0],[x-d*.15,y+.62,0],.155,clay,10,.04);
        }
      } else {
        const y=eave+rise;
        post(0,0,y,.16,.28,base,.22);
        post(0,0,y+.16,.17,.14,stone,.215);
        post(0,0,y+.33,.31,.215,stone,.028);
      }
    }
    function stairs(w,z,top,steps) {
      for(let i=0;i<steps;i++) {
        const level=top-i*.165;
        box(0,level-1.6,z+.165+i*.33,w,3.2,.33,base);
        box(0,level-.052,z+.19+i*.33,w+.06,.106,.37,stone,.9+random()*.13);
      }
    }
    function strings(x,z,y,length,drop,count,locks,path) {
      // Chains sag between posts. Prayer ribbons have two differently bent tails.
      const rail = path || (t => [x,y+.91-drop*t,z+length*t]);
      const spread=path?.068:.09,fringe=path?.41:locks?.53:.19,wind=path?Math.sign(x):1;
      for(let i=0;i<=count;i++) {
        const p=rail(i/count);
        rod(add(p,[0,-1.06,0]),add(p,[0,.09,0]),.043,iron);
        rod(add(p,[0,.07,0]),add(p,[0,.14,0]),.061,base,8,.025);
        if(i===count) break;
        // Turn the silk along a curved span and let the tails drift outwards.
        const end=rail((i+1)/count);
        const [s,,c]=unit([end[0]-p[0],0,end[2]-p[2]]);
        const drape=([u,h,v])=>[u*c+v*s,h,v*c-u*s];
        const sag = u => add(rail((i+u)/count),[0,-.46*u*(1-u),0]);
        for(let j=0;j<6;j++) rod(sag(j/6),sag((j+1)/6),.019,iron,6,.019,false);
        for (let j=0;j<(locks?29:7);j++) {
          const p=sag(random());
          const dir = random()>.5?1:-1;
          const c = random()>.52?red:0xd43b20;
          if(locks && random()>.68) {
            const a=add(p,[.012*dir,-.054,0]);
            rod(p,a,.011,brass,5);
            box(a[0],a[1]-.02,a[2],.039,.061,.084,brass,.6+random()*.8);
          } else {
            box(...p,.068,.054,.062,c);
            for (const side of [-1,1]) {
              const q = add(p,drape([spread*side,-.11-random()*.12,.02*dir]));
              const b = add(q,drape([.11*random()*wind,-.06-random()*fringe,.08*dir]));
              const r=drape([0,0,locks?.083:.047]);
              for (const [s,t] of [[p,q],[q,b]]) {
                face(s,t,add(t,r),add(s,r),c);
                face(add(s,r),add(t,r),t,s,c);
              }
            }
          }
        }
      }
    }
    function pillar(x,z,y,h,r,pale) {
      box(x,y+.075,z,3*r,.15,3*r,base);
      post(x,z,y+.15,.15,1.52*r,stone,1.12*r);
      post(x,z,y+.30,h-.30,r,pale?stone:scarlet,.89*r);
      post(x,z,y+h-.29,.055,r,pale?base:brass);
      for(let j=0;j<3;j++) {
        const l=(2.65+1.23*j)*r, level=y+h-.12+j*.132;
        box(x,level,z,l,.13,1.7*r,pale?base:teal);
        box(x,level+.058,z,1.65*r,.126,l,pale?stone:scarlet);
      }
    }
    // All coordinates are local to the individual landmark, with +Z at the front.
    function moveParts(dx,dy,dz,draw) {
      const first=coordinates.length,parts=group.children.length;
      draw();
      for(let i=first;i<coordinates.length;i+=3){
        coordinates[i]+=dx;coordinates[i+1]+=dy;coordinates[i+2]+=dz;
      }
      for(const m of group.children.slice(parts))m.position.add(new T.Vector3(dx,dy,dz));
    }
    function blockwall(cx,cz,w,h,depth,y=0,col=0xb3ada1,rows=9){
      box(cx,y+h*.5,cz,w-.04,h,depth-.065,0x64625a);
      const n=Math.max(2,Math.round(w/.78)),k=h/rows;
      for(let r=0;r<rows;r++)for(let j=0;j<n+r%2;j++){
        const a=max(0,(j-.5*(r%2))/n),b=min(1,(j+1-.5*(r%2))/n);
        box(cx+w*((a+b)/2-.5),y+k*(r+.5),cz,w*(b-a)-.011,k-.012,depth+.019*random(),col,.82+.23*random());
      }
    }
    function ironBurner(x,z,y,scale=1){
      // Three feet, cast panels, open firebox, curved lid and finial.
      const metal=0x53504a;
      const p=(a,h,r)=>[x+sin(a)*r*scale,y+h*scale,z+cos(a)*r*scale];
      const b=(h,s,d,c)=>box(x,y+h*scale,z,s*scale,d*scale,s*scale,c);
      const v=(h,d,r,r2,c)=>post(x,z,y+h*scale,d*scale,r*scale,c,r2*scale,8);
      b(.067,1.08,.14,base);b(.21,.89,.16,metal);
      for(let k=0;k<4;k++){
        const a=PI*(k*.5+.25);
        rod(p(a,.22,.46),p(a,.58,.36),.061*scale,metal,7,.087*scale);
        rod(p(a,.79,.51),p(a,1.62,.51),.052*scale,metal,6);
      }
      b(.525,.86,.27,metal);b(.704,.99,.105,0x6a665b);b(.787,.96,.071,metal);
      b(.933,.85,.23,metal);v(1.05,.038,.368,.368,0x272727);
      for(let i=0;i<17;i++){
        const a=random()*2*PI,r=random()*.255;
        rod(p(a,1.05,r),p(a,1.2+random()*.23,r+.032),.008*scale,0xb46032,4);
      }
      b(1.55,1.02,.087,metal);
      for(let i=0;i<6;i++)b(1.62+.076*i,1.32-.148*i,.079,metal);
      for(let i=0;i<4;i++){
        const a=i*PI/2+PI/4;
        rod(p(a,2.025,.32),p(a,1.68,.78),.062*scale,metal);
        rod(p(a,1.68,.78),p(a,1.79,.94),.064*scale,metal,7,.031*scale);
      }
      v(2.07,.14,.227,.128,metal);v(2.21,.19,.124,.026,metal);
    }
    function lattice(x,z,y,w,h,colour){
      box(x,y,z,w,h,.067,0x231e18);
      for(let i=-3;i<=3;i++)box(x+i*w/6,y,z+.055,.032,h,.04,colour);
      for(let j=-5;j<=5;j++)box(x,y+j*h/10,z+.058,w,.038,.045,colour);
      for(const u of [-1,1]){
        box(x+u*w*.5,y,z+.065,.07,h+.08,.075,colour);
        box(x,y+u*h*.5,z+.065,w,.075,.075,colour);
      }
    }
    function gable(w,d,eave,rise,curl,gold=false){
      const tile=gold?0xad7429:0x707575,cap=gold?0xe2a442:0x92928a;
      for(const s of [-1,1]){
        const n=Math.ceil(w*2/.171),pitch=2*w/n;
        const v=(x,t,dy=0)=>[x,eave+rise*(.42*t+.58*t*t)+curl*(x/w)**8*(1-.6*t)+dy,s*d*(1-t)];
        for(let i=0;i<n;i++){
          const x=-w+i*pitch;
          for(let j=0;j<10;j++){
            const t=j/10,u=(j+1)/10;
            face(v(x,t),v(x+pitch,t),v(x+pitch,u),v(x,u),tile,.81+.32*random());
            face(v(x,t),v(x+.038,t,.056),v(x+.038,u,.056),v(x,u),cap,.88);
            face(v(x+.038,t,.056),v(x+.074,t),v(x+.074,u),v(x+.038,u,.056),cap);
            if(j>0)face(v(x,t,.008),v(x+pitch,t,.008),v(x+pitch,t+.008,.008),v(x,t+.008,.008),base,.63);
          }
          face(v(x,0),v(x+pitch,0),v(x+pitch,0,-.165),v(x,0,-.165),tile,.82);
          const tip=v(x+.038,0,.017);
          rod(tip,add(tip,[0,0,s*.055]),.053,cap,9);
          rod(v(x+.06,0,-.21),v(x+.06,.47,-.21),.056,wood,7);
        }
        for(const x of [-w,w]){
          for(let j=0;j<10;j++) {
            const a=j/10,b=(j+1)/10;
            face(v(x,a),v(x,b),[x,eave-.23,s*d*(1-b)],[x,eave-.23,s*d*(1-a)],stone,.82);
            rod(v(x,a,.09),v(x,b,.09),.107,cap,8,.107,false);
          }
        }
        box(0,eave-.29,s*d*.81,w*2,.24,.31,0x454239);
        box(0,eave-.183,s*d*.805,w*2,.057,.35,0x94897a);
      }
      box(0,eave+rise+.12,0,w*2+.18,.245,.37,cap);
      for(const s of [-1,1]){
        const x=s*w,y=eave+rise+.17;
        box(x,y,0,.4,.32,.49,tile);
        rod([x,y,0],[x+s*.2,y+.46,0],.195,cap,10,.09);
        rod([x+s*.2,y+.46,0],[x-s*.01,y+.58,0],.11,cap,8,.02);
      }
    }
    // Four square stone columns, two separate tiers. The chessboard is part of
    // the geometry, including the river, crossed palaces and stone counters.
    function chess(){
      box(0,-.28,0,4.84,1.27,4.74,0x999389);
      box(0,.39,0,4.96,.21,4.89,0xe2daca);
      box(0,.54,0,4.36,.18,4.28,stone);
      stairs(2.18,2.14,.606,4);
      const bodyStart=coordinates.length;
      for(const x of [-1.36,1.36])for(const z of [-1.36,1.36]){
        box(x,.808,z,.53,.36,.53,stone);
        box(x,1.976,z,.356,2.318,.356,0xd1c9b8);
        box(x,2.99,z,.44,.155,.44,base);
        box(x,3.126,z,.68,.127,.53,stone);
        box(x,3.26,z,.58,.14,.9,stone);
      }
      for(const s of [-1,1]){
        box(0,3.27,s*1.36,3.65,.277,.33,stone);
        box(s*1.36,3.27,0,.33,.277,3.65,stone);
        for(let j=-4;j<=4;j++){
          box(j*.346,3.38,s*1.56,.156,.208,.914,base);
          box(s*1.56,3.38,j*.346,.914,.208,.156,base);
        }
      }
      box(0,3.44,0,3.82,.196,3.82,stone);
      roof(2.32,2.32,3.65,.782,.54,.277,true);
      box(0,4.367,0,2.61,.68,2.61,0xb6b0a4,.7);
      box(0,4.592,0,2.88,.18,2.88,stone);
      for(const s of [-1,1])for(let i=-3;i<=3;i++){
        box(i*.35,4.616,s*1.41,.138,.246,.45,stone);
        box(s*1.41,4.616,i*.35,.45,.246,.138,stone);
      }
      roof(1.98,1.98,4.89,1.07,.68,.248,true);
      post(0,0,.63,.621,.27,base,.211,8);
      box(0,1.265,0,1.166,.164,1.202,stone);
      for(let k=0;k<10;k++)box(0,1.349,(k-4.5)*.11,.88,.004,.008,0x4c4233);
      for(let i=-4;i<=4;i++)for(const d of [-1,1]){
        box(i*.11,1.349,d*.275,.007,.004,.448,0x4c4233);
        if(abs(i)===4)box(i*.11,1.349,0,.007,.004,.12,0x4c4233);
      }
      for(const d of [-1,1])for(const s of [-1,1])rod([-.11*s,1.35,d*.275],[.11*s,1.35,d*.495],.004,base,4);
      for(const [x,z,r] of [[-2,-1,1],[0,0,0],[1,1,1],[0,-4,0],[0,4,1],[-3,2,0],[4,2,0]])
        post(x*.11,(z+.5)*.11,1.35,.037,.047,r?0x8e472f:0x383633,.047,12);
      for(const s of [-1,1]){
        post(s*1.04,0,.63,.331,.208,base,.161);
        post(s*1.04,0,.96,.087,.239,stone);
      }
      // The reference description gives 2.26 m per side and 4.5 m high.
      // Use column centres for the side and measure upwards from the stone
      // floor. Preserve the width and rise of the four access steps.
      let apex=.63;
      for(let j=bodyStart+1;j<coordinates.length;j+=3)apex=max(apex,coordinates[j]);
      const factor=4.5/(apex-.63);
      for(let i=bodyStart;i<coordinates.length;i+=3){
        coordinates[i]*=2.26/2.72;coordinates[i+2]*=2.26/2.72;
        coordinates[i+1]=.63+(coordinates[i+1]-.63)*factor;
      }
    }
    function pavilion(){
      const light=0xded7c6;
      post(0,0,-1.34,1.39,3.21,base,3.21,6);
      post(0,0,.05,.17,3.12,stone,3.12,6);
      post(0,0,.22,.16,2.87,light,2.87,6);
      box(0,.6,0,1.18,.45,.86,base);
      box(0,1.674,0,.944,1.82,.356,0x4d4a47);
      box(0,2.7,0,1.095,.27,.54,base);
      for(let i=-4;i<=4;i++)for(let j=0;j<13;j++)
        box(i*.079,2.414-j*.097,.181,.044,.052,.009,0xc0ad81);
      const p=(i,r,h)=>[r*cos(i*PI/3),h,r*sin(i*PI/3)];
      for(let i=0;i<6;i++){
        const [x,,z]=p(i,2.12,0);
        pillar(x,z,.38,2.883,.162,true);
        rod(p(i,2.12,3.22),p(i+1,2.12,3.22),.159,light,8);
        rod(p(i,2.12,3.43),p(i+1,2.12,3.43),.177,stone,8);
        function roofPoint(j,t,dy=0){
          const a=p(i,3.04,0),b=p(i+1,3.04,0);
          return [(a[0]*(1-j)+b[0]*j)*(1-t),
             3.755+1.86*(.19*t+.81*t*t)+.64*(2*j-1)**4*(1-t)**3+dy,
             (a[2]*(1-j)+b[2]*j)*(1-t)];
        }
        for(let j=0;j<18;j++){
          const l=j/18,r=(j+1)/18;
          for(let k=0;k<9;k++){
            const t=k/9,u=(k+1)/9;
            face(roofPoint(l,t),roofPoint(l,u),roofPoint(r,u),roofPoint(r,t),light,.83+.17*random());
            face(roofPoint(l,t,-.16),roofPoint(l,u,-.16),roofPoint(r,u,-.16),roofPoint(r,t,-.16),stone,.65);
            rod(roofPoint(l,t,.026),roofPoint(l,u,.026),.043-.031*t,light,5,.043-.031*u,false);
            if(!j)rod(roofPoint(0,t,.08),roofPoint(0,u,.08),.106,stone,7,.105,false);
          }
          face(roofPoint(l,0),roofPoint(l,0,-.16),roofPoint(r,0,-.16),roofPoint(r,0),stone);
        }
        rod(roofPoint(0,0,.07),p(i,3.21,4.75),.102,light,7,.021);
      }
      post(0,0,5.61,.18,.27,stone,.215);post(0,0,5.79,.37,.183,light,.012);
    }
    function arch(){
      for(const s of [-1,1]){
        const x=s*1.921;
        box(x,.27,0,.86,.7,.83,base);box(x,2.36,0,.55,4.31,.58,stone);
        box(x,4.35,0,.7,.2,.726,trim);box(x,.82,0,.69,.34,.727,stone);
        for(const z of [-.315,.315])box(x,2.58,z,.42,3.09,.05,0xbdb6a4);
      }
      box(0,3.89,0,3.62,.87,.51,0xb7ad8e);
      plaque('擦耳崖',3.89,.216,2.86,.715,true);
    }
    // Steep grey pitched roof and an actual recessed entry. 05-04/06 and 04-04.
    function shrine(){
      const hall=kind==='hall',w=hall?4.7:4.24,z=2.75,vermilion=hall?0x804632:0xb73d2a;
      box(0,-.54,0,w*2+.48,1.56,6.42,base);
      box(0,.245,0,w*2+.56,.172,6.5,stone);
      stairs(2.59,3.23,.312,3);
      blockwall(0,-2.62,2*w,3.61,.4,.3);
      box(0,1.9,-1.16,w*1.84,3.14,.73,0x2e2119);
      box(0,.39,.45,3,.14,3.91,0x6c5a49);
      for(const s of [-1,1]){
        const sw=hall?2.16:.78;
        blockwall(s*(w-sw*.5),z-.5,sw,3.63,1.01,.31,stone,12);
        for(let j=0;j<11;j++)for(let k=0;k<7;k++){
          box(s*(w-.182),.464+j*.322,-2.46+k*.722,.375,.314,.711,0xb8b2a5,.78+.28*random());
        }
        box(s*(w-.21),3.7,0,.43,.42,5.61,stone);
        for(const dx of [1.035,2.84]){
          if(hall&&dx>2)continue;
          box(s*dx,1.984,z-.46,.36,3.35,.363,vermilion);
          box(s*dx,3.533,z-.392,.59,.22,.524,teal);
          box(s*dx,3.678,z-.37,.819,.13,.61,blue);
          box(s*dx,3.782,z-.33,1.012,.075,.783,0x53785d);
        }
        for(let j=0;j<(hall?1:2);j++){
          const x=s*(1.586+.824*j);
          box(x,1.917,z-.681,.812,3.116,.159,vermilion,.72);
          lattice(x,z-.56,2.25,.654,1.742,vermilion);
          box(x,.932,z-.576,.612,.773,.096,vermilion);
        }
        box(1.023*s,1.782,1.09,.13,2.73,2.34,wood);
        for(let i=0;i<5;i++)box(s*.731,1.046+i*.31,-.717,.198,.046,.128,brass);
        const px=s*(hall?1.476:1.027),pz=hall?z+.078:z-.242;
        box(px,1.868,pz,.251,2.402,.115,0x262524);
        for(const e of [-1,1]){
          box(px+e*.11,1.867,pz+.061,.012,2.357,.015,brass);
          box(px,1.867+e*1.069,pz+.062,.22,.021,.014,brass);
        }
        for(let i=0;i<8;i++){
          const Y=.977+i*.256;
          for(let k=0;k<4;k++){
            const pt=j=>[px+.052*cos((j+1)*1.57),Y+.086*sin((j+1)*1.57),pz+.07];
            rod(pt(k),pt(k+1),.01,brass,4,.008,false);
          }
          box(px,Y,pz+.072,.043,.039,.014,brass);
        }
        // Partial view into a dark timber altar, set back from the sill.
        for(const x of [.28,.71])post(s*x,.16,1.27,.254,.049,brass,.036,10);
        box(s*.818,1.85,-.121,.072,2.3,.148,wood);
        if(hall)for(let k=0;k<13;k++){
          const u=k/12,r=s*(.084+u*.749);
          box(r,2.681-.363*u,-.07+.024*cos(26*u),.065,.422+.695*u,.071,k%2?0xb78439:brass);
        }
      }
      box(0,.881,.14,1.83,.788,.691,wood);box(0,1.261,.146,1.91,.132,.737,0xa26535);
      box(0,.846,.514,.993,.438,.05,0x894627);box(0,1.097,.552,1.22,.04,.034,brass);
      post(0,.24,1.315,.17,.148,brass,.178,12);
      box(0,2.664,.149,1.9,.13,.556,wood);box(0,2.56,.418,1.893,.05,.083,brass);
      box(0,3.425,z-.28,w*1.62,.37,.51,teal);
      box(0,3.65,z-.26,w*1.7,.071,.586,0xcbab60);
      frieze(0,3.427,z-.017,w*1.612,.374,7,hall?'bracket':'scroll');
      box(0,3.855,0,w*2,.25,5.83,0x463c32);
      for(let j=-10;j<=10;j++){
        box(j*.316,3.691,z-.08,.127,.207,.667,blue);
        box(j*.316,3.706,z+.261,.074,.108,.038,0xabc8a4);
      }
      gable(w+.163,3.434,4.07,2.184,.079);
      plaque(hall?'真武殿':'玉女祠',3.316,z+.202,1.906,.567);
      if(!hall){
        ironBurner(2.39,5.285,.074);
        // Low stone enclosure with a bare tree rooted inside the well.
        moveParts(.14,0,2.25,()=>{
        for(let j=0;j<5;j++){
          const x=5.583,z=5.1;
          box(x,.205+j*.383,z,2.39-.16*j,.373,3.652-.184*j,stone,.83+.11*random());
          for(let k=0;k<3;k++)box(x+(k-1)*(.795-.05*j),.205+j*.383,z+1.83-.094*j,.773-.05*j,.354,.086,stone,.8+.21*random());
        }
        const b=[5.62,1.96,5.2],c=[5.37,4.32,5.03],d=[5.11,6.24,5.29],e=[4.87,7.99,5.38];
        rod(b,c,.262,0x847663,11,.17);rod(c,d,.178,0xb9a894,10,.123);rod(d,e,.129,0x918579,8,.035);
        for(let i=0;i<14;i++){
          const p=i<6?c:i<11?d:e,t=i*.82;
          const q=add(p,[sin(t)*(.68+random()),.39+random(),cos(t)*.953]);
          rod(p,q,.064,0x958473,7,.021);
          for(const s of [-1,1])rod(q,add(q,[s*random()*.52,.138+random()*.402,.086]),.026,0x786754,6,.007);
        }
        for(let i=0;i<12;i++){
          const t=i*.143;
          rod([5.49,2.7+t,5.014],[5.49+sin(i)*.27,2.73+t,5.293],.045,i%2?red:brass,5);
        }
        });
      }
    }

    function gold(){
      // Raised stone terrace, central approach and golden glazed tiles. 03-02/03.
      const light=0xd6cfc4,woodRed=0x9e3b2b;
      const lime=0xe1dfd7,gilt=0xf3bb56;
      // The flanking halls face the court. Their gable ends, rather than
      // their long eaves, face the stairs in the aerial view at 14:00.
      function wing(s){
        const half=3.18,span=2.438,eave=3.48,rise=1.32,curl=.19;
        blockwall(0,0,4.18,3.29,5.59,0,lime,10);
        box(0,.14,0,4.29,.31,5.72,0x96918a);
        box(0,3.211,0,4.32,.128,5.78,light);
        const first=coordinates.length;
        for(const d of [-1,1]){
          lattice(d*1.18,2.147,1.62,1.24,1.735,woodRed);
          const pane=coordinates.length;
          lattice(d*1.42,2.149,1.86,.55,.972,woodRed);
          for(let i=pane;i<coordinates.length;i+=3){
            coordinates[i]*=-1;coordinates[i+2]*=-1;
          }
        }
        gable(half,span,eave,rise,curl,true);
        // Quarter turn about Y, keeping each window's UV projection local.
        for(let i=first;i<coordinates.length;i+=3){
          const x=coordinates[i];
          coordinates[i]=-s*coordinates[i+2];coordinates[i+2]=s*x;
        }
        for(const end of [-1,1]){
          box(0,3.244,end*2.984,4.82,.124,.432,woodRed);
          for(const side of [-1,1]){
            const point=(t,dy,dz)=>[side*span*(1-t),
              eave+rise*(.42*t+.58*t*t)+curl*(1-.6*t)+dy,end*(half+dz)];
            for(let i=0;i<10;i++){
              const t=i/10,u=(i+1)/10;
              // A carved red fascia under the swept tile cap, with gilt
              // edging and raised nail heads following the roof curve.
              for(const [lo,hi,tint] of [[-.356,-.323,gilt],[-.323,-.02,0xbb3822]]){
                face(point(t,lo,.028),point(u,lo,.028),point(u,hi,.028),point(t,hi,.028),tint);
              }
              face(point(t,-.356,.028),point(u,-.356,.028),point(u,-.356,-.032),point(t,-.356,-.032),woodRed);
              rod(point(t+.05,-.176,.025),point(t+.05,-.176,.086),.056,gilt,6,.03);
            }
          }
        }
      }
      // Pair of square pavilions on the lower landing. Radial rows of
      // glazed barrel tiles meet along the four curled hip ridges.
      function forecourtPavilion(){
        box(0,.181,0,2.15,.204,2.15,stone);
        box(0,.327,0,2.22,.112,2.22,lime);
        for(const s of [-1,1]){
          for(const d of [-1,1]){
            const x=s*.826,z=d*.826;
            box(x,.56,z,.314,.4,.314,light);
            post(x,z,.736,1.909,.108,0xb52b1b,.096,8);
            post(x,z,2.442,.081,.111,brass,.111,8);
            box(x,2.696,z,.397,.138,.397,teal);
            box(x,2.803,z,.56,.104,.56,blue);
            box(x,2.975,z,.365,.228,.365,woodRed);
            box(x,3.143,z,.325,.168,.325,wood);
            box(x,3.252,z,.205,.13,.205,wood);
          }
          for(const [y,h,w,r,c] of [[.685,.598,1.6,.096,woodRed],[.998,.092,1.75,.146,scarlet],
            [2.569,.176,1.862,.178,blue],[2.67,.042,1.89,.207,gilt],[2.852,.074,2.216,.194,teal]]){
            box(0,y,s*.826,w,h,r,c);
            box(s*.826,y,0,r,h,1.652-r,c);
          }
        }
        box(0,2.94,0,1.619,.161,1.619,wood);
        const corners=[[-1,1],[1,1],[1,-1],[-1,-1]];
        for(let i=0;i<4;i++){
          const [a,b]=corners[i],[c,d]=corners[(i+1)%4];
          const point=(u,t,dy=0)=>{
            const r=1.384*(1-t),y=3.056+1.047*(.34*t+.66*t*t)+.317*(2*u-1)**4*(1-t)**2;
            return [r*(a+(c-a)*u),y+dy,r*(b+(d-b)*u)];
          };
          for(let j=0;j<16;j++){
            const l=j/16,r=(j+1)/16,shade=.93+.12*random();
            face(point(l,0,-.146),point(r,0,-.146),point(r,0),point(l,0),0xbd7527,shade);
            face(point(l,0,-.146),point(r,0,-.146),[0,3.174,0],null,wood,.65);
            for(let k=0;k<4;k++){
              const t=k/4,v=(k+1)/4;
              for(let q=0;q<3;q++){
                const u=l+q/48,w=u+1/48,off=q===0?.046:0,tip=q===2?.046:0;
                face(point(u,t,off*(1-t)),point(w,t,tip*(1-t)),point(w,v,tip*(1-v)),point(u,v,off*(1-v)),
                  q===1?0xc87c23:0xe8a63d,shade);
              }
            }
          }
          for(let k=0;k<6;k++)rod(point(0,k/6,.06),point(0,(k+1)/6,.06),.083,gilt,6,.083,false);
          rod(point(0,0,.052),point(0,-.072,.312),.105,gilt,7,.024);
        }
        post(0,0,4.068,.192,.216,brass,.105);
        post(0,0,4.26,.17,.098,gilt,.15);
        post(0,0,4.43,.146,.15,0xe09a37,.031);
      }
      blockwall(0,0,20.56,3.55,9.12,-.41,0xcac9c4,8);
      box(0,3.15,0,20.88,.18,9.38,light);
      for(let i=-6;i<=6;i++)for(let j=0;j<10;j++){
        box(1.544*i,.005,4.976+j*.862,1.537,.182,.855,0xb7b2aa,.842+.251*random());
      }
      stairs(3.84,4.676,3.22,20);
      for(const s of [-1,1]){
        const x=s*2.013;
        const a=[x,3.19,4.71],b=[x,.012,11.23];
        rod(a,b,.203,stone,6);
        for(let i=0;i<8;i++){
          const h=3.19-3.18*i/7,z=4.704+6.53*i/7;
          box(x,h+.38,z,.227,1.036,.227,light);
          post(x,z,h+.896,.164,.16,light,.088,8);
        }
        rod(add(a,[0,.77,0]),add(b,[0,.77,0]),.084,light,8);
        strings(x,4.72,3.23,6.52,3.2,7,true);
        for(let k=0;k<8;k++){
          box(s*(2.43+1.07*k),3.72,4.434,.237,1.106,.227,light);
          post(s*(2.43+1.07*k),4.434,4.271,.21,.17,stone,.076);
        }
        for(const y of [3.452,3.96])box(6.11*s,y,4.435,7.672,.131,.163,light);
        railKnots(s*2.186,4.079,4.556,s*7.744,69);
        blockwall(s*4.604,.326,1.294,4.376,5.92,3.24,stone,12);
        moveParts(s*7.84,3.23,-.645,()=>wing(s));
        for(let j=0;j<3;j++){
          const x=s*(1.569+j*.97);
          box(x,4.685,1.305,.956,2.776,.14,woodRed);
          lattice(x,1.401,5.016,.826,1.55,wood);
        }
        box(s*1.054,4.687,.192,.117,2.782,2.312,wood);
        for(const x of [1.51,3.301])pillar(s*x,2.831,3.236,2.78,.212,false);
      }
      box(0,4.738,-1.34,8.043,3.04,2.813,0x463529);
      box(0,6.123,0,10.48,.479,6.397,blue);
      frieze(0,6.101,3.207,10.387,.421,5);
      for(const y of [6.067,6.319])box(0,y,3.205,10.47,.067,.18,brass);
      for(let j=-13;j<=13;j++){
        box(j*.37,6.441,3.107,.203,.25,.725,teal);
        box(j*.37,6.509,3.324,.16,.133,.641,blue);
      }
      box(0,7.193,0,9.98,1.519,4.042,0x816451);
      box(0,7.417,2.061,9.737,.746,.264,blue);
      frieze(0,7.466,2.198,9.634,.459,7,'scroll');
      for(let i=-7;i<=7;i++){
        brackets(i*.671,6.393,3.441,.943);
        brackets(i*.628,7.632,2.284,.904);
      }
      gable(5.415,3.937,6.76,1.042,.203,true);
      gable(5.13,2.661,8.002,1.726,.146,true);
      glazedEnds(5.415,3.937,6.76,1.042,.203);
      glazedEnds(5.13,2.661,8.002,1.726,.146);
      plaque('金天宫',7.493,2.66,.541,.876);
      ironBurner(-3.739,6.876,.088,1.17);
      for(const s of [-1,1]){
        moveParts(s*3.64,0,11.36,forecourtPavilion);
        // The existing east arch interrupts the tile-capped vermilion wall.
        const inner=2.51,outer=s<0?9.97:4.35,x=s*(inner+outer)/2,w=outer-inner;
        box(x,.362,9.163,w,.55,.584,stone);
        box(x,1.312,9.163,w,1.376,.418,0xb43928);
        box(x,2.026,9.163,w+.07,.118,.543,light);
        box(x,2.122,9.163,w+.117,.098,.684,slate);
        for(let k=0;k<w/.19;k++){
          const u=s*(inner+.19*k);
          rod([u,2.097,9.512],[u,2.238,9.163],.062,clay,6);
          rod([u,2.238,9.163],[u,2.097,8.814],.062,clay,6);
        }
        box(s*inner,1.121,9.163,.216,2.109,.576,woodRed);
        box(s*inner,2.213,9.163,.324,.16,.712,slate);
      }
      // Recessed arch, stone jambs and bands of coloured under-eave timber.
      moveParts(7.46,0,9.163,()=>{
        const R=1.412,h=1.724;
        for(const s of [-1,1])blockwall(s*2.46,0,1.391,4.22,1.118,0,stone,11);
        for(const s of [-1,1]){
          blockwall(s*1.676,0,.172,h,1.127,0,stone,4);
          box(s*1.518,h*.5,0,.21,h,1.242,light);
          for(const d of [-1,1])box(s*(1.516+d*.069),h*.5,.625,.029,h,.012,base);
          box(s*1.526,.202,0,.316,.37,1.39,stone);
        }
        for(let i=0;i<18;i++){
          const a=i/18*PI,b=(i+1)/18*PI;
          const p=(j,r,z)=>[cos(j)*r,h+sin(j)*r,z];
          for(const d of [-1,1]){
            const u=p(a,1.765,d*.566),v=p(b,1.765,d*.566);
            face(u,v,[v[0],4.22,v[2]],[u[0],4.22,u[2]],stone,.87+.161*random());
            face(p(a,R,d*.624),p(b,R,d*.624),p(b,1.773,d*.624),p(a,1.773,d*.624),light,.83+.14*random());
            for(const r of [R+.043,R+.176,R+.257])face(p(a,r,d*.632),p(b,r,d*.632),p(b,r+.025,d*.632),p(a,r+.025,d*.632),base);
          }
          face(p(a,R,.624),p(b,R,.624),p(b,R,-.624),p(a,R,-.624),base,.63);
        }
        box(0,4.243,0,6.563,.34,1.34,teal);
        frieze(0,4.181,.675,6.448,.252,5,'scroll');
        for(let j=-5;j<=5;j++)brackets(j*.563,4.301,.745,.779);
        gable(3.477,1.354,4.644,.983,.325,true);
        glazedEnds(3.477,1.354,4.644,.983,.325);
        plaque('聖靈華夏',3.832,.596,2.438,.592);
      });
    }
    function gallery(){
      // Two-storey red timber veranda on the east shoulder of the western ridge.
      temple();
      
      for(const x of [-5.59,-1.99,1.99,5.59])for(const z of [-3.34,3.34])
        pillar(x,z,4.907,2.82,.169,false);
      box(0,6.482,-.532,10.918,3.159,5.77,0x732f24);
      for(let i=-5;i<=5;i++){
        const x=i*.949;
        lattice(x,2.407,6.67,.811,1.743,0x632820);
        box(x,5.38,2.464,.807,.669,.081,scarlet);
      }
      for(const d of [-1,1])for(let i=-2;i<=2;i++)
        box(d*5.484,6.545,i*1.041-.45,.132,1.68,.7,0x392722);
      box(0,4.984,0,12.41,.2,7.416,wood);
      box(0,5.093,0,12.56,.078,7.527,scarlet);
      for(let k=-15;k<=15;k++){
        box(k*.381,5.651,3.527,.074,1.086,.084,0x6a2b1f);
        box(k*.381,6.201,3.527,.147,.088,.157,0x783c28);
      }
      for(const y of [5.301,6.043])box(0,y,3.527,11.871,.087,.138,0xa34b38);
      box(0,7.845,0,12.09,.45,7.221,teal);
      box(0,8.103,0,12.54,.169,7.472,wood);
      gable(6.46,4.384,8.467,1.944,.193);
      // 01-09, 02-16 and 03-11. The side view shows a second gable, a
      // pale stepped wing and a lower timber lookout beside the approach.
      // These are estimates of visible masses, without conjectural signs.
      const cream=0xc6bda8,claret=0x8e3023;
      function sideWindows(x,y,z,n,pitch,sx,sy){
        for(let i=0;i<n;i++){
          const v=z+(i-.5*(n-1))*pitch;
          box(x,y,v,.156,sy+.245,sx+.213,0x927c65);
          box(x+.065,y,v,.174,sy,sx,0x292c2b);
          box(x+.149,y,v,.083,.061,sx+.09,wood);
          box(x+.169,y,v,.052,sy+.018,.062,wood);
          box(x+.064,y-sy*.5-.073,v,.352,.137,sx+.378,stone);
        }
      }
      moveParts(.32,-1.34,-8.184,()=>{
        blockwall(0,0,11.38,8.26,5.67,-.924,cream,20);
        for(const y of [2.431,5.697])sideWindows(5.67,y,0,3,1.233,.76,1.17);
        box(0,7.21,0,11.89,.34,5.91,base);
        gable(6.317,3.713,7.686,2.127,.154);
      });
      moveParts(9.294,-5.684,-3.591,()=>{
        blockwall(0,0,6.176,13.129,10.838,-7.134,0xa89b84,25);
        blockwall(-.52,-2.14,5.137,2.68,6.335,5.938,cream,8);
        for(const y of [1.451,4.352])sideWindows(3.084,y,.24,6,1.428,.8,1.196);
        sideWindows(2.035,7.296,-2.14,4,1.382,.79,1.3);
        for(let i=-1;i<=1;i++)lattice(1.71*i,5.452,4.253,1.22,1.371,wood);
        box(0,6.081,0,6.688,.275,11.214,base);
        box(-.49,8.649,-2.14,5.57,.266,6.73,cream);
        gable(3.464,3.66,9.016,1.354,.111);
      });
      // The eaves sit below the upper slabs when seen across the saddle.
      const vertical=y=>y>.77?.77+(y-.77)*.833:y;
      for(let j=1;j<coordinates.length;j+=3)coordinates[j]=vertical(coordinates[j]);
      for(const child of group.children){
        child.position.y=vertical(child.position.y);child.scale.y*=.833;
      }
      // Timber deck projecting over the forest, with bracing below.
      moveParts(5.36,-7.746,36.69,()=>{
        const w=4.928,d=6.47;
        for(let i=-2;i<=2;i++){
          const z=i*2.995;
          for(const s of [-1,0,1]){
            const x=s*4.29;
            box(x,-7.071,z,.383,14.496,.39,0x584638);
            if(i!==2&&s===1){
              rod([x,-4.637,z],[x,-.514,z+2.995],.116,wood,7);
              rod([x,-.514,z],[x,-4.637,z+2.995],.116,wood,7);
            }
          }
          box(0,-.353,z,10.074,.47,.337,wood);
        }
        box(0,-.146,0,2*w,.354,2*d,wood);
        for(let i=-16;i<=16;i++)box(.294*i,.073,0,.286,.111,2*d,0x8d7460,.84+.213*random());
        function railing(a,b,n){
          const p=(j,y)=>[a[0]+(b[0]-a[0])*j/n,y,a[1]+(b[1]-a[1])*j/n];
          for(let j=0;j<=n;j++){
            const [x,,z]=p(j,0);
            box(x,.65,z,.174,1.15,.174,claret);
            box(x,1.226,z,.224,.112,.224,0x6d3123);
            if(j===0)continue;
            for(let k=1;k<5;k++)box(...p(j-k/5,.728),.06,.714,.063,scarlet);
          }
          for(const y of [.35,1.053])rod(p(0,y),p(n,y),.078,scarlet,8);
        }
        railing([w,-d],[w,d],8);railing([-w,d],[w,d],6);
        railing([-w,-d],[w,-d],6);railing([-w,-d],[-w,-4.79],1);
        railing([-w,-2.98],[-w,d],6);
        // Short landing across to the uphill bend. The other three edges
        // stay fenced all the way to the corner posts.
        box(-5.976,-.114,-3.885,2.113,.304,1.79,wood);
        for(let i=0;i<8;i++)box(-5.063-i*.262,.082,-3.885,.253,.096,1.79,0x95785a);
        for(const z of [-4.79,-2.98]){
          railing([-7.016,z],[-w,z],2);
          rod([-6.91,-.182,z],[-4.29,-3.87,z],.112,wood,7);
          box(-4.29,-2.07,z,.321,4.08,.32,wood);
        }
        for(const s of [-1,1])for(let i=-2;i<=2;i++)
          pillar(s*2.93,2.422*i,.122,2.814,.162,false);
        for(const h of [2.93,3.137])box(0,h,0,6.472,.234,10.4,h<3?claret:teal);
        roof(3.78,5.7,3.409,1.532,0,.279,false);
        box(0,1.283,-3.628,5.216,2.528,2.297,wood);
        for(let i=-2;i<=2;i++)lattice(i*.943,-2.46,1.611,.764,1.464,scarlet);
      });
      // The oblique aerial view shows two separate roofs astride the stair
      // and a pale terrace in front of the hall. All levels here are local
      // to the gallery, after the vertical adjustment to the older building.
      function stoneRail(x,z,dx,dz,y,n){
        const pale=0xd2c9b8;
        for(let i=0;i<=n;i++){
          const u=x+dx*i/n,v=z+dz*i/n;
          box(u,y+.42,v,.214,.85,.214,pale);
          box(u,y+.864,v,.264,.079,.264,stone);
          post(u,v,y+.903,.131,.114,pale,.056,8);
          if(i===n)break;
          const w=abs(dx)/n,d=abs(dz)/n;
          const a=u+dx/(2*n),b=v+dz/(2*n);
          box(a,y+.366,b,w+.103,.41,d+.103,0xb2a999);
          for(const h of [.156,.665])box(a,y+h,b,w+.168,.143,d+.168,pale);
        }
      }
      // Staggered granite paving and the stair down to the forecourt.
      function flags(x,z,w,d,y,n,m){
        for(let i=0;i<m;i++)for(let j=0;j<n+i%2;j++){
          const a=max(0,j-.5*(i%2)),b=min(n,j+1-.5*(i%2));
          box(x+(a+b)*w/(2*n),y-.096,z+d*(i+.5)/m,(b-a)*w/n-.012,.192,d/m-.011,
            0xc3baac,.81+.2*random());
        }
      }
      blockwall(-.515,8.51,13.64,2.32,8.64,-2.185,0x968976,9);
      flags(-7.35,4.195,13.67,8.681,.309,13,13);
      stoneRail(-4.48,12.73,10.64,0,.309,8);
      stoneRail(6.16,12.73,0,-8.48,.309,6);
      // The forecourt opens west onto the bend, not down the fall line.
      flags(-6.77,12.876,2.44,1.53,.287,3,2);
      box(-5.55,-.56,13.65,2.41,1.36,1.5,0x968976);
      stoneRail(-4.48,14.26,-2.08,0,.287,2);
      // Lower lookout on the bare rock opposite the timber deck. Its
      // battered stone plinth disappears below the granite on the high side.
      moveParts(-11.022,-2.46,24.01,()=>{
        blockwall(0,0,8.596,5.91,6.94,-6.073,0xaba190,19);
        box(0,-.179,0,8.849,.213,7.093,0xc1b5a1);
        flags(-4.45,-3.617,8.9,7.232,.069,9,11);
        stoneRail(-4.29,3.445,8.58,0,.069,6);
        stoneRail(-4.29,3.445,0,-6.91,.069,5);
        stoneRail(4.29,3.445,0,-3.48,.069,3);
        stoneRail(-4.29,-3.465,8.58,0,.069,6);
        for(const s of [-1,1]){
          for(const r of [-1,1])pillar(s*2.24,r*1.71,.069,2.54,.155,false);
          box(0,2.654,s*1.71,5.113,.278,.297,teal);
          box(s*2.24,2.651,0,.297,.279,4.061,claret);
          box(0,2.516,s*1.71,5.117,.045,.325,brass);
          for(let j=-3;j<=3;j++)brackets(j*.746,2.733,s*1.71,.673);
          box(s*2.24,.548,0,.147,.134,3.37,wood);
          for(let j=-4;j<=4;j++)box(s*2.24,.298,j*.33,.071,.46,.071,claret);
        }
        box(0,2.962,0,5.68,.165,4.682,wood);
        roof(3.14,2.65,3.113,1.291,1.26,.34,false);
        blockwall(5.032,-1.68,1.22,3.45,1.69,-3.585,stone,11);
        flags(4.45,-2.53,1.27,1.71,.069,2,3);
      });
    }

    function gate() {
      const R=1.16, spring=2.14, wall=4.71, Z=1.42;
      box(0,-1.24,0,13.4,3,3.27,base);
      box(0,.25,0,13.47,.14,3.33,stone);
      stairs(3.24,1.67,.31,17);
      for(const d of [-1,1]){
        strings(d*1.51,1.7,.32,5.48,2.7,6,true);
        strings(d*4.23,-1.37,.32,2.79,0,3,true);
      }
      const ashlar=0xbcb4a5;
      for(const d of [-1,1]) {
        box(d*(R+4.4)/2,(spring+.32)/2,0,4.4-R,spring-.32,2*Z-.06,base);
        for(let row=0;row<6;row++) {
          const h=(spring-.32)/6;
          const n=row%2===0?5:6, w=(4.4-R)/n;
          for(let j=0;j<n;j++)
            box(d*(R+(j+.5)*w),.32+(row+.5)*h,0,w-.008,h-.009,2*Z+random()*.02,ashlar,.78+random()*.39);
        }
        box(d*1.38,2.1,0,.56,.11,3.07,stone);
      }
      // A true open, walkable vault. Both facades and the interior arch are modelled.
      const H=3.78, n=19;
      const polar=(i,r,z) => [r*cos(PI*i/n),spring+r*sin(PI*i/n),z];
      for(let i=0;i<n;i++) {
        const outer=i===9?1.63:1.55, shade=.86+random()*.20;
        for(const side of [-1,1]) {
          const z=side*(Z+.088),a=side>0?i:i+1,b=side>0?i+1:i;
          face(polar(a,R,z),polar(a,outer,z),polar(b,outer,z),polar(b,R,z),stone,shade);
          const p=polar(a,outer,side*Z),q=polar(b,outer,side*Z);
          face(q,p,[p[0],H,p[2]],[q[0],H,q[2]],base);
          face(polar(b,outer,z),polar(a,outer,z),p,q,base);
        }
        face(polar(i,R,-Z-.088),polar(i,R,Z+.088),polar(i+1,R,Z+.088),polar(i+1,R,-Z-.088),base,.62);
      }
      for(const d of [-1,1]) box(d*2.975,(H+spring)/2,0,2.85,H-spring,2*Z,base);
      box(0,(wall+H)/2,0,8.8,wall-H,Z*2,base);
      for(let row=0;row<8;row++) {
        const h=(wall-spring)/8;
        const y=spring+row*h;
        const start=Math.sqrt(max(0,1.55**2-(y-spring)**2));
        const count=Math.ceil((4.4-start)/.72)+(row%2),w=(4.4-start)/count;
        for(let j=0;j<count;j++) for(const d of [-1,1])
          box(d*(start+(j+.5)*w),y+h/2,0,w-.009,h-.007,2*Z+.03+random()*.024,ashlar,.8+random()*.32);
      }
      // Three tiled roofs, carved cornice, recessed wings on both sides.
      for(const d of [-1,1]){
        blockwall(d*5.478,0,2.52,4.432,2.715,.302,ashlar,13);
        box(d*4.74,4.762,0,4.61,.191,3.051,stone);
        moveParts(d*4.731,0,0,()=>roof(2.665,1.936,5.033,1.101,1.471,.282,false));
        box(d*3.989,.616,0,5.153,.484,3.088,stone);
        box(d*3.989,.931,0,5.151,.131,3.194,trim);
        for(const z of [-1.485,1.485]){
          box(d*2.365,2.891,z,.324,4.819,.334,0xcac1b1);
          box(d*2.365,1.054,z,.437,.252,.369,stone);
          box(d*2.365,4.741,z,.501,.265,.44,stone);
          for(let k=0;k<6;k++){
            const x=d*(2.858+.625*k);
            box(x,4.528,z,.219,.345,.359,0xbab5a8);
          }
        }
        strings(d*2.21,-11.2,.03,9.7,-.29,9,true,exitRail&&(t=>exitRail(d,t)));
      }
      blockwall(0,0,4.978,.92,3.04,wall-.004,ashlar,3);
      for(const z of [-1,1]){
        box(0,5.491,z*1.584,5.345,.22,.408,stone);
        box(0,5.272,z*1.561,5.164,.124,.211,trim);
        box(0,5.113,z*1.512,5.114,.112,.206,stone);
        for(let i=-6;i<=6;i++){
          box(i*.38,5.382,z*1.636,.18,.333,.28,base);
          box(i*.38,5.602,z*1.652,.266,.14,.53,stone);
        }
      }
      gable(2.825,2.278,5.908,1.566,.269);
      // Short runs of padlocks parallel the wall. Keep the passage clear.
      for(const sign of [-1,1])for(let n=0;n<3;n++){
        const x=sign*(1.65+n*1.21);
        post(x,1.585,.286,1.0,.049,iron,.041,8);
        post(x,1.585,1.263,.113,.067,base,.018,8);
        if(!n)continue;
        const p=t=>[x-sign*1.21*t,1.226-.68*t*(1-t),1.585];
        for(let i=0;i<8;i++)rod(p(i/8),p((i+1)/8),.022,iron,6,.022,false);
        for(let j=0;j<20;j++){
          const [u,h,v]=p((j+random()*.72)/20),dz=.065*(random()-.5);
          const b=.045+.045*random();
          rod([u,h,v],[u,h-.058,v+dz],.009,brass,5);
          box(u,h-.05-b*.5,v+dz,.052,b,.066,brass,.55+random()*.61);
          if(j%6===0){
            for(let s of [-1,1])rod([u,h,v],[u+s*.093,h-.31-.14*random(),v+.085],.027,red,4,.013);
          }
        }
      }
      for(const d of [-1,1]){
        plaque('金鎖關',4.343,Z+.074,1.856,.626,true);
        if(d<0){
          const sign=group.children[group.children.length-1];
          if(sign){sign.rotation.y=PI;sign.position.z*=-1;}
          box(0,4.343,-Z-.113,1.94,.696,.079,stone);
        }
      }
    }
    function temple() {
      box(0,-1,0,12.85,3.36,8.15,base);
      box(0,.65,0,13.07,.23,8.37,stone);
      stairs(3.96,4.19,.75,4);
      box(0,2.71,-.58,10.94,3.92,5.86,wood);
      for(const d of [-1,1]) {
        box(d*5.48,2.71,-.58,.15,3.92,5.86,0x933e2e);
        for(const z of [-3.34,-.16,3.34]) pillar(5.62*d,z,.77,3.51,.205,false);
        for(const x of [-1.99,1.99]) pillar(x,3.34*d,.77,3.51,.205,false);
        box(0,4.35,d*3.34,12.2,.40,.31,blue);
        box(0,4.19,d*3.34,12.3,.047,.35,brass);
        box(0,4.49,d*3.34,12.3,.057,.36,teal);
        box(d*5.61,4.34,0,.33,.42,7.23,blue);
        for(let i=0;i<11;i++) {
          const x=d*(2.27+.322*i);
          box(x,1.07,3.43,.087,.58,.087,scarlet);
          box(x,1.48,3.43,.15,.084,.13,wood);
        }
        box(d*3.88,1.53,3.43,3.31,.102,.15,scarlet);
        box(d*3.88,.94,3.43,3.31,.12,.15,wood);
        strings(6.18*d,-3.93,.77,7.85,0,5,false);
        post(1.84*d,3.69,3.96,.28,.022,iron);
        post(1.84*d,3.69,3.23,.12,.13,brass);
        post(1.84*d,3.69,3.34,.22,.14,red,.30,16);
        post(1.84*d,3.69,3.56,.19,.30,red,.29,16);
        post(1.84*d,3.69,3.75,.18,.29,red,.13,16);
        post(1.84*d,3.69,3.93,.065,.14,brass);
        post(1.84*d,3.69,3.02,.21,.057,red,.022);
      }
      for(let i=-6;i<=6;i++) {
        const x=i*.82;
        box(x,2.47,2.40,.81,3.26,.105,scarlet,.78);
        box(x,2.93,2.46,.65,1.58,.066,0x282826);
        for(let j=-2;j<=2;j++) box(x+.122*j,2.93,2.505,.032,1.63,.042,wood);
        for(let j=-4;j<=4;j++) box(x,2.93+j*.177,2.51,.70,.033,.036,wood);
        box(x,1.51,2.476,.59,.79,.06,0x7e291d);
        for(const y of [1,2.05,3.81]) box(x,y,2.49,.78,.073,.065,0xb94929);
      }
      box(0,4.66,0,12.4,.42,7.8,teal,.68);
      box(0,4.84,0,12.63,.11,8.17,scarlet);
      for(const s of [-1,1]){
        for(let i=-34;i<=34;i++)rod([i*.186,4.914,s*4.359],[i*.186,5.054,s*3.455],.061,clay,6);
      }
      plaque('翠云宫',4.25,3.59,2.38,.74);
    }
    // The stone body, a through-passage, two octagonal openings and the
    // hanging vertical tablet follow the silhouette and letters of 03-14.
    // The eastern groups are fitted to the overlapping profiles in
    // 03-15 and 05-14. They have no inferred historical names or interiors.
    function southGate(){
      const ash=0xb3ada0,brick=0xa9a99f,woodred=0x9c382b,ochre=0xd4a753;
      function moon(cx,y,z,r){
        // Radial voussoirs around a real aperture and a recessed stone screen.
        const ring=(i,R,v,oct=true)=>{
          const a=(i-.5)*PI*.25,D=R/(oct?cos(PI/8):max(abs(cos(a)),abs(sin(a))));
          return [cx+cos(a)*D,y+sin(a)*D,z+v];
        };
        for(let i=0;i<8;i++){
          const a=ring(i,r,.072),b=ring(i+1,r,.072),
            c=ring(i+1,r+.126,.072),d=ring(i,r+.126,.072);
          face(a,d,c,b,0x948878);
          face(a,b,ring(i+1,r,-.371),ring(i,r,-.371),0x6d635b);
          face(c,d,ring(i,r+.126,0),ring(i+1,r+.126,0),0x746e64);
          face(ring(i,r+.126,0),ring(i,.811,0,false),ring(i+1,.811,0,false),ring(i+1,r+.126,0),brick,.866+.127*random());
          face([cx,y,z-.405],ring(i,r,-.405),ring(i+1,r,-.405),null,0x262625);
        }
        for(const x of [-.26,0,.26])box(cx+x,y,z-.228,.027,.96,.04,0x6b6660);
        for(const dy of [-.31,.045,.276])box(cx,y+dy,z-.242,.92,.034,.023,0x5d5a50);
      }
      box(0,-.572,0,9.3,1.204,5.21,base);
      box(0,.086,0,9.214,.157,5.327,0xc0b8a6);
      for(const s of [-1,1]){
        blockwall(s*2.995,0,3.019,3.69,4.52,.092,brick,12);
        // Keep the passage clear from the north fork through to the terrace.
        blockwall(s*2.995,-.341,3.019,2.994,3.762,3.699,ash,10);
        blockwall(s*2.995,2.007,3.019,.378,.463,3.765,ash,2);
        blockwall(s*2.995,2.007,3.019,.947,.463,5.745,ash,3);
        blockwall(s*1.771,2.007,.583,1.614,.463,4.139,ash,5);
        blockwall(s*4.098,2.007,.811,1.614,.463,4.139,ash,5);
        moon(s*2.876,4.94,2.243,.508);
        box(s*4.345,3.376,2.254,.344,6.43,.321,0x92877a);
        for(let j=0;j<2;j++){
          const z=j?2.287:-2.287;
          box(s*1.545,1.999,z,.325,3.697,.367,0x776b5a);
          box(s*1.55,.465,z,.503,.631,.522,ash);
          box(s*1.55,3.521,z,.48,.198,.616,0x9a8d7b);
          box(s*1.53,3.641,z,.756,.16,.68,0x635444);
          box(s*1.367,1.916,z,.125,3.362,.196,woodred);
        }
        for(const z of [-1.76,-.88,0,.88,1.76]){
          box(s*1.408,1.945,z,.134,3.544,.221,wood);
          box(0,3.529,z,2.927,.138,.212,0x52392a);
        }
        box(s*1.58,4.93,2.352,.288,2.556,.303,0x8c3625);
        for(let i=0;i<4;i++)box(s*1.527,6.04+.095*i,2.494,.312+.144*i,.106,.424+.302*i,wood);
        brackets(s*1.678,6.214,2.611,.607);
      }
      box(0,4.986,0,3.084,2.942,4.542,0x44332a);
      box(0,3.321,2.288,2.936,.274,.427,0x6a2b1f);
      box(0,3.61,2.397,3.237,.345,.216,0x38241e);
      box(0,6.438,0,9.596,.422,4.939,0x3c2b21);
      box(0,6.553,2.423,9.623,.248,.291,0x5c4832);
      for(let j=-13;j<=13;j++){
        box(j*.337,6.381,2.392,.17,.236,.74,woodred);
        box(j*.337,6.254,2.587,.148,.085,.244,teal);
      }
      gable(5.171,3.092,6.867,1.164,.513);
      moveParts(0,0,2.599,()=>gable(2.447,1.513,6.614,1.074,.747));
      box(0,4.91,2.72,2.47,2.685,.341,0x5f271d);
      box(0,4.934,2.915,2.227,2.527,.072,0x963c2b);
      for(const s of [-1,1]){
        box(0,4.916+1.316*s,2.957,2.652,.131,.218,0x542619);
        box(s*1.219,4.936,2.975,.094,2.588,.196,0x623020);
        for(let i=0;i<6;i++){
          const x=s*.86,y=3.913+i*.398;
          box(x,y,2.976,.402,.314,.062,0xa47427);
          box(x,y,3.023,.365,.278,.037,0x70381c);
          for(let j=0;j<6;j++){
            const a=j*PI/3;
            rod([x,y,3.046],[x+.123*cos(a),y+.096*sin(a),3.051],.035,ochre,6,.02,false);
          }
          rod([x,y,3.051],[x,y,3.082],.048,brass);
        }
      }
      plaque('南天門',4.925,2.958,1.078,2.194);
      // West side. A red bargeboard outlines the exposed end of the
      // second floor balcony. Cross braces and joists are visible from below.
      moveParts(9.17,1.9,9,()=>{
        blockwall(0,0,6.214,6.4,6.241,-3.488,ash,19);
        box(-.23,2.978,0,7.987,.334,6.633,base);
        box(.23,4.619,0,5.64,3.126,6.303,brick);
        for(let i=-2;i<=2;i++){
          const z=i*1.12;
          box(-3.149,1.46,z,.129,1.276,.866,0x293133);
          for(const d of [-.36,-.18,0,.18,.36])box(-3.244,1.47,z+d,.071,1.28,.032,0x584336);
          for(const dy of [-.6,.518,.123])box(-3.261,1.47+dy,z,.076,.044,.86,0x605641);
          box(-2.635,4.354,z,.178,2.43,.934,woodred);
          box(-2.756,4.771,z,.091,1.212,.791,0x3a2f28);
          for(let j=-2;j<=2;j++)box(-2.806,4.82,z+.14*j,.055,1.164,.036,0x7d3526);
        }
        for(const z of [-3.1,-1.55,0,1.55,3.1]){
          rod([-3.968,3.106,z],[-3.968,6.21,z],.119,woodred,9);
          rod([-3.09,1.847,z],[-3.933,2.819,z],.12,0x665549,6);
          box(-3.907,3.226,z,.361,.272,.357,ash);
          box(-3.91,5.997,z,.429,.327,.573,0x623b32);
        }
        for(const s of [-1,1]){
          const z=s*3.153;
          box(-3.298,3.969,z,1.417,.123,.189,woodred);
          box(-3.298,3.377,z,1.417,.143,.167,wood);
          box(.027,5.942,z,8.118,.372,.315,woodred);
          for(let j=-2;j<=2;j++){
            box(j*1.094,4.806,z,.859,1.119,.15,0x343b37);
            for(let k=-2;k<=2;k++)box(j*1.094+k*.201,4.818,z+.104*s,.055,1.132,.086,woodred);
          }
          for(const x of [-4.086,3.12])box(x,4.467,z,.22,2.71,.196,woodred);
        }
        for(const y of [3.318,3.803,3.977])box(-4,y,0,.155,.104,6.33,woodred);
        for(let k=-15;k<=15;k++)box(-4,3.58,k*.203,.07,.513,.06,0x7b3225);
        box(0,6.169,0,8.462,.37,6.832,0x533326);
        gable(4.72,3.916,6.537,1.578,.349);
        for(const s of [-1,1]){
          for(let k=0;k<12;k++){
            const edge=t=>[-4.741,6.443+1.57*(.41*t+.59*t*t)+.349*(1-.6*t),s*3.916*(1-t)];
            const p=edge(k/12),q=edge((k+1)/12);
            face(p,q,add(q,[0,-.438,0]),add(p,[0,-.438,0]),woodred);
            rod(p,q,.072,0x742f22,6,.072,false);
          }
          rod([-4.76,6.34,s*3.01],[-4.76,7.69,0],.067,0x702d22,6);
        }
      });
      // Stone hut on a lower spur. Align the row of diamond vents with
      // the long side seen in the two photographs taken seven years apart.
      function facingEast(x,y,z,draw,theta=-PI/2){
        moveParts(x,y,z,()=>{
          const begin=coordinates.length;
          draw();
          for(let j=begin;j<coordinates.length;j+=3){
            const u=coordinates[j],v=coordinates[j+2];
            coordinates[j]=u*cos(theta)+v*sin(theta);coordinates[j+2]=-u*sin(theta)+v*cos(theta);
          }
        });
      }
      facingEast(-20.13,-7.471,-3,()=>{
        blockwall(0,0,7.324,10.971,5.81,-7.919,0xbfb8a7,24);
        for(let i=-4;i<=4;i++){
          const x=i*.771;
          box(x,2.2,2.936,.655,.643,.103,0x25231f);
          for(const s of [-1,1])rod([x-.312,2.2+s*.307,3.019],[x+.312,2.2-s*.307,3.019],.041,0xb5b3a5,5);
          if(i%3===0)box(x,-1.573,2.944,.412,.81,.107,0x433f38);
        }
        box(0,3.176,0,7.662,.279,6.157,0x623929);
        box(0,.614,0,7.691,.293,6.136,trim);
        gable(3.987,3.424,3.424,.987,.392);
      },-.929);
      // Upper stone terrace and the small open-fronted stone niche.
      moveParts(-8.83,.95,-9.46,()=>{
        blockwall(0,0,8.227,5.151,7.976,-5.079,0x94897b,12);
        box(0,.136,0,8.427,.215,8.092,0xb0a899);
        facingEast(0,0,-.36,()=>{
          blockwall(0,-1.117,2.919,2.864,.432,.159,ash,9);
          for(const s of [-1,1]){
            blockwall(s*1.225,0,.497,2.844,2.329,.162,ash,8);
            box(s*.879,1.468,1.116,.245,2.474,.222,0x82796d);
          }
          box(0,2.773,0,3.167,.513,2.477,base);
          roof(1.913,1.588,3.149,.93,1.046,.208,true);
          box(0,1.427,-.838,1.684,2.29,.251,0x52473d);
          box(0,.46,.161,1.831,.454,.743,stone);
        });
        strings(-3.996,-3.716,.217,7.434,0,4,true);
        strings(3.988,-3.732,.217,5.128,0,3,false);
        for(const z of [-3.813,3.813]){
          for(let k=0;k<=8;k++){
            const x=-4+.992*k;
            if(z>0&&k>4)continue;
            box(x,.787,z,.167,1.242,.176,stone);
            box(x,1.463,z,.216,.13,.243,trim);
          }
          for(const y of [.547,1.097])box(z>0?-2:0,y,z,z>0?4.092:8.06,.116,.143,scarlet);
        }
      });
      box(-2.655,-.721,-6.459,4.198,1.531,2.858,0xa49d89);
      // The stair mesh and game ramp across this plinth share one profile.
    }
    function eastGate(){
      // 05-09: a roofed opening through a long stone wall. The two
      // rectangular plaques are too weathered and small to transcribe.
      const sand=0xbcb4a2,beam=0x5c4235;
      box(1.63,-1.23,-4.58,29.52,2.52,9.79,base);
      box(1.63,.028,-4.42,29.623,.218,9.55,0xb7af9f);
      box(0,.106,-.13,3.376,.209,2.37,0xc0b8a4);
      for(const s of [-1,1]){
        const w=s<0?11.8:15.36,x=s*(1.343+w*.5);
        blockwall(x,-.314,w,5.037,.69,-1.47,sand,13);
        box(x,3.596,-.314,w+.12,.13,.852,0xdbd1bb);
        box(x,3.751,-.314,w+.24,.198,.844,0x948778);
        box(x,3.846,-.314,w+.349,.118,1.016,slate);
        for(let i=0;i<Math.floor(w/.205);i++){
          const px=s*(1.349+.205*i);
          rod([px,3.904,.216],[px,4.049,-.292],.063,clay,6,.067,false);
          rod([px,3.904,-.816],[px,4.049,-.292],.063,clay,6,.067,false);
        }
        box(s*3.727,2.12,.063,2.482,1.682,.212,0xa99e8c);
        box(s*3.727,2.122,.185,2.179,1.381,.045,0xd4c9ac);
        box(s*3.727,2.977,.204,2.723,.093,.37,trim);
        for(let i=-8;i<=8;i++)
          rod([s*3.727+i*.155,3.017,.428],[s*3.727+i*.155,3.134,-.036],.049,clay,7);
        // The narrow opening stays clear at walking height.
        box(s*1.638,2.079,-.286,.542,4.242,1.394,0x9a9280);
        box(s*1.436,2.113,.488,.303,4.128,.237,0xb7ac96);
        box(s*1.437,2.034,.639,.241,3.153,.076,0x163652);
        box(s*1.435,.222,.487,.511,.458,.556,0xa19a8c);
        for(let j=0;j<4;j++)box(s*1.63,3.868+.132*j,.39,.322+.141*j,.15,.41+.242*j,beam);
        box(s*1.267,1.673,-1.131,.176,3.04,1.443,0x513328);
        for(let j=0;j<6;j++)box(s*1.17,.445+j*.447,-1.342,.078,.073,1.069,0x291e17);
      }
      box(0,3.124,-.295,3.091,.469,1.283,beam);
      box(0,3.815,-.23,3.1,1.037,1.492,0x4c352a);
      box(0,4.361,0,4.182,.23,2.766,beam);
      gable(2.517,1.913,4.574,1.031,.578);
      plaque('東峯',3.744,.732,2.275,.769);
      // Inferred courtyard massing. The rear wing is visible above the wall.
      moveParts(1.59,0,-6.736,()=>{
        blockwall(0,0,27.7,4.142,4.033,.115,0xaba494,10);
        box(0,4.427,0,28.154,.342,4.282,beam);
        for(let j=-7;j<=7;j++){
          const x=j*1.766;
          box(x,2.767,2.069,1.276,1.573,.13,0x343632);
          for(let k=-2;k<=2;k++)box(x+k*.255,2.757,2.15,.048,1.582,.068,beam);
          for(const y of [1.961,2.511,3.212,3.544])box(x,y,2.16,1.34,.057,.091,beam);
        }
        roof(14.86,2.999,4.76,1.384,11.967,.516,false);
      });
      for(const x of [-12.954,16.474])box(x,1.817,-4.378,.52,3.606,8.474,sand);
      // Folded stone planting bed with a pine immediately right of the steps.
      for(let j=0;j<11;j++){
        const x=1.651+.293*j,z=4.517+.56*sin(j*.304);
        for(let q=0;q<3;q++)box(x,-2.36+q*.272,z,.29,.26,.436,stone,.83+.27*random());
      }
    }
    ({gate,pavilion,temple:gallery,shrine,hall:shrine,chess,gold,arch,eastGate,southGate})[kind]();

    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(coordinates,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    const map=window.huashanMasonry||null;
    const mesh = new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:.85,map,side:T.DoubleSide,
      bumpMap:map,bumpScale:.018}));
    mesh.name=group.name+'_structure';
    mesh.castShadow=mesh.receiveShadow=true;
    group.add(mesh);
    return group;
  }

  window.makeHuashanLandmark = function (kind,exitRail) {
    if (!['pavilion','gate','temple','shrine','hall','chess','gold','arch','eastGate','southGate'].includes(kind)) throw new TypeError('Unknown Huashan landmark: '+kind);
    if (exitRail) return build(kind,exitRail);
    if (!cache.has(kind)) cache.set(kind,build(kind));
    return cache.get(kind).clone();
  };
})();
