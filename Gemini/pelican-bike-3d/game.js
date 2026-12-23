import {
  Node3D,
  Renderer3D,
  createBoxMesh,
  createSphereMesh,
  createCylinderMesh,
  createTorusMesh,
  createRampMesh,
} from "./engine3d.js";

// UI Elements
const canvasWrap = document.getElementById("canvas-wrap");
const hud = document.getElementById("hud");
const scoreVal = document.getElementById("score-val");
const distVal = document.getElementById("dist-val");
const comboPill = document.getElementById("combo-pill");
const comboVal = document.getElementById("combo-val");
const turboBox = document.getElementById("turbo-box");
const turboFill = document.getElementById("turbo-fill");
const turboPct = document.getElementById("turbo-pct");
const turboToast = document.getElementById("turbo-toast");
const toastLayer = document.getElementById("toast-layer");
const touchBar = document.getElementById("touch-bar");
const hearts = Array.from(document.querySelectorAll(".heart"));

const startOverlay = document.getElementById("start-overlay");
const startBest = document.getElementById("start-best");
const startBestVal = document.getElementById("start-best-val");
const pauseOverlay = document.getElementById("pause-overlay");
const gameoverOverlay = document.getElementById("gameover-overlay");
const newBestBadge = document.getElementById("new-best-badge");

const finalScore = document.getElementById("final-score");
const finalBest = document.getElementById("final-best");
const finalDist = document.getElementById("final-dist");
const finalFish = document.getElementById("final-fish");

const playBtn = document.getElementById("play-btn");
const resumeBtn = document.getElementById("resume-btn");
const restartPauseBtn = document.getElementById("restart-pause-btn");
const retryBtn = document.getElementById("retry-btn");
const camBtn = document.getElementById("cam-btn");
const bellBtn = document.getElementById("bell-btn");
const muteBtn = document.getElementById("mute-btn");
const pauseBtn = document.getElementById("pause-btn");
const btnLeft = document.getElementById("btn-left");
const btnRight = document.getElementById("btn-right");
const btnJump = document.getElementById("btn-jump");

const BEST_KEY = "pelican_bike_3d_best_v1";
let bestScore = Number(localStorage.getItem(BEST_KEY) || 0);

// WebGL 3D Renderer
const renderer = new Renderer3D(canvasWrap);
const gl = renderer.gl;
const scene = new Node3D();

// Shared Geometries
const geo = {
  box: createBoxMesh(gl, 1, 1, 1),
  sphere: createSphereMesh(gl, 0.5, 16, 12),
  sphereLow: createSphereMesh(gl, 0.5, 10, 8),
  cyl: createCylinderMesh(gl, 0.5, 0.5, 1, 14),
  cone: createCylinderMesh(gl, 0.02, 0.5, 1, 12),
  tire: createTorusMesh(gl, 0.52, 0.095, 22, 10),
  rim: createTorusMesh(gl, 0.43, 0.032, 18, 8),
  ramp: createRampMesh(gl, 2.5, 1.25, 4.2),
};

function mat(r, g, b, opts = {}) {
  return {
    color: [r / 255, g / 255, b / 255],
    emissive: opts.emissive || [0, 0, 0],
    shininess: opts.shininess ?? 24,
    alpha: opts.alpha ?? 1,
  };
}

const MAT = {
  road: mat(72, 82, 98, { shininess: 8 }),
  curb: mat(248, 238, 200, { shininess: 6 }),
  lane: mat(255, 245, 195, { shininess: 8 }),
  sand: mat(240, 208, 138, { shininess: 4 }),
  ocean: mat(28, 174, 212, { shininess: 64 }),
  foam: mat(220, 248, 255, { shininess: 16 }),
  wood: mat(178, 122, 72, { shininess: 10 }),
  woodDark: mat(120, 74, 42, { shininess: 8 }),
  leaf: mat(48, 158, 78, { shininess: 14 }),
  cloud: mat(255, 255, 255, { shininess: 4, emissive: [0.08, 0.08, 0.1] }),
  sun: mat(255, 242, 168, { emissive: [0.65, 0.55, 0.25], shininess: 4 }),

  bikeFrame: mat(255, 86, 86, { shininess: 48 }),
  bikeTurbo: mat(255, 56, 158, { shininess: 64, emissive: [0.22, 0.03, 0.12] }),
  tire: mat(34, 40, 50, { shininess: 14 }),
  metal: mat(218, 226, 238, { shininess: 56 }),
  dark: mat(24, 32, 46, { shininess: 22 }),
  gold: mat(255, 194, 42, { shininess: 64, emissive: [0.16, 0.1, 0.0] }),

  pelicanWhite: mat(254, 252, 245, { shininess: 18 }),
  pelicanWing: mat(236, 242, 248, { shininess: 16 }),
  beakTop: mat(255, 188, 28, { shininess: 32 }),
  pouch: mat(255, 138, 28, { shininess: 24 }),
  foot: mat(248, 118, 24, { shininess: 16 }),
  scarf: mat(238, 58, 68, { shininess: 10 }),
  visor: mat(38, 232, 255, { shininess: 80, emissive: [0.1, 0.35, 0.45] }),
  shadow: mat(18, 30, 48, { alpha: 0.34, shininess: 2 }),

  fishSilver: mat(96, 234, 228, { shininess: 64, emissive: [0.05, 0.18, 0.2] }),
  fishFin: mat(22, 162, 228, { shininess: 42 }),
  fishGold: mat(255, 212, 68, { shininess: 76, emissive: [0.26, 0.16, 0.02] }),

  crabRed: mat(242, 66, 56, { shininess: 36 }),
  crate: mat(202, 138, 72, { shininess: 10 }),
  gullWhite: mat(250, 252, 255, { shininess: 18 }),
  gullTip: mat(68, 82, 102, { shininess: 12 }),
  ramp: mat(232, 128, 22, { shininess: 22 }),
  rampGlow: mat(255, 234, 96, { emissive: [0.35, 0.28, 0.04], shininess: 12 }),
};

// ===== 辅助：连接两点画 3D 圆柱管 =====
function addTube(parent, p1, p2, radius, material) {
  const dx = p2[0] - p1[0];
  const dy = p2[1] - p1[1];
  const dz = p2[2] - p1[2];
  const len = Math.hypot(dx, dy, dz) || 0.001;
  const node = new Node3D(geo.cyl, material);
  node.setPos((p1[0] + p2[0]) * 0.5, (p1[1] + p2[1]) * 0.5, (p1[2] + p2[2]) * 0.5);
  node.setScale(radius * 2, len, radius * 2);

  // Cylinder default axis is +Y; align +Y to (dx, dy, dz)
  const yaw = Math.atan2(dx, dz);
  const horiz = Math.hypot(dx, dz);
  const pitch = Math.atan2(horiz, dy);
  node.setRot(pitch, yaw, 0);
  parent.add(node);
  return node;
}

