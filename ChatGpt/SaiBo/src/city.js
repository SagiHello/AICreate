import * as T from 'three'
import { launchDecks } from './launch-deck.js'
import { frontierSky } from './frontiers.js'
import { splitSurface, junctions, districtSky } from './junctions.js'
import { Batch, plain, point, rgb, mixColor } from './geometry.js'
import { mod, randomSource } from './circuits.js'
import { tile, gateTexture } from './art.js'
import { planSigns, upright } from './signage.js'
import { wetRoad } from './pipeline.js'
import { addLandmarks, openQuay } from './landmarks.js'

const white = '#ffffff',
  concrete = '#273457',
  black = '#070c22',
  iron = '#151939',
  chrome = '#61729b'
const sides = [-1, 1]

export function skyMesh(art, course) {
  const sky = new T.Mesh(
    new T.CylinderGeometry(695, 695, 850, 72, 1, true),
    new T.MeshBasicMaterial({
      side: T.BackSide,
      map:
        art.skies[course.id] ??
        (course.id >= 5 ? frontierSky(course.sky === 'skyport') : districtSky(course.id === 3)),
      fog: false,
      depthWrite: false,
      color: course.id === 0 ? 0xdfecff : 0xffffff,
    })
  )
  sky.renderOrder = -10
  sky.frustumCulled = false
  sky.rotation.y = [1.47, 2.22, 0.76, 1.36, 1.79][course.id] ?? 0
  return sky
}

function billboard(sign, base, center, ang, w, h, id, reverse = false) {
  const [x, y, z] = center
  const cs = Math.cos(ang),
    sn = Math.sin(ang)
  const at = (a, b, t = 0) => [x + cs * a + sn * t, y + b, z - sn * a + cs * t]
  const l = w * -0.5,
    r = w * 0.5,
    u = h * 0.5,
    v = -u
  const border = Math.min(0.18, w * 0.036)
  base.box(x - sn * 0.12, y, z - cs * 0.12, w + border * 2, h + border * 2, 0.21, black, ang)
  const rect = tile(id)
  if (reverse) [rect[0], rect[2]] = [rect[2], rect[0]]
  sign.quad(at(l, v), at(r, v), at(r, u), at(l, u), white, rect)
  const c = ['#fb1996', '#0afdec', '#ffda12', '#a85cff'][id % 4]
  base.beam(at(l, u, 0.03), at(r, u, 0.03), 0.065, 0.065, c)
  base.beam(at(l, v, 0.03), at(r, v, 0.03), 0.065, 0.065, c)
}

