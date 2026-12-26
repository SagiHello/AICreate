import { spinAngle } from './items.js'
import { chassis } from './chassis.js'
import { clamp, mod } from './circuits.js'

// Rounded oriented rectangles in the road's tangent plane. Coordinates are
// lateral displacement x and forward distance s. Positive yaw turns right.
const shapeOf = (driver) => chassis[driver.car]
const basis = (body, angle = body.yaw + spinAngle(body)) => {
  const { width, rear, shoulder, mass } = shapeOf(body)
  return {
    u: Math.cos(angle),
    v: Math.sin(angle),
    a: width - shoulder,
    b: rear - shoulder,
    r: shoulder,
    mass,
  }
}
const radius = (f, x, s) => f.a * Math.abs(f.u * x - f.v * s) + f.b * Math.abs(f.v * x + f.u * s) + f.r
const clearance = (f) => radius(f, 1, 0) + 0.018
export const barrierLimit = (course, car) => course.half - clearance(basis(car))

// For a pair of rounded boxes, face normals alone overestimate collision at
// diagonal near misses. If the unrounded cores are apart, include the axis
// joining the closest pair of corners (the circular caps of the bumpers).
export function manifold(a, b, course) {
  const ds = mod(b.s - a.s + course.length * 0.5, course.length) - course.length * 0.5
  const dx = b.x - a.x
  if (Math.abs(ds) > 6.55 || Math.abs(dx) > 5.44 || Math.abs(a.lift - b.lift) > 1.39) return null
  if (a.x * b.x < 0 && course.forkAt(a.s) && course.forkAt(b.s)) return null
  const branch = course.branch(a.s + ds * 0.5, a.x)
  const bend = branch?.bend ?? course.at(a.s + ds * 0.5).bend
  const scale = branch?.stretch ?? clamp(1 - 0.5 * (a.x + b.x) * bend, 0.82, 1.18)
  const gap = ds * scale
  if (dx * dx + gap * gap > 29.7) return null
  const A = basis(a, a.yaw + spinAngle(a) - 0.5 * ds * bend),
    B = basis(b, b.yaw + spinAngle(b) + 0.5 * ds * bend)
  let depth = Infinity,
    nx = 0,
    ns = 0
  function test(x, s) {
    const along = x * dx + s * gap
    const overlap = radius(A, x, s) + radius(B, x, s) - Math.abs(along)
    if (overlap <= 0) return false
    if (overlap < depth) {
      const sign = along < 0 ? -1 : 1
      nx = sign * x
      ns = sign * s
      depth = overlap
    }
    return true
  }
  if (!test(A.u, -A.v) || !test(A.v, A.u) || !test(B.u, -B.v) || !test(B.v, B.u)) return null
  if (depth < A.r + B.r) {
    let min = Infinity,
      cx = 0,
      cs = 0
    for (let i = 0; i < 4; i++) {
      const l = i & 1 ? A.a : -A.a,
        h = i & 2 ? A.b : -A.b
      const x = dx - A.u * l - A.v * h,
        s = gap + A.v * l - A.u * h
      for (let j = 0; j < 4; j++) {
        const m = j & 1 ? B.a : -B.a,
          n = j & 2 ? B.b : -B.b
        const a = x + B.u * m + B.v * n,
          b = s - B.v * m + B.u * n
        const dist = a * a + b * b
        if (dist < min) {
          min = dist
          cx = a
          cs = b
        }
      }
    }
    const d = Math.sqrt(min)
    if (d > 1e-6 && !test(cx / d, cs / d)) return null
  }
  // Intersect tangent intervals to position sparks at the touching panel
  // even when only one nose or the very edge of a bumper makes contact.
  const along = radius(A, nx, ns) - depth * 0.5
  const tang = dx * ns - gap * nx
  const ta = radius(A, ns, -nx),
    tb = radius(B, ns, -nx)
  const across = 0.5 * (Math.max(-ta, tang - tb) + Math.min(ta, tang + tb))
  return { depth, nx, ns, dx, gap, scale, cx: along * nx + across * ns, cs: along * ns - across * nx }
}

export function settle(car, dt) {
  car.hit = Math.max(0, car.hit - dt)
  car.shock *= Math.exp(-dt * 8.95)
  car.scrape *= Math.exp(-dt * 15.5)
  // Decaying torque and damped suspension are integrated by the
  // same fixed clock as the tyres, independent of display refresh rate.
  car.twist *= Math.exp(-dt * 7.4)
  car.rollRate += (-car.impactRoll * 405 - car.rollRate * 23) * dt
  car.pitchRate += (-car.impactPitch * 357 - car.pitchRate * 22) * dt
  car.impactRoll = clamp(car.impactRoll + car.rollRate * dt, -0.041, 0.041)
  car.impactPitch = clamp(car.impactPitch + car.pitchRate * dt, -0.024, 0.024)
}

