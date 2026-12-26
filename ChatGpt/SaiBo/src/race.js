import { armDriver, initItems, tickItems, checkItems, disabledMotion, seekItem } from './items.js'
import { contacts, settle } from './contact.js'
import { poseBits, replayPose, updateJump } from './jumps.js'
import { chassis } from './chassis.js'
import { driftBoost, driftLevel } from './drift.js'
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
  return {
    s: v(0) / 100,
    x: v(1) / 100,
    yaw: v(2) / 1000,
    ...replayPose(points[i + 3], points[i + 7], f % 1),
  }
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

// Legacy traces stop on the final 15 Hz sample. Fill only the short
// remaining segment with the stored clock time at the actual timing line.
export function ghostDelta(r) {
  const ghost = r.ghost,
    s = r.player.s
  if (!ghost || s < 0.5) return null
  if (s >= r.target) return r.time - ghost.time
  let at = timeAtDistance(ghost.trace, s)
  if (at === null) {
    const end = ghost.trace.length / 4 - 1
    const lastS = ghost.trace[end * 4] / 100
    const left = ghost.time - end / GHOST_HZ
    if (left < 0 || left > 1 / GHOST_HZ + STEP || lastS >= r.target) return null
    at = lerp(end / GHOST_HZ, ghost.time, clamp((s - lastS) / (r.target - lastS), 0, 1))
  }
  return r.time - at
}

function vehicle(s, x, id) {
  return {
    s,
    x,
    id,
    speed: 0,
    route: 0,
    lift: 0,
    rampAngle: 0,
    air: null,
    jumps: 0,
    compression: 0,
    landingForce: 0,
    ...armDriver(),
    yaw: 0,
    steer: 0,
    lateral: 0,
    slide: 0,
    boosting: false,
    braking: false,
    hit: 0,
    shock: 0,
    hitSide: 0,
    hitForward: 0,
    wallSide: 0,
    wallTouch: -1,
    contactTime: 0,
    lastWallNotice: -Infinity,
    lastSpark: -1,
    scrape: 0,
    scrapeSide: 0,
    twist: 0,
    contacts: [],
    impactRoll: 0,
    impactPitch: 0,
    rollRate: 0,
    pitchRate: 0,
    finished: 0,
  }
}