// Place buildings outside a sampled road envelope. Group by city block for culling.
function towers(parent, c, mat, rand, place, plan) {
  const safe = (x, z, r) => !c.envelope.some((n) => (x - n.x) ** 2 + (z + n.y) ** 2 < (c.half + r + 4) ** 2)
  const placed = [],
    cells = new Map()
  const get = (x, z) => {
    const key = Math.floor(x / 120) + '/' + Math.floor(z / 120)
    if (!cells.has(key)) cells.set(key, { fac: new Batch(), metal: new Batch(), sign: new Batch() })
    return cells.get(key)
  }
  for (let layer = 0; layer < 3; layer++) {
    const spacing = [31, 39, 62][layer]
    for (let s = 0; s < c.length; s += spacing)
      for (const side of sides) {
        const distance = [24 + rand() * 15, 61 + rand() * 29, 120 + rand() * 61][layer]
        if (layer === 0 && (c.viaduct(s) || c.tunnel(s) || rand() < (c.id === 0 ? 0.09 : 0.31))) continue
        if ((c.id === 2 && rand() < 0.47) || (c.id === 1 && rand() < 0.34)) continue
        if (openQuay(c, s, side)) continue
        if (
          c.id >= 5 &&
          (c.ramps.some((a) => s > a.start - 80 && s < a.lip + 215) || (c.sky === 'rift' && layer === 0))
        )
          continue
        if (c.id >= 3 && (rand() < 0.36 || (c.id === 3 && layer === 0 && rand() < 0.49))) continue
        const loc = c.sample(s + rand() * 19, distance * side)
        const x = loc.x,
          z = -loc.y
        const w = [13, 20, 28][layer] + rand() * [11, 14, 20][layer],
          d = w * (0.61 + rand() * 0.52)
        const radius = Math.hypot(w, d) * 0.5
        if (
          !safe(x, z, radius) ||
          placed.some((v) => (v.x - x) ** 2 + (v.z - z) ** 2 < ((v.r + radius) * 0.7) ** 2)
        )
          continue
        placed.push({ x, z, r: radius })
        const { fac, metal, sign } = get(x, z)
        const angle = -loc.dir + (rand() - 0.5) * 0.19
        const co = Math.cos(angle),
          si = Math.sin(angle)
        const q = (a, b, k) => [x + a * co + k * si, b, z - a * si + k * co]
        const start = -34
        const height =
          loc.h +
          (7 + rand() ** 1.65 * (layer === 0 ? 75 : 128)) * (c.id === 0 ? 1 : c.id === 1 ? 0.57 : 0.51)
        const near = layer === 0
        const v = Math.floor(rand() * 8)
        const tone = rgb(
          c.id === 1
            ? '#ffb9a9'
            : c.id === 2
              ? '#b8a3ff'
              : c.id === 3
                ? '#77ffcf'
                : c.id === 4
                  ? '#ff9cdf'
                  : '#adc7ff',
          0.72 + rand() * 0.28
        )
        const shine = rand() < 0.46 ? c.color : rand() < 0.7 ? c.accent : '#6895ff'
        const pts = [
          [-w * 0.5, d * 0.5],
          [w * 0.5, d * 0.5],
          [w * 0.5, -d * 0.5],
          [-w * 0.5, -d * 0.5],
        ]
        const uv = tile(v, 4, 2)
        for (let k = 0; k < 4; k++) {
          const [a, b] = pts[k],
            [a2, b2] = pts[(k + 1) % 4]
          const levels = Math.max(1, Math.round((height - start) / 48))
          for (let l = 0; l < levels; l++) {
            const y0 = start + ((height - start) * l) / levels,
              y1 = start + ((height - start) * (l + 1)) / levels
            fac.quad(
              q(a, y0, b),
              q(a2, y0, b2),
              q(a2, y1, b2),
              q(a, y1, b),
              rgb(tone, k % 2 === 1 ? 0.63 : 1),
              uv
            )
          }
          if (k < 3 && (near || rand() < 0.34)) {
            metal.beam(q(a, height, b), q(a2, height, b2), 0.36, 0.37, iron)
            metal.beam(q(a, height - 0.4, b), q(a2, height - 0.4, b2), 0.22, 0.23, shine)
            if (rand() < 0.56) metal.beam(q(a, -1, b), q(a, height, b), 0.24, 0.23, shine)
          }
        }
        metal.box(x, height + 0.22, z, w + 0.16, 0.43, d + 0.16, concrete, angle)
        metal.box(x, height + 1.6, z, w * 0.64, 3, d * 0.77, iron, angle)
        if (height > 45 && rand() > 0.21) {
          const peak = height + 6 + rand() * 18
          metal.beam(q(0, height + 1, 0), q(0, peak, 0), 0.31, 0.36, chrome)
          metal.box(x, peak, z, 0.62, 0.74, 0.62, '#ff3d62')
          metal.box(x, height + 4, z, w * 0.29, 7, d * 0.3, iron, angle)
        }
        if (near && rand() > 0.22) {
          const onInner = -side * (w * 0.5 + 0.39)
          const adH = Math.min(height - loc.h - 2, 16 + rand() * 16)
          if (adH > 5) {
            const adId = plan.facade(s, rand() < 0.52 ? Math.floor(rand() * 4) : 4 + Math.floor(rand() * 4))
            billboard(
              sign,
              metal,
              q(onInner, loc.h + 3 + adH * 0.5, 0),
              angle - (side * Math.PI) / 2,
              upright(adId) ? d * 0.48 : Math.min(d * 0.88, adH),
              adH,
              adId
            )
            if (rand() < 0.68) {
              const id = plan.facade(s, rand() < 0.4 ? Math.floor(rand() * 4) : 4 + Math.floor(rand() * 4))
              billboard(
                sign,
                metal,
                q(0, loc.h + adH * 0.51 + 4, d * 0.5 + 0.22),
                angle,
                w * (upright(id) ? 0.42 : 0.84),
                adH,
                id
              )
            }
          }
        }
      }
  }
  for (const { metal, fac, sign } of cells.values()) {
    const group = new T.Group()
    fac.put(group, mat.fac)
    metal.put(group, mat.solid)
    sign.put(group, mat.sign)
    const sphere = new T.Box3().setFromObject(group).getBoundingSphere(new T.Sphere())
    place.push({ group, center: sphere.center, cut: 340 + sphere.radius })
    parent.add(group)
  }
}

