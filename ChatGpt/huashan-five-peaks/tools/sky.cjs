// Convert a Radiance RGBE panorama into a compact display-referred WebGL texture.
const fs=require('fs'), sharp=require('sharp');
const bytes=fs.readFileSync(process.argv[2]);
const header=bytes.subarray(0,512).toString('ascii').match(/-Y (\d+) \+X (\d+)\n/);
let cursor=header.index+header[0].length;
const width=+header[2],height=+header[1], pixels=Buffer.alloc(width*height*3);
let max=0, sun, lums=[];
for(let y=0;y<height;y++){
 if(bytes[cursor]!==2)throw Error('Expecting scanline RLE');
 cursor+=4;
 const row=Buffer.alloc(width*4);
 for(let i=0;i<row.length;){
  const n=bytes[cursor++];
  if(n>128){row.fill(bytes[cursor++],i,i+n-128);i+=n-128}
  else {bytes.copy(row,i,cursor,cursor+n);cursor+=n;i+=n}
 }
 for(let x=0;x<width;x++){
  const scale=2**(row[width*3+x]-136);
  let green=scale*row[x+width];
  if(green>max){max=green;sun=[x/width,1-y/height]}
  if(x%30===0&&y<height/2)lums.push(green);
  for(let c=0;c<3;c++){
   const h=row[c*width+x]*scale*+(process.argv[3]||1);
   pixels[(y*width+x)*3+c]=Math.min(255,255*Math.pow(h/(.85+h),.48));
  }
 }
}
console.log({sun,max,median:lums.sort((a,b)=>a-b)[lums.length>>1]});
sharp(pixels,{raw:{width,height,channels:3}}).jpeg({quality:95}).toFile(process.argv[4]||'assets/sky.jpg');
