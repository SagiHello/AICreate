// 零依赖轻量级 WebGL 3D 渲染引擎（层级场景图 + 真实透视 + 光照高光 + 雾效）

export function mat4Identity(out = new Float32Array(16)) {
  out.fill(0);
  out[0] = out[5] = out[10] = out[15] = 1;
  return out;
}

export function mat4Multiply(a, b, out = new Float32Array(16)) {
  const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
  const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
  const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
  const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];

  for (let i = 0; i < 4; i++) {
    const b0 = b[i * 4], b1 = b[i * 4 + 1], b2 = b[i * 4 + 2], b3 = b[i * 4 + 3];
    out[i * 4]     = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
    out[i * 4 + 1] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
    out[i * 4 + 2] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
    out[i * 4 + 3] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
  }
  return out;
}

export function mat4Compose(pos, rot, scl, out = new Float32Array(16)) {
  const cx = Math.cos(rot[0]), sx = Math.sin(rot[0]);
  const cy = Math.cos(rot[1]), sy = Math.sin(rot[1]);
  const cz = Math.cos(rot[2]), sz = Math.sin(rot[2]);

  // Rotation order: Y * X * Z (yaw, pitch, roll)
  const r00 = cy * cz + sy * sx * sz;
  const r01 = cx * sz;
  const r02 = -sy * cz + cy * sx * sz;

  const r10 = -cy * sz + sy * sx * cz;
  const r11 = cx * cz;
  const r12 = sy * sz + cy * sx * cz;

  const r20 = sy * cx;
  const r21 = -sx;
  const r22 = cy * cx;

  out[0] = r00 * scl[0]; out[1] = r01 * scl[0]; out[2] = r02 * scl[0]; out[3] = 0;
  out[4] = r10 * scl[1]; out[5] = r11 * scl[1]; out[6] = r12 * scl[1]; out[7] = 0;
  out[8] = r20 * scl[2]; out[9] = r21 * scl[2]; out[10] = r22 * scl[2]; out[11] = 0;
  out[12] = pos[0];      out[13] = pos[1];      out[14] = pos[2];      out[15] = 1;
  return out;
}

export function mat4Perspective(fovRad, aspect, near, far, out = new Float32Array(16)) {
  const f = 1.0 / Math.tan(fovRad * 0.5);
  const nf = 1 / (near - far);
  out.fill(0);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) * nf;
  out[11] = -1;
  out[14] = 2 * far * near * nf;
  return out;
}

export function mat4LookAt(eye, target, up, out = new Float32Array(16)) {
  let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
  let zl = Math.hypot(zx, zy, zz) || 1;
  zx /= zl; zy /= zl; zz /= zl;

  let xx = up[1] * zz - up[2] * zy;
  let xy = up[2] * zx - up[0] * zz;
  let xz = up[0] * zy - up[1] * zx;
  let xl = Math.hypot(xx, xy, xz) || 1;
  xx /= xl; xy /= xl; xz /= xl;

  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;

  out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
  out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
  out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
  out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
  out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
  out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
  out[15] = 1;
  return out;
}

function mat3NormalFromMat4(m, out = new Float32Array(9)) {
  const a00 = m[0], a01 = m[1], a02 = m[2];
  const a10 = m[4], a11 = m[5], a12 = m[6];
  const a20 = m[8], a21 = m[9], a22 = m[10];

  const b01 = a22 * a11 - a12 * a21;
  const b11 = -a22 * a10 + a12 * a20;
  const b21 = a21 * a10 - a11 * a20;
  let det = a00 * b01 + a01 * b11 + a02 * b21;
  if (Math.abs(det) < 1e-8) {
    out.set([1, 0, 0, 0, 1, 0, 0, 0, 1]);
    return out;
  }
  det = 1.0 / det;
  out[0] = b01 * det;
  out[1] = (-a22 * a01 + a02 * a21) * det;
  out[2] = (a12 * a01 - a02 * a11) * det;
  out[3] = b11 * det;
  out[4] = (a22 * a00 - a02 * a20) * det;
  out[5] = (-a12 * a00 + a02 * a10) * det;
  out[6] = b21 * det;
  out[7] = (-a21 * a00 + a01 * a20) * det;
  out[8] = (a11 * a00 - a01 * a10) * det;
  return out;
}

