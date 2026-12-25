'use strict';
const {strict:assert}=require('node:assert'),fs=require('node:fs'),zlib=require('node:zlib');
const path=require('../game/track.json');
const {create}=require('../game/course.js');
const route=create(path),trip=route.trip();
const approx=(a,b,tol=1e-6)=>assert(Math.abs(a-b)<tol,'Expected '+a+' ~= '+b);
assert.equal(route.legs.length,14);
assert.equal(route.gates.length,15);
assert.equal(path.nodes.length,14);
assert.equal(route.gates[0].id,'yuquan');
assert.equal(route.gates[route.gates.length-1].id,'jinsuo');
assert.equal(route.gates.filter(s=>s.id==='jinsuo').length,2);
assert.deepEqual(trip.current.position,path.nodes[0].position);
for(const g of route.gates){
 const vertex=path.nodes.find(n=>n.id===g.id);
 const p=route.sample(g.metres);
 for(let i=0;i<3;i++)approx(p.position[i],vertex.position[i]);
 if(vertex.elevation)approx(vertex.elevation,p.position[1],.11);
}
let approxDistance=0;
for(let d=0;d<route.length;d+=.75){
 const p=route.sample(d);
 approx(route.toHorizontal(p.modelMetres),d);
 approx(Math.hypot(...p.forward),1);
 assert(p.bearing>=0&&p.bearing<360&&Number.isFinite(p.grade));
 if(p.sketched)approxDistance+=.75;
 if(Math.round(d)%113===0){
  trip.seek(d);const copy=route.trip(JSON.parse(JSON.stringify(trip.save())));
  approx(copy.current.metres,d);
 }
}
approx(approxDistance,76,1.5);
trip.seek(0);
const checkpoints=[];
while(!trip.current.finished)checkpoints.push(...trip.move(73).passed.map(g=>g.id));
assert.deepEqual(checkpoints,route.gates.slice(1).map(g=>g.id));
assert.equal(route.trip(trip.save()).current.finished,true);
assert.equal(trip.move(-1e7).passed.length,14);
assert.equal(trip.current.metres,0);
assert.throws(()=>route.trip({version:1,segmentId:'bad'}));
assert.throws(()=>route.sample(NaN));
assert.throws(()=>create({trails:path.trails.slice().reverse()}));
const glb=fs.readFileSync('华山五峰.glb'),j=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)));
assert.equal(glb.toString('ascii',0,4),'glTF');
assert.equal(glb.readUInt32LE(8),glb.length);
assert.equal(j.asset.version,'2.0');
assert(j.images.every(t=>t.bufferView!==undefined&&!t.uri));
assert(j.buffers.length===1&&!j.buffers[0].uri);
const embedded=j.nodes.find(n=>n.extras?.trails).extras.trails;
path.trails.forEach((s,i)=>assert.deepEqual(s.positions,embedded[i].positions));
const field=fs.readFileSync('data/field.bin');
assert.equal(field.length,(1537+1793)*4+1537*1793*7);
const weather=fs.readFileSync('data/weather.bin');
assert.equal(weather.length,1537*1793*4);
global.window={};require('../assets/mountain.js');
const {images,field:encoded,routes}=window.mountainData;
assert.deepEqual(routes,require('../data/routes.json'));
assert(weather.equals(zlib.inflateSync(Buffer.from(window.mountainData.weather,'base64'))));
assert(field.equals(zlib.inflateSync(Buffer.from(encoded,'base64'))));
for(const [id,url] of Object.entries(images)){
 const filename='assets/'+id+(url.startsWith('data:image/webp')?'.webp':'.jpg');
 assert(fs.readFileSync(filename).equals(Buffer.from(url.split(',')[1],'base64')));
}
console.log('Passed: 5 peak elevations, 14 legs, checkpoint order, model distances, reverse/restore, sketched edges, GLB synchronization and packaged assets.');

