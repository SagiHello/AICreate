// Local, self-contained record of the observations and the matching game
// cameras. Input is our own WebGL output from journal-ui-test --frames.
'use strict';
const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp');
const journal=require('../game/journal.js'),build=require('./trail-fixture.cjs');
const root='previews/survey',name='华山行·逐段实景对照.html';
(async()=>{
 const {road}=await build();
 const file=process.argv[2]||'华山五峰·攀登游戏.html';
 if(!fs.existsSync(file))throw Error('Build the standalone game or specify climb.html');
 const rows=road.log.map(r=>({
  time:r.time,clock:journal.clock(r.time),from:road.nodes[r.from].name,to:road.nodes[r.to].name,
  note:r.note,km:r.km,alt:r.alt,slope:r.slope,level:r.level,grade:r.grade,metres:r.distance,
  surface:journal.surface(r),width:r.width,along:r.distance3
 }));
 const images=[];
 for(const [i,row] of rows.entries()){
  const jpg=path.join(root,'route',String(i).padStart(3,'0')+'.jpg');
  const webp=await sharp(jpg).webp({quality:82,effort:4}).toBuffer();
  images.push(webp.toString('base64'));
  if(i%64===0)console.log('Game camera',row.clock);
 }
 // Optionally include local baseline/revised views, never source footage.
 const manifest=path.join(root,'pairs.json'),pairs=[];
 if(fs.existsSync(manifest)){
  const encode=async file=>(await sharp(path.join(root,file)).resize({width:1000,withoutEnlargement:true})
   .webp({quality:84}).toBuffer()).toString('base64');
  for(const {i,name,was,now} of JSON.parse(fs.readFileSync(manifest,'utf8'))){
   if(!rows[i])throw Error('Missing comparison row '+i);
   pairs.push({i,name,was:await encode(was),now:await encode(now)});
  }
 }
 const data={rows,images,pairs,csv:journal.csv(road),game:path.relative(root,file).replaceAll('\\','/'),
  distance:road.reference.at(road.reference.duration).distance,along:road.reference.length3};
 const html=fs.readFileSync('tools/hike-report.html','utf8').replace('<!--RECORDS-->',()=>JSON.stringify(data).replaceAll('<','\\u003c'));
 if(!html.includes(images.at(-1)))throw Error('Missing report data');
 fs.writeFileSync(path.join(root,name),html);
 fs.writeFileSync(path.join(root,'华山行·30秒实景对照.csv'),data.csv);
 console.log(rows.length,'records and game images ·',name,(Buffer.byteLength(html)/1048576).toFixed(2),'MiB');
})().catch(e=>{console.error(e);process.exitCode=1});
