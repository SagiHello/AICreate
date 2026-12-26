import * as T from 'three'
import { point, flare } from './geometry.js'
import { clamp } from './circuits.js'

// Sparks live on the track, not on the lens. A hot chip inherits part of
// the car's velocity, bounces on the banked road and slips behind the car.
// One dynamic mesh serves every burst, including in the reflection pass.
const limit = 184
export class ContactFX {
  constructor(parent, texture) {
    this.particles = []
    this.vertices = new T.BufferAttribute(new Float32Array(limit * 18), 3).setUsage(T.DynamicDrawUsage)
    this.colors = new T.BufferAttribute(new Float32Array(limit * 18), 3).setUsage(T.DynamicDrawUsage)
    const geom = new T.BufferGeometry()
    geom.setAttribute('position', this.vertices)
    geom.setAttribute('color', this.colors)
    geom.setDrawRange(0, 0)
    this.mesh = new T.Mesh(
      geom,
      new T.MeshBasicMaterial({
        side: T.DoubleSide,
        transparent: true,
        blending: T.AdditiveBlending,
        vertexColors: true,
        depthWrite: false,
        toneMapped: false,
      }),
    )
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 5
    this.mesh.visible = false
    parent.add(this.mesh)
    this.flash = flare(parent, texture, 0, 0, 0, 1, 1, '#ffab48', 1)
    this.flash.visible = false
    this.pulse = 0
  }

  burst(e, course, quality) {
    const scrape = e.kind === 'scrape'
    const scale = 0.38 + 0.62 * e.value
    const count = Math.round((scrape ? 7 : 24 + e.value * 46) * (quality === 0 ? 0.59 : 1))
    const rail = e.kind === 'wall' || scrape
    const height = rail ? 0.343 : 0.49
    const velocity = e.speed
    const side = e.side
    this.pulse = Math.max(this.pulse, (scrape ? 0.34 : 1.2) * scale)
    this.flash.position.set(...point(course.sample(e.s, e.x), height))
    for (let i = 0; i < count; i++) {
      const rand = Math.random
      const arc = i % 5 === 0
      const life = (0.129 + rand() * 0.332 + (arc ? 0.086 : 0)) * Math.sqrt(scale)
      const vx = rail ? -side * (0.29 + rand() ** 2 * 7.2) : (rand() - 0.5) * 17.3 - side * 2
      const vs = velocity * (0.53 + 0.42 * rand()) - 2.6 - 11 * rand()
      const vy = arc ? 3.75 + 3.6 * rand() : -2.96 + 6.1 * rand()
      this.particles.push({
        x: e.x,
        s: e.s,
        h: height + 0.082 * rand(),
        vx: vx * scale,
        vs,
        vy: vy * scale,
        life,
        time: life,
        bounced: false,
        size: 0.009 + 0.014 * rand(),
        temp: rand(),
      })
    }
    if (this.particles.length > limit) this.particles.splice(0, this.particles.length - limit)
  }
  draw(course, p, dt, reduced) {
    if (reduced) {
      this.particles.length = 0
      this.pulse = 0
    }
    this.flash.visible = this.pulse > 0.012
    if (this.flash.visible) {
      this.flash.scale.set(2.96 * this.pulse, 1.72 * this.pulse, 1)
      this.flash.material.opacity = clamp(this.pulse * 1.76, 0, 1)
      this.pulse *= Math.exp(-dt * 24)
    }
    const verts = this.vertices,
      colors = this.colors
    let count = 0
    for (const q of this.particles) {
      q.time -= dt
      if (q.time <= 0) continue
      q.vy -= 23.2 * dt
      q.h += dt * q.vy
      q.x += dt * q.vx
      q.s += dt * q.vs
      q.vs *= Math.exp(-0.76 * dt)
      if (q.h < 0.044) {
        if (q.bounced) {
          q.time = 0
          continue
        }
        q.bounced = true
        q.h = 0.044
        q.vy = Math.abs(q.vy) * 0.47
        q.vs *= 0.79
        q.vx *= 0.52
      }
      const fade = q.time / q.life
      const trail = 0.016 + 0.011 * q.temp
      const a = course.sample(q.s, q.x)
      const b = course.sample(q.s - trail * (q.vs - p.speed), q.x - q.vx * trail)
      const width = q.size * (0.51 + fade * 0.61)
      const rise = q.vy * trail
      const x = Math.cos(a.dir) * width,
        z = Math.sin(a.dir) * width
      const y = Math.sign(q.vx || 1) * width * 0.7
      const i = count * 6
      const top = a.h + q.h,
        base = b.h + Math.max(0.033, q.h - rise)
      // A short, tapered ribbon with a white hot head and a red tail.
      verts.setXYZ(i, a.x - x, top + y, -a.y - z)
      verts.setXYZ(i + 1, a.x + x, top - y, -a.y + z)
      verts.setXYZ(i + 2, b.x, base, -b.y)
      verts.setXYZ(i + 3, a.x, top + width, -a.y)
      verts.setXYZ(i + 4, a.x, top - width, -a.y)
      verts.setXYZ(i + 5, b.x, base, -b.y)
      const energy = (0.86 + q.temp * 1.57) * Math.min(1, fade * 3.1)
      for (let j = 0; j < 6; j++) {
        if (j % 3 === 2) colors.setXYZ(i + j, energy * 0.56, 0.057 * energy, 0)
        else colors.setXYZ(i + j, energy, energy * (0.137 + fade * 0.667), energy * fade ** 3 * 0.39)
      }
      count++
    }
    if (count !== this.particles.length) this.particles = this.particles.filter((q) => q.time > 0)
    this.mesh.visible = count > 0
    if (count) {
      this.mesh.geometry.setDrawRange(0, count * 6)
      for (const attr of [verts, colors]) {
        attr.clearUpdateRanges()
        attr.addUpdateRange(0, count * 18)
        attr.needsUpdate = true
      }
    }
  }
}