function gate(group, c, materials, f) {
  const solid = new Batch(),
    sign = new Batch(),
    flag = new Batch()
  const e = c.half,
    co = c.color
  for (const side of sides) {
    const x = side * (e + 0.19)
    solid.beam(f(0, x, -0.25), f(0, x, 8.35), 0.92, 1, iron, true)
    solid.beam(f(0, x * 0.972, 0.25), f(0, x * 0.972, 6.55), 0.22, 0.92, co)
    solid.beam(f(0, x, 4.66), f(0, x * 0.73, 7.25), 0.67, 0.85, chrome, true)
    solid.beam(f(-0.24, x, 4.48), f(-0.24, x * 0.73, 7.09), 0.24, 0.41, c.accent)
    billboard(sign, solid, f(-0.77, x * 1.14, 6.83), -c.at(0).dir, 2.8, 6.86, [12, 13, 14, 6, 4, 7, 5][c.id])
    solid.beam(f(0, x * 1.36, -0.14), f(0, x * 1.36, 11.91), 0.14, 0.14, co)
    solid.beam(f(0, x * 1.13, -0.24), f(0, x * 1.13, 10.31), 0.74, 0.79, black, true)
    for (let i = 0; i < 3; i++) {
      const a = side * (2.71 + i * 0.62)
      solid.beam(f(0.01, a - 0.22, 5.55), f(0.01, a + 0.22, 5.55), 0.44, 0.38, co)
    }
  }
  solid.beam(f(0, -e, 7.11), f(0, e, 7.11), 1.78, 2.65, black, true)
  solid.beam(f(0, -e, 5.721), f(0, e, 5.721), 1.66, 0.12, white)
  solid.beam(f(0, -e, 8.486), f(0, e, 8.486), 1.62, 0.12, c.accent)
  flag.quad(f(-0.931, -e, 5.93), f(-0.931, e, 5.93), f(-0.931, e, 8.303), f(-0.931, -e, 8.303), white)
  solid.put(group, materials.solid)
  sign.put(group, materials.sign)
  flag.put(group, plain({ map: gateTexture(c) }))
}

