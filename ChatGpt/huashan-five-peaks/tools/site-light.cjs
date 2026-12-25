'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process');
const binary=path.join(os.tmpdir(),'huashan-site-shading');
const results={};
let ready=false;
function bake(id,group){
 if(!ready){
  cp.execFileSync('c++',['-O3','-std=c++17','tools/site-light.cpp','-o',binary]);
  ready=true;
 }
 group.updateMatrixWorld(true);
 const pieces=group.children.filter(o=>o.isMesh&&o.material.vertexColors&&o.geometry.attributes.color);
 if(!pieces.length)return;
 let nv=0,nt=0;
 const positions=[],normals=[],triangles=[];
 for(const mesh of pieces){
  const g=mesh.geometry.clone().applyMatrix4(mesh.matrix);
  const t=new Uint32Array(g.index.array.length);
  for(let i=0;i<t.length;i++)t[i]=nv+g.index.array[i];
  triangles.push(Buffer.from(t.buffer));nt+=t.length/3;
  const {position,normal}=g.attributes;
  positions.push(Buffer.from(position.array.buffer));normals.push(Buffer.from(normal.array.buffer));nv+=position.count;
 }
 const input=Buffer.concat([Buffer.from(Uint32Array.of(nv,nt).buffer),...positions,...normals,...triangles]);
 const shade=cp.execFileSync(binary,[],{input,maxBuffer:16000000});
 if(shade.length!==nv)throw Error('Vertex count in '+id);
 results[id]=shade.toString('base64');
}
function save(){
 const output='window.HuashanOcclusion='+JSON.stringify(results)+';\n';
 fs.writeFileSync('assets/occlusion.js',output);
 console.log('Ambient visibility',Object.keys(results).length,'sites and',output.length,'bytes');
}
module.exports={bake,save,results};
