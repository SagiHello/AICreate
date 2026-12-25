'use strict';
const fs=require('fs'),vm=require('vm'),THREE=require('three');
const routes=require('../data/routes.json'),sites=require('../game/landmarks.json');
const field=vm.runInNewContext(fs.readFileSync('field.js','utf8')+'; HUAS',{THREE,atob,Blob,Response,DecompressionStream});
global.window={};require('../assets/mountain.js');
module.exports=async()=>{
 const earth=await field.load(window.mountainData);
 const road=require('../game/trail.js').create(routes,earth.height,sites.approaches,require('../game/ridge.js').profile(routes).ramp);
 return {earth,road};
};
