// Builds a static, file://-compatible scene package. No CDN or local server required.
const fs=require('fs'), zlib=require('zlib'), cp=require('child_process');
const routes=require('../data/routes.json'),m=require('../data/dem.json');
const x=lon=>(lon-110.08)*91860,z=lat=>(34.4815-lat)*110940;
const radii={north:[126,167],middle:[110,124],east:[139,127],south:[174,117],west:[132,139]};
if(!process.argv.includes('--pack')){
 const bin=require('path').join(require('os').tmpdir(),'huashan-terrain');
 cp.execFileSync('c++',['-O3','-std=c++17','tools/terrain.cpp','-o',bin]);
 const f=require('../data/detail.json');let anchors=[[m.width,m.height,x(m.west),z(m.north),(x(m.east)-x(m.west))/(m.width-1),(z(m.south)-z(m.north))/(m.height-1)],[f.width,f.height,x(f.west),z(f.north)],...routes.peaks.map(p=>[x(p.lon),z(p.lat),p.elevation,...radii[p.id]])];
 const {ramp}=require('../game/ridge.js').profile(routes);
 const kept=[];
 for(const {coordinates} of routes.trails){
  let last;
  for(const [lon,lat] of coordinates){
   const a=x(lon),b=z(lat);
   if(last){
    const dx=last[0]-a,dz=last[1]-b,steps=Math.ceil(Math.hypot(dx,dz)/1.8);
    for(let i=1;i<steps;i++)kept.push([a+dx*i/steps,b+dz*i/steps]);
   }
   kept.push(last=[a,b]);
  }
 }
 anchors.splice(2,0,[ramp.length],...ramp,[kept.length],...kept);
 cp.execFileSync(bin,[],{input:anchors.map(row=>row.join(' ')).join('\n'),stdio:['pipe','inherit','inherit']});
}
const images={};
if(fs.existsSync('assets/contact.jpg'))images.contact='data:image/jpeg;base64,'+fs.readFileSync('assets/contact.jpg').toString('base64');
for(const name of ['cliff-diff','cliff-nor_gl','stone','rock_surface','rock_04','runoff','canopy','sky','daylight'])images[name]='data:image/jpeg;base64,'+fs.readFileSync('assets/'+name+'.jpg','base64');
for(const name of ['trees','sprig','bough'])images[name]='data:image/webp;base64,'+fs.readFileSync('assets/'+name+'.webp','base64');
const data=fs.readFileSync('data/field.bin');
const weather=zlib.deflateSync(fs.readFileSync('data/weather.bin'),{level:8}).toString('base64');
const field=zlib.deflateSync(data,{level:7}).toString('base64');
fs.writeFileSync('assets/mountain.js','window.mountainData='+JSON.stringify({images,routes,field,weather})+';\n');
