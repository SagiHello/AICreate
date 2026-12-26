import { circuits, cars, clamp, lerp, damp, mod, opponents, wrapAngle } from './circuits.js'

export const STEP = 1 / 120
export const GHOST_HZ = 15
export const gridPosition = -29
export const EMPTY_INPUT = { steer: 0, throttle: false, brake: false, drift: false, boost: false }

export function ghostAt(points, time) {
  // Flat records of distance in cm, offset in cm, yaw in milliradians and effects.
  const f = Math.max(time * GHOST_HZ, 0),
    i = Math.floor(f) * 4
  if (!points || i + 7 >= points.length) return null
  const v = (j) => lerp(points[i + j], points[i + 4 + j], f % 1)
  return { s: v(0) / 100, x: v(1) / 100, yaw: v(2) / 1000, boosting: !!points[i + 3] }
}

// Compare against the best run at the same point on the road, even when
// the replay car is out of sight. Stationary samples use the first arrival.
export function timeAtDistance(points, metres) {
  if (!points || points.length < 8 || metres < 0) return null
  const cm = metres * 100,
    end = points.length / 4 - 1
  if (points[end * 4] < cm) return null
  let lo = 0,
    hi = end
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1
    if (points[mid * 4] >= cm) hi = mid
    else lo = mid
  }
  const a = points[lo * 4],
    b = points[hi * 4]
  return (lo + clamp((cm - a) / Math.max(0.001, b - a), 0, 1)) / GHOST_HZ
}

function vehicle(s, x, id) {
  return {
    s,
    x,
    id,
    speed: 0,
    yaw: 0,
    steer: 0,
    lateral: 0,
    slide: 0,
    boosting: false,
    braking: false,
    hit: 0,
    finished: 0,
  }
}