// ===== 构建 3D 静态环境（公路 + 沙滩 + 海洋 + 太阳 + 远景）=====
const worldStatic = new Node3D();
scene.add(worldStatic);

// 无限延伸海滨公路
const roadMesh = new Node3D(geo.box, MAT.road).setPos(0, -0.25, -55).setScale(11.4, 0.5, 190);
worldStatic.add(roadMesh);
// 左右路沿
worldStatic.add(new Node3D(geo.box, MAT.curb).setPos(-5.85, -0.1, -55).setScale(0.45, 0.35, 190));
worldStatic.add(new Node3D(geo.box, MAT.curb).setPos(5.85, -0.1, -55).setScale(0.45, 0.35, 190));
// 左侧沙滩
worldStatic.add(new Node3D(geo.box, MAT.sand).setPos(-38, -0.45, -55).setScale(64, 0.6, 200));
// 右侧海滨沙滩岸边 + 碧海
worldStatic.add(new Node3D(geo.box, MAT.sand).setPos(9.5, -0.42, -55).setScale(7.5, 0.55, 200));
const oceanNode = new Node3D(geo.box, MAT.ocean).setPos(52, -0.68, -55).setScale(80, 0.4, 220);
worldStatic.add(oceanNode);
const foamNode = new Node3D(geo.box, MAT.foam).setPos(13.2, -0.45, -55).setScale(1.4, 0.16, 200);
worldStatic.add(foamNode);

// 3D 太阳
const sunNode = new Node3D(geo.sphere, MAT.sun).setPos(46, 30, -125).setScale(13);
worldStatic.add(sunNode);

// 滚动车道虚线 + 护栏柱 + 椰子树 + 海浪条 + 3D 云朵
const laneDashes = [];
for (let i = 0; i < 18; i++) {
  const z = 12 - i * 8.5;
  const dL = new Node3D(geo.box, MAT.lane).setPos(-1.6, 0.015, z).setScale(0.22, 0.02, 3.6);
  const dR = new Node3D(geo.box, MAT.lane).setPos(1.6, 0.015, z).setScale(0.22, 0.02, 3.6);
  scene.add(dL);
  scene.add(dR);
  laneDashes.push(dL, dR);
}

// 右侧海滨木护栏柱
const railPosts = [];
for (let i = 0; i < 20; i++) {
  const z = 12 - i * 7.5;
  const post = new Node3D(geo.box, MAT.wood).setPos(6.35, 0.52, z).setScale(0.22, 1.05, 0.22);
  scene.add(post);
  railPosts.push(post);
}
// 连续护栏横木
worldStatic.add(new Node3D(geo.box, MAT.wood).setPos(6.35, 0.85, -55).setScale(0.14, 0.14, 190));

// 创建一棵低多边形 3D 椰子树
function createPalmTree3D(x, z, scale = 1, lean = 0.18) {
  const tree = new Node3D().setPos(x, 0, z).setScale(scale);
  let curY = 0;
  let curX = 0;
  for (let s = 0; s < 5; s++) {
    const segH = 1.2;
    const tilt = lean * (s + 1) * 0.28;
    const seg = new Node3D(geo.cyl, MAT.woodDark)
      .setPos(curX + Math.sin(tilt) * 0.35, curY + segH * 0.48, 0)
      .setRot(0, 0, -tilt)
      .setScale(0.46 - s * 0.05, segH, 0.46 - s * 0.05);
    tree.add(seg);
    curX += Math.sin(tilt) * 0.72;
    curY += Math.cos(tilt) * (segH * 0.92);
  }
  const crown = new Node3D().setPos(curX, curY + 0.1, 0);
  tree.add(crown);
  // 椰子
  for (let c = 0; c < 3; c++) {
    const a = (c * Math.PI * 2) / 3;
    crown.add(new Node3D(geo.sphereLow, MAT.woodDark).setPos(Math.cos(a) * 0.3, -0.2, Math.sin(a) * 0.3).setScale(0.36));
  }
  // 6 片 3D 椰叶
  for (let i = 0; i < 6; i++) {
    const yaw = (i * Math.PI * 2) / 6;
    const frondWrap = new Node3D().setRot(0, yaw, 0);
    const frond = new Node3D(geo.box, MAT.leaf).setPos(0, 0.2, -1.45).setRot(-0.42, 0, 0).setScale(0.75, 0.12, 2.9);
    const frondTip = new Node3D(geo.box, MAT.leaf).setPos(0, -0.58, -3.1).setRot(-0.85, 0, 0).setScale(0.5, 0.1, 1.5);
    frondWrap.add(frond);
    frondWrap.add(frondTip);
    crown.add(frondWrap);
  }
  return tree;
}

const palms = [];
for (let i = 0; i < 16; i++) {
  const z = 14 - i * 9.5;
  const p = createPalmTree3D(-8.2 - (i % 3) * 2.4, z, 0.85 + (i % 3) * 0.18, 0.22 + (i % 2) * 0.14);
  scene.add(p);
  palms.push(p);
}

// 3D 云朵
const clouds = [];
for (let i = 0; i < 10; i++) {
  const cl = new Node3D().setPos(-28 + Math.random() * 70, 14 + Math.random() * 10, -15 - i * 13);
  cl.add(new Node3D(geo.sphereLow, MAT.cloud).setPos(0, 0, 0).setScale(5.2, 2.6, 3.6));
  cl.add(new Node3D(geo.sphereLow, MAT.cloud).setPos(2.8, -0.3, 0.4).setScale(3.8, 2.1, 2.9));
  cl.add(new Node3D(geo.sphereLow, MAT.cloud).setPos(-2.6, -0.4, -0.3).setScale(3.5, 1.9, 2.8));
  scene.add(cl);
  clouds.push(cl);
}

// ===== 构建 3D 骑车鹈鹕主角 =====
const playerRoot = new Node3D();
scene.add(playerRoot);

// 地面软阴影圆盘
const playerShadow = new Node3D(geo.cyl, MAT.shadow).setPos(0, 0.025, 0).setScale(1.75, 0.02, 3.0);
scene.add(playerShadow);

// 倾斜压弯容器（包含整辆自行车与鹈鹕）
const bikeTilt = new Node3D();
playerRoot.add(bikeTilt);

// 构建带辐条的 3D 车轮
function buildWheel() {
  const w = new Node3D();
  w.add(new Node3D(geo.tire, MAT.tire));
  w.add(new Node3D(geo.rim, MAT.metal));
  w.add(new Node3D(geo.cyl, MAT.bikeFrame).setRot(0, 0, Math.PI / 2).setScale(0.18, 0.22, 0.18));
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 4;
    w.add(new Node3D(geo.cyl, MAT.metal).setRot(a, 0, 0).setScale(0.032, 0.84, 0.032));
  }
  return w;
}

const wheelRear = buildWheel().setPos(0, 0.56, 1.05);
const wheelFront = buildWheel().setPos(0, 0.56, -1.05);
bikeTilt.add(wheelRear);
bikeTilt.add(wheelFront);