function viaduct(c, solid, f) {
  const [a, b] = c.bridge.map((t) => t * c.length)
  const span = (b - a) / 3,
    tall = c.id === 2 ? 43 : 33
  for (let k = 0; k <= 3; k++) {
    const s = a + k * span
    for (const sign of sides) {
      const edge = sign * (c.half + 3.09),
        top = sign * (c.half + 1.62)
      solid.beam(f(s, edge, -29), f(s, edge, 1.4), 2.95, 3.4, iron, true)
      solid.beam(f(s, edge, 0), f(s, top, tall), 2.14, 2.08, concrete, true)
      solid.beam(f(s, edge - sign * 1.1, 0.4), f(s, top - sign * 1.1, tall), 0.28, 1.91, c.color)
      solid.beam(f(s, edge, 3), f(s, sign * 5.4, 14.3), 1.13, 1.49, iron, true)
      solid.beam(f(s - 0.47, edge - sign * 0.5, 3.07), f(s - 0.47, sign * 5.42, 14.39), 0.161, 0.18, c.accent)
      solid.beam(f(s, top, tall), f(s, top, tall + 3.1), 0.35, 0.34, '#ff234e')
      if (k === 3) continue
      const q = (v) =>
        f(s + v * span, top + sign * 1.48 * Math.sin(v * Math.PI), 4.5 + (tall - 5.7) * (2 * v - 1) ** 2)
      for (let j = 0; j < 22; j++) {
        solid.beam(q(j / 22), q((j + 1) / 22), 0.25, 0.28, c.color)
        solid.beam(f(s + (j / 22) * span, edge, 0.32), q(j / 22), 0.11, 0.105, j % 3 ? chrome : c.accent)
      }
    }
    for (const y of [14.3, tall - 5.1])
      solid.beam(f(s, -c.half - 2, y), f(s, c.half + 2, y), 1.82, 1.64, c.id === 2 ? c.accent : chrome, true)
    for (const y of [13.45, tall - 6])
      solid.beam(f(s, -c.half - 2, y), f(s, c.half + 2, y), 1.84, 0.17, c.color)
  }
}
function overpass(c, b, s, f) {
  const angle = -c.at(s).dir,
    y = 12 + (s % 6)
  const pt = (u, k, h) => {
    const mid = f(s, u, y + h)
    return [mid[0] + k * Math.sin(angle), mid[1], mid[2] + k * Math.cos(angle)]
  }
  for (const side of sides) {
    const edge = side * 5.36
    for (let n = -4; n < 4; n++) {
      const x = n * 24,
        x1 = x + 24
      b.quad(pt(x, edge, -1.2), pt(x1, edge, -1.2), pt(x1, edge, 1.11), pt(x, edge, 1.11), concrete)
      b.beam(pt(x, edge, 0.59), pt(x1, edge, 0.59), 0.21, 0.16, side > 0 ? c.accent : c.color)
      b.beam(pt(x, edge, -1.04), pt(x1, edge, -1.04), 0.37, 0.28, black)
      b.beam(pt(x, edge, 1.32), pt(x1, edge, 1.32), 0.18, 0.16, chrome)
      b.beam(pt(x, edge, 1.84), pt(x1, edge, 1.84), 0.16, 0.12, chrome)
      b.beam(pt(x, edge, 1), pt(x, edge, 1.87), 0.16, 0.14, chrome)
    }
    const i = side * (c.half + 5.6)
    b.beam(pt(i, 0, -y - 24), pt(i, 0, -1), 4.64, 3.9, iron, true)
    b.beam(pt(i, 0, -2.11), pt(i, 0, -0.97), 6.2, 10.66, concrete, true)
  }
  b.quad(pt(-96, -5.36, -1.18), pt(96, -5.36, -1.18), pt(96, 5.36, -1.18), pt(-96, 5.36, -1.18), black)
  for (let n = -72; n < 80; n += 4)
    b.beam(pt(n, -5.35, -1.25), pt(n, 5.35, -1.25), 0.28, 0.15, n % 20 ? concrete : c.color)
}

