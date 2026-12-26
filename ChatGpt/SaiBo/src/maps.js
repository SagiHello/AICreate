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
  if (!c.forks.length) for (const n of c.path) ctx.lineTo(x(n.x), y(n.y))
  else
    for (let i = 0; i < c.length; i += 5) {
      const n = c.sample(i, 0, c.forkAt(i) ? -1 : 0)
      ctx.lineTo(x(n.x), y(n.y))
    }
  ctx.closePath()
  ctx.lineWidth = line + 2.3
  ctx.strokeStyle = '#040d21bd'
  ctx.stroke()
  ctx.strokeStyle = hud ? '#e5f3ffdd' : '#e7f6ff'
  ctx.lineWidth = line
  ctx.stroke()
  // Trace both physical decks on the route card and in the cockpit.
  for (const fork of c.forks)
    for (const side of [-1, 1]) {
      ctx.beginPath()
      for (let i = 0; i <= 48; i++) {
        const n = c.sample(fork.start + (fork.span * i) / 48, 0, side)
        ctx.lineTo(x(n.x), y(n.y))
      }
      ctx.lineWidth = Math.max(1.4, line * 0.74)
      ctx.strokeStyle = side === fork.high ? '#33f9ff' : '#ffcb51'
      ctx.stroke()
    }
  const dot = (n, r, color) => {
    ctx.fillStyle = color
    ctx.strokeStyle = '#051129'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.arc(x(n.x), y(n.y), r, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
  }
  function jumps() {
    for (const ramp of c.ramps) {
      const a = c.sample(ramp.lip, ramp.x)
      ctx.save()
      ctx.translate(x(a.x), y(a.y))
      ctx.rotate(a.dir)
      const r = Math.max(2.3, line * 1.32)
      ctx.beginPath()
      ctx.moveTo(0, -1.26 * r)
      ctx.lineTo(r, 0.8 * r)
      ctx.lineTo(-r, 0.8 * r)
      ctx.closePath()
      ctx.lineWidth = 1.35
      ctx.strokeStyle = '#121224'
      ctx.stroke()
      ctx.fillStyle = '#ffda20'
      ctx.fill()
      ctx.restore()
    }
  }
  if (!race) jumps()
  dot(c.nodes[0], line * 1.34, '#dfff13')
  if (!race) return
  const s = race.player.s
  if (s > 0) {
    ctx.beginPath()
    ctx.lineWidth = line
    for (let i = 0; i < mod(s, c.length); i += 5) {
      const f = c.forkAt(i)
      const n = f ? c.sample(i, 0, race.routes[f.index] || 1) : c.at(i)
      ctx.lineTo(x(n.x), y(n.y))
    }
    ctx.strokeStyle = '#ddff20'
    ctx.stroke()
  }
  // Put a chevron on the boost deck even after the progress stroke
  // crosses it. Keep the inside shortcut gold on the small HUD.
  for (const f of c.forks) {
    const mid = f.start + f.span * 0.5
    const n = c.sample(mid, f.high * c.half * 0.5)
    const offset = c.sample(mid, -f.high * c.half * 0.5)
    const z = Math.max(2.6, line * 1.16)
    ctx.save()
    ctx.translate(x(n.x), y(n.y))
    ctx.rotate(n.dir)
    ctx.beginPath()
    ctx.moveTo(-z, z * 0.68)
    ctx.lineTo(0, -z * 0.73)
    ctx.lineTo(z, z * 0.68)
    ctx.lineWidth = 3.95
    ctx.strokeStyle = '#021324'
    ctx.stroke()
    ctx.lineWidth = 2.03
    ctx.strokeStyle = '#2affff'
    ctx.stroke()
    ctx.restore()
    if (Math.hypot(offset.x - n.x, offset.y - n.y) * scale > z * 1.85) dot(offset, z * 0.71, '#ffbf49')
  }
  jumps()
  for (const p of race.rivals) dot(c.sample(p.s, p.x), Math.max(3.1, line * 1.05), paints[p.paint][1])
  const ghost = ghostAt(race.ghost?.trace, race.time)
  if (ghost) {
    const n = c.sample(ghost.s, ghost.x)
    ctx.save()
    ctx.translate(x(n.x), y(n.y))
    ctx.rotate(Math.PI / 4)
    ctx.fillStyle = '#b25aff'
    ctx.strokeStyle = '#160626'
    ctx.lineWidth = 3.6
    const size = Math.max(7, line * 2.15)
    ctx.strokeRect(-size / 2, -size / 2, size, size)
    ctx.fillRect(-size / 2, -size / 2, size, size)
    ctx.strokeStyle = '#f3daff'
    ctx.lineWidth = 1.2
    ctx.strokeRect(-size / 2, -size / 2, size, size)
    ctx.restore()
  }
  const a = c.sample(s, race.player.x)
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
