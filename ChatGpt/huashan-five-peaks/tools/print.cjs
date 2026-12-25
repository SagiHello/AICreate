// Identical four-sample reconstruction for both editions of the model.
'use strict';
const sharp=require('sharp');
module.exports=async function still(render,width=3840,height=2160){
   const sum=new Uint32Array(width*height*3);
   for(const offset of [[-.375,.125],[-.125,-.375],[.125,.375],[.375,-.125]]){
    const sample=await sharp(await render(width,height,offset)).raw().toBuffer();
    if(sample.length!==sum.length)throw Error('Incomplete supersample');
    for(let i=0;i<sum.length;i++)sum[i]+=sample[i]*sample[i];
   }
   const out=Buffer.alloc(sum.length);
   for(let i=0;i<out.length;i++)out[i]=Math.round(Math.sqrt(sum[i]*.25));
   return sharp(out,{raw:{width,height,channels:3}})
    .sharpen({sigma:.77,m1:.24,m2:.44,x1:2.5,y2:6,y3:8})
    .jpeg({quality:95,chromaSubsampling:'4:4:4'}).toBuffer();
  };