export class Node3D {
  constructor(mesh = null, material = null) {
    this.mesh = mesh;
    this.material = material;
    this.pos = [0, 0, 0];
    this.rot = [0, 0, 0];
    this.scl = [1, 1, 1];
    this.visible = true;
    this.children = [];
    this.localMatrix = mat4Identity();
    this.worldMatrix = mat4Identity();
  }

  add(child) {
    this.children.push(child);
    return child;
  }

  remove(child) {
    const idx = this.children.indexOf(child);
    if (idx !== -1) this.children.splice(idx, 1);
  }

  setPos(x, y, z) {
    this.pos[0] = x; this.pos[1] = y; this.pos[2] = z;
    return this;
  }

  setRot(x, y, z) {
    this.rot[0] = x; this.rot[1] = y; this.rot[2] = z;
    return this;
  }

  setScale(x, y = x, z = x) {
    this.scl[0] = x; this.scl[1] = y; this.scl[2] = z;
    return this;
  }

  updateWorld(parentMatrix = null) {
    mat4Compose(this.pos, this.rot, this.scl, this.localMatrix);
    if (parentMatrix) {
      mat4Multiply(parentMatrix, this.localMatrix, this.worldMatrix);
    } else {
      this.worldMatrix.set(this.localMatrix);
    }
    for (let i = 0; i < this.children.length; i++) {
      this.children[i].updateWorld(this.worldMatrix);
    }
  }
}

// ===== 几何体生成器 =====
function buildMesh(gl, positions, normals, indices) {
  const posBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);

  const normBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normals), gl.STATIC_DRAW);

  const idxBuf = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

  return { posBuf, normBuf, idxBuf, count: indices.length };
}

export function createBoxMesh(gl, w = 1, h = 1, d = 1) {
  const hw = w / 2, hh = h / 2, hd = d / 2;
  const faces = [
    { n: [0, 0, 1],  v: [[-hw,-hh,hd],[hw,-hh,hd],[hw,hh,hd],[-hw,hh,hd]] },
    { n: [0, 0, -1], v: [[hw,-hh,-hd],[-hw,-hh,-hd],[-hw,hh,-hd],[hw,hh,-hd]] },
    { n: [0, 1, 0],  v: [[-hw,hh,hd],[hw,hh,hd],[hw,hh,-hd],[-hw,hh,-hd]] },
    { n: [0, -1, 0], v: [[-hw,-hh,-hd],[hw,-hh,-hd],[hw,-hh,hd],[-hw,-hh,hd]] },
    { n: [1, 0, 0],  v: [[hw,-hh,hd],[hw,-hh,-hd],[hw,hh,-hd],[hw,hh,hd]] },
    { n: [-1, 0, 0], v: [[-hw,-hh,-hd],[-hw,-hh,hd],[-hw,hh,hd],[-hw,hh,-hd]] },
  ];
  const pos = [], norm = [], idx = [];
  let off = 0;
  for (const f of faces) {
    for (const p of f.v) {
      pos.push(p[0], p[1], p[2]);
      norm.push(f.n[0], f.n[1], f.n[2]);
    }
    idx.push(off, off + 1, off + 2, off, off + 2, off + 3);
    off += 4;
  }
  return buildMesh(gl, pos, norm, idx);
}