// 自行车金属管车架
const frameNodes = [];
const crankPos = [0, 0.56, 0.08];
const seatPos = [0, 1.38, 0.44];
const headTop = [0, 1.44, -0.78];
const headBot = [0, 1.15, -0.84];
const rearHub = [0, 0.56, 1.05];
const frontHub = [0, 0.56, -1.05];

const addFrame = (a, b, r = 0.055) => {
  const n = addTube(bikeTilt, a, b, r, MAT.bikeFrame);
  frameNodes.push(n);
  return n;
};
// 后叉 + 车架主三角 + 前叉
addFrame([0.1, 0.56, 1.05], [0.06, 0.56, 0.08], 0.042);
addFrame([-0.1, 0.56, 1.05], [-0.06, 0.56, 0.08], 0.042);
addFrame([0.1, 0.56, 1.05], [0.05, 1.35, 0.44], 0.042);
addFrame([-0.1, 0.56, 1.05], [-0.05, 1.35, 0.44], 0.042);
addFrame(crankPos, seatPos, 0.058);
addFrame(seatPos, headTop, 0.055);
addFrame(crankPos, headBot, 0.058);
addFrame(headTop, headBot, 0.062);
addFrame([0.1, 0.56, -1.05], [0.06, 1.16, -0.84], 0.044);
addFrame([-0.1, 0.56, -1.05], [-0.06, 1.16, -0.84], 0.044);

// 车座
bikeTilt.add(new Node3D(geo.box, MAT.dark).setPos(0, 1.45, 0.48).setScale(0.36, 0.1, 0.58));

// 车把 + 黑色把套 + 金色小车铃
addTube(bikeTilt, headTop, [0, 1.62, -0.76], 0.042, MAT.metal);
addTube(bikeTilt, [-0.56, 1.62, -0.7], [0.56, 1.62, -0.7], 0.038, MAT.metal);
bikeTilt.add(new Node3D(geo.cyl, MAT.dark).setPos(-0.56, 1.62, -0.7).setRot(0, 0, Math.PI / 2).setScale(0.11, 0.24, 0.11));
bikeTilt.add(new Node3D(geo.cyl, MAT.dark).setPos(0.56, 1.62, -0.7).setRot(0, 0, Math.PI / 2).setScale(0.11, 0.24, 0.11));
const bikeBell = new Node3D(geo.sphereLow, MAT.gold).setPos(0.34, 1.71, -0.72).setScale(0.16, 0.12, 0.16);
bikeTilt.add(bikeBell);

// 牙盘 & 曲柄
const crankNode = new Node3D().setPos(0, 0.56, 0.08);
bikeTilt.add(crankNode);
crankNode.add(new Node3D(geo.cyl, MAT.metal).setRot(0, 0, Math.PI / 2).setScale(0.34, 0.05, 0.34));
const pedalL = new Node3D(geo.box, MAT.dark).setPos(-0.26, 0, -0.24).setScale(0.16, 0.06, 0.24);
const pedalR = new Node3D(geo.box, MAT.dark).setPos(0.26, 0, 0.24).setScale(0.16, 0.06, 0.24);
crankNode.add(pedalL);
crankNode.add(pedalR);

// ===== 3D 鹈鹕本体（坐在车座上，面向 -Z）=====
const pelicanGroup = new Node3D().setPos(0, 1.56, 0.32);
bikeTilt.add(pelicanGroup);

// 圆润白身体
pelicanGroup.add(new Node3D(geo.sphere, MAT.pelicanWhite).setPos(0, 0.24, 0.05).setScale(0.95, 0.88, 1.32));
// 翘尾羽
pelicanGroup.add(new Node3D(geo.cone, MAT.pelicanWhite).setPos(0, 0.42, 0.78).setRot(1.05, 0, 0).setScale(0.45, 0.65, 0.38));

// 弯曲脖子 + 头部
pelicanGroup.add(new Node3D(geo.cyl, MAT.pelicanWhite).setPos(0, 0.72, -0.34).setRot(-0.28, 0, 0).setScale(0.36, 0.68, 0.38));
const headNode = new Node3D().setPos(0, 1.08, -0.45);
pelicanGroup.add(headNode);
headNode.add(new Node3D(geo.sphere, MAT.pelicanWhite).setScale(0.56, 0.54, 0.58));
// 头顶呆毛
headNode.add(new Node3D(geo.cone, MAT.pelicanWhite).setPos(0, 0.34, 0.14).setRot(0.65, 0, 0).setScale(0.16, 0.32, 0.16));

// 眼睛
headNode.add(new Node3D(geo.sphereLow, MAT.dark).setPos(-0.22, 0.06, -0.16).setScale(0.1));
headNode.add(new Node3D(geo.sphereLow, MAT.dark).setPos(0.22, 0.06, -0.16).setScale(0.1));

// 涡轮炫酷 3D 墨镜（平时隐藏，狂飙时自动戴上！）
const shadesNode = new Node3D().setPos(0, 0.06, -0.25);
shadesNode.add(new Node3D(geo.box, MAT.visor).setPos(-0.15, 0, 0).setScale(0.22, 0.13, 0.1));
shadesNode.add(new Node3D(geo.box, MAT.visor).setPos(0.15, 0, 0).setScale(0.22, 0.13, 0.1));
shadesNode.add(new Node3D(geo.box, MAT.dark).setPos(0, 0.02, 0).setScale(0.52, 0.04, 0.08));
shadesNode.visible = false;
headNode.add(shadesNode);

// 标志性超长 3D 鹈鹕大嘴 + 会鼓胀的大喉囊！
const beakTopPivot = new Node3D().setPos(0, 0.02, -0.22);
beakTopPivot.add(new Node3D(geo.box, MAT.beakTop).setPos(0, 0.03, -0.46).setScale(0.26, 0.11, 0.96));
beakTopPivot.add(new Node3D(geo.cone, MAT.beakTop).setPos(0, -0.02, -0.94).setRot(-Math.PI / 2, 0, 0).setScale(0.22, 0.24, 0.12));
headNode.add(beakTopPivot);

const beakBotPivot = new Node3D().setPos(0, -0.04, -0.2);
beakBotPivot.add(new Node3D(geo.box, MAT.pouch).setPos(0, -0.03, -0.42).setScale(0.24, 0.09, 0.88));
const pouchMesh = new Node3D(geo.sphere, MAT.pouch).setPos(0, -0.16, -0.34).setScale(0.32, 0.34, 0.78);
beakBotPivot.add(pouchMesh);
headNode.add(beakBotPivot);

// 飘扬的 3D 分段红围巾
pelicanGroup.add(new Node3D(geo.cyl, MAT.scarf).setPos(0, 0.56, -0.24).setScale(0.46, 0.16, 0.46));
const scarfSegs = [];
for (let i = 0; i < 3; i++) {
  const seg = new Node3D(geo.box, MAT.scarf)
    .setPos(0.16, 0.54 - i * 0.04, 0.1 + i * 0.38)
    .setScale(0.22, 0.08, 0.42);
  pelicanGroup.add(seg);
  scarfSegs.push(seg);
}

