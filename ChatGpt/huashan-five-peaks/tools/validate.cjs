const fs=require('node:fs');
const {validateBytes}=require('gltf-validator');
(async()=>{
 for(const file of ['华山五峰.glb','game/登山路径.glb','game/沿线地形碰撞.glb','game/苍龙岭碰撞.glb','game/地标石阶碰撞.glb']){
  const {issues,info}=await validateBytes(fs.readFileSync(file),{maxIssues:20});
  const {numErrors,numWarnings,numInfos,numHints}=issues;
  console.log(file,info.totalVertexCount,'vertices,',info.totalTriangleCount,'triangles,',numErrors,'errors,',numWarnings,'warnings,',numInfos,'notices,',numHints,'hints');
  if(numErrors||numWarnings){console.error(issues.messages);process.exitCode=1}
 }
})().catch(err=>{console.error(err);process.exitCode=1});