function recoil(d, side, forward, torque, power) {
  d.hit = Math.max(d.hit, 0.128 + 0.222 * power)
  d.twist = clamp(d.twist + torque * power, -0.258, 0.258)
  d.rollRate = clamp(d.rollRate - side * power * 1.92, -1.74, 1.74)
  d.pitchRate = clamp(d.pitchRate - forward * power * 1.11, -1.02, 1.02)
  if (d.shock < power) {
    d.shock = power
    d.hitSide = side
    d.hitForward = forward
  }
}

function feedback(r, kind, power, side, forward, x, s) {
  const p = r.player
  if (p.air) p.air.fouled = true
  r.impacts++
  r.clean = 0
  r.draft = 0
  r.kick = 0
  r.driftTime = 0
  if (power > 0.43) p.boosting = false
  // Keep every physical impact, vibration and spark. Only throttle the caption.
  const quiet = kind === 'wall' && r.time - p.lastWallNotice < 1.4
  if (kind === 'wall' && !quiet && power > 0.21) p.lastWallNotice = r.time
  r.events.push({
    type: 'hit',
    kind,
    quiet,
    value: power,
    side,
    forward,
    x: p.x + x,
    s: p.s + s,
    speed: p.speed,
  })
}

function grind(r, side, strength, x, s) {
  const p = r.player
  p.scrapeSide = side
  p.scrape = Math.max(p.scrape, clamp(strength, 0, 1))
  if (r.time - p.lastSpark > 0.046 && p.scrape > 0.096) {
    p.lastSpark = r.time
    r.events.push({
      type: 'scrape',
      kind: 'scrape',
      value: p.scrape,
      side,
      forward: 0,
      x: p.x + x,
      s: p.s + s,
      speed: p.speed,
    })
  }
}

// Shared limits for both tyre/rail and car/car penetration correction.
// A short tapered nose gives a straddling car time to follow its chosen road.
export function roadBounds(course, d) {
  const outer = barrierLimit(course, d)
  const f = course.forkAt(d.s)
  if (!f) return [-outer, outer]
  const s = mod(d.s, course.length)
  const inner = Math.max(0.001, (course.half - outer) * Math.min(1, (s - f.start) / 10, (f.end - s) / 10))
  return (d.route || Math.sign(d.x) || 1) > 0 ? [inner, outer] : [-outer, -inner]
}
function wall(r, d, dt) {
  const f = r.course.forkAt(d.s)
  if (!f) d.route = 0
  else if (!d.route) {
    d.route = Math.sign(d.x) || Math.sign(d.lateral) || 1
    if (d === r.player) {
      r.routes[f.index] = d.route
      // Sample the very same choice that constrains the physics, even when a
      // first-person camera is already past the tip of the divider.
      r.routeChoice = { side: d.route, high: d.route === f.high, index: f.index, until: r.time + 0.8 }
    }
  }
  const [lo, hi] = roadBounds(r.course, d)
  const detached = r.time - d.wallTouch > 0.194
  if (d.x >= lo && d.x <= hi) {
    d.contactTime = detached ? 0 : Math.max(0, d.contactTime - dt * 2)
    return
  }
  const side = d.x < lo ? -1 : 1
  d.x = side < 0 ? lo : hi
  if (d.air && d.lift > 1.24) {
    d.lateral = Math.min(0, d.lateral * side) * side
    return
  }
  const inner = d.route && side !== d.route
  const limit = barrierLimit(r.course, d)
  if (inner && Math.abs(d.x) < r.course.half - limit - 0.001) {
    d.lateral = d.route * Math.max(0, d.route * d.lateral)
    return
  }
  const closing = Math.max(0, d.lateral * side)
  const end = clamp(side * d.yaw * 14, -1, 1) * 1.77
  const fresh = d.wallSide !== side || detached
  d.contactTime = fresh ? 0 : Math.min(1, d.contactTime + dt)
  d.wallTouch = r.time
  d.wallSide = side
  const x = side * (r.course.half - limit - 0.032)
  if (d.speed > 3 && closing > 1.16 && fresh) {
    const power = clamp(0.075 + closing * 0.056 + Math.min(0.144, d.speed * 0.0017), 0.1, 1)
    const loss = clamp(0.011 + 0.014 * closing + 0.00054 * closing * closing, 0.016, 0.315)
    d.speed *= 1 - loss
    d.lateral = -side * Math.min(7.8, 0.48 + closing * 0.365)
    recoil(d, side, 0.19, -side * clamp(0.105 + end * 0.094, -0.154, 0.253), power)
    if (d === r.player) feedback(r, 'wall', power, side, 0, x, end)
  } else {
    // Sustained contact slides along the rail. Holding a turn into the
    // barrier costs speed without re-triggering a full crash every frame.
    const load = clamp(0.14 + closing * 0.57 + Math.max(0, side * d.steer) * 0.17, 0.14, 1)
    // A brief brush and the tapered divider nose keep the old response.
    // Drag builds only while rubbing, and falls away at low speed.
    const rubbing = clamp((d.contactTime - 0.2) / 0.65, 0, 1)
    const drag = rubbing * Math.max(0, d.speed - 15) * 0.46
    d.speed = Math.max(0, d.speed - dt * load * (6.8 + d.speed * 0.462 + drag))
    d.lateral = Math.min(0, d.lateral * side) * side
    if (d === r.player && d.speed > 3) grind(r, side, load * clamp(d.speed / 31, 0, 1), x, end)
  }
}

