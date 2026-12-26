import * as T from 'three'

// Static scenery is built into indexed batches, not one draw per light or window.
// Coordinates are world metres. Texture panels use bottom-left, bottom-right,
// top-right, top-left corner order. Each panel has its own flat normal.
const cache = new Map()
export function tint(c) {
  if (c?.isColor) return c
  if (!cache.has(c)) cache.set(c, new T.Color(c))
  return cache.get(c)
}
export const rgb = (c, g = 1) => tint(c).clone().multiplyScalar(g)
export const mixColor = (a, b, t) => tint(a).clone().lerp(tint(b), t)
export const point = (road, y = 0) => [road.x, road.h + y, -road.y]
export const vec = (a) => new T.Vector3(...a)
export const blendPoint = (a, b, t) => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
]

export class Batch {
  constructor() {
    this.xyz = []
    this.colors = []
    this.uv = []
    this.indices = []
  }
  _v(p, c, u, v) {
    this.xyz.push(p[0], p[1], p[2])
    const color = tint(c)
    this.colors.push(color.r, color.g, color.b)
    this.uv.push(u, v)
  }
  quad(a, b, c, d, col, st, top) {
    const i = this.xyz.length / 3
    const [l, t, r, bm] = st || [0, 1, 1, 0]
    this._v(a, col, l, bm)
    this._v(b, col, r, bm)
    this._v(c, top || col, r, t)
    this._v(d, top || col, l, t)
    this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  tri(a, b, c, col) {
    const i = this.xyz.length / 3
    this._v(a, col, 0, 0)
    this._v(b, col, 1, 0)
    this._v(c, col, 1, 1)
    this.indices.push(i, i + 1, i + 2)
  }
  polygon(ps, c) {
    for (let k = 2; k < ps.length; k++) this.tri(ps[0], ps[k - 1], ps[k], c)
  }
  box(x, y, z, w, h, d, col, angle = 0, shade = true) {
    const si = Math.sin(angle),
      co = Math.cos(angle)
    const v = (a, b, c) => [
      x + a * w * co * 0.5 + c * d * si * 0.5,
      y + b * h * 0.5,
      z + c * d * co * 0.5 - a * w * si * 0.5,
    ]
    const a = v(-1, -1, 1),
      b = v(1, -1, 1),
      c = v(1, 1, 1),
      e = v(-1, 1, 1)
    const a1 = v(-1, -1, -1),
      b1 = v(1, -1, -1),
      c1 = v(1, 1, -1),
      e1 = v(-1, 1, -1)
    this.quad(a, b, c, e, col)
    this.quad(b1, a1, e1, c1, shade ? rgb(col, 0.77) : col)
    this.quad(e, c, c1, e1, shade ? rgb(col, 1.35) : col)
    this.quad(a1, b1, b, a, shade ? rgb(col, 0.43) : col)
    this.quad(a1, a, e, e1, shade ? rgb(col, 0.84) : col)
    this.quad(b, b1, c1, c, shade ? rgb(col, 0.65) : col)
  }
  // Rectangular cross-section beam between arbitrary endpoints.
  beam(a, b, w, h, col, shade = false) {
    const dir = vec(b).sub(vec(a)).normalize()
    const u = new T.Vector3(0, 1, 0)
    if (Math.abs(dir.y) > 0.98) u.set(0, 0, 1)
    u.cross(dir).normalize()
    const up = dir
      .clone()
      .cross(u)
      .multiplyScalar(h * 0.5)
    u.multiplyScalar(w * 0.5)
    const p = (pt, k, l) => [pt[0] + k * u.x + l * up.x, pt[1] + k * u.y + l * up.y, pt[2] + k * u.z + l * up.z]
    const s = [
      [1, -1],
      [1, 1],
      [-1, 1],
      [-1, -1],
    ]
    const aa = s.map((q) => p(a, ...q)),
      bb = s.map((q) => p(b, ...q))
    for (let i = 0; i < 4; i++) {
      const next = (i + 1) % 4
      this.quad(aa[i], aa[next], bb[next], bb[i], shade ? rgb(col, [0.85, 1, 0.62, 0.32][i]) : col)
    }
    this.quad(...aa, col)
    this.quad(...bb, col)
  }
  geometry(normals = false) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    geo.setIndex(this.indices)
    if (normals) geo.computeVertexNormals()
    geo.computeBoundingSphere()
    return geo
  }
  mesh(mat, normals = false) {
    if (!this.xyz.length) return null
    return new T.Mesh(this.geometry(normals), mat)
  }
  put(parent, mat, normals = false) {
    const m = this.mesh(mat, normals)
    if (m) parent.add(m)
    return m
  }
}
export const plain = (props = {}) =>
  new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, ...props })

export function canvasTexture(w, h, draw, srgb = true) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d'), w, h)
  const map = new T.CanvasTexture(canvas)
  if (srgb) map.colorSpace = T.SRGBColorSpace
  return map
}

export function glows() {
  const shine = canvasTexture(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (const [t, v] of [
      [0, 1],
      [0.09, 0.79],
      [0.28, 0.39],
      [0.53, 0.135],
      [0.82, 0.028],
      [1, 0],
    ])
      g.addColorStop(t, 'rgba(255,255,255,' + v + ')')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
  const shadow = canvasTexture(128, 256, (c) => {
    c.filter = 'blur(7px)'
    c.fillStyle = '#fff'
    c.fillRect(18, 21, 92, 214)
  })
  return { shine, shadow }
}
export function glowPlane(g, map, x, y, z, w, h, color, opacity = 1, shadow = false) {
  const mat = new T.MeshBasicMaterial({
    map,
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    side: T.DoubleSide,
    blending: shadow ? T.NormalBlending : T.AdditiveBlending,
  })
  const m = new T.Mesh(new T.PlaneGeometry(w, h), mat)
  m.rotation.x = -Math.PI * 0.5
  m.position.set(x, y, z)
  m.renderOrder = shadow ? 1 : 2
  g.add(m)
  return m
}
export function flare(g, map, x, y, z, w, h, color, opacity = 1) {
  const m = new T.Sprite(
    new T.SpriteMaterial({
      map,
      color,
      opacity,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    })
  )
  m.position.set(x, y, z)
  m.scale.set(w, h, 1)
  m.renderOrder = 3
  g.add(m)
  return m
}

export function disposeTree(root, keep = new Set()) {
  const mats = new Set(),
    geos = new Set(),
    maps = new Set()
  root.traverse((o) => {
    if (o.geometry && !o.isSprite) geos.add(o.geometry)
    if (o.material) for (const m of [o.material].flat()) mats.add(m)
  })
  for (const mat of mats) {
    if (keep.has(mat)) continue
    if (mat.map) maps.add(mat.map)
    if (mat.uniforms) for (const u of Object.values(mat.uniforms)) if (u.value?.isTexture) maps.add(u.value)
    mat.dispose()
  }
  for (const map of maps) if (!keep.has(map) && !map.isRenderTargetTexture) map.dispose()
  for (const geo of geos) if (!keep.has(geo)) geo.dispose()
  root.clear()
}
