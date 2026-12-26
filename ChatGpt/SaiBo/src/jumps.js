import { clamp, mod, lerp } from './circuits.js'

// The mesh and the tyre contact solver share a parabolic longitudinal profile.
// The two shoulders taper flush with the asphalt, leaving a flat bypass.
export function shoulder(ramp, x) {
  const t = clamp((ramp.half - Math.abs(x - ramp.x)) / 1.8, 0, 1)
  return t * t * (3 - 2 * t)
}
export function deckHeight(ramp, s, x) {
  const t = clamp((s - ramp.start) / ramp.len, 0, 1)
  return ramp.rise * t * t * shoulder(ramp, x)
}
export function nextRamp(r) {
  const p = r.player,
    c = r.course
  if (p.air || p.route || p.s < 0) return null
  const s = mod(p.s, c.length)
  for (const ramp of c.ramps) {
    if (s >= ramp.start - 133 && s < ramp.lip)
      return { ramp, left: Math.max(0, ramp.start - s), aligned: shoulder(ramp, p.x) > 0.5 }
  }
  return null
}

// Game gravity, in m/s². Integrate world height, so an uphill landing is
// earlier than a downhill landing and a stopped car still falls back down.
export const gravity = 29.5
function airborne(course, d, dt) {
  const a = d.air
  a.age += dt
  a.h += (a.vy - (gravity * dt) / 2) * dt
  a.vy -= gravity * dt
  const n = course.sample(d.s, d.x)
  d.lift = Math.max(0, a.h - n.h)
  a.peak = Math.max(a.peak, d.lift)
  const descent = Math.atan2(a.vy, Math.max(24, d.speed)) - n.slope
  d.rampAngle = clamp(descent, -0.126, 0.26) * clamp(d.lift / 0.95, 0, 1)
  if (d.lift > 0) return null
  d.air = null
  return a
}
export function followRamp(course, d, old, dt) {
  if (d.air) return airborne(course, d, dt)
  const base = Math.floor(old / course.length) * course.length
  const s = d.s - base
  d.lift = d.rampAngle = 0
  for (const ramp of course.ramps) {
    if (s < ramp.start || old >= base + ramp.lip) continue
    const w = shoulder(ramp, d.x)
    if (!w) return null
    const t = Math.min(1, (s - ramp.start) / ramp.len)
    d.lift = deckHeight(ramp, s, d.x)
    const grade = (2 * ramp.rise * w * t) / ramp.len
    d.rampAngle = Math.atan(grade)
    if (s < ramp.lip) return null
    const n = course.sample(ramp.lip, d.x)
    const lip = base + ramp.lip
    d.air = { age: 0, s: lip, h: n.h + d.lift, vy: d.speed * (Math.sin(n.slope) + grade), peak: d.lift }
    // Start at the exact point where the rear support disappears, even
    // when an update straddles the edge at maximum speed.
    return airborne(course, d, dt * clamp((d.s - lip) / Math.max(1e-6, d.s - old), 0, 1))
  }
  return null
}
export function updateJump(r, d, old, dt) {
  const wasFlying = !!d.air
  const contact = followRamp(r.course, d, old, dt)
  d.compression = Math.max(0, d.compression - dt)
  if (!wasFlying && d.air) {
    d.lateral *= 0.61
    if (d === r.player && d.speed > 22 && d.lift > 0.32) r.emit('takeoff')
  }
  if (!contact) return
  const distance = Math.max(0, d.s - contact.s)
  const impact = clamp(-contact.vy / 23, 0, 1)
  d.compression = 0.26
  d.landingForce = impact
  d.pitchRate -= 0.69 * impact
  if (distance < 10 || contact.peak < 0.6) return
  d.jumps++
  if (d !== r.player) return
  r.longestJump = Math.max(r.longestJump, distance)
  const clean =
    !contact.fouled &&
    !d.stun &&
    !d.spin &&
    !d.jam &&
    d.hit <= 0 &&
    !d.braking &&
    Math.abs(d.x) < r.course.half - 1.35
  const charge = clean ? Math.min(18, Math.round(6 + distance * 0.1)) : 0
  r.nitro = Math.min(100, r.nitro + charge)
  r.events.push({ type: 'land', distance, bonus: charge, full: charge > 0 && r.nitro === 100, value: impact })
}

// A legacy ghost keeps its original clock, path and boost. Supply only
// the missing vertical pose for display, without rewriting its save.
export function replayWithJumps(course, trace, fps) {
  if (trace.some((v, i) => i % 4 === 3 && v !== 0 && v !== 1)) return trace
  const data = trace.slice()
  const d = { s: trace[0] / 100, air: null }
  for (let i = 4; i < data.length; i += 4) {
    const old = d.s
    d.s = data[i] / 100
    d.x = data[i + 1] / 100
    d.speed = clamp((d.s - old) * fps, 0, 106)
    d.boosting = !!data[i + 3]
    followRamp(course, d, old, 1 / fps)
    data[i + 3] = poseBits(d)
  }
  return data
}

// Retain the original four-number keyframe stride. Bit zero is still boost.
// Higher bits store centimetres and signed pitch in milliradians.
export const poseBits = (d) =>
  (d.boosting ? 1 : 0) |
  (clamp(Math.round(d.lift * 100), 0, 4095) << 1) |
  (Math.round(d.rampAngle * 1000) << 13)
export function replayPose(a, b, t) {
  return {
    boosting: !!(a & 1),
    lift: lerp((a >>> 1) & 4095, (b >>> 1) & 4095, t) / 100,
    rampAngle: lerp(a >> 13, b >> 13, t) / 1000,
  }
}