// 3D 左右翅膀（地面扶车把，空中大幅展翅拍打！）
const wingL = new Node3D().setPos(-0.46, 0.32, -0.05);
wingL.add(new Node3D(geo.box, MAT.pelicanWing).setPos(-0.42, 0, -0.18).setScale(0.95, 0.14, 0.58));
pelicanGroup.add(wingL);

const wingR = new Node3D().setPos(0.46, 0.32, -0.05);
wingR.add(new Node3D(geo.box, MAT.pelicanWing).setPos(0.42, 0, -0.18).setScale(0.95, 0.14, 0.58));
pelicanGroup.add(wingR);

// 动态 3D 蹬车双腿与橙色蹼脚
const legL = new Node3D(geo.cyl, MAT.foot);
const legR = new Node3D(geo.cyl, MAT.foot);
const footL = new Node3D(geo.box, MAT.foot).setScale(0.22, 0.08, 0.34);
const footR = new Node3D(geo.box, MAT.foot).setScale(0.22, 0.08, 0.34);
bikeTilt.add(legL);
bikeTilt.add(legR);
bikeTilt.add(footL);
bikeTilt.add(footR);

function updateLegToPedal(legNode, footNode, hip, pedal) {
  const dx = pedal[0] - hip[0];
  const dy = pedal[1] - hip[1];
  const dz = pedal[2] - hip[2];
  const len = Math.hypot(dx, dy, dz) || 0.01;
  legNode.setPos((hip[0] + pedal[0]) * 0.5, (hip[1] + pedal[1]) * 0.5, (hip[2] + pedal[2]) * 0.5);
  legNode.setScale(0.11, len, 0.11);
  const yaw = Math.atan2(dx, dz);
  const horiz = Math.hypot(dx, dz);
  const pitch = Math.atan2(horiz, dy);
  legNode.setRot(pitch, yaw, 0);
  footNode.setPos(pedal[0], pedal[1] + 0.05, pedal[2] - 0.05);
}

// ===== 动态 3D 道具与障碍构造器 =====
const LANES = [-3.2, 0, 3.2];

function createFish3D(x, y, z, golden) {
  const root = new Node3D().setPos(x, y, z);
  const bodyMat = golden ? MAT.fishGold : MAT.fishSilver;
  const finMat = golden ? MAT.gold : MAT.fishFin;
  root.add(new Node3D(geo.sphereLow, bodyMat).setScale(0.36, 0.48, 0.92));
  root.add(new Node3D(geo.cone, finMat).setPos(0, 0, 0.56).setRot(-Math.PI / 2, 0, 0).setScale(0.14, 0.45, 0.55));
  root.add(new Node3D(geo.box, finMat).setPos(0, 0.28, 0).setScale(0.08, 0.24, 0.35));
  scene.add(root);
  return { node: root, x, baseY: y, z, golden, phase: Math.random() * Math.PI * 2 };
}

function createCrab3D(laneIdx, z) {
  const x = LANES[laneIdx];
  const root = new Node3D().setPos(x, 0, z);
  root.add(new Node3D(geo.sphereLow, MAT.crabRed).setPos(0, 0.42, 0).setScale(1.3, 0.62, 0.92));
  // 大螯
  root.add(new Node3D(geo.sphereLow, MAT.crabRed).setPos(-0.72, 0.68, -0.32).setScale(0.42));
  root.add(new Node3D(geo.sphereLow, MAT.crabRed).setPos(0.72, 0.68, -0.32).setScale(0.42));
  // 蟹眼
  root.add(new Node3D(geo.sphereLow, MAT.pelicanWhite).setPos(-0.28, 0.82, -0.22).setScale(0.22));
  root.add(new Node3D(geo.sphereLow, MAT.pelicanWhite).setPos(0.28, 0.82, -0.22).setScale(0.22));
  root.add(new Node3D(geo.sphereLow, MAT.dark).setPos(-0.28, 0.84, -0.31).setScale(0.1));
  root.add(new Node3D(geo.sphereLow, MAT.dark).setPos(0.28, 0.84, -0.31).setScale(0.1));
  // 蟹脚
  for (const s of [-1, 1]) {
    for (let k = -1; k <= 1; k++) {
      root.add(new Node3D(geo.box, MAT.crabRed).setPos(s * 0.72, 0.22, k * 0.24).setRot(0, 0, s * 0.5).setScale(0.48, 0.09, 0.09));
    }
  }
  scene.add(root);
  return { type: "crab", node: root, baseX: x, x, y: 0, z, vy: 0, w: 1.4, h: 0.95, phase: Math.random() * 6, smashed: false };
}

function createCrate3D(laneIdx, z) {
  const x = LANES[laneIdx];
  const root = new Node3D().setPos(x, 0, z);
  root.add(new Node3D(geo.box, MAT.crate).setPos(0, 0.72, 0).setScale(1.48, 1.44, 1.48));
  root.add(new Node3D(geo.box, MAT.woodDark).setPos(0, 0.72, 0).setScale(1.56, 0.2, 1.56));
  root.add(new Node3D(geo.box, MAT.woodDark).setPos(0, 1.38, 0).setScale(1.54, 0.14, 1.54));
  scene.add(root);
  return { type: "crate", node: root, baseX: x, x, y: 0, z, vy: 0, w: 1.5, h: 1.48, phase: 0, smashed: false };
}

function createGull3D(laneIdx, z) {
  const x = LANES[laneIdx];
  const y = 2.1 + Math.random() * 0.9;
  const root = new Node3D().setPos(x, y, z);
  root.add(new Node3D(geo.sphereLow, MAT.gullWhite).setScale(0.55, 0.44, 1.15));
  root.add(new Node3D(geo.cone, MAT.beakTop).setPos(0, 0, 0.68).setRot(Math.PI / 2, 0, 0).setScale(0.18, 0.42, 0.18));
  const wL = new Node3D(geo.box, MAT.gullWhite).setPos(-0.72, 0.08, 0).setScale(1.25, 0.08, 0.45);
  const wR = new Node3D(geo.box, MAT.gullWhite).setPos(0.72, 0.08, 0).setScale(1.25, 0.08, 0.45);
  root.add(wL);
  root.add(wR);
  scene.add(root);
  return { type: "gull", node: root, wL, wR, baseX: x, x, y, z, vy: 0, w: 1.6, h: 0.7, phase: Math.random() * 6, smashed: false };
}

function createRamp3D(laneIdx, z) {
  const x = LANES[laneIdx];
  const root = new Node3D().setPos(x, 0, z);
  root.add(new Node3D(geo.ramp, MAT.ramp));
  // 发光加速箭头条
  root.add(new Node3D(geo.box, MAT.rampGlow).setPos(0, 0.68, 0).setRot(0.285, 0, 0).setScale(0.7, 0.06, 3.6));
  scene.add(root);
  return { node: root, x, z, used: false };
}