export function createSphereMesh(gl, r = 0.5, segX = 16, segY = 12) {
  const pos = [], norm = [], idx = [];
  for (let y = 0; y <= segY; y++) {
    const v = y / segY;
    const phi = v * Math.PI;
    for (let x = 0; x <= segX; x++) {
      const u = x / segX;
      const theta = u * Math.PI * 2;
      const nx = Math.sin(phi) * Math.cos(theta);
      const ny = Math.cos(phi);
      const nz = Math.sin(phi) * Math.sin(theta);
      pos.push(nx * r, ny * r, nz * r);
      norm.push(nx, ny, nz);
    }
  }
  const stride = segX + 1;
  for (let y = 0; y < segY; y++) {
    for (let x = 0; x < segX; x++) {
      const a = y * stride + x;
      const b = a + stride;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  return buildMesh(gl, pos, norm, idx);
}

export function createCylinderMesh(gl, rTop = 0.5, rBot = 0.5, h = 1, seg = 14) {
  const pos = [], norm = [], idx = [];
  const hh = h / 2;
  const slope = (rBot - rTop) / h;

  // Side vertices
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    const nl = Math.hypot(ca, slope, sa) || 1;
    const nx = ca / nl, ny = slope / nl, nz = sa / nl;
    pos.push(ca * rTop, hh, sa * rTop);
    norm.push(nx, ny, nz);
    pos.push(ca * rBot, -hh, sa * rBot);
    norm.push(nx, ny, nz);
  }
  for (let i = 0; i < seg; i++) {
    const k = i * 2;
    idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
  }

  // Caps
  if (rTop > 0.0001) {
    const cIdx = pos.length / 3;
    pos.push(0, hh, 0); norm.push(0, 1, 0);
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      pos.push(Math.cos(a) * rTop, hh, Math.sin(a) * rTop);
      norm.push(0, 1, 0);
    }
    for (let i = 0; i < seg; i++) {
      idx.push(cIdx, cIdx + 1 + i + 1, cIdx + 1 + i);
    }
  }
  if (rBot > 0.0001) {
    const cIdx = pos.length / 3;
    pos.push(0, -hh, 0); norm.push(0, -1, 0);
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      pos.push(Math.cos(a) * rBot, -hh, Math.sin(a) * rBot);
      norm.push(0, -1, 0);
    }
    for (let i = 0; i < seg; i++) {
      idx.push(cIdx, cIdx + 1 + i, cIdx + 1 + i + 1);
    }
  }
  return buildMesh(gl, pos, norm, idx);
}