export class Race {
  constructor({
    track = 0,
    car = 0,
    mode = 0,
    difficulty = 1,
    ghost = null,
    paint = 0,
    items = false,
    seed = Math.floor(Math.random() * 4294967296),
  } = {}) {
    this.course = circuits[track]
    this.spec = cars[car]
    this.car = car
    this.paint = paint
    this.mode = mode
    this.difficulty = difficulty
    this.laps = mode ? 1 : 2
    this.target = this.course.length * this.laps
    this.player = vehicle(mode ? 0 : gridPosition, mode ? 0 : 2.65, -1)
    this.player.car = car
    this.player.paint = paint
    this.rivals = mode
      ? []
      : opponents.map((name, i) => ({
          ...vehicle(-3 - i * 5.15, i % 2 ? 2.65 : -2.65, i),
          name,
          car: (i + 1) % cars.length,
          paint: [4, 1, 6, 2, 5][i],
          lane: (i % 2 ? 1 : -1) * (2.2 + i * 0.54),
        }))
    this.routes = []
    this.routeChoice = null
    this.items = !!items && !mode
    initItems(this, seed)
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
    this.longestJump = 0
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
    this.trace.push(Math.round(p.s * 100), Math.round(p.x * 100), Math.round(p.yaw * 1000), poseBits(p))
    this.lastTrace = frame
  }
  get gear() {
    return 1 + [48, 91, 139, 184, 228, 267].filter((k) => this.player.speed * 3.6 > k).length
  }
  get progress() {
    return clamp(this.player.s / this.target, 0, 1)
  }
  get safety() {
    return this.course.half - chassis[this.car].width - 0.018
  }
  emit(type, value = 0) {
    this.events.push({ type, value })
  }
  drain() {
    const queue = this.events
    this.events = []
    return queue
  }
  _drive(input, dt) {
    const p = this.player,
      car = this.spec
    const steering = clamp(input.steer || 0, -1, 1)
    const branch = this.course.branch(p.s, p.x)
    const bend = branch?.bend ?? this.course.at(p.s).bend
    const moving = clamp(p.speed / 15, 0, 1)
    const throttle = input.throttle && !input.brake
    settle(p, dt)
    if (disabledMotion(p, dt, this.course)) return
    this.clean += dt
    this.kick = Math.max(0, this.kick - dt)
    p.steer = damp(p.steer, steering, steering ? 10 : 13, dt)
    const drift =
      !p.air && input.drift && Math.abs(p.steer) > 0.21 && p.speed > 16 && p.hit <= 0 && !input.brake
    p.slide = damp(p.slide, drift ? 1 : 0, drift ? 5.8 : 7, dt)
    if (drift) {
      this.driftTime += dt
      this.totalSlide += dt * p.speed
      this.driftSide = Math.sign(p.steer)
      this.nitro += dt * 17.5
    } else if (this.driftTime > 0) {
      const boost = driftBoost(this.driftTime)
      if (boost && !p.jam && p.hit <= 0 && !input.brake) {
        this.kick = Math.max(this.kick, boost)
        this.events.push({ type: 'drift', level: driftLevel(this.driftTime), value: boost })
      }
      this.driftTime = 0
    }
    if (!input.boost) this.burnLocked = false
    const boost = !!(
      !p.jam &&
      input.boost &&
      p.hit < 0.24 &&
      !this.burnLocked &&
      !input.brake &&
      p.speed > 5 &&
      this.nitro > 0
    )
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
      !p.air &&
      p.speed > 14 &&
      !p.braking &&
      !p.hit &&
      this.rivals.some((other) => {
        const gap = other.s - p.s
        return (
          !other.finished &&
          !other.air &&
          !(other.route && p.route && other.route !== p.route) &&
          gap > 5.1 &&
          gap < 27 &&
          Math.abs(other.x - p.x) < 1.73
        )
      })
    this.draft = clamp(this.draft + dt * (drafting ? 1 : -3), 0, 1)
    if (this.draft > 0.46 && !boost) this.nitro = Math.min(100, this.nitro + dt * 10)
    const top = car.max / 3.6
    const powered = boost || (this.kick > 0 && !p.jam)
    const limit = top + (boost ? 20 * car.boost : this.kick > 0 ? 10 : 0)
    // Airborne wheels have no traction. The thrusters still work.
    if (p.air) p.speed += dt * (boost ? 10 : -1.25)
    else if (input.brake) p.speed -= dt * (25 + p.speed * 0.13)
    else if (powered) p.speed += dt * (boost ? 26 : 19)
    else if (throttle) p.speed += dt * car.accel * (1 - 0.78 * clamp(p.speed / top, 0, 1) ** 2)
    else p.speed -= dt * (3.7 + p.speed * 0.061)
    if (p.recovery > 0 && (throttle || boost) && p.speed < top * 0.82) p.speed += dt * 16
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
    p.lateral = p.air
      ? damp(p.lateral, requested * 0.36, 2.1, dt)
      : damp(p.lateral, requested, 6.9 - 3.4 * p.slide, dt)
    p.x += p.lateral * dt
    p.yaw = damp(
      p.yaw,
      (p.steer * 0.139 + this.driftSide * p.slide * 0.39) * moving + clamp(bend * 2.6, -0.04, 0.04) + p.twist,
      9,
      dt
    )
    const prev = p.s
    // Taking a tighter line shortens the path, sliding too far costs time.
    p.s += (p.speed * dt * (1 - 0.063 * p.slide)) / (branch?.stretch ?? clamp(1 - p.x * bend, 0.84, 1.16))
    this.speedMax = Math.max(this.speedMax, p.speed * 3.6)
    const len = this.course.length
    for (const pad of this.course.pads) {
      const line = pad.s + Math.floor(p.s / len) * len
      if (!p.air && prev < line && p.s >= line && Math.abs(p.x - pad.x) < pad.w * 0.5 + 0.55) {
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
      branch = course.branch(ai.s, ai.x),
      bend = course.branch(ai.s + 17, ai.x)?.bend ?? course.at(ai.s + 17).bend
    const previous = ai.s
    if (disabledMotion(ai, dt, course)) {
      settle(ai, dt)
      if (!ai.finished && ai.s >= this.target)
        ai.finished =
          this.time - dt + dt * clamp((this.target - previous) / Math.max(0.001, ai.s - previous), 0, 1)
      return
    }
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
    // A clean high line on the steep split is worth an extra acceleration
    // zone for rivals too. The shorter low road trades this for distance.
    if (
      branch?.high &&
      branch.t > 0.36 &&
      branch.t < 0.66 &&
      Math.abs(ai.x * ai.route - course.half / 2) < 2.7
    )
      goal += 8
    let desired = line
    if (ai.route)
      desired = ai.route * (course.half * 0.5 + Math.sin(ai.s / 48 + i) * 1.7) + clamp(bend * 97, -1.6, 1.6)
    if (this.items) desired = seekItem(this, ai, desired)
    // Some drivers aim for the deck, others keep the outside lane.
    const along = mod(ai.s, course.length)
    for (const ramp of course.ramps) {
      const lead = ramp.start - along
      if (lead > 105 || along > ramp.lip || ai.blind) continue
      const jump = (i + this.lap + course.id) % 3 !== 0
      const chosen = jump ? ramp.x + (i % 2 ? 1.48 : -1.48) : (ramp.x > 0 ? -1 : 1) * (course.half - 2.05)
      desired = lerp(desired, chosen, clamp((105 - lead) / 48, 0, 1))
    }
    for (const other of [...this.rivals, this.player]) {
      if (
        other === ai ||
        Math.abs(ai.lift - other.lift) > 1.45 ||
        other.finished ||
        (other.route && ai.route && other.route !== ai.route)
      )
        continue
      const dx = other.x - ai.x,
        ahead = other.s - ai.s
      if (ahead > 0 && ahead < 17 && Math.abs(dx) < 2.65) {
        const side = other.x > 0.35 ? -1 : other.x < -0.35 ? 1 : i % 2 ? -1 : 1
        desired = ai.route
          ? other.x + (Math.abs(other.x) > course.half / 2 ? -1 : 1) * ai.route * 3.3
          : other.x + side * 3.3
        if (ahead < 6.5) goal = Math.min(goal, Math.max(0, other.speed - 3))
      }
    }
    if (ai.route) desired = ai.route * clamp(desired * ai.route, 1.65, course.half - 1.7)
    if (ai.blind > 0) goal *= 0.64
    ai.boosting = !ai.blind && !ai.jam && change > 0.72 && curve < 0.004 && ai.speed > 45
    if (ai.boosting) goal += 6
    if (ai.smokeKick > 0 && !ai.jam) {
      goal += 10
      ai.boosting = true
    }
    ai.braking = goal < ai.speed - 3
    if (this.time > 0.15 + i * 0.042) {
      const dv =
        (11.6 + 0.28 * i + (ai.recovery > 0 ? 16 : 0) + (ai.smokeKick > 0 ? 8 : 0)) *
        aggression *
        (1 - 0.5 * Math.min(1, ai.speed / speedBase) ** 2)
      ai.speed += clamp(goal - ai.speed, -dt * 17, dv * dt)
    }
    ai.lateral = damp(ai.lateral, clamp((desired - ai.x) * 1.95, -7, 7), ai.air ? 1.15 : 5, dt)
    ai.x += ai.lateral * dt
    ai.yaw = damp(ai.yaw, clamp(ai.lateral * 0.027, -0.17, 0.17) + bend * 5 + ai.twist, 6, dt)
    settle(ai, dt)
    if (!ai.finished) {
      const prev = ai.s
      ai.s += (ai.speed * dt) / (branch?.stretch ?? 1)
      if (ai.s >= this.target)
        ai.finished = this.time - dt + dt * clamp((this.target - prev) / Math.max(0.001, ai.s - prev), 0, 1)
    } else {
      ai.speed = damp(ai.speed, 26, 1.3, dt)
      ai.s += (ai.speed * dt) / (branch?.stretch ?? 1)
    }
  }
  _field(dt) {
    for (const ai of this.rivals)
      if (!this.player.finished || !ai.finished) {
        const old = ai.s
        this._ai(ai, dt)
        updateJump(this, ai, old, dt)
      }
    contacts(this, dt)
    if (this.items) checkItems(this)
  }

  // Accelerate the rest of the field off screen in small, interruptible chunks.
  // Copy the live references together (a missile still points at its target).
  // The finish-frame world, lap time and player's statistics stay frozen.
  *standings() {
    if (!this.finished || this.mode) return []
    if (this.results) return this.results
    const field = Object.assign(
      Object.create(Race.prototype),
      this,
      structuredClone({
        drivers: this.drivers,
        pickups: this.pickups,
        clouds: this.clouds,
        missiles: this.missiles,
        pulses: this.pulses,
      }),
      { finished: false, events: [], bursts: [], time: this.finishStep }
    )
    field.player = field.drivers[0]
    field.rivals = field.drivers.slice(1)
    // A stalled rival is a DNF. Never manufacture a timestamp from position.
    const deadline = field.time + 300
    while (field.rivals.some((d) => !d.finished) && field.time < deadline) {
      for (let i = 0; i < 60; i++) {
        field.time += STEP
        if (field.items) tickItems(field, STEP)
        field._field(STEP)
        field.events.length = 0
      }
      yield
    }
    const order = field.drivers.sort(
      (a, b) => (a.finished || Infinity) - (b.finished || Infinity) || a.id - b.id
    )
    this.results = order.map((d) => ({
      id: d.id,
      name: d.id < 0 ? '你' : d.name,
      car: d.car,
      paint: d.paint,
      time: d.finished,
      gap: d.finished ? d.finished - order[0].finished : null,
    }))
    return this.results
  }
  step(input = EMPTY_INPUT, dt = STEP) {
    if (this.finished) return
    const old = this.player.s
    this.time += dt
    if (this.items) tickItems(this, dt)
    this._drive(input, dt)
    updateJump(this, this.player, old, dt)
    this._field(dt)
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
        this.finishStep = this.time
        p.finished = this.time = crossing
        this.place = 1 + this.rivals.filter((ai) => ai.finished && ai.finished < crossing).length
        this.finished = true
        this.emit('finish', this.place)
      } else {
        this.routes = []
        this.lap++
        this.emit('lap', this.lap)
      }
    }
  }
  nextFork() {
    if (this.player.route) return null
    const c = this.course,
      s = mod(this.player.s, c.length)
    for (const f of c.forks) {
      const distance = mod(f.start - s, c.length)
      if (distance < 171 && this.player.s + distance < this.target) {
        const turn = this.nextTurn()
        // Do not obscure a closer ninety-degree turn. Near its exit the
        // junction becomes the next instruction while lanes are still open.
        if (turn?.hard && turn.distance + 12 < distance) return null
        return { ...f, distance }
      }
    }
    return null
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
