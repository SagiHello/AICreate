// Minimal ISO BMFF writer for a single fixed-rate AVC stream from WebCodecs.
// One video track, no composition reordering and one contiguous media chunk.
'use strict';
const assert=require('node:assert/strict');
const u16=(...list)=>{const a=Buffer.alloc(list.length*2);list.forEach((v,i)=>a.writeUInt16BE(v,i*2));return a};
const u32=(...list)=>{const a=Buffer.alloc(list.length*4);list.forEach((v,i)=>a.writeUInt32BE(v,i*4));return a};
const join=(...items)=>Buffer.concat(items.map(b=>typeof b==='string'?Buffer.from(b):b));
const box=(type,...items)=>{const data=join(...items);return join(u32(data.length+8),type,data)};
const full=(type,flags,...items)=>box(type,u32(flags),...items);
const matrix=u32(65536,0,0,0,65536,0,0,0,1073741824);
module.exports=function mp4(samples,config,width,height,fps){
 assert(config&&config.length>6&&config[0]===1);
 const keys=[],n=samples.length,ts=fps*1000;
 for(const [i,s] of samples.entries()){
  if(s.key)keys.push(i+1);
  assert(Math.abs(s.t-i*1e6/fps)<2,'Output must have presentation order, no B frames');
 }
 assert.equal(keys[0],1);
 const ftyp=box('ftyp','isom',u32(512),'isomiso2avc1mp41');
 const media=box('mdat',...samples.map(s=>s.bytes));
 function movie(offset){
  const time=u32(0,0,ts,n*1000);
  const mvhd=full('mvhd',0,time,u32(65536),u16(256,0),u32(0,0),matrix,Buffer.alloc(24),u32(2));
  const tkhd=full('tkhd',7,u32(0,0,1,0,n*1000,0,0),u16(0,0,0,0),matrix,u32(width*65536,height*65536));
  const mdhd=full('mdhd',0,time,u16(0x55c4,0));
  const hdlr=full('hdlr',0,u32(0),'vide',u32(0,0,0),'Huashan Video\0');
  const vmhd=full('vmhd',1,u16(0,0,0,0));
  const dinf=box('dinf',full('dref',0,u32(1),full('url ',1)));
  const avc1=box('avc1',Buffer.alloc(6),u16(1),Buffer.alloc(16),u16(width,height),
   u32(72*65536,72*65536,0),u16(1),Buffer.alloc(32),u16(24,65535),box('avcC',config));
  const stsd=full('stsd',0,u32(1),avc1),stts=full('stts',0,u32(1,n,1000));
  const stss=full('stss',0,u32(keys.length,...keys)),stsc=full('stsc',0,u32(1,1,n,1));
  const stsz=full('stsz',0,u32(0,n,...samples.map(s=>s.bytes.length)));
  const stco=full('stco',0,u32(1,offset));
  const minf=box('minf',vmhd,dinf,box('stbl',stsd,stts,stss,stsc,stsz,stco));
  return box('moov',mvhd,box('trak',tkhd,box('mdia',mdhd,hdlr,minf)));
 }
 return join(ftyp,movie(ftyp.length+movie(0).length+8),media);
};
