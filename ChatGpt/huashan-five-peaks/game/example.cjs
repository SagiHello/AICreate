'use strict';
const {create}=require('./course.js');
const course=create(require('./track.json'));
const trip=course.trip();
// Simulate five minutes of model travel at 1.4 metres per second.
for(let tick=0;tick<300;tick++)trip.move(1.4);
const save=JSON.stringify(trip.save());
const resumed=course.trip(JSON.parse(save));
console.log('恢复行程',resumed.current.segmentId,resumed.current.position);
const south=course.gates.find(s=>s.id==='south');
const remaining=course.toModel(south.metres)-resumed.current.modelMetres;
const {state,passed}=resumed.move(remaining);
console.log('经过节点',passed.map(p=>p.id).join(' → '));
console.log('南峰位置',state.position,'水平里程',state.metres.toFixed(1),'米');

const api=require('./ridge.js');
const ridge=api.create(require('./ridge.json'));
const walker=ridge.walker();
walker.move(265);
const back=ridge.walker(JSON.parse(JSON.stringify(walker.save())));
const leg=course.legs.find(t=>t.id===ridge.data.segmentId);
const restore=trip.seek(leg.start+back.current.legMetres);
console.log('苍龙岭试走恢复',back.current.step,'级，位置',back.current.position);
console.log('回到全程',restore.segmentId,restore.metres.toFixed(1),'米');

const approach=require('./approach.js');
const sites=require('./landmarks.json');
const west=approach.create(sites.approaches.find(a=>a.site==='blade'));
const pose=west.sample(west.length-12.5);
console.log('沿西峰屈岭从下端上行 12.5 米，位置',pose.position,'最近踏面',Math.round(pose.step));
