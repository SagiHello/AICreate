// Build a packed, seamless fracture and gradient atlas for the WebGL renderer.
'use strict';
const cp=require('node:child_process'),fs=require('node:fs'),path=require('node:path'),sharp=require('sharp');
(async()=>{
 const dir=fs.mkdtempSync(path.join(require('os').tmpdir(),'hs-granite-'));
 const bin=path.join(dir,'granite'),out=path.join(dir,'wall.rgb');
 try{
  cp.execFileSync('c++',['-std=c++17','-O3','tools/granite.cpp','-o',bin]);
  cp.execFileSync(bin,[out]);
  const raw=fs.readFileSync(out);
  if(raw.length!==2048*2048*3)throw Error('Incomplete granite bake');
  const img=sharp(raw,{raw:{width:2048,height:2048,channels:3}});
  await img.jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile('assets/runoff.jpg');
  console.log('2048 × 2048 granite fractures, runoff and signed relief');
  cp.execFileSync('c++',['-std=c++17','-O3','tools/canopy.cpp','-o',bin]);
  cp.execFileSync(bin,[out]);
  const forest=fs.readFileSync(out);
  if(forest.length!==1536*1536*3)throw Error('Incomplete canopy');
  await sharp(forest,{raw:{width:1536,height:1536,channels:3}})
    .jpeg({quality:92,chromaSubsampling:'4:4:4'}).toFile('assets/canopy.jpg');
  console.log('1536 × 1536 multilayer canopy');
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