export class Race {
  constructor({ track = 0, car = 0, mode = 0, difficulty = 1, ghost = null, paint = 0 } = {}) {
    this.course = circuits[track]
    this.spec = cars[car]
    this.car = car
    this.paint = paint
    this.mode = mode
    this.difficulty = difficulty
    this.laps = mode ? 1 : 2
    this.target = this.course.length * this.laps
    this.player = vehicle(mode ? 0 : gridPosition, mode ? 0 : 2.65, -1)
    this.rivals = mode
      ? []
      : opponents.map((name, i) => ({
          ...vehicle(-3 - i * 5.15, i % 2 ? 2.65 : -2.65, i),
          name,
          car: (i + 1) % 3,
          paint: [4, 1, 3, 2, 5][i],
          lane: (i % 2 ? 1 : -1) * (2.2 + i * 0.54),
        }))
    this.time = 0
    this.lap = 1
    this.split = 0
    this.lapTimes = []
    this.place = this.rivals.length + 1
    this.finished = false
    this.nitro = 55
    this.kick = 0
    this.speedMax = 0
    this.totalSlide = 0
    this.driftTime = 0
    this.driftSide = 0
    this.pads = 0
    this.impacts = 0
    this.events = []
    this.ghost = mode ? ghost : null
    this.trace = []
    this.lastTrace = -1
    this.clean = 0
    this.burnLocked = false
    this.draft = 0
    this._trace()
  }
  _trace() {
    const p = this.player
    const frame = Math.floor(this.time * GHOST_HZ + 1e-6)
    if (!this.mode || this.lastTrace === frame || this.time > 600) return
    this.trace.push(Math.round(p.s * 100), Math.round(p.x * 100), Math.round(p.yaw * 1000), p.boosting ? 1 : 0)
    this.lastTrace = frame
  }
  get gear() {
    return 1 + [48, 91, 139, 184, 228, 267].filter((k) => this.player.speed * 3.6 > k).length
  }
  get progress() {
    return clamp(this.player.s / this.target, 0, 1)
  }
  get safety() {
    return this.course.half - 1.065
  }
  emit(type, value = 0) {
    this.events.push({ type, value })
  }
  drain() {
    const queue = this.events
    this.events = []
    return queue
  }
  _hit(power) {
    const p = this.player
    if (p.hit <= 0) {
      this.impacts++
      this.clean = 0
      p.hit = 0.45
      p.speed *= 1 - power
      this.kick = 0
      this.driftTime = 0
      this.emit('hit', power)
    }
  }
  _drive(input, dt) {
    const p = this.player,
      car = this.spec
    const steering = clamp(input.steer || 0, -1, 1)
    const bend = this.course.at(p.s).bend
    const moving = clamp(p.speed / 15, 0, 1)
    const throttle = input.throttle && !input.brake
    p.hit = Math.max(0, p.hit - dt)
    this.clean += dt
    this.kick = Math.max(0, this.kick - dt)
    p.steer = damp(p.steer, steering, steering ? 10 : 13, dt)
    const drift = input.drift && Math.abs(p.steer) > 0.21 && p.speed > 16 && p.hit <= 0 && !input.brake
    p.slide = damp(p.slide, drift ? 1 : 0, drift ? 5.8 : 7, dt)
    if (drift) {
      this.driftTime += dt
      this.totalSlide += dt * p.speed
      this.driftSide = Math.sign(p.steer)
      this.nitro += dt * 17.5
    } else if (this.driftTime > 0) {
      if (this.driftTime > 0.35 && p.hit <= 0 && !input.brake) {
        this.kick = Math.max(this.kick, Math.min(0.93, 0.2 + this.driftTime * 0.23))
        this.emit('drift', this.driftTime)
      }
      this.driftTime = 0
    }
    if (!input.boost) this.burnLocked = false
    const boost = !!(input.boost && !this.burnLocked && !input.brake && p.speed > 5 && this.nitro > 0)
    if (boost && !p.boosting) this.emit('boost')
    p.boosting = boost
    p.braking = !!input.brake
    if (boost) {
      this.nitro -= dt * 26
      if (this.nitro <= 0) this.burnLocked = true
    } else if (p.speed > 10) this.nitro += dt * (this.clean > 2 ? 2.7 : 1.5)
    this.nitro = clamp(this.nitro, 0, 100)
    // Slipstream charge is earned behind a moving opponent. Contact or braking
    // breaks the chain, making an early lane change worthwhile before passing.
    const drafting =
      p.speed > 14 &&
      !p.braking &&
      !p.hit &&
      this.rivals.some((other) => {
        const gap = other.s - p.s
        return !other.finished && gap > 5.1 && gap < 27 && Math.abs(other.x - p.x) < 1.73
      })
    this.draft = clamp(this.draft + dt * (drafting ? 1 : -3), 0, 1)
    if (this.draft > 0.46 && !boost) this.nitro = Math.min(100, this.nitro + dt * 10)
    const top = car.max / 3.6
    const powered = boost || this.kick > 0
    const limit = top + (boost ? 20 * car.boost : this.kick > 0 ? 10 : 0)
    if (input.brake) p.speed -= dt * (25 + p.speed * 0.13)
    else if (powered) p.speed += dt * (boost ? 26 : 19)
    else if (throttle) p.speed += dt * car.accel * (1 - 0.78 * clamp(p.speed / top, 0, 1) ** 2)
    else p.speed -= dt * (3.7 + p.speed * 0.061)
    p.speed -= dt * (p.slide * 4.8 + Math.abs(p.steer) * 0.96 + Math.abs(bend) * p.speed * p.speed * 0.03)
    if (p.speed > limit) p.speed = Math.max(limit, p.speed - dt * 20)
    p.speed = clamp(p.speed, 0, top + 20 * car.boost)

    // Arcade handling in the road's moving frame. Above cornering speed a
    // larger fraction of the centrifugal force pushes the car to the outside.
    const steerSpeed = (8 + p.speed * 0.091) * car.grip
    const assist = this.difficulty === 0 && !this.mode ? 0.71 : 1
    const push = clamp((p.speed * p.speed * bend * 0.223 * assist) / car.grip, -22, 22)
    const escape = push * (1 - 0.33 * p.slide)
    const requested = p.steer * steerSpeed * (1 + 0.09 * p.slide) * moving - escape
    p.lateral = damp(p.lateral, requested, 6.9 - 3.4 * p.slide, dt)
    p.x += p.lateral * dt
    if (Math.abs(p.x) > this.safety) {
      const side = Math.sign(p.x)
      p.x = side * (this.safety - 0.045)
      if (p.hit <= 0 && p.speed > 4) {
        this._hit(clamp(0.105 + Math.abs(p.lateral) * 0.012, 0.11, 0.24))
        p.lateral = -side * (3.3 + Math.min(Math.abs(p.lateral) * 0.35, 4.7))
      } else {
        p.lateral = -side * 0.6
        p.speed = Math.max(0, p.speed - 17 * dt)
      }
    }
    p.yaw = damp(
      p.yaw,
      (p.steer * 0.139 + this.driftSide * p.slide * 0.39) * moving + clamp(bend * 2.6, -0.04, 0.04),
      9,
      dt
    )
    const prev = p.s
    // Taking a tighter line shortens the path, sliding too far costs time.
    p.s += (p.speed * dt * (1 - 0.063 * p.slide)) / clamp(1 - p.x * bend, 0.84, 1.16)
    this.speedMax = Math.max(this.speedMax, p.speed * 3.6)
    const len = this.course.length
    for (const pad of this.course.pads) {
      const line = pad.s + Math.floor(p.s / len) * len
      if (prev < line && p.s >= line && Math.abs(p.x - pad.x) < pad.w * 0.5 + 0.55) {
        this.nitro = Math.min(100, this.nitro + 24)
        this.kick = 1.05
        this.pads++
        this.burnLocked = false
        this.emit('pad')
      }
    }
  }
  _ai(ai, dt) {
    const course = this.course,
      i = ai.id,
      bend = course.at(ai.s + 17).bend
    const aggression = [0.94, 1.125, 1.335][this.difficulty]
    const line = ai.lane + Math.sin(ai.s / 68 + i * 2.13) * 1.15 + clamp(bend * 150, -2.3, 2.3)
    const speedBase = (67.6 - i * 1.86) * aggression
    const change = Math.sin(ai.s / 135 + i * 1.9)
    const curve = Math.max(
      Math.abs(bend),
      Math.abs(course.at(ai.s + 47).bend) * 0.78,
      Math.abs(course.at(ai.s).bend) * 0.8
    )
    let goal = clamp(speedBase * (1 - curve * 13) + change * 3.9, 34, speedBase + 4.1)
    let desired = line
    for (const other of [...this.rivals, this.player]) {
      if (other === ai || other.finished) continue
      const dx = other.x - ai.x,
        ahead = other.s - ai.s
      if (ahead > 0 && ahead < 17 && Math.abs(dx) < 2.65) {
        const side = other.x > 0.35 ? -1 : other.x < -0.35 ? 1 : i % 2 ? -1 : 1
        desired = other.x + side * 3.3
        if (ahead < 6.5) goal = Math.min(goal, Math.max(0, other.speed - 3))
      }
    }
    ai.boosting = change > 0.72 && curve < 0.004 && ai.speed > 45
    if (ai.boosting) goal += 6
    ai.braking = goal < ai.speed - 3
    if (this.time > 0.15 + i * 0.042) {
      const dv = (11.6 + 0.28 * i) * aggression * (1 - 0.5 * Math.min(1, ai.speed / speedBase) ** 2)
      ai.speed += clamp(goal - ai.speed, -dt * 17, dv * dt)
    }
    ai.lateral = damp(ai.lateral, clamp((desired - ai.x) * 1.95, -7, 7), 5, dt)
    ai.x = clamp(ai.x + ai.lateral * dt, -this.safety, this.safety)
    ai.yaw = damp(ai.yaw, clamp(ai.lateral * 0.027, -0.17, 0.17) + bend * 5, 6, dt)
    ai.hit = Math.max(0, ai.hit - dt)
    if (!ai.finished) {
      const prev = ai.s
      ai.s += ai.speed * dt
      if (ai.s >= this.target) ai.finished = this.time - dt + (this.target - prev) / Math.max(0.001, ai.speed)
    } else {
      ai.speed = damp(ai.speed, 26, 1.3, dt)
      ai.s += ai.speed * dt
    }
  }
  _contacts() {
    const p = this.player,
      len = this.course.length
    for (let i = 0; i < this.rivals.length; i++) {
      const b = this.rivals[i]
      for (let j = -1; j < i; j++) {
        const a = j < 0 ? p : this.rivals[j]
        const ds = mod(b.s - a.s + len * 0.5, len) - len * 0.5,
          dx = b.x - a.x
        if (Math.abs(ds) > 4.48 || Math.abs(dx) > 2.04) continue
        const side = Math.sign(dx) || (i % 2 ? 1 : -1)
        const shove = (2.08 - Math.abs(dx)) * 0.5
        if (j < 0 && a.hit <= 0 && b.hit <= 0) {
          if (ds > 2) this._hit(clamp((p.speed - b.speed) * 0.011 + 0.022, 0.045, 0.15))
          else if (ds > -2.5) this._hit(0.042)
          b.hit = 0.42
        }
        const edge = this.safety
        a.x = clamp(a.x - side * shove, -edge, edge)
        b.x = clamp(b.x + side * shove, -edge, edge)
        if (Math.abs(b.x - a.x) < 2.04) {
          if (Math.abs(b.x) >= edge - 0.001) a.x = b.x - side * 2.06
          else b.x = a.x + side * 2.06
        }
        a.lateral = -side * Math.max(1.5, -side * a.lateral)
        b.lateral = side * Math.max(1.5, side * b.lateral)
      }
    }
  }
  step(input = EMPTY_INPUT, dt = STEP) {
    if (this.finished) return
    const old = this.player.s
    this.time += dt
    this._drive(input, dt)
    for (const ai of this.rivals) this._ai(ai, dt)
    this._contacts()
    this._trace()
    const p = this.player,
      finish = this.course.length * this.lap
    const oldPlace = this.place
    this.place = 1 + this.rivals.filter((ai) => ai.s > p.s).length
    if (oldPlace > this.place && this.time > 1) this.emit('pass', this.place)
    if (p.s >= finish) {
      const crossing = this.time - dt + (dt * (finish - old)) / Math.max(0.00001, p.s - old)
      this.lapTimes.push(crossing - this.split)
      this.split = crossing
      if (this.lap === this.laps) {
        p.finished = this.time = crossing
        this.place = 1 + this.rivals.filter((ai) => ai.finished && ai.finished < crossing).length
        this.finished = true
        this.emit('finish', this.place)
      } else {
        this.lap++
        this.emit('lap', this.lap)
      }
    }
  }
  nextTurn() {
    const c = this.course
    const from = this.player.s
    for (let d = 12; d < 180; d += 9) {
      const n = c.at(from + d)
      if (Math.abs(n.bend) > 0.0058) {
        const angle = wrapAngle(c.at(from + d + 72).dir - c.at(from + d - 12).dir)
        return { distance: d, side: Math.sign(n.bend), hard: Math.abs(angle) > 0.93 }
      }
    }
    return null
  }
}
