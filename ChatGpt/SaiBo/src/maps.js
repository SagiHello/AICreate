import { paints, mod } from './circuits.js'
import { ghostAt } from './race.js'

export function drawMap(canvas, c, race = null, hud = false) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight
  if (!w || !h) return
  const dpr = Math.min(2, devicePixelRatio || 1)
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
  }
  const ctx = canvas.getContext('2d')
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, w, h)
  const [x1, x2, y1, y2] = c.bounds
  const scale = Math.min(w / (x2 - x1), h / (y2 - y1)) * (hud ? 0.82 : 0.835)
  const x = (a) => (a - (x2 + x1) / 2) * scale + w / 2
  const y = (a) => h / 2 - (a - (y2 + y1) / 2) * scale
  const line = Math.max(2.1, w * 0.022)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  for (const n of c.path) ctx.lineTo(x(n.x), y(n.y))
  ctx.closePath()
  ctx.lineWidth = line + 2.3
  ctx.strokeStyle = '#040d21bd'
  ctx.stroke()
  ctx.strokeStyle = hud ? '#e5f3ffdd' : '#e7f6ff'
  ctx.lineWidth = line
  ctx.stroke()
  const dot = (n, r, color) => {
    ctx.fillStyle = color
    ctx.strokeStyle = '#051129'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.arc(x(n.x), y(n.y), r, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
  }
  dot(c.nodes[0], line * 1.34, '#dfff13')
  if (!race) return
  const s = race.player.s
  if (s > 0) {
    ctx.beginPath()
    ctx.lineWidth = line
    for (let i = 0; i < mod(s, c.length); i += 5) {
      const n = c.at(i)
      ctx.lineTo(x(n.x), y(n.y))
    }
    ctx.strokeStyle = '#ddff20'
    ctx.stroke()
  }
  for (const p of race.rivals) dot(c.at(p.s), Math.max(3.1, line * 1.05), paints[p.paint][1])
  const ghost = ghostAt(race.ghost?.trace, race.time)
  if (ghost) dot(c.at(ghost.s), Math.max(4, line * 1.43), '#41ffff')
  const a = c.sample(s)
  ctx.save()
  ctx.translate(x(a.x), y(a.y))
  ctx.rotate(a.dir + race.player.yaw)
  const r = Math.max(6.1, line * 1.97)
  ctx.beginPath()
  ctx.moveTo(0, -r * 1.48)
  ctx.lineTo(0.85 * r, r)
  ctx.lineTo(0, 0.69 * r)
  ctx.lineTo(-0.85 * r, r)
  ctx.closePath()
  ctx.lineWidth = 2
  ctx.strokeStyle = '#061022'
  ctx.fillStyle = '#e7ff0a'
  ctx.stroke()
  ctx.fill()
  ctx.restore()
}
