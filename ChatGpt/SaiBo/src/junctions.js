import { Batch, canvasTexture, plain, point } from './geometry.js'
import { randomSource, TAU } from './circuits.js'

const nearBlack = '#080f21',
  steel = '#2a3f5d',
  bright = '#fffafa'
const blue = '#42f8ff',
  gold = '#ffcd43'
export const signs = [-1, 1]

// This section of highway is made of two independent meshes. Their inside
// edges are coincident at the merge. The empty space really is open to the sky.
export function splitSurface(c, road, b, s, t, v0, v1) {
  const f = c.forkAt(s) || c.forkAt(t)
  if (!f) return false
  const corner = (s, x, h, side) => point(c.sample(s, x, side), h)
  for (const side of signs) {
    const x0 = side === -1 ? -c.half : 0,
      x1 = x0 + c.half,
      u = side === -1 ? 0 : 0.5
    const pos = (z, x, h = 0) => corner(z, x, h, side)
    road.quad(pos(s, x0), pos(s, x1), pos(t, x1), pos(t, x0), bright, [u, v1, u + 0.5, v0])
    const stripe = (a, h, k, q, color) =>
      b.quad(pos(s, a * side, h), pos(t, a * side, h), pos(t, k * side, q), pos(s, k * side, q), color)
    const fcol = f.high === side ? blue : gold
    stripe(0, -1.5, 0, 0.31, nearBlack)
    stripe(0, 0.31, -0.14, 0.92, steel)
    stripe(-0.14, 0.92, -0.46, 0.93, nearBlack)
    stripe(0.045, 0.43, 0.032, 0.73, fcol)
    stripe(0.18, 0.035, 0.36, 0.035, fcol)
    stripe(0.54, 0.031, 0.61, 0.031, bright)
    stripe(0, -1.51, c.half, -1.51, nearBlack)
    stripe(c.half, -1.5, c.half, -0.21, steel)
    const d = (s + t) * 0.5
    if (
      d > f.start + 54 &&
      d < f.end - 54 &&
      Math.floor((s - f.start) / 17) !== Math.floor((t - f.start) / 17)
    ) {
      const x = side * c.half
      b.beam(pos(s, x * 0.51, -1.4), pos(s, x * 0.51, -46), 1.63, 3, steel, true)
      if (f.high !== side) {
        b.beam(pos(s, -side * 0.35, 0), pos(s, -side * 0.35, 6.8), 0.67, 0.66, steel)
        b.beam(pos(s, x * 1.04, 0), pos(s, x * 1.04, 6.8), 0.67, 0.66, steel)
        b.beam(pos(s, -side * 0.35, 6.81), pos(s, x * 1.04, 6.81), 0.84, 0.82, nearBlack)
        b.beam(pos(s, x * 0.09, 6.36), pos(s, x * 0.91, 6.36), 0.87, 0.135, gold)
      }
    }
  }
  return true
}

function signTexture() {
  return canvasTexture(1024, 1024, (ctx, w) => {
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'left'
    for (const row of [0, 1, 2, 3]) {
      const i = row % 2
      ctx.save()
      ctx.translate(0, row * 256)
      const col = i === 0 ? blue : gold
      ctx.fillStyle = '#071329'
      ctx.fillRect(0, 0, w, 256)
      ctx.strokeStyle = col
      ctx.lineWidth = 11
      ctx.strokeRect(8, 8, w - 16, 240)
      ctx.fillStyle = col
      ctx.font = 'italic 900 64px Arial'
      ctx.fillText(i === 0 ? 'BOOST' : 'CUT', 52, 183)
      ctx.font = '900 113px system-ui,sans-serif'
      ctx.fillStyle = bright
      ctx.fillText(i === 0 ? '加速高架' : '内侧捷径', 45, 91, 584)
      ctx.strokeStyle = col
      ctx.lineWidth = 29
      ctx.lineJoin = 'bevel'
      if (row >= 2) {
        ctx.translate(1553, 0)
        ctx.scale(-1, 1)
      }
      for (let j = 0; j < 3; j++) {
        const x = 673 + j * 88
        ctx.beginPath()
        ctx.moveTo(x - 45, 193)
        ctx.lineTo(x + 3, 128)
        ctx.lineTo(x - 45, 63)
        ctx.stroke()
      }
      ctx.restore()
    }
  })
}

