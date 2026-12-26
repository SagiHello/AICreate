import { Batch, canvasTexture, plain, rgb } from './geometry.js'
import { deckHeight } from './jumps.js'

const graphite = '#10152b',
  steel = '#40526b',
  yellow = '#ffdf24',
  white = '#fffbd1',
  ember = '#ff753a'
const sides = [-1, 1]

function approachSign() {
  return canvasTexture(512, 256, (g, w, h) => {
    g.fillStyle = '#111528'
    g.fillRect(0, 0, w, h)
    g.strokeStyle = yellow
    g.lineWidth = 11
    g.strokeRect(7, 7, w - 14, h - 14)
    g.fillStyle = white
    g.font = 'italic 1000 112px Arial Black,Arial,sans-serif'
    g.fillText('JUMP', 36, 167, 300)
    g.strokeStyle = yellow
    g.lineWidth = 20
    for (let i = 0; i < 2; i++) {
      g.beginPath()
      g.moveTo(355, 124 + i * 63)
      g.lineTo(412, 71 + i * 63)
      g.lineTo(469, 124 + i * 63)
      g.stroke()
    }
    g.fillStyle = yellow
    g.fillRect(33, 188, 300, 8)
  })
}

// The raised surface is sampled from the same function as the wheel solver.
// Bevelled shoulders visually separate the optional jump from the outer lanes.
export function launchDecks(root, c, mats, f, sections) {
  const badge = plain({ map: approachSign() })
  for (const ramp of c.ramps) {
    const b = new Batch(),
      signs = new Batch(),
      glow = new Batch()
    const { x, start, lip, half, len } = ramp
    const at = (s, u, y = 0) => f(s, x + u, deckHeight(ramp, s, x + u) + 0.034 + y)
    const band = (a, d, u, v, col, h = 0) => b.quad(at(a, u, h), at(a, v, h), at(d, v, h), at(d, u, h), col)
    const segments = 24
    for (let i = 0; i < segments; i++) {
      const a = start + (len * i) / segments,
        d = start + (len * (i + 1)) / segments
      band(a, d, -3.1, 3.1, i % 4 === 0 ? '#333454' : '#262942')
      for (const side of sides) {
        const strip = (u, v, col, h = 0.013) => band(a, d, u * side, v * side, col, h)
        for (let j = 0; j < 6; j++) {
          const u = 3.1 + j * 0.3
          strip(u, u + 0.3, j === 1 || j === 4 ? (i % 4 < 2 ? yellow : ember) : j === 0 ? steel : graphite, 0)
        }
        strip(2.79, 3.08, i % 6 <= 1 ? white : yellow)
        strip(2.61, 2.67, white)
        if (i % 2 === 0) strip(2.26, 2.55, '#878eac')
        if (i % 3 === 2) strip(0, 2.61, '#14162e', 0.006)
        b.beam(at(a, side * 3.1, 0.044), at(d, side * 3.1, 0.044), 0.062, 0.055, white)
      }
    }
    // Flush hazard lines and nested arrows follow the curve of the road.
    for (const side of sides) {
      for (const s of [start - 12, start - 8, start - 4]) {
        band(s, s + 1.6, side * 2.95, side * 3.12, yellow)
        band(s, s + 0.54, side * 3.15, side * 4.81, white)
      }
      for (let i = 0; i < 5; i++) {
        const s = start + 0.27 + i * ((len - 1) / 5)
        const end = side * 2.43
        b.quad(
          at(s, end, 0.058),
          at(s + 1.63, 0, 0.058),
          at(s + 2.99, 0, 0.058),
          at(s + 1.36, end, 0.058),
          i === 4 ? white : yellow
        )
        b.quad(
          at(s + 0.27, end, 0.069),
          at(s + 1.9, 0, 0.069),
          at(s + 2.08, 0, 0.069),
          at(s + 0.45, end, 0.069),
          i === 4 ? ember : white
        )
      }
      const post = side * (c.half + 1.14),
        z = start + 0.75
      b.beam(f(z, post, -0.5), f(z, post, 4.17), 0.34, 0.32, graphite, true)
      b.beam(f(z - 0.2, post, 1.02), f(z - 0.2, post, 4.17), 0.14, 0.09, yellow)
      const mid = post + side * 0.46,
        flank = (u, h, d = 0) => f(z + d + u * side * 0.32, mid + u, h)
      signs.quad(flank(-1.88, 4.18), flank(1.88, 4.18), flank(1.88, 6.08), flank(-1.88, 6.08), white)
      b.beam(flank(-1.94, 5.14, 0.13), flank(1.94, 5.14, 0.13), 0.19, 2.01, graphite)
      b.beam(flank(-1.43, 6.36), flank(1.43, 6.36), 0.14, 0.086, white)
      glow.quad(
        flank(-2.88, 4.98, -0.06),
        flank(2.88, 4.98, -0.06),
        flank(2.88, 7.71, -0.06),
        flank(-2.88, 7.71, -0.06),
        yellow
      )
      // Pairs of runway lights are outside the driving surface.
      for (let i = 1; i <= 7; i++) {
        const s = lip + i * 10.5
        const e = side * (c.half + 0.31),
          h = i % 2 ? 1.67 : 2.04
        b.beam(f(s, e, 0.98), f(s, e, h), 0.21, 0.25, graphite)
        b.beam(f(s, e, h - 0.38), f(s, e, h), 0.23, 0.27, i % 2 ? yellow : white)
        b.beam(f(s, e - 0.4 * side, 0.9), f(s + 2.82, e - 0.4 * side, 0.9), 0.05, 0.067, yellow)
      }
    }
    band(lip - 0.39, lip, -3.1, 3.1, white, 0.079)
    // Close the lip so it reads as a solid launch structure from behind.
    for (let i = 0; i < 28; i++) {
      const u = -half + (2 * half * i) / 28,
        v = u + (2 * half) / 28
      b.quad(f(lip, x + u), f(lip, x + v), at(lip, v), at(lip, u), i % 3 === 0 ? steel : graphite)
      b.beam(at(lip, u), at(lip, v), 0.08, 0.11, rgb(ember, 1.2))
    }
    for (const [batch, mat] of [
      [b, mats.solid],
      [signs, badge],
      [glow, mats.fx],
    ])
      sections.push({ s: lip + 36, group: batch.put(root, mat) })
  }
}
