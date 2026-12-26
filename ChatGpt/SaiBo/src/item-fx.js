import * as T from 'three'
import { clamp, mod, TAU, lerp, randomSource } from './circuits.js'
import { Batch, plain, canvasTexture, point } from './geometry.js'
import { available, catalogue, offeredItem } from './items.js'

const metal = '#313753',
  dark = '#080f25',
  white = '#fffefd'
export const symbols = {
  shield: 'M12 2 21 6V12Q20 18 12 22Q4 18 3 12V6ZM12 5V19Q18 15 18 12V8Z',
  rocket:
    'M9 8Q12 2 22 2Q22 12 16 15L16 20 11 22 11 17 7 13 2 13 4 8ZM14.5 7a2 2 0 1 0 3 3 2 2 0 1 0-3-3M3 16 8 21 1 23Z',
  pulse: 'M13 1 3 14H10L8 23 21 9 14 9 17 1Z',
  smoke:
    'M6 21a5 5 0 0 1-1-10 6 6 0 0 1 11.5-1.4A4 4 0 0 1 21 14a4 4 0 0 1-2.5 7ZM16 5a2 2 0 1 1 4 0 2 2 0 1 1-4 0',
  peel: 'M11 2 14 2 14 7C15 12 17 16 23 17Q18 21 14 16Q13 20 10 22L8 19 10 15Q5 19 1 14Q9 14 11 7Z',
}
function marker(type) {
  const map = canvasTexture(128, 128, (c) => {
    const col = catalogue[type].color
    c.lineWidth = 7
    c.fillStyle = dark
    c.strokeStyle = col
    c.beginPath()
    for (let i = 0; i < 6; i++) c.lineTo(64 + 56 * Math.sin((i * TAU) / 6), 64 - 56 * Math.cos((i * TAU) / 6))
    c.closePath()
    c.fill()
    c.stroke()
    c.fillStyle = col
    c.translate(25, 25)
    c.scale(3.25, 3.25)
    c.fill(new Path2D(symbols[type]), 'evenodd')
  })
  const sprite = new T.Sprite(new T.SpriteMaterial({ map, depthWrite: false, transparent: true, fog: false }))
  return sprite
}
function cylinder(b, profile, n = 12) {
  const p = (i, [h, r]) => [r * Math.cos((i * TAU) / n), h, r * Math.sin((i * TAU) / n)]
  for (let j = 0; j < profile.length - 1; j++) {
    const a = profile[j],
      v = profile[j + 1]
    for (let i = 0; i < n; i++)
      b.quad(p(i, a), p(i + 1, a), p(i + 1, v), p(i, v), i % 3 === 0 && a[3] ? a[3] : a[2])
  }
}
function model(type) {
  const b = new Batch(),
    col = catalogue[type].color
  if (type === 'rocket') {
    cylinder(b, [
      [-0.91, 0.24, metal],
      [-0.58, 0.34, col],
      [-0.4, 0.32, white, '#bbcce4'],
      [0.34, 0.32, dark],
      [0.41, 0.32, col],
      [0.56, 0.3, col],
      [1, 0],
    ])
    for (let j = 0; j < 4; j++) {
      const a = (j * Math.PI) / 2
      const p = (x, y) => [x * Math.cos(a), y, x * Math.sin(a)]
      b.quad(p(0.28, -0.19), p(0.67, -0.57), p(0.67, -0.91), p(0.27, -0.76), col)
      b.beam(p(0.31, -0.18), p(0.68, -0.56), 0.082, 0.13, '#ffdd6c')
      b.box(...p(0.294, 0.06), 0.13, 0.23, 0.24, '#3571ae', -a)
    }
  } else if (type === 'peel') {
    cylinder(
      b,
      [
        [-0.44, 0.41, col],
        [-0.05, 0.27, '#ffe838'],
        [0.51, 0.09, '#d2af14'],
        [0.74, 0.121, metal],
        [0.82, 0.08, metal],
        [0.82, 0],
      ],
      8
    )
    for (let j = 0; j < 4; j++) {
      const a = (j * Math.PI) / 2,
        si = Math.sin(a),
        co = Math.cos(a)
      const p = (i, m) => {
        const t = i / 8,
          w = (0.28 + 0.05 * Math.sin(t * 4)) * (1 - t ** 6) * m
        const x = 0.16 + 1.09 * t
        return [x * co + w * si, -0.19 - 0.34 * Math.sin(t * 2.51) + Math.abs(w) * 0.31, x * si - w * co]
      }
      for (let i = 0; i < 8; i++)
        for (const dir of [-1, 1]) {
          b.quad(
            p(i, 0),
            p(i + 1, 0),
            p(i + 1, dir),
            p(i, dir),
            i > 6 ? '#cb8631' : dir === 1 ? '#ffef78' : '#ffbd04'
          )
          b.beam(p(i, dir), p(i + 1, dir), 0.041, 0.064, '#e29802')
        }
    }
  } else if (type === 'smoke') {
    cylinder(b, [
      [-0.82, 0, metal],
      [-0.82, 0.45, dark],
      [-0.66, 0.49, col],
      [-0.46, 0.49, white],
      [-0.37, 0.49, '#8135ea', col],
      [0.22, 0.49, white],
      [0.31, 0.49, col],
      [0.44, 0.49, metal],
      [0.6, 0.3, dark],
      [0.67, 0.22, dark],
      [0.68, 0],
    ])
    b.box(0.16, 0.74, 0, 0.69, 0.12, 0.32, white)
    b.beam([0.44, 0.76, 0], [0.67, -0.34, 0], 0.16, 0.13, '#bbc1d4')
  } else {
    const profile =
      type === 'shield'
        ? [
            [0, 1],
            [0.83, 0.64],
            [0.81, -0.13],
            [0.62, -0.56],
            [0, -1.04],
            [-0.62, -0.56],
            [-0.81, -0.13],
            [-0.83, 0.64],
          ]
        : [
            [0.14, 1.13],
            [-0.84, -0.16],
            [-0.1, -0.11],
            [-0.4, -1.14],
            [0.87, 0.35],
            [0.11, 0.26],
            [0.44, 1.13],
          ]
    const center = type === 'shield' ? [0, 0.07, 0.37] : [0, 0, 0.24]
    for (let i = 0; i < profile.length; i++) {
      const [x, y] = profile[i],
        [x1, y1] = profile[(i + 1) % profile.length]
      const face = (m) => [x, y, 0.1 * m],
        next = (m) => [x1, y1, 0.1 * m]
      b.quad(face(1), face(-1), next(-1), next(1), metal)
      for (const m of [-1, 1]) {
        b.tri(
          face(m),
          next(m),
          [0, center[1], center[2] * m],
          i % 2 === 0 ? col : type === 'pulse' ? '#28d04c' : '#1688de'
        )
        b.beam(face(m), next(m), 0.079, 0.085, white)
        if (type === 'shield') b.beam(face(m), [0, center[1], center[2] * m], 0.03, 0.032, col)
      }
    }
  }
  return b.mesh(plain())
}