export function junctions(root, c, mats, f, sections) {
  if (!c.forks.length) return
  const mat = plain({ map: signTexture() })
  for (const fork of c.forks) {
    const s = fork.start,
      h = c.half
    const b = new Batch(),
      labels = new Batch()
    const z = s - 21
    for (const side of signs) {
      const high = side === fork.high,
        x = side * (h + 0.66),
        tone = high ? blue : gold
      b.beam(f(z, x, -8), f(z, x, 8.56), 0.84, 0.81, steel, true)
      b.beam(f(z - 0.45, x, 0.7), f(z - 0.45, x, 8), 0.18, 0.18, tone)
      const left = side < 0 ? -h : -0.04,
        right = side < 0 ? 0.04 : h
      const top = (side < 0 ? 0.5 : 1) - (high ? 0 : 0.25)
      labels.quad(
        f(z - 0.41, left, 5.58),
        f(z - 0.41, right, 5.58),
        f(z - 0.41, right, 8.04),
        f(z - 0.41, left, 8.04),
        bright,
        [0, top, 0.998, top - 0.249]
      )
      for (const dz of [0, 8, 16]) {
        const mid = (h * 0.5 - 0.9) * side,
          end = mid + 2.14 * side
        const y = s - 30 + dz
        const q = (a, k) => f(y + a, k, 0.044)
        b.quad(q(0, mid - 0.54 * side), q(0, mid + 0.54 * side), q(3.1, end), q(3.1, end - 1.08 * side), tone)
        b.tri(q(1.7, end + 0.92 * side), q(3.7, end + 0.3 * side), q(3.45, end - side * 2.58), tone)
      }
      const bar = (l, t) => f(s - 0.6, side * l, t)
      b.beam(bar(0.24, 0.31), bar(0.24, 2.17), 0.33, 0.38, nearBlack)
      b.beam(bar(0.13, 1.52), bar(0.78, 2.17), 0.27, 0.27, tone)
      b.beam(bar(0.11, 0.88), bar(0.73, 1.5), 0.27, 0.27, tone)
    }
    b.beam(f(z, -h - 0.65, 6.87), f(z, h + 0.65, 6.87), 0.77, 2.78, nearBlack)
    for (const batch of [b, labels])
      sections.push({ s: z, group: batch.put(root, batch === b ? mats.solid : mat) })
  }
}

// Hyperboloid cooling towers and containment rings around the foundry.
export function reactor(b, c, s, side, n) {
  const p = c.sample(s, side * 38),
    height = 38 + (n % 4) * 8
  const w = (t) => 9.8 + Math.pow(t - 0.68, 2) * 13
  const q = (i, t, rad = 0) => [
    p.x + Math.cos((i * TAU) / 20) * (w(t) + rad),
    p.h - 8 + t * height,
    -p.y + Math.sin((i * TAU) / 20) * (w(t) + rad),
  ]
  b.box(p.x, p.h - 21, -p.y, 31, 32, 31, nearBlack, -p.dir)
  for (let i = 0; i < 20; i++) {
    for (let j = 0; j < 6; j++) {
      const t = j / 6,
        u = (j + 1) / 6
      b.quad(q(i, t), q(i + 1, t), q(i + 1, u), q(i, u), i % 2 ? '#233545' : '#303953')
      if (i % 3 === 0) b.beam(q(i, t, 0.12), q(i, u, 0.12), 0.38, 0.52, j === 4 ? gold : steel)
    }
    for (const [t, h, co] of [
      [0.4, 0.54, c.accent],
      [0.445, 0.24, bright],
      [0.745, 1.71, nearBlack],
      [0.744, 0.65, c.color],
      [1, 1.39, nearBlack],
      [1.024, 0.76, c.color],
    ]) {
      b.beam(q(i, t, 0.72), q(i + 1, t, 0.72), t === 0.744 ? 1.7 : 1, h, co)
    }
    if (i % 4 === 0) {
      b.beam(q(i, 0.28, 5), q(i, 0.67, 5), 1.54, 1.63, '#a84e25', true)
      b.beam(q(i, 0.66, 5), q(i, 0.69, 0), 1.58, 1.54, '#ac642f', true)
      b.beam(q(i, 0.99, 0.2), q(i, 1.09, 0.2), 0.18, 0.18, steel)
      b.box(...q(i, 1.09, 0.2), 0.55, 0.64, 0.54, '#ff323b')
    }
  }
}