// ===== 3D 粒子池 =====
const particles = [];
function spawnParticles3D(x, y, z, material, count = 10, spd = 7) {
  for (let i = 0; i < count; i++) {
    const node = new Node3D(geo.box, material).setPos(x, y, z).setScale(0.24);
    scene.add(node);
    particles.push({
      node,
      vx: (Math.random() - 0.5) * spd * 1.4,
      vy: 2 + Math.random() * spd,
      vz: (Math.random() - 0.5) * spd * 1.4,
      life: 0.4 + Math.random() * 0.35,
      maxLife: 0.75,
    });
  }
}

function showPopup(text, color = "#fff") {
  const el = document.createElement("div");
  el.className = "float-pop";
  el.textContent = text;
  el.style.color = color;
  el.style.left = `${44 + Math.random() * 12}%`;
  toastLayer.appendChild(el);
  setTimeout(() => el.remove(), 860);
}

// ===== 游戏状态 =====
let mode = "title"; // title | playing | paused | gameover
let score = 0;
let distance = 0;
let fishCount = 0;
let combo = 1;
let comboTimer = 0;
let turboCharge = 0;
let turboTime = 0;
let time = 0;
let shake = 0;
let holdingJump = false;

const CAM_MODES = ["追尾", "侧拍", "第一视角"];
let camIdx = 0;

const player = {
  lane: 1,
  x: 0,
  y: 0,
  vy: 0,
  jumpsLeft: 2,
  onGround: true,
  bank: 0,
  pitch: 0,
  wheelAngle: 0,
  pedalAngle: 0,
  beakOpen: 0,
  pouchFull: 0,
  wingFlap: 0,
  hearts: 3,
  invuln: 0,
  bellPulse: 0,
};

let obstacles = [];
let fishes = [];
let ramps = [];
let obsTimer = 1.2;
let fishTimer = 0.5;
let rampTimer = 4.2;

function clearWorldEntities() {
  for (const o of obstacles) scene.remove(o.node);
  for (const f of fishes) scene.remove(f.node);
  for (const r of ramps) scene.remove(r.node);
  for (const p of particles) scene.remove(p.node);
  obstacles = [];
  fishes = [];
  ramps = [];
  particles = [];
}

function syncBest() {
  if (bestScore > 0) {
    startBest.classList.remove("hidden");
    startBestVal.textContent = bestScore.toLocaleString();
  }
}
syncBest();

function updateHUD() {
  scoreVal.textContent = Math.floor(score).toLocaleString();
  distVal.textContent = `${Math.floor(distance)}m`;
  comboVal.textContent = `x${combo}`;
  comboPill.classList.toggle("hot", combo >= 4);

  const pct = turboTime > 0 ? Math.ceil((turboTime / 4.4) * 100) : Math.min(100, Math.floor(turboCharge));
  turboFill.style.width = `${pct}%`;
  turboPct.textContent = turboTime > 0 ? "狂飙中!" : `${pct}%`;
  const ready = turboCharge >= 100 && turboTime <= 0;
  turboBox.classList.toggle("ready", ready || turboTime > 0);
  turboToast.classList.toggle("hidden", !(ready && mode === "playing"));

  hearts.forEach((h, i) => h.classList.toggle("active", i < player.hearts));
}

function spawnFishRow(laneIdx, startZ, count = 5, arcHeight = 0, goldenIdx = -1) {
  const x = LANES[laneIdx];
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const y = 1.1 + Math.sin(t * Math.PI) * arcHeight;
    const isGold = i === goldenIdx || (goldenIdx === -1 && Math.random() < 0.14);
    fishes.push(createFish3D(x, y, startZ - i * 3.8, isGold));
  }
}

function switchLane(dir) {
  if (mode !== "playing") return;
  const next = Math.max(0, Math.min(2, player.lane + dir));
  if (next !== player.lane) {
    player.lane = next;
    window.pelicanAudio3D.unlock();
    window.pelicanAudio3D.playLane();
  }
}

function jump() {
  if (mode !== "playing") return;
  window.pelicanAudio3D.unlock();
  if (player.jumpsLeft > 0) {
    const isDouble = !player.onGround;
    player.vy = isDouble ? 13.5 : 15.2;
    player.onGround = false;
    player.jumpsLeft -= 1;
    player.wingFlap = isDouble ? 1.0 : 0.45;
    window.pelicanAudio3D.playJump(isDouble);
    if (isDouble) {
      spawnParticles3D(player.x, player.y + 1.4, 0, MAT.pelicanWhite, 8, 5);
      showPopup("🪽 振翅二段跳!", "#38f2ff");
    } else {
      spawnParticles3D(player.x, 0.2, 0.8, MAT.sand, 6, 4);
    }
  }
}

function activateTurbo() {
  if (mode !== "playing" || turboCharge < 100 || turboTime > 0) return;
  window.pelicanAudio3D.unlock();
  turboCharge = 0;
  turboTime = 4.4;
  shake = 0.25;
  window.pelicanAudio3D.playTurbo();
  spawnParticles3D(player.x, player.y + 1.0, 1.2, MAT.bikeTurbo, 18, 9);
  showPopup("🔥 3D 涡轮狂飙！", "#ffbe3b");
  updateHUD();
}

function ringBell() {
  window.pelicanAudio3D.unlock();
  window.pelicanAudio3D.playBell();
  player.bellPulse = 1;
  showPopup("🔔 叮铃铃！", "#ffe066");
  for (const o of obstacles) {
    if (o.type === "crab" && o.z < 1 && o.z > -26) {
      o.vy = 6.5;
    }
  }
}

function cycleCamera() {
  camIdx = (camIdx + 1) % CAM_MODES.length;
  camBtn.textContent = `🎥 ${CAM_MODES[camIdx]}`;
  showPopup(`🎥 切换视角：${CAM_MODES[camIdx]}`, "#ffffff");
}

function startGame() {
  window.pelicanAudio3D.unlock();
  clearWorldEntities();
  mode = "playing";
  score = 0;
  distance = 0;
  fishCount = 0;
  combo = 1;
  comboTimer = 0;
  turboCharge = 30;
  turboTime = 0;

  player.lane = 1;
  player.x = 0;
  player.y = 0;
  player.vy = 0;
  player.jumpsLeft = 2;
  player.onGround = true;
  player.bank = 0;
  player.pitch = 0;
  player.hearts = 3;
  player.invuln = 0;
  player.pouchFull = 0;
  player.beakOpen = 0;

  obsTimer = 1.1;
  fishTimer = 0.45;
  rampTimer = 3.8;

  // 开场送一条热身鱼群
  spawnFishRow(1, -24, 5, 0.8, 2);

  startOverlay.classList.add("hidden");
  pauseOverlay.classList.add("hidden");
  gameoverOverlay.classList.add("hidden");
  hud.classList.remove("hidden");
  touchBar.classList.remove("hidden");
  window.pelicanAudio3D.playBell();
  updateHUD();
}