function token(type, shine) {
  const g = new T.Group(),
    ring = new Batch(),
    color = catalogue[type].color
  const p = (i, r, h = 0) => [Math.sin((i * TAU) / 36) * r, h, Math.cos((i * TAU) / 36) * r]
  for (let i = 0; i < 36; i++) {
    if (i % 6) ring.quad(p(i, 1.43), p(i + 1, 1.43), p(i + 1, 1.69), p(i, 1.69), color)
    ring.quad(p(i, 1.16), p(i + 1, 1.16), p(i + 1, 1.21), p(i, 1.21), white)
  }
  g.add(model(type), marker(type))
  const halo = new T.Sprite(
    new T.SpriteMaterial({
      map: shine,
      color,
      depthWrite: false,
      opacity: 0.62,
      blending: T.AdditiveBlending,
    })
  )
  halo.scale.setScalar(4.9)
  halo.position.y = 0.83
  g.add(halo)
  ring.put(g, plain())
  return g
}

function cloudTexture() {
  return canvasTexture(192, 192, (c) => {
    const rand = randomSource(813)
    for (let k = 0; k < 90; k++) {
      const a = rand() * TAU,
        d = rand() * 62
      const x = 96 + Math.cos(a) * d,
        y = 96 + Math.sin(a) * d,
        r = 18 + rand() * 28
      const u = c.createRadialGradient(x, y, 0, x, y, r)
      u.addColorStop(0, k % 5 === 0 ? '#b39ed7ce' : '#efe6ff90')
      u.addColorStop(1, '#8578b900')
      c.fillStyle = u
      c.fillRect(x - r, y - r, 2 * r, 2 * r)
    }
  })
}
function markerRing(color) {
  const ring = new T.Mesh(
    new T.RingGeometry(0.923, 1, 36),
    new T.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: T.DoubleSide })
  )
  ring.rotation.x = -Math.PI / 2
  return ring
}