// Lit paper lanterns hang from curved eaves. Batches share a single material.
export function arcade(b, c, f, s, k) {
  const w = c.half + 1.45
  const lacquer = '#b91a4e',
    tone = k % 3 === 0 ? '#ffe395' : '#ff648b'
  for (const sign of signs) {
    const edge = w * sign
    b.beam(f(s, edge, -18), f(s, edge, 9.83), 1.13, 1.23, lacquer, true)
    b.beam(f(s, edge, 0), f(s, edge, 1.86), 1.4, 1.52, nearBlack, true)
    for (const h of [1.9, 6.5, 8.93]) b.beam(f(s, edge, h), f(s, edge, h + 0.2), 1.31, 1.45, gold)
    b.beam(f(s, edge, 6.2), f(s, edge * 0.74, 9.1), 0.43, 0.62, lacquer)
    b.beam(f(s, edge, 9.26), f(s, edge * 1.38, 10.51), 1.82, 0.94, nearBlack)
    b.beam(f(s - 0.94, edge, 9.63), f(s - 0.94, edge * 1.38, 10.86), 0.21, 0.15, tone)
    for (let j = 0; j < 3; j++) {
      const x = sign * (7.96 + j * 1.48)
      const y = 5.06 + 0.49 * Math.cos(k + j)
      b.beam(f(s, x, y), f(s, x, 8), 0.064, 0.071, gold)
      for (let i = 0; i < 8; i++) {
        const q = (i, r, h) =>
          f(s + Math.sin((i * Math.PI) / 4) * r, x + Math.cos((i * Math.PI) / 4) * r, y + h)
        for (const [l, u, rl, ru] of [
          [-0.78, -0.43, 0.37, 0.54],
          [-0.43, 0.43, 0.53, 0.53],
          [0.43, 0.78, 0.54, 0.37],
        ]) {
          b.quad(
            q(i, rl, l),
            q(i + 1, rl, l),
            q(i + 1, ru, u),
            q(i, ru, u),
            i % 2 ? tone : '#ff386e',
            null,
            '#ffdf9d'
          )
        }
      }
      for (const h of [-0.84, 0.84]) b.box(...f(s, x, y + h), 0.67, 0.17, 0.67, nearBlack)
      b.beam(f(s, x, y - 0.91), f(s, x, y - 1.54), 0.114, 0.147, gold)
    }
  }
  b.beam(f(s, -w, 9.26), f(s, w, 9.26), 1.82, 0.94, nearBlack)
  b.beam(f(s - 0.94, -w, 9.63), f(s - 0.94, w, 9.63), 0.18, 0.15, tone)
  b.beam(f(s, -w - 1.83, 7.87), f(s, w + 1.83, 7.87), 0.98, 0.51, lacquer)
  b.beam(f(s, -w - 1.83, 7.56), f(s, w + 1.83, 7.56), 0.96, 0.13, gold)
}

export function districtSky(jade) {
  return canvasTexture(2048, 800, (ctx, w, h) => {
    const rand = randomSource(jade ? 1788 : 6300)
    const colors = jade
      ? ['#040d22', '#0f3051', '#128b84', '#ecb44c', '#122742']
      : ['#110e47', '#35176d', '#b64888', '#ff9467', '#170f31']
    const grad = ctx.createLinearGradient(0, 0, 0, h)
    colors.forEach((col, i) => grad.addColorStop([0, 0.33, 0.56, 0.69, 1][i], col))
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 1670; i++) {
      ctx.fillStyle = 'rgba(255,255,255,' + rand() * 0.63 + ')'
      ctx.fillRect(rand() * w, rand() * 450, rand() * 2 + 0.57, 1.26)
    }
    ctx.save()
    ctx.translate(jade ? 887 : 1178, 412)
    const color = jade ? '#ffb342' : '#ff95ee'
    const g = ctx.createRadialGradient(0, 0, 40, 0, 0, 282)
    g.addColorStop(0, color + 'ee')
    g.addColorStop(1, color + '00')
    ctx.fillStyle = g
    ctx.fillRect(-305, -305, 610, 610)
    for (let i = 0; i < 3; i++) {
      ctx.beginPath()
      ctx.arc(0, 0, 96 + i * i * 8, 0, TAU)
      ctx.strokeStyle = '#ffed97'
      ctx.lineWidth = i === 0 ? 5 : 0.9
      ctx.stroke()
      if (i === 0) {
        ctx.fillStyle = jade ? '#052d45' : '#fff6d5'
        ctx.fill()
      }
    }
    if (!jade) {
      ctx.rotate(-0.22)
      for (let i = 0; i < 28; i++) {
        ctx.beginPath()
        ctx.ellipse(0, 0, 176 + i * 1.09, 22 + i * 0.34, 0, -0.32, 3.55)
        ctx.strokeStyle = i % 8 === 0 ? '#ffffffdc' : '#ffcdfe79'
        ctx.stroke()
      }
    }
    ctx.restore()
    for (let i = 0; i < 110; i++) {
      ctx.fillStyle = colors[1] + '16'
      ctx.beginPath()
      ctx.ellipse(rand() * w, 355 + rand() * 170, rand() * 289 + 43, 2 + rand() * 9, -0.055, 0, TAU)
      ctx.fill()
    }
    for (let i = 0; i < 3; i++) {
      for (let x = 0; x < w; ) {
        const y = 568 + i * 35 - rand() ** 3 * 118,
          size = rand() * 43 + 12
        ctx.fillStyle = colors[2 - i] + 'cf'
        ctx.fillRect(x, y, size, h - y)
        ctx.fillRect(x + 4, y - 9, size * 0.47, 13)
        ctx.fillRect(x + 6, y - 26, 2, 23)
        ctx.fillStyle = color
        ctx.fillRect(x + 6, y - 26, 2, 2)
        for (let k = 0; k < 36; k++)
          if (rand() > 0.49)
            ctx.fillRect(
              x + 2 + Math.floor(rand() * 3) * size * 0.3,
              y + 5 + k * 6,
              rand() * size * 0.21 + 1,
              1.2
            )
        x += size + rand() * 4
      }
    }
  })
}