function padMesh(b, fx, f, pad) {
  const { s, x, w, len } = pad,
    l = x - w / 2,
    r = x + w / 2
  const v = (z, k, h = 0.041) => f(s + z, k, h)
  for (let i = 0; i < 6; i++) {
    const j = -len * 0.5 + (len * i) / 6,
      k = j + len / 6
    b.quad(v(j, l), v(j, r), v(k, r), v(k, l), '#03638c')
    for (const a of [l, r]) b.beam(v(j, a, 0.068), v(k, a, 0.068), 0.096, 0.025, '#97ffff')
  }
  for (let i = 0; i < 4; i++) {
    const z = -5.2 + i * 2.49
    for (const side of sides) {
      const end = x + side * (w * 0.5 - 0.29)
      b.quad(
        v(z, end, 0.081),
        v(z + 1.12, x, 0.081),
        v(z + 2.08, x, 0.081),
        v(z + 0.96, end, 0.081),
        i === 3 ? white : '#12fffb'
      )
    }
  }
  fx.quad(v(-len, l - 2, 0.135), v(-len, r + 2, 0.135), v(len, r + 2, 0.135), v(len, l - 2, 0.135), '#23eaff')
}
function streetLight(b, fx, f, s, side, edge, lit) {
  const x = (edge + 0.68) * side,
    inner = (edge - 3.73) * side
  const a = f(s, x, -0.31),
    c = f(s, x, 6.5),
    d = f(s, x - 1.59 * side, 8.03),
    e = f(s, inner, 8.03)
  b.beam(a, c, 0.195, 0.15, chrome, true)
  b.beam(f(s, x, -0.34), f(s, x, 1.74), 0.48, 0.37, concrete, true)
  b.beam(c, d, 0.22, 0.22, chrome)
  b.beam(d, e, 0.33, 0.25, concrete)
  b.beam(f(s, x - 1.63 * side, 7.89), f(s, inner, 7.89), 0.31, 0.101, '#e2f9ff')
  b.beam(f(s, x - side * 0.105, 2.41), f(s, x - side * 0.105, 5.25), 0.054, 0.098, lit)
  const mid = inner + side * 1.34
  fx.quad(f(s, mid - 4, 6.07), f(s, mid + 4, 6.07), f(s, mid + 4, 9.61), f(s, mid - 4, 9.61), lit)
  fx.quad(
    f(s - 7.32, mid - 3.8, 0.096),
    f(s - 7.32, mid + 3.8, 0.096),
    f(s + 7.32, mid + 3.8, 0.096),
    f(s + 7.32, mid - 3.8, 0.096),
    rgb(lit, 0.39)
  )
}