// Reuse only the small number of visible props. The game clock, rather than
// wall time, drives both particle lifetimes and projectile interception.
export class ItemEffects {
  constructor(parent, shine) {
    this.parent = parent
    this.shine = shine
    this.pool = {}
    this.count = {}
  }
  take(key, build) {
    const n = this.count[key] || 0
    this.count[key] = n + 1
    const batch = (this.pool[key] ??= [])
    if (!batch[n]) {
      batch[n] = build()
      this.parent.add(batch[n])
    }
    const node = batch[n]
    node.visible = true
    return node
  }
  mist(r, cloud, dist) {
    if (cloud.owner === r.player || dist < -11 || dist > 135 || (cloud.hit & 1 && !r.player.blind)) return
    const a = 3.6 - cloud.left,
      base = r.course.sample(cloud.s, cloud.x)
    const fade = Math.min(1, a * 5, cloud.left * 2)
    for (let i = 0; i < 8; i++) {
      const sprite = this.take('cloud', () => {
        this.fog ??= cloudTexture()
        return new T.Sprite(
          new T.SpriteMaterial({ map: this.fog, depthWrite: false, color: i % 2 ? '#45286f' : '#a27adc' })
        )
      })
      sprite.position.set(...point(base, 1 + 0.85 * (i % 3) + 0.49 * a))
      const x = Math.sin(3 * i + 0.4 * a) * (3.75 + 0.47 * a)
      sprite.position.x += Math.cos(base.dir) * x
      sprite.position.z += Math.sin(base.dir) * x + Math.sin(i * 1.31) * 1.8
      sprite.scale.setScalar(6 + a * 0.91 + (i % 2))
      sprite.material.rotation = 0.29 * a + i
      sprite.material.opacity = 0.82 * fade
    }
  }
  missile(r, m, reduced) {
    const t = 1 - m.left / m.duration,
      c = r.course
    const at = (k) => {
      // Anchor the trail to a moving launcher. On a close pass the rocket
      // must still pull away from the firing car, even at full boost.
      const from = Math.min(m.owner.s + 1.55, m.target.s - 1)
      const s = lerp(from, m.target.s, k)
      const a = c.sample(s, m.owner.x),
        b = c.sample(s, m.target.x)
      const u = k * k * (3 - 2 * k)
      const arc = Math.sin(Math.PI * k)
      const flank = Math.sign(m.x || 1) * arc * 2.1
      return new T.Vector3(
        lerp(a.x, b.x, u) + Math.cos(a.dir) * flank,
        lerp(a.h + m.owner.lift, b.h + m.target.lift, u) + 1.2 + arc * 3.3,
        -lerp(a.y, b.y, u) + Math.sin(a.dir) * flank
      )
    }
    const n = this.take('flying', () => model('rocket'))
    n.position.copy(at(t))
    n.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      at(t + 0.005)
        .sub(n.position)
        .normalize()
    )
    for (let i = 0; i < (reduced ? 1 : 9); i++) {
      const k = t - (0.83 + i * 0.62) / Math.max(16, m.target.s - m.owner.s)
      if (k < 0) break
      const node = this.fire(i < 3 ? '#ffcb49' : '#ff3d10')
      node.position.copy(at(k))
      node.scale.setScalar(1.51 - i * 0.13)
      node.material.opacity = 0.89 - i * 0.069
    }
    if (m.owner === r.player && m.target.s - r.player.s < 185) {
      const ring = this.take('lock', () => markerRing('#ff5439'))
      ring.position.set(...point(c.sample(m.target.s, m.target.x), 0.16 + m.target.lift))
      ring.scale.setScalar(2.54 + Math.cos(t * 23) * 0.15)
    }
  }
  fire(color) {
    const glow = this.take(
      'fire',
      () =>
        new T.Sprite(
          new T.SpriteMaterial({ map: this.shine, depthWrite: false, blending: T.AdditiveBlending })
        )
    )
    glow.material.opacity = 1
    glow.material.color.set(color)
    return glow
  }
  burst(r, b, reduced) {
    const k = 1 - b.left / b.duration
    const color = b.color ?? (b.type === 'blast' ? '#ff6524' : b.type === 'pulse' ? '#75ff80' : '#2cefff')
    const p = r.course.sample(b.s, b.x)
    p.h += b.lift || 0
    if (b.type !== 'pickup' || !reduced) {
      const ring = this.take('burst', () => markerRing(white))
      ring.material.color.set(color)
      ring.scale.setScalar(1 + Math.sqrt(k) * (b.type === 'pulse' ? 24 : b.type === 'blast' ? 6 : 2.3))
      ring.material.opacity = 1 - k
      ring.position.set(...point(p, 0.11 + 0.48 * k))
    }
    if (b.type !== 'blast') return
    for (let i = 0; i < (reduced ? 4 : 19); i++) {
      const node = this.fire(i % 3 === 1 ? '#ffde51' : '#ff4713')
      node.position.set(...point(p, 0.48 + (i % 4) * 0.86 * Math.sin(k * 2.81)))
      node.position.x += Math.sin(i * 2.4) * k * (2 + (i % 5))
      node.position.z += Math.cos(i * 2.4) * k * (2 + (i % 4))
      node.scale.setScalar((1 - k) * (reduced ? 2.2 : 5.2))
    }
  }
  draw(r, settings) {
    this.count = {}
    const c = r.course,
      s = r.player.s
    const delta = (d) => mod(d - s + c.length / 2, c.length) - c.length / 2
    const t = r.time,
      reduced = settings.reduced
    for (const item of r.pickups) {
      const gap = delta(item.s)
      const lap = Math.max(0, Math.floor((s + gap) / c.length))
      if (gap < -4 || gap > 137 || s + gap > r.target || !available(item, r.player, lap)) continue
      const type = offeredItem(item, r.player, lap)
      const g = this.take(type, () => token(type, this.shine))
      const n = c.sample(item.s, item.x),
        peel = type === 'peel'
      g.position.set(...point(n, 0.117))
      g.rotation.set(n.slope, -n.dir, n.bank, 'YXZ')
      const [obj, tag] = g.children
      obj.position.y = peel ? 0.54 : 1.23 + (reduced ? 0 : Math.sin(t * 4 + item.s) * 0.13)
      obj.rotation.y = reduced ? 0 : Math.sin(t * 2.9 + item.s) * 0.68
      obj.rotation.z = type === 'rocket' ? -0.55 : 0
      tag.visible = gap > 10
      tag.scale.setScalar(clamp(gap * 0.068, 1.24, 5.1))
      tag.position.y = 2.73 + gap * 0.034
      tag.material.opacity = clamp((137 - gap) / 27, 0, 1)
    }
    for (const d of r.drivers) {
      if (!d.shield || d.finished || Math.abs(delta(d.s)) > 110 || (d === r.player && settings.camera))
        continue
      const n = c.sample(d.s, d.x)
      n.h += d.lift
      n.slope += d.rampAngle
      const dome = this.take(
        'dome',
        () =>
          new T.Mesh(
            new T.SphereGeometry(1, 18, 9, 0, TAU, 0, Math.PI * 0.56),
            new T.MeshBasicMaterial({
              color: '#0deffe',
              transparent: true,
              opacity: 0.115,
              depthWrite: false,
              blending: T.AdditiveBlending,
            })
          )
      )
      dome.position.set(...point(n, 0.31))
      dome.scale.set(1.7, 1.67, 2.96)
      dome.rotation.set(n.slope, -n.dir - d.yaw, n.bank, 'YXZ')
      const ring = this.take('guard', () => markerRing(catalogue.shield.color))
      ring.position.set(...point(n, 0.16))
      ring.rotation.set(n.slope - Math.PI / 2, -n.dir - d.yaw, n.bank, 'YXZ')
      ring.scale.set(1.55, 2.81, 1)
      ring.material.opacity = 0.64 + Math.cos(t * 6) * 0.22
    }
    for (const cloud of r.clouds) this.mist(r, cloud, delta(cloud.s))
    for (const m of r.missiles) this.missile(r, m, reduced)
    for (const b of r.bursts) if (Math.abs(delta(b.s)) < 170) this.burst(r, b, reduced)
    for (const key in this.pool) {
      const batch = this.pool[key]
      for (let i = this.count[key] || 0; i < batch.length; i++) batch[i].visible = false
    }
  }
}
