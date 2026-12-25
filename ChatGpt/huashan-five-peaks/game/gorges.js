// Interpret the three steep passes as split monoliths and a pair of wedged
// rocks. The inner profile stays outside the actual tread envelope.
(function(root){
 'use strict';
 root.HuaGorges=function(T,scene,road,stone,detail){
  const {sin,cos,min,max,PI}=Math,objects=[];
  const rock=new T.MeshStandardMaterial({map:stone,bumpMap:detail,bumpScale:.22,
   vertexColors:true,roughness:.96,side:T.DoubleSide});
  function add(geom,name){
   geom.computeVertexNormals();geom.computeBoundingSphere();
   const mesh=new T.Mesh(geom,rock);mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;
   scene.add(mesh);objects.push(mesh);return mesh;
  }
  function cleft(id,start,end,h,name){
   const edge=road.edges.find(e=>e.id===id);
   for(const side of [-1,1]){
    const xyz=[],indices=[],uv=[],rgb=[];
    const sections=34,n=Math.ceil((end-start)*5);
    for(let i=0;i<=n;i++){
     const f=i/n,s=start+(end-start)*f,p=edge.at(s);
     const blend=min(1,sin(PI*f)*3.6);
     const relief=h*(.92+.12*sin(s*.44+side*2.6)+.23*sin(.13*s)+.05*cos(s*1.13+side));
     const top=relief*blend;
     const shift=1-blend;
     for(let j=0;j<=sections;j++){
      const t=j/sections,back=max(0,t-.74)/.26;
      const cut=j===0?-2.4:min(t/.74,1)*top-.04;
      const u=s+sin(cut*.77)*.18+.14*cut*side;
      const crack=min(1,Math.abs(sin(1.41*u+.07*sin(2*cut)))*6);
      const k=.24*sin(.8*u+side)+.09*sin(2.5*u-.3*cut)+.045*cos(4*s+cut*2.62)+.15*sin(.53*cut+side);
      const rounding=max(0,(t-.59)*5);
      const r=side*(p.w+.18+max(0,.54+k-.29*blend+.16*(1-crack))+
       rounding*rounding*.51+1.27*shift+back*.86);
      const y=p.y+cut-back*back*(top+4)+(.14*cos(1.7*s)+.19*sin(3.4*t+s*.63))*blend;
      xyz.push(p.x+p.rx*r,y,p.z+p.rz*r);
      const grain=(.58+.27*crack+.07*sin(u*4.4))*(.39+.26*min(1,t*2)+.09*side+.14*cos(s*.91+2));
      const moss=max(0,sin(.77*s+side)*.87-k)*max(0,.75-t*3);
      rgb.push(grain*(1-moss*.55),grain*(.958-moss*.15),grain*(.896-moss*.67));
      uv.push((s+.14*k)*.26,(y+.15*k)*.21);
      if(i&&j){
       const q=i*(sections+1)+j,b=q-sections-1;
       indices.push(q-1,b-1,b,q-1,b,q);
      }
     }
    }
    const g=new T.BufferGeometry();
    for(const [key,buf,n] of [['position',xyz,3],['uv',uv,2],['color',rgb,3]])g.setAttribute(key,new T.Float32BufferAttribute(buf,n));
    g.setIndex(indices);add(g,name);
   }
  }
  cleft('huixin-qianchi',3,50,9.5,'千尺幢 · 石隙');
  cleft('qianchi-baichi',3.5,40,8.2,'百尺峡 · 双壁');
  cleft('baichi-laojun',274,328,5.1,'老君犁沟 · 峡壁');
  const pass=road.edges.find(e=>e.id==='qianchi-baichi');
  for(const [s,width,h,depth,tilt] of [[24.2,2.33,1.37,1.51,.31],[27.1,2.05,.96,1.25,-.27]]){
   const p=pass.at(s),g=new T.DodecahedronGeometry(1,3),v=g.attributes.position,c=[];
   // Shape and angle the boulders in the frame of the stairs. The underside
   // follows the grade of the pass and stays well above the camera.
   for(let i=0;i<v.count;i++){
    const x=v.getX(i),y=v.getY(i),z=v.getZ(i);
    const grain=.56+.09*sin(7*x-2*y)+.08*cos(z*7);
    const wobble=.97+.105*sin(4*z+2*y)*cos(x*5.9)+.093*cos(6*y+z*9)+.025*sin(14*x+5*y);
    const a=x*width*wobble,b=z*depth*wobble;
    v.setXYZ(i,p.x+p.rx*a+p.rz*b,pass.at(s+b).y+4.74+h*y*wobble+tilt*x,p.z+p.rz*a-p.rx*b);
    c.push(grain,grain*.931,grain*.832);
   }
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