function togglePause() {
  if (mode === "playing") {
    mode = "paused";
    pauseOverlay.classList.remove("hidden");
    turboToast.classList.add("hidden");
  } else if (mode === "paused") {
    mode = "playing";
    pauseOverlay.classList.add("hidden");
    updateHUD();
  }
}

function endGame() {
  mode = "gameover";
  hud.classList.add("hidden");
  touchBar.classList.add("hidden");
  turboToast.classList.add("hidden");

  const finalPts = Math.floor(score);
  const isNew = finalPts > bestScore;
  if (isNew) {
    bestScore = finalPts;
    localStorage.setItem(BEST_KEY, String(bestScore));
  }
  newBestBadge.classList.toggle("hidden", !isNew);
  finalScore.textContent = finalPts.toLocaleString();
  finalBest.textContent = bestScore.toLocaleString();
  finalDist.textContent = `${Math.floor(distance)}m`;
  finalFish.textContent = `${fishCount} 条`;
  gameoverOverlay.classList.remove("hidden");
  syncBest();
}

// ===== 输入绑定 =====
playBtn.addEventListener("click", startGame);
resumeBtn.addEventListener("click", togglePause);
restartPauseBtn.addEventListener("click", startGame);
retryBtn.addEventListener("click", startGame);
pauseBtn.addEventListener("click", togglePause);
bellBtn.addEventListener("click", ringBell);
camBtn.addEventListener("click", cycleCamera);

btnLeft.addEventListener("click", () => switchLane(-1));
btnRight.addEventListener("click", () => switchLane(1));
btnJump.addEventListener("pointerdown", () => { holdingJump = true; jump(); });
btnJump.addEventListener("pointerup", () => { holdingJump = false; });

muteBtn.addEventListener("click", () => {
  window.pelicanAudio3D.unlock();
  const muted = window.pelicanAudio3D.toggleMute();
  muteBtn.textContent = muted ? "🔇" : "🔊";
});

window.addEventListener("keydown", (e) => {
  if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) {
    e.preventDefault();
  }
  if (e.code === "KeyM") { muteBtn.click(); return; }
  if (e.code === "KeyC") { cycleCamera(); return; }
  if (e.code === "KeyB" && mode === "playing") { ringBell(); return; }
  if (e.code === "KeyP" || e.code === "Escape") {
    if (mode === "playing" || mode === "paused") togglePause();
    return;
  }
  if ((mode === "title" || mode === "gameover") && (e.code === "Space" || e.code === "Enter")) {
    startGame();
    return;
  }
  if (mode !== "playing") return;

  if (!e.repeat && (e.code === "KeyA" || e.code === "ArrowLeft")) switchLane(-1);
  if (!e.repeat && (e.code === "KeyD" || e.code === "ArrowRight")) switchLane(1);
  if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
    if (!e.repeat) jump();
    holdingJump = true;
  }
  if (e.code === "ShiftLeft" || e.code === "ShiftRight" || e.code === "KeyE") {
    activateTurbo();
  }
});

window.addEventListener("keyup", (e) => {
  if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
    holdingJump = false;
  }
});

renderer.canvas.addEventListener("pointerdown", (e) => {
  if (mode !== "playing") return;
  if (e.button === 2) {
    activateTurbo();
  } else {
    holdingJump = true;
    jump();
  }
});
window.addEventListener("pointerup", () => { holdingJump = false; });
renderer.canvas.addEventListener("contextmenu", (e) => e.preventDefault());

