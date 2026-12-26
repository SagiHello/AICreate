// Photographic presets in the same metric world as the game. These are
// orbital frames, not camera-facing backgrounds. Share them with the printer.
const HuashanFrames=[
 {id:'haze',name:'西岳·晴岚',peak:0,light:0,frame:[-40,1870,-346,-151,7.1,2080]},
 {id:'ridge',name:'绝壁·山脊晨曦',peak:0,light:0,frame:[-20,1820,-233,175,6.1,1930]},
 {id:'lotus',name:'西峰·日照莲花',peak:5,light:2,view:'peak-west'},
 {id:'pine',name:'南峰·松间晚照',peak:4,light:2,frame:[-179.34,2156.57,406.52,79,18,9.8],view:25},
 {id:'cuiyun',name:'西峰·屈岭凌空',peak:5,light:1,frame:[-293.5,2089.9,21,-6,10,164]},
 {id:'jintian',name:'南峰·金天宫院落',peak:4,light:1,frame:[-132.6,2126.7,323.15,-62,21,34]},
 {id:'morning',name:'晨光·五峰全景',peak:0,light:0},
 {id:'sunset',name:'夕照·西岳群峰',peak:0,light:2,frame:[-60,1825,-340,-115,11.8,2310]}
];
if(typeof module!=='undefined')module.exports=HuashanFrames;
