// Render a short, silent 1080p tour from the live scene. No external footage.
'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const mp4=require('./mp4.cjs'),assert=require('node:assert/strict');
const test=process.argv.includes('--test'),proof=process.argv.includes('--proof');
const proofDir=path.join(os.tmpdir(),'huashan-review','shots');
if(proof)fs.mkdirSync(proofDir,{recursive:true});
const output=test?path.join(os.tmpdir(),'huashan-review','movie-test.mp4'):'previews/华山五峰·场景短片.mp4';
const fps=24,width=proof?960:1920,height=proof?540:1080;
const shots=require('./shots.cjs');
const crypto=require('node:crypto'),v8=require('node:v8');
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
const sources=['index.html','style.css',...Array.from(fs.readFileSync('index.html','utf8').matchAll(/<script src="([^"]+)"/g),m=>m[1]),
 'tools/film.cjs','tools/shots.cjs','tools/mp4.cjs'];
const inputHashes=()=>Object.fromEntries(sources.map(f=>[f,digest(fs.readFileSync(f))]));
const inputs=inputHashes(),identity=digest(JSON.stringify(inputs));
const cache=path.join(os.tmpdir(),'huashan-review',identity);
fs.mkdirSync(cache,{recursive:true});
// Supersample spatially before compressing fine needles, chains and eaves.
const raster=proof?{width,height}:{width:2400,height:1350};
const overlap=test?3:10;
if(test)for(const s of shots)s[3]=11;
const frames=shots.reduce((n,s)=>n+s[3],0)-overlap*(shots.length-1);
const samples=[];let config;
(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{
  const c=await b.newContext({offline:true,viewport:raster});
  const p=await c.newPage();
  const errors=[];
  const localFiles=new Set();
  p.on('request',r=>{
   const u=new URL(r.url());
   if(u.protocol==='data:'&&/^data:image\//.test(r.url()))return;
   if(u.protocol!=='file:'||r.resourceType()==='media'||/\.(?:mov|mp4|m4v|webm|m3u8)$/i.test(u.pathname)){
    errors.push('Unexpected source '+r.url().slice(0,100));return;
   }
   localFiles.add(path.relative(process.cwd(),require('node:url').fileURLToPath(u)));
  });
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  p.on('pageerror',e=>errors.push(String(e.stack)));
  const started=Date.now();
  const whole=!test&&!proof;
  let resume=0,flushed=0;
  const checkpoint=k=>path.join(cache,k+'.avcdata');
  while(whole&&resume<shots.length&&fs.existsSync(checkpoint(resume))){
   const saved=v8.deserialize(fs.readFileSync(checkpoint(resume)));
   assert.equal(saved.k,resume);
   if(config)assert(config.equals(saved.config));else config=saved.config;
   samples.push(...saved.samples);
   resume++;
  }
  flushed=samples.length;
  if(resume)console.log('Resuming at take',resume+1,'with',flushed,'verified-source frames');
  await p.exposeFunction('checkpoint',({k,frame})=>{
   assert.equal(samples.length,frame);assert.deepEqual(errors,[]);
   if(!whole)return;
   const dest=checkpoint(k);
   fs.writeFileSync(dest+'.part',v8.serialize({k,config,samples:samples.slice(flushed)}));
   fs.renameSync(dest+'.part',dest);flushed=frame;
  });
  await p.exposeFunction('report',message=>console.log(message,((Date.now()-started)*.001).toFixed(1)+'s'));
  if(proof)await p.exposeFunction('imageProof',({k,id,url})=>{
   const data=Buffer.from(url.split(',')[1],'base64');
   assert(data.length>10000&&data[0]===255&&data[1]===216);
   fs.writeFileSync(path.join(proofDir,k+'-'+id+'.jpg'),data);
  });
  await p.exposeFunction('packet',({t,key,data,header})=>{
   if(header){
    const avc=Buffer.from(header,'base64');
    if(config)assert(config.equals(avc));else config=avc;
   }
   samples.push({t,key,bytes:Buffer.from(data,'base64')});
  });
  p.setDefaultNavigationTimeout(210000);
  await p.goto(pathToFileURL(path.resolve('index.html')).href);
  await p.waitForFunction(()=>window.world?.ready,null,{timeout:210000});
  const total=await p.evaluate(async({shots,width,height,fps,overlap,frames,test,proof,raster,resume,initial})=>{
   if(document.querySelector('video,audio'))throw Error('Unexpected media element');
   const encOptions={codec:'avc1.640028',width,height,bitrate:18000000,framerate:fps,latencyMode:'realtime',
    avc:{format:'avc'},hardwareAcceleration:'prefer-software'};
   if(!proof&&(!window.VideoEncoder||!(await VideoEncoder.isConfigSupported(encOptions)).supported))throw Error('AVC encoding not available');
   const b64=bytes=>{
    const strings=[];
    for(let i=0;i<bytes.length;i+=8192)strings.push(String.fromCharCode(...bytes.subarray(i,i+8192)));
    return btoa(strings.join(''));
   };
   const queue=[];
   let failure;
   const writer=proof?null:new VideoEncoder({output:(frame,meta)=>{
    const data=new Uint8Array(frame.byteLength);frame.copyTo(data);
    const description=meta?.decoderConfig?.description;
    const message={t:frame.timestamp,key:frame.type==='key',data:b64(data),
     header:description?b64(new Uint8Array(description)):null};
    queue.push(window.packet(message));
   },error:e=>{failure=String(e)}});
   writer?.configure(encOptions);
   const main=document.querySelector('#mountain');
   const film=document.createElement('canvas');film.width=width;film.height=height;
   const g=film.getContext('2d',{alpha:false});
   g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
   const held=[];
   const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve));
   const ramp=x=>{x=Math.max(0,Math.min(x,1));return x*x*(3-2*x)};
   function label(text,note,alpha){
    if(alpha<=0||test)return;
    g.save();
    g.globalAlpha=alpha;
    const shade=g.createRadialGradient(216,990,30,216,990,580);
    shade.addColorStop(0,'rgba(3,14,24,.44)');shade.addColorStop(1,'rgba(3,14,24,0)');
    g.fillStyle=shade;g.fillRect(0,360,872,720);
    g.shadowColor='rgba(0,0,0,.68)';g.shadowBlur=9;
    g.fillStyle='#ffdc9c';g.fillRect(102,880,52,3);
    g.font='bold 49px "Songti SC","STSong",serif';g.letterSpacing='4px';
    g.fillStyle='#fffaf1';g.fillText(text,100,951);
    g.font='24px Georgia,"PingFang SC",serif';g.letterSpacing='2px';
    g.fillStyle='#ffe2ad';g.fillText(note,103,996);
    g.restore();
   }
   let frame=initial;
   world.filmQuality=true;
   for(const [k,[name,note,lighting,count,id,start,end]] of shots.entries()){
    if(k<resume-1||resume===shots.length)continue;
    if(failure)throw Error(failure);
    document.querySelector('[data-light="'+lighting+'"]').click();
    const walk=id==='walk'||id.startsWith('walk-');
    world.take={vista:!walk&&[start,end].every(c=>c[5]>=25&&c[5]<60&&c[4]<=-5),
     radius:walk?1:Math.max(start[5],end[5])};
    world.select(Math.max(0,world.ids.indexOf(id)),true);
    if(walk)world.walk.enter(id==='walk'?undefined:id.slice(5));
    const target=world.places[id]||world.nodes[id]||{x:0,y:0,z:0};
    const selected=[0,Math.floor(count/2),count-1];
    const startFrame=k<resume?frame-(count-overlap):frame;
    for(let i=k<resume?count-overlap:0;i<count;i++){
     if(proof&&!selected.includes(i))continue;
     world.mat.uniforms.cloudTime.value=(startFrame+i)/fps;
     const x=i/(count-1),t=x*.74+.26*ramp(x);
     const cam=start.map((n,j)=>n+t*(end[j]-n));
     if(walk)world.walk.seek(cam[0]);
     else{
      cam[0]+=target.x;cam[1]+=target.y;cam[2]+=target.z;
      world.move(cam,true);
     }
     await tick();
     if(!world.optics.active)throw Error('Missing photographic pass: '+name);
     if(main.width!==raster.width||main.height!==raster.height)throw Error('Incorrect capture dimensions');
     if(proof){
      await window.imageProof({k,id:selected.indexOf(i),url:main.toDataURL('image/jpeg',.955)});
      frame++;continue;
     }
     if(k<shots.length-1&&i>=count-overlap){
      held.push(await createImageBitmap(main));continue;
     }
     g.globalAlpha=1;
     if(held.length){
      const f=held.shift();g.drawImage(f,0,0,width,height);f.close();g.globalAlpha=ramp((i+1)/(overlap+1));
     }
     g.drawImage(main,0,0,width,height);g.globalAlpha=1;
     label(name,note,ramp((i-7)/11)*ramp((count-i-8)/11));
     if(!test&&(frame<16||frame>=frames-21)){
      g.fillStyle='black';g.globalAlpha=1-ramp(Math.min(frame/16,(frames-1-frame)/21));
      g.fillRect(0,0,width,height);g.globalAlpha=1;
     }
     const v=new VideoFrame(film,{timestamp:Math.round(frame*1e6/fps),duration:Math.round(1e6/fps)});
     writer.encode(v,{keyFrame:frame%48===0||i===0||i===overlap});v.close();frame++;
     if(frame%24===0)await window.report(name+' '+frame+' / '+frames);
     if(writer.encodeQueueSize>8)await writer.flush();
     if(queue.length>=18)await Promise.all(queue.splice(0));
     if(failure)throw Error(failure);
    }
    if(writer&&k>=resume){
     await writer.flush();await Promise.all(queue.splice(0));await window.checkpoint({k,frame});
    }
    await window.report(name+' '+frame+' / '+(proof?shots.length*3:frames));
   }
   if(writer){await writer.flush();writer.close();await Promise.all(queue)}
   return frame;
  },{shots,width,height,fps,overlap,frames,test,proof,raster,resume,initial:flushed});
  assert.deepEqual(errors,[]);
  if(proof){assert.equal(total,shots.length*3);console.log('Verified',total,'frames at',proofDir);return}
  assert.equal(total,frames);assert.equal(samples.length,frames);
  assert.deepEqual(inputHashes(),inputs,'Scene sources changed during capture');
  const buffer=mp4(samples,config,width,height,fps);
  fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output+'.part',buffer);fs.renameSync(output+'.part',output);
  if(whole){
   const record={source:'index.html #mountain WebGL',offline:true,mediaRequests:0,
    localFiles:[...localFiles].sort(),raster,renderedFrames:frames+overlap*(shots.length-1),
    inputs,sha256:digest(buffer)};
   fs.writeFileSync('data/capture.json',JSON.stringify(record,null,2)+'\n');
  }
  console.log(output,(frames/fps).toFixed(2)+' s',buffer.length+' bytes');
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