function roadside(c, f, road, mats, root, partition, plan) {
  const half = c.half
  const { count: n, step: ds } = plan
  const packet = 26
  let b, sign, fx, g
  const count = Math.round(c.length / 40)
  for (let i = 0; i < n; i++) {
    const s = i * ds,
      t = (i + 1) * ds,
      mid = (s + t) / 2
    if (i % packet === 0) {
      g = new T.Group()
      root.add(g)
      b = new Batch()
      sign = new Batch()
      fx = new Batch()
      partition.push({ group: g, s: mod((i + packet / 2) * ds, c.length) })
    }
    if (!splitSurface(c, road, b, s, t, (i * count) / n, ((i + 1) * count) / n))
      road.quad(f(s, -half), f(s, half), f(t, half), f(t, -half), white, [
        0,
        ((i + 1) * count) / n,
        1,
        (i * count) / n,
      ])
    const tunnel = c.tunnel(mid)
    const bend = c.at(mid + 6).bend
    const head = c.at(mid)
    const ad = plan.bySegment.get(i)
    for (const side of sides) {
      const edge = side * half,
        col = side === -1 ? c.color : c.accent
      const v = (z, x, h) => f(z, edge + x * side, h)
      const strip = (dx, y, xx, yy, color) =>
        b.quad(v(s, dx, y), v(t, dx, y), v(t, xx, yy), v(s, xx, yy), color)
      strip(0.025, -0.47, 0, 0.294, black)
      strip(0, 0.294, 0.172, 1.014, i % 2 ? concrete : '#202f4f')
      strip(0.172, 1.014, 0.593, 1.034, chrome)
      strip(0.022, 0.45, 0.073, 0.69, col)
      strip(0.02, 0.48, 0.048, 0.536, mixColor(col, white, 0.76))
      strip(-0.036, 0.14, -0.03, 0.208, i % 4 === 0 ? white : col)
      if (i % 4 === 0) strip(0.073, 0.74, 0.093, 0.91, '#ecf4ff')
      b.beam(v(s, 0.32, 1.252), v(t, 0.32, 1.252), 0.176, 0.067, iron)
      if (i % 2 === 0) b.beam(v(s, 0.32, 1.023), v(s, 0.32, 1.304), 0.11, 0.11, iron)
      if (tunnel) {
        strip(0.61, 0.8, 0.61, 5.01, i % 4 ? iron : '#2b2453')
        strip(0.61, 5.01, -2, 7.86, concrete)
        strip(-2, 7.86, -half, 7.86, i % 4 ? '#0a0c29' : '#1d1f40')
        strip(0.552, 1.68, 0.552, 1.788, col)
        strip(-1.46, 7.21, -1.26, 6.98, col)
        strip(-5.73, 7.802, -5.44, 7.802, i % 5 === 0 ? white : '#577cb8')
        if (i % 3 === 0) {
          b.beam(v(s, 0.409, 0.946), v(s, 0.409, 5.04), 0.308, 0.3, chrome)
          b.beam(v(s, 0.409, 5.04), v(s, -2.03, 7.74), 0.314, 0.33, chrome)
          b.beam(v(s, -2.03, 7.74), v(s, -half, 7.74), 0.303, 0.29, i % 9 ? iron : col)
          b.beam(v(s, 0.226, 1.91), v(s, 0.226, 4.87), 0.116, 0.23, i % 9 ? col : white)
        }
      } else {
        if (i % 10 === 0) {
          if (plan.lightClear(s, side)) streetLight(b, fx, f, s, side, half, col)
          else if (c.forkAt(s)?.high === side) {
            // Keep a luminous road edge without a pole across a raised sign.
            b.beam(v(s - 1.17, 0.26, 1.24), v(s + 1.17, 0.26, 1.24), 0.19, 0.1, '#84ffff')
          }
        }
        if (i % 3 === 1) {
          b.beam(v(s, 0.386, 0.93), v(s, 0.386, 1.66), 0.183, 0.11, iron)
          b.beam(v(s, 0.386, 1.44), v(s, 0.386, 1.72), 0.192, 0.144, col)
        }
      }
      const ahead = c.at(s + 47).bend
      const turn = Math.abs(bend) > 0.005 ? bend : Math.abs(ahead) > 0.007 ? ahead : 0
      if (turn * side < 0 && i % 3 === 0 && Math.abs(bend) > 0.0018) {
        const x = half + (tunnel ? 0.116 : 1.37)
        const angle = -head.dir - side * 1.027
        billboard(sign, b, f(s, side * x, 2.03), angle, 3.53, 1.76, Math.abs(turn) > 0.01 ? 8 : 9, turn < 0)
        b.beam(f(s + 0.25, side * x, 0.5), f(s + 0.25, side * x, 1.41), 0.2, 0.18, iron)
      }
      if (ad?.side === side) {
        const { id } = ad
        const h = id < 4 ? 10.8 : id < 8 ? 14.2 : 7.41,
          w = id < 4 ? 10.8 : id < 8 ? 6.68 : 11.4
        const px = side * (half + 7.65),
          y = ad.height
        const angle = -head.dir - side * ad.tilt
        billboard(sign, b, f(s, px, y + h / 2), angle, w, h, id)
        b.beam(f(s, px, -12), f(s, px, y), 0.76, 0.89, iron, true)
        b.beam(f(s, px, y - 1.3), f(s, px, y - 0.2), 0.98, 1.17, col)
      }
    }
    if ((i + 1) % packet === 0 || i === n - 1) {
      b.put(g, mats.solid)
      sign.put(g, mats.sign)
      fx.put(g, mats.fx)
    }
  }
}

