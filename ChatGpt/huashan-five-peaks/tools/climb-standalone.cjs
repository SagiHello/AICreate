// A self-contained player including terrain, textures, routes and code.
// Keep the generated file outside the source repository.
'use strict';
const fs=require('node:fs');
const read=name=>fs.readFileSync(name,'utf8');
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
let html=read('climb.html');
const notes=['data/CLIMB.md','data/ROUTES.md','data/DEM.md','data/实景依据.md','assets/THREE-LICENSE.txt'];
html=html.replace('<link rel="stylesheet" href="game/climb.css">',()=>'<style>'+read('game/climb.css')+'</style>');
html=html.replace('<a id="credits" href="data/CLIMB.md" target="_blank" rel="noopener">路线与许可</a>',
 ()=>'<details><summary>路线与许可</summary><pre>'+notes.map(name=>escape(read(name))).join('\n\n')+'</pre></details>');
html=html.replace(/<script src="([^"]+)"><\/script>/g,(_,src)=>{
 const code=read(src);
 if(/<\/script/i.test(code))throw Error('Unexpected script closing tag in '+src);
 return '<script>\n'+code+'\n</script>';
});
if(/<script src=|<link rel="stylesheet"|url\(assets\//.test(html)||!html.includes('<summary>路线与许可</summary>'))
 throw Error('Resources or attribution are missing');
const out='华山五峰·攀登游戏.html';
fs.writeFileSync(out,html);
console.log(out,(Buffer.byteLength(html)/1048576).toFixed(2)+' MiB');
