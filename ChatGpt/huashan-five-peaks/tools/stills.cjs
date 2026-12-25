// Save clean model renders. Use four rotated subpixel samples for distant
// tree edges and railings. The thumbnails and user downloads are single-pass.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),sharp=require('sharp');
(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{
  const p=await b.newPage({offline:true,viewport:{width:1600,height:900}});
  p.setDefaultTimeout(210000);
  const errors=[];
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  p.on('pageerror',e=>errors.push(String(e.stack)));
  await p.goto(require('node:url').pathToFileURL(path.resolve('index.html')).href);
  await p.waitForFunction(()=>window.world?.ready,null,{timeout:210000});
  if(errors.length)throw Error(errors[0]);
  const position=async(index,light,cam)=>{
   return await p.evaluate(async({index,light,cam})=>{
    document.querySelector('[data-light="'+light+'"]').click();world.select(index,true);
    if(cam?.step!==undefined){
     world.walk.enter(cam.site);world.walk.seek(cam.step);
     if(cam.back)document.querySelector('#turnAround').click();
    }else if(cam?.view!==undefined){
     world.move(HuashanSites.camera(world.places,HuashanSites.views[cam.view]),true);
    }else if(cam?.id){
     const {x,y,z}=world.nodes[cam.id];
     world.move([x,y+cam.lift,z,cam.az,cam.el,cam.r],true);
    }else if(cam)world.move(cam,true);
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const c=world.camera;
    return {eye:c.position.toArray(),quaternion:c.quaternion.toArray(),fov:c.fov,near:c.near};
   },{index,light,cam});
  };
  const render=async(width,height,offset)=>{
   const url=await p.evaluate(({width,height,offset})=>world.renderStill(width,height,offset),{width,height,offset});
   if(!url.startsWith('data:image/jpeg;base64,'))throw Error('Missing canvas capture');
   return Buffer.from(url.split(',')[1],'base64');
  };
  const still=require('./print.cjs').bind(null,render);
  fs.mkdirSync('previews',{recursive:true});
  const out=path.join(require('os').tmpdir(),'huashan-review');
  fs.mkdirSync(out,{recursive:true});
  if(!process.argv[2])for(let i=0;i<6;i++){
   await position(i,i===3?1:0);
   const data=await render(1440,900);
   fs.writeFileSync(out+'/thumb'+i+'.jpg',data);
   await sharp(data).resize(352,216).jpeg({quality:93}).toFile('assets/view'+i+'.jpg');
  }
  const lib=require('../game/sites.js');
  const ids=['overview','north','east','middle','south','west'];
  const baseline=require('../data/comparisons.json');
  const hashes=require('node:crypto'),metaFile='data/renders.json';
  const previous=fs.existsSync(metaFile)?JSON.parse(fs.readFileSync(metaFile)):[],records=new Map(previous.map(r=>[r.name,r]));
  const details=require('../data/photo-links.json').map(({name,view,light,step})=>{
   if(Number.isFinite(step))return [name,0,light,{site:view.slice(5),step}];
   if(typeof view==='string'&&view.startsWith('peak-'))return [name,ids.indexOf(view.slice(5)),light];
   const index=Number.isInteger(view)?Math.max(0,ids.indexOf(lib.views[view].area)):0;
   return [name,index,light,view==='climb'?{step:265}:view==='return'?{step:440,back:true}:{view}];
  });
  const priority=baseline.map(v=>v.name);
  details.sort(([a],[b])=>priority.indexOf(a)-priority.indexOf(b));
  const presets=require('../game/framing.js').map(({name,peak,light,frame})=>[name,peak,light,frame]);
  const jobs=[presets[0],...details.slice(0,5),...presets.slice(1),...details.slice(5)];
  for(const [name,index,light,cam] of jobs){
   if(process.argv[2]&&!process.argv.slice(2).some(k=>name.includes(k)))continue;
   const start=Date.now(),camera=await position(index,light,cam);
   const ref=baseline.find(item=>item.name===name);
   if(ref){
    const sum=key=>Math.hypot(...camera[key].map((x,i)=>x-ref.camera[key][i]));
    if(light!==ref.light||Math.abs(camera.fov-ref.camera.fov)>.0001||sum('eye')>.001||sum('quaternion')>.000001)
     throw Error('The 2.0 print needs a new camera match for '+name);
   }
   const image=await still(3840,2160);
   const meta=await sharp(image).metadata();
   if(meta.width!==3840||meta.height!==2160)throw Error('Invalid size');
   if(errors.length)throw Error(errors.join('\n'));
   const output='previews/'+name+'.jpg';
   fs.writeFileSync(output+'.part',image);fs.renameSync(output+'.part',output);
   records.set(name,{name,light,view:ref?.id??'photo-'+require('../game/framing.js').find(v=>v.name===name).id,
     camera,size:[meta.width,meta.height],file:output,sha256:hashes.createHash('sha256').update(image).digest('hex')});
   fs.writeFileSync(metaFile+'.part',JSON.stringify(jobs.map(([k])=>records.get(k)).filter(Boolean),null,2)+'\n');fs.renameSync(metaFile+'.part',metaFile);
   console.log(name,meta.width,meta.height,image.length,((Date.now()-start)/1000).toFixed(1)+'s');
  }
  if(errors.length)throw Error(errors.join('\n'));
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