export function createCity(course, art, mirror) {
  const root = new T.Group()
  const sky = skyMesh(art, course)
  root.add(sky)
  const road = new Batch(),
    extra = new Batch(),
    fx = new Batch()
  const f = (s, x, y = 0) => point(course.sample(s, x), y)
  const mats = {
    solid: plain(),
    sign: plain({ map: art.ads }),
    fac: plain({ map: art.buildings }),
    fx: plain({
      map: art.shine,
      transparent: true,
      opacity: 0.41,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  }
  const sections = [],
    buildings = []
  const plan = planSigns(course)
  roadside(course, f, road, mats, root, sections, plan)
  const surface = road.put(root, wetRoad(art, course, mirror))
  const seed = randomSource(9123 + course.id * 237)
  towers(root, course, mats, seed, buildings, plan)
  gate(root, course, mats, f)
  launchDecks(root, course, mats, f, sections)
  junctions(root, course, mats, f, sections)
  viaduct(course, extra, f)
  sections.push(...addLandmarks(root, course, mats.solid, f))
  const bridges = [
    [0.049, 0.197, 0.389, 0.868, 0.935],
    [0.078, 0.26, 0.648, 0.947],
    [0.063, 0.153, 0.511, 0.667, 0.885],
  ]
  for (const fraction of course.bridges ?? bridges[course.id])
    overpass(course, extra, fraction * course.length, f)
  for (const pad of course.pads) padMesh(extra, fx, f, pad)
  const w = course.half * 1.82,
    n = 36
  for (let i = 0; i < n; i++) {
    const left = -w / 2 + (i * w) / n,
      right = left + w / n
    for (let j = 0; j < 3; j++) {
      const s = (j - 1) * 0.5
      extra.quad(
        f(s, left, 0.048),
        f(s, right, 0.048),
        f(s + 0.5, right, 0.048),
        f(s + 0.5, left, 0.048),
        (i + j) % 2 ? black : white
      )
    }
  }
  for (let j = 0; j < 6; j++) {
    const x = j % 2 === 0 ? -2.65 : 2.65,
      s = -3 - j * 5.15 - 2.55
    for (const a of sides)
      extra.beam(f(s, x + a * 1.36, 0.031), f(s + 1.69, x + a * 1.36, 0.031), 0.139, 0.026, white)
    extra.beam(f(s, x - 1.4, 0.03), f(s, x + 1.4, 0.03), 0.134, 0.022, white)
  }
  extra.put(root, mats.solid)
  fx.put(root, mats.fx)
  // The skyport return crosses beneath the hangar straight. Keep both
  // decks in the culling set while driving under or over this junction.
  if (course.deckPair) {
    const { upper: a, lower: b } = course.deckPair
    for (const batch of sections) {
      if (Math.abs(batch.s - a) < 107) batch.nearby = b
      else if (Math.abs(batch.s - b) < 107) batch.nearby = a
    }
    const deck = new Batch()
    for (let v = -42; v < 42; v += 3) {
      const s = a + v
      deck.quad(
        f(s, -course.half, -1.3),
        f(s, course.half, -1.3),
        f(s + 3, course.half, -1.3),
        f(s + 3, -course.half, -1.3),
        iron
      )
      for (const side of sides) {
        const x = side * course.half
        deck.quad(f(s, x, -1.32), f(s, x, 0), f(s + 3, x, 0), f(s + 3, x, -1.32), concrete)
        deck.beam(f(s, x, -1.2), f(s + 3, x, -1.2), 0.19, 0.14, course.color)
      }
      if (v % 6 === 0)
        deck.beam(f(s, -course.half, -1.38), f(s, course.half, -1.38), 0.45, 0.2, v % 12 ? chrome : white)
      if (Math.abs(v) === 21)
        for (const sign of sides) deck.beam(f(s, sign * 7, -1.3), f(s, sign * 7, -57), 2.29, 2.1, iron, true)
    }
    deck.put(root, mats.solid)
  }
  const water = new T.Mesh(
    new T.PlaneGeometry(4700, 4700),
    new T.MeshBasicMaterial({
      color:
        course.id === 1 ? '#712750' : course.id === 5 ? '#425a99' : course.id === 6 ? '#741c28' : '#0b103b',
    })
  )
  water.position.y = -30
  water.rotation.x = -Math.PI / 2
  root.add(water)
  const len = course.length
  function focus(p, cam, quality, time, reduced) {
    sky.position.copy(cam.position)
    sky.position.y += [149, 132, 136][course.id] ?? 144
    const forward = quality === 0 ? 265 : 371
    for (const batch of sections) {
      const range = mod(batch.s - p.s + len * 0.5, len) - len * 0.5
      batch.group.visible =
        (range >= -103 && range <= forward) ||
        (batch.nearby !== undefined && Math.abs(mod(batch.nearby - p.s + len / 2, len) - len / 2) < forward)
      batch.animate?.(batch.group, range, p, time, reduced)
    }
    for (const cell of buildings) {
      cell.group.visible =
        cell.center.distanceToSquared(cam.position) < (cell.cut - (quality === 0 ? 92 : 0)) ** 2
    }
  }
  return { root, sky, surface, focus }
}
