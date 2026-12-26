'use strict';
const fs=require('fs'),vm=require('vm'),THREE=require('three');
const routes=require('../data/routes.json'),sites=require('../game/landmarks.json');
// Three checks the typed array constructor when reading normalized attributes.
const field=vm.runInNewContext(fs.readFileSync('field.js','utf8')+'; HUAS',{
 THREE,atob,Blob,Response,DecompressionStream,Math,Int8Array,Uint8Array,Int16Array,Float32Array,
 MountainPines:require('../pines.js'),HuashanRoots:require('../game/roots.js')
});
global.window={};require('../assets/mountain.js');
module.exports=async()=>{
 const earth=await field.load(window.mountainData);
 const profile=require('../game/ridge.js').profile(routes);
 require('../game/transect.js').anchors(earth,routes,profile);
 const road=require('../game/trail.js').create(routes,earth.height,sites.approaches,profile.ramp);
 const nodes=Object.fromEntries(routes.nodes.map(n=>[n.id,earth.point(n.lon,n.lat)]));
 const places=require('../game/sites.js').locate(nodes,earth.height);
 require('../game/banks.js')(earth,road,places);
 return {earth,road,field,routes,guides:sites.approaches,places,profile};
};
