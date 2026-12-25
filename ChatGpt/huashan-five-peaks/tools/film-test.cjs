// Decode and inspect the actual MP4 in an isolated browser.
'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const assert=require('node:assert/strict'),sharp=require('sharp');
const test=process.argv.includes('--test');
const dir=path.join(os.tmpdir(),'huashan-review');
const output=test?path.join(dir,'movie-test.mp4'):'previews/华山五峰·场景短片.mp4';
const shots=require('./shots.cjs');
const fps=24,counts=shots.map(s=>test?11:s[3]);
const cut=test?3:10;
let total=0;
const times=counts.map(n=>{
 const time=(total+n/2)/fps;
 total+=n-cut;return time;
});
total+=cut;
fs.mkdirSync(dir,{recursive:true});
// Inspect the actual ISO BMFF sample tables written by mp4.cjs. A duration
// check alone would miss missing frames and a mismatched sample count.
function verifySamples(){
 const fd=fs.openSync(output,'r');
 const head=Buffer.alloc(256*1024);
 let size;
 try{fs.readSync(fd,head);size=fs.fstatSync(fd).size}finally{fs.closeSync(fd)}
 const u=i=>head.readUInt32BE(i);
 const pos=name=>{const i=head.indexOf(name);assert(i>0,'Missing '+name);return i};
 const times=pos('stts'),sizes=pos('stsz'),offset=pos('stco'),media=pos('mdat');
 assert.equal(u(times+8),1);assert.equal(u(times+12),total);assert.equal(u(times+16),1000);
 assert.equal(u(sizes+8),0);assert.equal(u(sizes+12),total);
 assert.equal(u(offset+8),1);assert.equal(u(offset+12),media+4);
 let bytes=0;
 for(let j=0;j<total;j++){
  const n=u(sizes+16+4*j);
  assert(n>0,'Missing AVC frame '+j);bytes+=n;
 }
 assert.equal(bytes+8,u(media-4));assert.equal(bytes+media+4,size);
 console.log('Verified contiguous H.264 samples:',total,'payload bytes:',bytes);
}
verifySamples();
(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{
  const c=await b.newContext({offline:true,viewport:{width:1280,height:720}});
  const p=await c.newPage();
  await p.goto(pathToFileURL(path.resolve(output)).href,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>document.querySelector('video')?.readyState>=2,null,{timeout:120000});
  const meta=await p.evaluate(()=>{
   const v=document.querySelector('video');
   v.pause();v.controls=false;v.muted=true;
   v.style='display:block;width:100vw;height:100vh;object-fit:contain;position:fixed;top:0;left:0';
   return [v.videoWidth,v.videoHeight,v.duration];
  });
  assert.equal(meta[0],1920);assert.equal(meta[1],1080);
  assert(Math.abs(meta[2]-total/fps)<.002,'Unexpected video duration');
  const movement=[];
  for(const [index,mid] of times.entries()){
   const offset=(counts[index]-cut*2)/fps*.29;
   const views=[];
   for(const t of [mid-offset,mid,mid+offset]){
   await p.evaluate(async t=>{
    const v=document.querySelector('video');
    await new Promise((ok,fail)=>{
     const timeout=setTimeout(()=>fail(Error('Video seek timeout at '+t)),15000);
     v.onseeked=()=>{clearTimeout(timeout);ok()};v.onerror=()=>fail(v.error.message);v.currentTime=t;
    });
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
   },t);
   // Native file:// video has an opaque origin. Inspect the actual decoded
   // viewport and exclude the title band when measuring camera movement.
   const data=await p.screenshot({type:'jpeg',quality:94});
   const rgb=await sharp(data).extract({left:0,top:0,width:1280,height:560})
     .resize(160,70).removeAlpha().raw().toBuffer();
   views.push(rgb);
   if(t!==mid)continue;
   const name=path.join(dir,'film-'+index+'.jpg');
   fs.writeFileSync(name,data);
   const stats=await sharp(data).stats();
   assert(stats.channels[1].stdev>12,'Blank frame '+index);
   }
   const delta=(a,b)=>a.reduce((total,v,i)=>total+Math.abs(v-b[i]),0)/a.length;
   const change=[delta(views[0],views[1]),delta(views[1],views[2])];
   assert(change.every(d=>d>.25),'Static frames near '+mid);
   movement.push(change.map(d=>+d.toFixed(2)));
  }
  if(!test){
   const hash=require('node:crypto').createHash('sha256');
   for await(const block of fs.createReadStream(output))hash.update(block);
   let firstFrame=0;
   const shotsWithTimes=shots.map(([title,caption,light,count,target,from,to],i)=>{
    const shot={title,caption,firstFrame,count,startSeconds:firstFrame/fps,previewSeconds:times[i],light,target,from,to,
     decodeDeltaRGB:movement[i]};
    firstFrame+=count-cut;
    return shot;
   });
   const report={file:output,sha256:hash.digest('hex'),fps,frames:total,overlapFrames:cut,width:meta[0],height:meta[1],seconds:meta[2],shots:shotsWithTimes};
   const capture=JSON.parse(fs.readFileSync('data/capture.json'));
   assert.equal(capture.sha256,report.sha256);
   assert(capture.offline&&capture.mediaRequests===0&&capture.renderedFrames===total+cut*(counts.length-1));
   for(const [path,sha] of Object.entries(capture.inputs))
    assert.equal(require('node:crypto').createHash('sha256').update(fs.readFileSync(path)).digest('hex'),sha,path);
   report.capture='data/capture.json';report.decodedChecks=times.length*3;
   const file='data/tour.json';
   fs.writeFileSync(file+'.part',JSON.stringify(report,null,2)+'\n');
   fs.renameSync(file+'.part',file);
  }
  console.log('All '+counts.length+' shots decoded at',meta,'sample times',times.map(n=>n.toFixed(2)));
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