// ===== 颜色插值工具 =====
function mix3(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

// ===== 主循环 =====
let last = performance.now();
function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  time += dt;

  const isTurbo = turboTime > 0;
  const speed = mode === "playing"
    ? (24 + Math.min(20, distance * 0.022)) * (isTurbo ? 1.55 : 1)
    : (mode === "title" ? 13 : 0);

  // 动态光照与日落色彩循环
  const dayCycle = (Math.sin(distance * 0.0045 - Math.PI / 2) + 1) * 0.5;
  renderer.fogColor = mix3([0.56, 0.85, 0.99], [0.99, 0.68, 0.48], dayCycle);
  renderer.skyColor = mix3([0.58, 0.86, 1.0], [1.0, 0.62, 0.45], dayCycle);
  renderer.sunColor = mix3([1.0, 0.97, 0.9], [1.0, 0.78, 0.52], dayCycle);
  sunNode.setPos(46, 30 - dayCycle * 15, -125);

  // 海洋轻柔起伏
  oceanNode.pos[1] = -0.68 + Math.sin(time * 2.2) * 0.08;
  foamNode.pos[0] = 13.2 + Math.sin(time * 2.6) * 0.45;

  // 环境向前滚动
  if (speed > 0) {
    for (const d of laneDashes) {
      d.pos[2] += speed * dt;
      if (d.pos[2] > 18) d.pos[2] -= 18 * 8.5;
    }
    for (const rp of railPosts) {
      rp.pos[2] += speed * dt;
      if (rp.pos[2] > 18) rp.pos[2] -= 20 * 7.5;
    }
    for (const p of palms) {
      p.pos[2] += speed * dt;
      if (p.pos[2] > 20) p.pos[2] -= 16 * 9.5;
    }
    for (const cl of clouds) {
      cl.pos[2] += speed * 0.18 * dt;
      if (cl.pos[2] > 16) cl.pos[2] -= 135;
    }

    player.wheelAngle -= speed * 1.45 * dt;
    player.pedalAngle -= speed * 0.52 * dt;
  }

  // 主角动画与物理
  if (mode === "title") {
    player.x = Math.sin(time * 0.9) * 1.6;
    player.y = 0;
    player.bank = -Math.cos(time * 0.9) * 0.12;
    player.pitch = 0;
  } else if (mode === "playing") {
    distance += speed * dt * 0.65;
    score += dt * (isTurbo ? 42 : 18) * combo;

    if (combo > 1) {
      comboTimer -= dt;
      if (comboTimer <= 0) { combo = 1; comboTimer = 0; }
    }

    if (turboTime > 0) {
      turboTime = Math.max(0, turboTime - dt);
      if (Math.random() < dt * 28) {
        spawnParticles3D(player.x, player.y + 0.55, 1.35, Math.random() < 0.5 ? MAT.bikeTurbo : MAT.gold, 1, 4);
      }
    }

    player.invuln = Math.max(0, player.invuln - dt);
    player.beakOpen = Math.max(0, player.beakOpen - dt * 4.2);
    player.pouchFull = Math.max(0, player.pouchFull - dt * 0.45);
    player.wingFlap = Math.max(0, player.wingFlap - dt * 2.4);
    player.bellPulse = Math.max(0, player.bellPulse - dt * 3);
    shake = Math.max(0, shake - dt);

    // 丝滑变道 + 压弯倾斜
    const targetX = LANES[player.lane];
    const dx = targetX - player.x;
    player.x += dx * Math.min(1, dt * 13);
    const targetBank = Math.max(-0.34, Math.min(0.34, -dx * 0.18));
    player.bank += (targetBank - player.bank) * Math.min(1, dt * 14);

    // 跳跃 + 展翅滑翔
    const gliding = holdingJump && player.vy < 0 && !player.onGround;
    const gravity = gliding ? 12 : 42;
    player.vy -= gravity * dt;
    if (gliding) {
      player.vy = Math.max(player.vy, -3.8);
      player.wingFlap = Math.max(player.wingFlap, 0.72);
    }
    player.y += player.vy * dt;
    if (player.y <= 0) {
      if (!player.onGround) {
        spawnParticles3D(player.x, 0.15, 0.4, MAT.sand, 6, 4);
      }
      player.y = 0;
      player.vy = 0;
      player.onGround = true;
      player.jumpsLeft = 2;
    }

    const targetPitch = player.onGround
      ? (isTurbo ? 0.12 : 0)
      : Math.max(-0.28, Math.min(0.36, player.vy * 0.025));
    player.pitch += (targetPitch - player.pitch) * Math.min(1, dt * 11);

    // 刷怪 & 刷鱼 & 刷跳台
    obsTimer -= dt;
    if (obsTimer <= 0) {
      const lane = Math.floor(Math.random() * 3);
      const r = Math.random();
      if (r < 0.38) obstacles.push(createCrab3D(lane, -112));
      else if (r < 0.72) obstacles.push(createCrate3D(lane, -112));
      else obstacles.push(createGull3D(lane, -112));

      // 距离远了偶尔同时刷两道障碍（永远留出至少 1 条安全通道！）
      if (distance > 160 && Math.random() < 0.32) {
        const lane2 = (lane + 1 + Math.floor(Math.random() * 2)) % 3;
        obstacles.push(Math.random() < 0.5 ? createCrate3D(lane2, -112) : createCrab3D(lane2, -112));
      }
      obsTimer = Math.max(0.55, 1.25 - distance * 0.0008) + Math.random() * 0.45;
    }

    fishTimer -= dt;
    if (fishTimer <= 0) {
      const lane = Math.floor(Math.random() * 3);
      spawnFishRow(lane, -108, 4 + Math.floor(Math.random() * 2), Math.random() < 0.5 ? 1.8 : 0.2);
      fishTimer = 1.2 + Math.random() * 0.7;
    }

    rampTimer -= dt;
    if (rampTimer <= 0) {
      const lane = Math.floor(Math.random() * 3);
      ramps.push(createRamp3D(lane, -116));
      spawnFishRow(lane, -124, 5, 4.6, 2);
      rampTimer = 5.2 + Math.random() * 3.0;
    }

    // 更新跳台
    for (let i = ramps.length - 1; i >= 0; i--) {
      const rm = ramps[i];
      rm.z += speed * dt;
      rm.node.pos[2] = rm.z;
      if (!rm.used && Math.abs(rm.x - player.x) < 1.35 && Math.abs(rm.z) < 2.2 && player.y < 1.1) {
        rm.used = true;
        player.vy = 20.5;
        player.onGround = false;
        player.jumpsLeft = 1;
        player.wingFlap = 1;
        score += 120 * combo;
        window.pelicanAudio3D.playRamp();
        spawnParticles3D(player.x, 1.0, 0, MAT.rampGlow, 14, 7);
        showPopup(`🚀 飞跃跳台 +${120 * combo}`, "#ffe066");
      }
      if (rm.z > 16) {
        scene.remove(rm.node);
        ramps.splice(i, 1);
      }
    }

    // 更新 3D 小鱼
    for (let i = fishes.length - 1; i >= 0; i--) {
      const f = fishes[i];
      f.z += speed * dt;
      f.phase += dt * 5.2;
      const fy = f.baseY + Math.sin(f.phase) * 0.25;
      f.node.setPos(f.x, fy, f.z).setRot(0, f.phase * 0.85, 0);

      const d = Math.hypot(f.x - player.x, fy - (player.y + 1.5), f.z + 0.4);
      if (d < (isTurbo ? 2.8 : 2.05)) {
        scene.remove(f.node);
        fishes.splice(i, 1);
        fishCount += 1;
        combo = Math.min(12, combo + 1);
        comboTimer = 3.8;
        player.beakOpen = 1;
        player.pouchFull = Math.min(1, player.pouchFull + 0.45);
        const pts = (f.golden ? 150 : 50) * combo;
        score += pts;
        if (!isTurbo) turboCharge = Math.min(100, turboCharge + (f.golden ? 22 : 10));
        window.pelicanAudio3D.playFish(combo, f.golden);
        spawnParticles3D(player.x, player.y + 2.1, -0.7, f.golden ? MAT.fishGold : MAT.fishSilver, 7, 5);
        if (f.golden || combo % 3 === 0) {
          showPopup(f.golden ? `✨ 黄金大鱼 +${pts}` : `🐟 连击 x${combo} +${pts}`, f.golden ? "#ffd166" : "#72efdd");
        }
      } else if (f.z > 14) {
        scene.remove(f.node);
        fishes.splice(i, 1);
      }
    }

    // 更新 3D 障碍
    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      o.phase += dt * 7;

      if (o.smashed) {
        o.x += o.vx * dt;
        o.y += o.vy * dt;
        o.z += o.vz * dt;
        o.vy -= 26 * dt;
        o.node.setPos(o.x, o.y, o.z).setRot(o.phase * 2.2, o.phase * 1.8, o.phase * 1.4);
        if (o.y < -5 || o.z < -140 || o.z > 25) {
          scene.remove(o.node);
          obstacles.splice(i, 1);
        }
        continue;
      }

      const extraSpd = o.type === "gull" ? 8.5 : 0;
      o.z += (speed + extraSpd) * dt;
      if (o.type === "crab") {
        o.x = o.baseX + Math.sin(o.phase * 0.7) * 0.55;
        o.y += o.vy * dt;
        o.vy -= 22 * dt;
        if (o.y < 0) { o.y = 0; o.vy = 0; }
        o.node.setPos(o.x, o.y, o.z);
      } else if (o.type === "gull") {
        const flap = Math.sin(o.phase * 1.9) * 0.55;
        o.wL.setRot(0, 0, flap);
        o.wR.setRot(0, 0, -flap);
        o.node.setPos(o.x, o.y + Math.sin(o.phase) * 0.2, o.z);
      } else {
        o.node.setPos(o.x, o.y, o.z);
      }

      // 3D 碰撞判定
      const hitZ = Math.abs(o.z) < 1.35;
      const hitX = Math.abs(o.x - player.x) < 0.75 + o.w * 0.45;
      const pBot = player.y;
      const pTop = player.y + 2.4;
      const oBot = o.type === "gull" ? o.y - 0.35 : o.y;
      const oTop = o.type === "gull" ? o.y + 0.45 : o.y + o.h;
      const hitY = pBot < oTop && pTop > oBot;

      if (hitZ && hitX && hitY) {
        if (isTurbo) {
          o.smashed = true;
          o.vx = (Math.random() < 0.5 ? -1 : 1) * (10 + Math.random() * 8);
          o.vy = 14 + Math.random() * 5;
          o.vz = -28;
          score += 220 * combo;
          shake = 0.16;
          window.pelicanAudio3D.playSmash();
          spawnParticles3D(o.x, o.y + 0.8, o.z, MAT.bikeTurbo, 14, 9);
          showPopup(`💥 撞飞! +${220 * combo}`, "#ff6b4a");
        } else if (player.invuln <= 0) {
          player.hearts -= 1;
          player.invuln = 1.65;
          combo = 1;
          comboTimer = 0;
          shake = 0.28;
          o.smashed = true;
          o.vx = (o.x >= player.x ? 1 : -1) * 9;
          o.vy = 10;
          o.vz = -10;
          window.pelicanAudio3D.playHit();
          spawnParticles3D(player.x, player.y + 1.2, 0, MAT.crabRed, 16, 8);
          showPopup("💫 哎哟撞到了！", "#ff4d6d");
          if (player.hearts <= 0) {
            endGame();
          }
        }
      }

      if (o.z > 15) {
        scene.remove(o.node);
        obstacles.splice(i, 1);
      }
    }

    // 更新粒子
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      p.node.pos[0] += p.vx * dt;
      p.node.pos[1] += p.vy * dt;
      p.node.pos[2] += p.vz * dt;
      p.vy -= 18 * dt;
      const s = Math.max(0.01, (p.life / p.maxLife) * 0.28);
      p.node.setScale(s);
      if (p.life <= 0) {
        scene.remove(p.node);
        particles.splice(i, 1);
      }
    }

    if (Math.floor(score) > bestScore) bestScore = Math.floor(score);
    updateHUD();
  }

  // ===== 同步 3D 自行车与鹈鹕骨骼动画 =====
  playerRoot.setPos(player.x, player.y, 0);
  bikeTilt.setRot(player.pitch, 0, player.bank);
  playerRoot.visible = !(player.invuln > 0 && Math.floor(player.invuln * 16) % 2 === 0);

  // 车架与墨镜涡轮态
  for (const fn of frameNodes) fn.material = isTurbo ? MAT.bikeTurbo : MAT.bikeFrame;
  shadesNode.visible = isTurbo;

  // 车轮与曲柄旋转
  wheelRear.setRot(player.wheelAngle, 0, 0);
  wheelFront.setRot(player.wheelAngle, 0, 0);
  crankNode.setRot(player.pedalAngle, 0, 0);

  // 脚踏板世界坐标（相对于 bikeTilt）驱动双腿蹬车！
  const cSin = Math.sin(player.pedalAngle);
  const cCos = Math.cos(player.pedalAngle);
  const pLPos = [-0.26, 0.56 + cSin * 0.24, 0.08 - cCos * 0.24];
  const pRPos = [0.26, 0.56 - cSin * 0.24, 0.08 + cCos * 0.24];
  updateLegToPedal(legL, footL, [-0.26, 1.48, 0.36], pLPos);
  updateLegToPedal(legR, footR, [0.26, 1.48, 0.36], pRPos);

  // 鹈鹕身体随蹬车微微律动 + 嘴部开合 + 喉囊鼓胀 + 翅膀拍打 + 围巾飘动
  pelicanGroup.pos[1] = 1.56 + Math.abs(Math.sin(player.pedalAngle)) * 0.055;
  beakTopPivot.setRot(player.beakOpen * 0.28, 0, 0);
  beakBotPivot.setRot(-player.beakOpen * 0.38, 0, 0);
  const bulge = 1 + player.pouchFull * 0.72 + player.beakOpen * 0.25;
  pouchMesh.setScale(0.32 * (1 + player.pouchFull * 0.35), 0.34 * bulge, 0.78);

  if (player.wingFlap > 0.05) {
    const flap = Math.sin(time * 24) * 0.62 * player.wingFlap;
    wingL.setRot(0, 0.15, 0.2 + flap);
    wingR.setRot(0, -0.15, -0.2 - flap);
  } else {
    // 平时翅膀微前伸，扶着车把酷酷骑行
    wingL.setRot(0.25, -0.45, -0.52);
    wingR.setRot(0.25, 0.45, 0.52);
  }

  // 围巾迎风波浪
  for (let i = 0; i < scarfSegs.length; i++) {
    const wave = Math.sin(time * 14 - i * 1.2) * (0.08 + i * 0.06);
    scarfSegs[i].pos[0] = 0.16 + wave;
    scarfSegs[i].pos[1] = 0.54 - i * 0.04 + Math.cos(time * 12 - i) * 0.05;
  }

  // 车铃跳动
  bikeBell.setScale(0.16 + player.bellPulse * 0.12);

  // 投影缩放
  const shScl = Math.max(0.35, 1 - player.y / 12);
  playerShadow.setPos(player.x, 0.025, 0).setScale(1.75 * shScl, 0.02, 3.0 * shScl);

  // ===== 3D 摄像机视角计算 =====
  const shakeX = shake > 0 ? (Math.random() - 0.5) * shake * 1.1 : 0;
  const shakeY = shake > 0 ? (Math.random() - 0.5) * shake * 0.9 : 0;
  let camPos, camTarget;
  let fov = isTurbo ? 68 : 56;

  if (mode === "title") {
    // 开始界面电影感环绕展示 3D 骑车鹈鹕！
    const a = time * 0.45;
    camPos = [player.x + Math.sin(a) * 5.2 + 2.8, 3.2 + Math.sin(time * 0.8) * 0.35, 4.6 + Math.cos(a) * 1.8];
    camTarget = [player.x, 1.65, -0.4];
    fov = 52;
  } else if (camIdx === 0) {
    // 经典 3D 追尾视角
    camPos = [player.x * 0.62 + shakeX, player.y * 0.52 + 3.85 + shakeY, 7.1];
    camTarget = [player.x * 0.42, player.y * 0.42 + 1.55, -11.0];
  } else if (camIdx === 1) {
    // 电影感 3/4 侧拍视角（超清晰看鹈鹕蹬车动作！）
    camPos = [player.x + 6.4 + shakeX, player.y * 0.48 + 3.0 + shakeY, 3.6];
    camTarget = [player.x - 0.2, player.y * 0.5 + 1.55, -3.5];
    fov = isTurbo ? 62 : 52;
  } else {
    // 鹈鹕第一人称大嘴视角！
    camPos = [player.x + shakeX * 0.4, player.y + 2.82 + shakeY * 0.4, -0.35];
    camTarget = [player.x, player.y + 2.25, -16.0];
    fov = isTurbo ? 78 : 68;
  }

  renderer.render(scene, camPos, camTarget, fov);
  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