function pair(r, a, b, m) {
  const { nx, ns, dx, gap, cx, cs, scale, depth } = m
  const c = shapeOf(a),
    d = shapeOf(b)
  const wa = d.mass / (c.mass + d.mass),
    wb = 1 - wa
  // Remove interpenetration along the minimum separating axis. If a car
  // is pinned against a wall the other car takes the remaining correction.
  const amount = depth + 0.0015
  const [ao, al] = roadBounds(r.course, a),
    [bo, bl] = roadBounds(r.course, b)
  const separation = dx + amount * nx
  a.x = clamp(a.x - amount * wa * nx, Math.max(ao, bo - separation), Math.min(al, bl - separation))
  b.x = a.x + separation
  a.s -= (amount * wa * ns) / scale
  b.s += (amount * wb * ns) / scale
  const closing = (a.lateral - b.lateral) * nx + (a.speed - b.speed) * ns
  const slide = (a.lateral - b.lateral) * ns - (a.speed - b.speed) * nx
  const player = a === r.player
  const entering = r.time - (a.contacts[b.id] ?? -1) > 0.185
  a.contacts[b.id] = r.time
  if (closing <= 0.02) return
  // Bumpers yield on low-speed taps. Correct overlap immediately (above),
  // but spread the speed exchange over several ticks in a tightly packed field.
  // Oblique sideswipes and fast direct hits keep their full impulse.
  const rearEnd = Math.abs(ns) > 0.78
  const fork = r.course.forkAt(a.s + 25)
  const enteringFork = fork && mod(a.s + 25, r.course.length) - fork.start < 40
  const softLimit = r.time < 4 || enteringFork ? 8.2 : 5.1
  const softness = rearEnd
    ? clamp((softLimit - closing) / 2.4, 0, 1) * clamp((7 - Math.abs(slide)) / 3, 0, 1)
    : 0
  const restitution = entering ? 0.16 : 0.018
  const normal = closing * (1 + restitution) * (1 - 0.8 * softness)
  const friction = clamp(slide * 0.178, -normal * 0.195, normal * 0.195)
  // An off-centre tap encourages separation without choosing a lane for a
  // centred driver. Never push a pinned wheel harder into a rail.
  const room = dx > 0 ? Math.min(a.x - ao, bl - b.x) : Math.min(al - a.x, b.x - bo)
  const nudge = entering
    ? softness * clamp(dx, -1, 1) * Math.min(closing * 0.39, 1.16, Math.max(0, room) * 3)
    : 0
  const lateral = normal * nx + friction * ns + nudge
  const forward = normal * ns - friction * nx
  a.lateral = clamp(a.lateral - lateral * wa, -20, 20)
  b.lateral = clamp(b.lateral + lateral * wb, -20, 20)
  a.speed = clamp(a.speed - forward * wa, 0, player ? r.spec.max / 3.6 + 20 * r.spec.boost : 105)
  b.speed = clamp(b.speed + forward * wb, 0, 105)
  if (entering && closing > 0.72 && softness < 0.5) {
    const power = clamp(0.068 + 0.042 * closing + 0.006 * Math.min(18, Math.abs(slide)), 0.1, 1)
    recoil(a, nx, ns, clamp(0.142 * (cx * ns - cs * nx), -0.245, 0.245), power)
    recoil(b, -nx, -ns, clamp(0.142 * ((cs - gap) * nx - (cx - dx) * ns), -0.245, 0.245), power)
    if (player) {
      const type = Math.abs(ns) > 0.7 ? (ns > 0 ? 'nose' : 'rear') : 'side'
      feedback(r, type, power, nx, ns, cx, cs / scale)
    }
  } else if (player && Math.abs(nx) > 0.64 && Math.abs(slide) > 2) {
    grind(r, Math.sign(nx), clamp(Math.abs(slide) * 0.081, 0.15, 0.64), cx, cs / scale)
  }
}

export function contacts(r, dt) {
  if (!r.player.finished) wall(r, r.player, dt)
  for (const ai of r.rivals) wall(r, ai, dt)
  // Recompute normals after correction on a curved road or in a pack.
  for (let pass = 0; pass < 5; pass++) {
    let count = 0
    for (let i = 0; i < r.rivals.length; i++) {
      const b = r.rivals[i]
      if (b.finished) continue
      for (let j = -1; j < i; j++) {
        const a = j < 0 ? r.player : r.rivals[j]
        if (a.finished) continue
        const contact = manifold(a, b, r.course)
        if (contact) {
          pair(r, a, b, contact)
          count++
        }
      }
    }
    if (!count) break
  }
}
