import { vistas } from './frontiers.js'
import { reactor, arcade } from './junctions.js'
import { Batch, rgb } from './geometry.js'
import { randomSource } from './circuits.js'

const beams = '#17203d',
  steel = '#494d69',
  dark = '#0a1029',
  light = '#f3f6ff'
const harbor = '#ec5122',
  teal = '#178eaf'
const sides = [-1, 1]
export function openQuay(c, s, side) {
  const t = s / c.length
  return (
    c.id === 1 &&
    (t < 0.09 || (t > 0.225 && t < 0.32) || (t > 0.384 && t < 0.54) || (t > 0.824 && t < 0.956)) &&
    side === -1
  )
}
function gantry(b, c, s, detail, rand) {
  const sign = -1
  const X = c.half + 18.5,
    height = 28 + rand() * 9
  const n = c.at(s)
  const sn = Math.sin(n.dir),
    cs = Math.cos(n.dir)
  const p = (x, y, z) => [n.x + (X + x) * sign * cs + z * sn, n.h + y, -n.y + (X + x) * sign * sn - z * cs]
  const frame = (a, v, w = 0.38, col = harbor) => b.beam(a, v, w, w, col, true)
  // Container quay. The crane's cantilever reaches above the water lanes.
  b.box(...p(11, -10, 0), 48, 11, 64, beams, -n.dir)
  for (const i of sides)
    for (const j of sides) {
      frame(p(9 * i, -5, 4 * j), p(5 * i, height, 3.5 * j), 1.39)
      frame(p(i * 9, -4, 4 * j), p(i * 9, -3, 4 * j), 2.32, dark)
      frame(p(6 * i, 12, j * 4), p(6 * i, height, j * 4), 0.46, steel)
      frame(p(5 * i, height + 2, 3.5 * j), p(i * 1.6, height + 12, 3.5 * j), 0.79)
      frame(p(9 * i, -4, 4 * j), p(-7 * i, 10, 4 * j), 0.45)
      frame(p(5 * i, height - 5, 3.5 * j), p(-5 * i, height - 5, 3.5 * j), 1)
      frame(p(i * 1.6, height + 12, 3.5 * j), p(i * 1.6, height + 12, -3.5 * j), 0.63)
      frame(p(i * 1.6, height + 12, 3.5 * j), p(i * 31, height + 3, 2 * j), 0.127, steel)
      frame(p(i * 1.6, height + 12, 3.5 * j), p(i * 19, height + 3, 2 * j), 0.131, steel)
      b.box(...p(i * 1.6, height + 12.54, 3.5 * j), 0.53, 0.59, 0.54, '#ff143e')
    }
  for (const j of sides) {
    frame(p(-31, height, 2 * j), p(37, height, 2 * j), 1.02)
    frame(p(-31, height + 3, 2 * j), p(37, height + 3, 2 * j), 0.72)
    frame(p(-30, height - 0.51, 2 * j), p(36, height - 0.51, 2 * j), 0.183, '#ffd759')
    for (let k = 0; k < 17; k++) {
      frame(p(k * 4 - 31, height + (k % 2) * 3, 2 * j), p(k * 4 - 27, height + 3 - (k % 2) * 3, 2 * j), 0.41)
    }
  }
  b.box(...p(17, height + 2, 0), 8.62, 5.6, 7.11, harbor, -n.dir)
  b.box(...p(16, height + 3, 0), 10.28, 1.8, 7.22, beams, -n.dir)
  b.box(...p(-11, height - 2.03, 0), 4.63, 4, 4.47, steel, -n.dir)
  const drop = height - 8 - rand() * 6
  for (const i of sides)
    for (const j of sides)
      frame(p(-11 + i * 1.46, drop, j * 1.52), p(-11 + i * 1.46, height, j * 1.52), 0.159, dark)
  b.box(...p(-11, drop, 0), 4.13, 1.22, 4, harbor, -n.dir)
  if (detail) b.box(...p(-11, drop - 2.1, 0), 8.33, 3.5, 3.62, teal, -n.dir)
  for (let i = 0; i < 28; i++) {
    const j = i % 7,
      k = Math.floor(i / 7)
    const col = [harbor, teal, '#753e93', '#dc970f'][Math.floor(rand() * 4)]
    b.box(...p(6 + k * 4.17, -3.1, j * 8 - 23), 4, 3.43, 7.8, col, -n.dir)
    if (rand() > 0.31) b.box(...p(6 + k * 4.17, 0.35, j * 8 - 23), 4, 3.43, 7.8, rgb(col, 0.7), -n.dir)
  }
}

function halo(b, c, f, s, k) {
  const w = c.half + 2.37
  const y = 11.7 + Math.sin(k * 0.9) * 1.68
  const p = (i, r, z) =>
    f(s + z, Math.cos((i * Math.PI) / 16) * (w + r), 0.71 + Math.sin((i * Math.PI) / 16) * (y + r))
  const a = k % 4 === 0 ? c.color : c.accent
  for (let i = 0; i < 16; i++) {
    b.beam(p(i, 0, 0), p(i + 1, 0, 0), 0.86, 0.94, beams, true)
    b.beam(p(i, -0.49, -0.35), p(i + 1, -0.49, -0.35), 0.24, 0.32, a)
    b.beam(p(i, 0.36, -0.59), p(i + 1, 0.36, -0.59), 0.12, 0.12, i % 2 ? steel : light)
    if (i % 3 === 0) b.beam(p(i, -0.34, 0), p(i, 1.2, 0), 0.26, 0.59, steel)
  }
  for (const side of sides) {
    const x = side * w
    b.beam(f(s, x, -15), f(s, x, 1.74), 2.36, 2.36, beams, true)
    b.beam(f(s, x, 1.21), f(s, x, 1.68), 2.5, 2.5, a)
  }
}

