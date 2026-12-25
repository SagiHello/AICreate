// Soil and low vegetation around the roots of a single tree. Use the same
// metric support in the real-time scene and the exported colour atlas.
const HuashanRoots=(()=>{
 const lower=(v,q)=>{
  let a=0,b=v.length-1;
  while(b-a>1){const c=(a+b)>>1;if(v[c]>q)b=c;else a=c}
  return a;
 };
 function paint(X,Z,Y,patch){
  const W=X.length,H=Z.length;
  if(Y.length!==W*H||patch.length!==2*W*H)throw Error('Unregistered root field');
  return function meetRock(x,y,z,width,brush=false,u=lower(X,x),v=lower(Z,z)){
   const reach=Math.min(5.41,Math.max(2.88,width*.494+.81)),sq=reach*reach;
   const factor=brush?1:.47;
   // A stem on an upper ledge must not darken the step far below it.
   for(let j=Math.max(0,v-1);j<=Math.min(H-1,v+2);j++){
    const dz=Z[j]-z,zz=dz*dz;
    if(zz>sq)continue;
    for(let i=Math.max(0,u-1);i<=Math.min(W-1,u+2);i++){
     const k=j*W+i,dx=X[i]-x,dy=Y[k]*.1-y;
     const dist=dx*dx+zz+.362*dy*dy;
     if(dist>=sq)continue;
     const a=1-dist/sq,amt=a*a*(3-2*a);
     const shade=Math.round(255*amt),moss=Math.round(255*factor*a);
     if(patch[2*k]<shade)patch[2*k]=shade;
     if(patch[2*k+1]<moss)patch[2*k+1]=moss;
    }
   }
  };
 }
 return {paint};
})();
if(typeof module!=='undefined')module.exports=HuashanRoots;
