// glTF tangent-space normal and ambient-occlusion/roughness/metallic
// charts. The same joint profile supplies the recess, the wet face and
// the broken lip. Samples on the edge repeat in every mip level.
'use strict';
const sharp=require('sharp');
async function bake(){
 const side=2048;
 const load=name=>sharp('assets/'+name+'.jpg').resize(side,side).removeAlpha().raw().toBuffer();
 const [rock,seam,stone]=await Promise.all([load('cliff-nor_gl'),load('runoff'),load('rock_04')]);
 const out=Buffer.alloc(3*side*side),arm=Buffer.alloc(out.length);
 const sat=x=>Math.round(Math.max(0,Math.min(255,x)));
 for(let v=0;v<side;v++)for(let u=0;u<side;u++){
  const p=3*(u+v*side);
  // Mix the mineral detail at a second, rotated frequency. Reversed
  // vertical signs convert the source's +up convention to the glTF UVs.
  const i=3*(((2*u+3*v)&2047)+side*((2*v-3*u)&2047));
  const pit=Math.max(0,(164-seam[p])/172),edge=Math.max(0,(seam[p]-179)/83);
  const grain=(stone[p+1]-119)/255;
  const x=(rock[p]-.5*255)*.0062+(seam[p+1]-127.5)*.0055
        +(2*rock[i]-3*rock[i+1]+127.5)*.00092;
  const y=(127.5-rock[p+1])*.0062+(127.5-seam[p+2])*.0055
        +(3*rock[i]+2*rock[i+1]-637.5)*.00092;
  const s=127.5/Math.sqrt(1+x*x+y*y);
  out[p]=sat(127.5+x*s);out[p+1]=sat(127.5+y*s);out[p+2]=sat(127.5+s);
  arm[p]=sat(254-pit*144+18*grain);
  arm[p+1]=sat(231+21*edge-52*pit+36*grain);
  arm[p+2]=0;
 }
 const output=(data,name)=>sharp(data,{raw:{width:side,height:side,channels:3}}).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile('assets/'+name+'.jpg');
 await Promise.all([output(out,'cliff-detail'),output(arm,'cliff-arm')]);
 console.log('2048 × 2048 glTF wall normals and packed ARM');
}
bake().catch(e=>{console.error(e);process.exitCode=1});