function temple(b, c, s, x) {
  const pos = c.sample(s, x),
    ang = -pos.dir
  const co = Math.cos(ang),
    si = Math.sin(ang),
    pink = c.accent
  const p = (u, v, w) => [pos.x + u * co + w * si, pos.h + v, -pos.y - u * si + w * co]
  b.box(...p(0, 3, 0), 15, 49, 15, beams, ang)
  for (let level = 0; level < 5; level++) {
    const y = 22 + level * 5.26
    const w = 10.32 - level * 1.17
    b.box(...p(0, y - 1.5, 0), w * 1.29, 4.2, w * 1.29, dark, ang)
    b.box(...p(0, y - 0.76, 0), w * 1.327, 1.19, w * 1.327, '#ff85b2', ang)
    const edges = [
      [-1, 1],
      [1, 1],
      [1, -1],
      [-1, -1],
    ]
    for (let j = 0; j < 4; j++) {
      const [x, z] = edges[j],
        [a, d] = edges[(j + 1) % 4]
      const r = (u, v, dx = 0.0) =>
        p(
          w * (x + (a - x) * u) * (1 - 0.56 * v),
          y + v * 2.6 + Math.pow(Math.abs(u - 0.5) * 2, 3) * 1.8 * (1 - v) + dx,
          w * (z + (d - z) * u) * (1 - 0.56 * v)
        )
      for (let k = 0; k < 6; k++) {
        const left = k / 6,
          right = (k + 1) / 6
        b.quad(r(left, 0), r(right, 0), r(right, 1), r(left, 1), k % 2 === 0 ? beams : dark)
        b.beam(r(left, 0), r(right, 0), 0.26, 0.27, pink)
        b.beam(r(left, 0, 0.33), r(right, 0, 0.33), 0.11, 0.11, light)
        b.beam(r(left, 0), r(left, 1), 0.116, 0.156, '#ce2167')
      }
      for (let k = 0; k < 9; k++) {
        const u = k / 8
        const X = w * (x + (a - x) * u) * 0.672,
          Z = w * (z + (d - z) * u) * 0.672
        b.box(...p(X, y - 1.3, Z), 0.25, 3.26, 0.25, beams, ang)
      }
    }
  }
  b.beam(p(0, 45, 0), p(0, 58, 0), 0.23, 0.31, pink)
  b.box(...p(0, 58, 0), 0.58, 0.73, 0.58, light)
}

export function addLandmarks(root, c, mat, f) {
  const groups = []
  const build = (s, make, animate) => {
    const b = new Batch()
    make(b)
    const mesh = b.put(root, mat)
    if (mesh) groups.push({ s, group: mesh, animate })
  }
  if (c.id >= 5) vistas(c, build)
  else if (c.id === 0) {
    for (const [t, x] of [
      [0.025, 48],
      [0.391, -48],
      [0.821, 51],
    ]) {
      const s = c.length * t
      build(s, (b) => temple(b, c, s, x))
    }
  } else if (c.id === 1) {
    const rand = randomSource(8721)
    for (const t of [0.033, 0.071, 0.248, 0.28, 0.398, 0.435, 0.493, 0.856, 0.894, 0.936]) {
      const s = c.length * t
      build(s, (b) => gantry(b, c, s, t < 0.4, rand))
    }
  } else if (c.id === 3 || c.id === 4) {
    for (const [k, street] of c.streets.entries()) {
      const { from, to } = street
      const mid = (from + to) / 2
      if (c.id === 3) {
        const side = k % 2 ? -1 : 1
        build(mid, (b) => reactor(b, c, mid, side, k))
        if (to - from > 235) build(mid - 72, (b) => reactor(b, c, mid - 72, -side, k + 1))
      } else {
        if (k % 2 === 0) build(mid, (b) => temple(b, c, mid, k % 4 === 0 ? -38 : 38))
        if (c.tunnel(mid) || c.viaduct(mid)) continue
        for (let i = k === 0 ? 33 : 12; i < to - from - 7; i += 29) {
          const s = from + i
          if (
            !c.ramps.some((a) => s > a.start - 15 && s < a.lip + 159) &&
            !c.forks.some((fork) => s >= fork.start - 42 && s <= fork.end + 6)
          )
            build(s, (b) => arcade(b, c, f, s, k + i))
        }
      }
    }
  } else {
    for (const t of [0.016, 0.11, 0.281, 0.481, 0.611, 0.725, 0.92]) {
      const s = c.length * t
      build(s, (b) => {
        for (let k = 0; k < 7; k++) halo(b, c, f, s + k * 9.5, k)
      })
    }
  }
  return groups
}
