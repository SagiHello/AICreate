// Recover build inputs already present in the browser model, without evaluating
// the script or fetching any source data. Never replace a local edit.
'use strict';
const fs=require('node:fs'),zlib=require('node:zlib'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const prefix='window.mountainData=';
const s=fs.readFileSync(path.join(root,'assets/mountain.js'),'utf8').trim();
if(!s.startsWith(prefix)||!s.endsWith(';'))throw Error('Missing scene data');
const pack=JSON.parse(s.slice(prefix.length,-1));
const items=[];
for(const id of ['contact','cliff-diff','cliff-nor_gl','stone','rock_surface','rock_04','runoff','canopy','sky','daylight','trees','sprig','bough']){
 const match=/^data:image\/(webp|jpeg);base64,([a-zA-Z0-9+/=]+)$/.exec(pack.images[id]);
 if(!match)throw Error('Invalid map '+id);
 items.push(['assets/'+id+(match[1]==='webp'?'.webp':'.jpg'),Buffer.from(match[2],'base64')]);
}
for(const key of ['field','weather']){
 const bytes=zlib.inflateSync(Buffer.from(pack[key],'base64'),{maxOutputLength:24*1024*1024});
 items.push(['data/'+key+'.bin',bytes]);
}
for(const [file,bytes] of items){
 const p=path.join(root,file);
 if(fs.lstatSync(p,{throwIfNoEntry:false})){
  if(!fs.lstatSync(p).isFile()||!fs.readFileSync(p).equals(bytes))throw Error('Local file differs: '+file);
 }else fs.writeFileSync(p,bytes,{flag:'wx'});
}
console.log(items.length,'build inputs restored or checked against assets/mountain.js');
