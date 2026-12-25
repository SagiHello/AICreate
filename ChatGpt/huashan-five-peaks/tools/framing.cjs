// Inspect real-time lighting on the six detailed areas using local assets.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const out=path.join(require('node:os').tmpdir(),'huashan-review');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{
  const p=await b.newPage({viewport:{width:1152,height:720}});
  p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,500))});
  p.on('pageerror',e=>console.error(e.stack));
  await p.goto(require('node:url').pathToFileURL(path.resolve('index.html')).href);
  await p.waitForFunction(()=>window.world?.ready,null,{timeout:35000});
  const areas={north:[145,14,24,1.55],west:[-59,14,39,2.4],middle:[53,14,24,1.55],
   east:[80,14,20,1.55],south:[41,14,20,1.55],jinsuo:[158,11,24.2,.89]};
  for(const light of [0,1,2]){
   await p.evaluate(i=>document.querySelector('[data-light="'+i+'"]').click(),light);
   for(const [id,cam] of Object.entries(areas)){
    const snap=await p.evaluate(async({id,cam})=>{
     const {x,y,z}=world.nodes[id],[a,e,r,h]=cam;
     world.move([x,y+h,z,a,e,r],true);
     await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
     return world.capture();
    },{id,cam});
    fs.writeFileSync(path.join(out,'near-'+id+'-'+light+'.jpg'),Buffer.from(snap.split(',')[1],'base64'));
   }
   console.log('Checked light',light);
  }
  console.log(out);
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
