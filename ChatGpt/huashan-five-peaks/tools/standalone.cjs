// Combine scripts and textures into a file that works offline from any folder.
const fs=require('node:fs');
const read=f=>fs.readFileSync(f,'utf8');
const thumb=id=>'data:image/jpeg;base64,'+fs.readFileSync('assets/view'+id+'.jpg','base64');
const escape=t=>t.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const localNotes=(f,title)=>'<details><summary>'+title+'</summary><pre>'+escape(read(f))+'</pre></details>';
let html=read('index.html');
const images=Array.from({length:6},(_,i)=>thumb(i));
const styles=read('style.css').replaceAll('assets/view0.jpg',images[0]);
html=html.replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+styles+'</style>');
html=html.replace(/<a href="data\/DEM\.md".*?<\/small>/,()=>'</small>'+
 localNotes('data/DEM.md','地形数据与许可')+
 localNotes('data/ROUTES.md','步道数据与许可')+
 localNotes('data/实景依据.md','实景与材质依据')+
 localNotes('assets/THREE-LICENSE.txt','Three.js 许可'));
html=html.replace(/<script src="([^"]+)"><\/script>/g,(_,src)=>{
 let code=read(src);
 if(src==='ui.js')code='const previewImages='+JSON.stringify(images)+';\n'+code.replace("'url(assets/view'+i+'.jpg)'","'url('+previewImages[i]+')'");
 if(/<\/script/i.test(code))throw Error('Inline script contains a closing tag: '+src);
 return '<script>\n'+code+'\n</script>';
});
if(/<script src=|<link rel="stylesheet"|url\(assets\//.test(html))throw Error('Unresolved resource');
const name='华山五峰·离线漫游.html';
fs.writeFileSync(name,html);
console.log(name,(Buffer.byteLength(html)/1048576).toFixed(2)+' MiB');