export function createTorusMesh(gl, majorR = 0.5, minorR = 0.1, segMaj = 20, segMin = 10) {
  const pos = [], norm = [], idx = [];
  for (let j = 0; j <= segMaj; j++) {
    const u = (j / segMaj) * Math.PI * 2;
    const cu = Math.cos(u), su = Math.sin(u);
    for (let i = 0; i <= segMin; i++) {
      const v = (i / segMin) * Math.PI * 2;
      const cv = Math.cos(v), sv = Math.sin(v);
      const r = majorR + minorR * cv;
      // Torus in YZ plane (perfect for bike wheels rolling along -Z!)
      const x = minorR * sv;
      const y = r * su;
      const z = r * cu;
      pos.push(x, y, z);
      norm.push(sv, cv * su, cv * cu);
    }
  }
  const stride = segMin + 1;
  for (let j = 0; j < segMaj; j++) {
    for (let i = 0; i < segMin; i++) {
      const a = j * stride + i;
      const b = a + stride;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  return buildMesh(gl, pos, norm, idx);
}

export function createRampMesh(gl, w = 2.4, h = 1.1, d = 3.8) {
  // Wedge rising from +Z (near player) to -Z (high edge ahead)
  const hw = w / 2, hd = d / 2;
  const pos = [], norm = [], idx = [];
  let off = 0;

  function addQuad(p0, p1, p2, p3, n) {
    pos.push(...p0, ...p1, ...p2, ...p3);
    for (let k = 0; k < 4; k++) norm.push(...n);
    idx.push(off, off + 1, off + 2, off, off + 2, off + 3);
    off += 4;
  }
  function addTri(p0, p1, p2, n) {
    pos.push(...p0, ...p1, ...p2);
    for (let k = 0; k < 3; k++) norm.push(...n);
    idx.push(off, off + 1, off + 2);
    off += 3;
  }

  const sl = Math.hypot(h, d);
  const sn = [0, d / sl, h / sl];
  // Top slope
  addQuad([-hw, 0, hd], [hw, 0, hd], [hw, h, -hd], [-hw, h, -hd], sn);
  // Back vertical face (-Z)
  addQuad([hw, 0, -hd], [-hw, 0, -hd], [-hw, h, -hd], [hw, h, -hd], [0, 0, -1]);
  // Left & Right triangles
  addTri([-hw, 0, hd], [-hw, h, -hd], [-hw, 0, -hd], [-1, 0, 0]);
  addTri([hw, 0, hd], [hw, 0, -hd], [hw, h, -hd], [1, 0, 0]);
  return buildMesh(gl, pos, norm, idx);
}

// ===== WebGL 渲染器 =====
const VS_SRC = `
attribute vec3 aPos;
attribute vec3 aNorm;

uniform mat4 uModel;
uniform mat4 uViewProj;
uniform mat3 uNormalMat;

varying vec3 vNormal;
varying vec3 vWorldPos;

void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vNormal = normalize(uNormalMat * aNorm);
  gl_Position = uViewProj * wp;
}
`;

const FS_SRC = `
precision mediump float;

varying vec3 vNormal;
varying vec3 vWorldPos;

uniform vec3 uColor;
uniform vec3 uEmissive;
uniform float uAlpha;
uniform float uShininess;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSkyColor;
uniform vec3 uGroundColor;
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;
uniform vec3 uCamPos;

void main() {
  vec3 N = normalize(vNormal);
  vec3 L = normalize(uSunDir);
  vec3 V = normalize(uCamPos - vWorldPos);

  // Hemisphere ambient
  float hemi = N.y * 0.5 + 0.5;
  vec3 ambient = mix(uGroundColor, uSkyColor, hemi) * 0.58;

  // Directional diffuse
  float diff = max(dot(N, L), 0.0);
  vec3 diffuse = uSunColor * diff * 0.78;

  // Blinn-Phong specular
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), uShininess) * (uShininess > 4.0 ? 0.32 : 0.0);

  vec3 lit = uColor * (ambient + diffuse) + vec3(spec) * uSunColor + uEmissive;

  // Distance fog
  float dist = length(uCamPos - vWorldPos);
  float fogF = clamp((dist - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0);
  vec3 finalCol = mix(lit, uFogColor, fogF * fogF);

  gl_FragColor = vec4(finalCol, uAlpha);
}
`;

export class Renderer3D {
  constructor(container) {
    this.canvas = document.createElement("canvas");
    container.appendChild(this.canvas);
    const gl = this.canvas.getContext("webgl", { antialias: true, alpha: false });
    if (!gl) throw new Error("WebGL not supported");
    this.gl = gl;

    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        throw new Error(gl.getShaderInfoLog(s));
      }
      return s;
    };

    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS_SRC));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS_SRC));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(prog));
    }
    this.prog = prog;
    gl.useProgram(prog);

    this.loc = {
      aPos: gl.getAttribLocation(prog, "aPos"),
      aNorm: gl.getAttribLocation(prog, "aNorm"),
      uModel: gl.getUniformLocation(prog, "uModel"),
      uViewProj: gl.getUniformLocation(prog, "uViewProj"),
      uNormalMat: gl.getUniformLocation(prog, "uNormalMat"),
      uColor: gl.getUniformLocation(prog, "uColor"),
      uEmissive: gl.getUniformLocation(prog, "uEmissive"),
      uAlpha: gl.getUniformLocation(prog, "uAlpha"),
      uShininess: gl.getUniformLocation(prog, "uShininess"),
      uSunDir: gl.getUniformLocation(prog, "uSunDir"),
      uSunColor: gl.getUniformLocation(prog, "uSunColor"),
      uSkyColor: gl.getUniformLocation(prog, "uSkyColor"),
      uGroundColor: gl.getUniformLocation(prog, "uGroundColor"),
      uFogColor: gl.getUniformLocation(prog, "uFogColor"),
      uFogNear: gl.getUniformLocation(prog, "uFogNear"),
      uFogFar: gl.getUniformLocation(prog, "uFogFar"),
      uCamPos: gl.getUniformLocation(prog, "uCamPos"),
    };

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    this.proj = new Float32Array(16);
    this.view = new Float32Array(16);
    this.viewProj = new Float32Array(16);
    this.normalMat = new Float32Array(9);

    this.sunDir = [0.55, 0.78, 0.25];
    this.sunColor = [1.0, 0.96, 0.88];
    this.skyColor = [0.55, 0.84, 1.0];
    this.groundColor = [0.85, 0.76, 0.58];
    this.fogColor = [0.68, 0.89, 0.99];
    this.fogNear = 42;
    this.fogFar = 148;

    this.resize();
    window.addEventListener("resize", () => this.resize());
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = w;
    this.height = h;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  render(root, camPos, camTarget, fovDeg = 56) {
    const gl = this.gl;
    gl.clearColor(this.fogColor[0], this.fogColor[1], this.fogColor[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    root.updateWorld();

    mat4Perspective((fovDeg * Math.PI) / 180, this.width / Math.max(1, this.height), 0.15, 220, this.proj);
    mat4LookAt(camPos, camTarget, [0, 1, 0], this.view);
    mat4Multiply(this.proj, this.view, this.viewProj);

    gl.useProgram(this.prog);
    gl.uniformMatrix4fv(this.loc.uViewProj, false, this.viewProj);
    gl.uniform3fv(this.loc.uSunDir, this.sunDir);
    gl.uniform3fv(this.loc.uSunColor, this.sunColor);
    gl.uniform3fv(this.loc.uSkyColor, this.skyColor);
    gl.uniform3fv(this.loc.uGroundColor, this.groundColor);
    gl.uniform3fv(this.loc.uFogColor, this.fogColor);
    gl.uniform1f(this.loc.uFogNear, this.fogNear);
    gl.uniform1f(this.loc.uFogFar, this.fogFar);
    gl.uniform3fv(this.loc.uCamPos, camPos);

    const drawNode = (node) => {
      if (!node.visible) return;
      if (node.mesh && node.material) {
        const m = node.mesh;
        const mat = node.material;
        gl.uniformMatrix4fv(this.loc.uModel, false, node.worldMatrix);
        mat3NormalFromMat4(node.worldMatrix, this.normalMat);
        gl.uniformMatrix3fv(this.loc.uNormalMat, false, this.normalMat);

        gl.uniform3fv(this.loc.uColor, mat.color);
        gl.uniform3fv(this.loc.uEmissive, mat.emissive || [0, 0, 0]);
        gl.uniform1f(this.loc.uAlpha, mat.alpha ?? 1.0);
        gl.uniform1f(this.loc.uShininess, mat.shininess ?? 24.0);

        gl.bindBuffer(gl.ARRAY_BUFFER, m.posBuf);
        gl.enableVertexAttribArray(this.loc.aPos);
        gl.vertexAttribPointer(this.loc.aPos, 3, gl.FLOAT, false, 0, 0);

        gl.bindBuffer(gl.ARRAY_BUFFER, m.normBuf);
        gl.enableVertexAttribArray(this.loc.aNorm);
        gl.vertexAttribPointer(this.loc.aNorm, 3, gl.FLOAT, false, 0, 0);

        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.idxBuf);
        gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
      }
      for (let i = 0; i < node.children.length; i++) {
        drawNode(node.children[i]);
      }
    };

    drawNode(root);
  }
}
