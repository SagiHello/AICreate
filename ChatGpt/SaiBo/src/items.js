import { clamp, mod, randomSource, TAU } from './circuits.js'

// The same catalogue drives the in-world models, HUD and instructions.
export const catalogue = {
  peel: { name: '香蕉皮', color: '#ffdf34', tip: '压中会旋转一圈并减速。' },
  smoke: {
    name: '烟雾弹',
    short: '烟幕',
    color: '#d48bff',
    tip: '留下烟幕。后两名附近无追车时额外提速。',
  },
  rocket: {
    name: '追踪火箭',
    short: '火箭',
    color: '#ff6045',
    tip: '释放时随机炸停一辆前车。无目标时转为护盾。',
  },
  shield: {
    name: '离子护盾',
    short: '护盾',
    color: '#37faff',
    tip: '开启后 8 秒内可挡一次攻击或香蕉皮。',
  },
  pulse: {
    name: '电磁脉冲',
    short: '脉冲',
    color: '#6bff77',
    tip: '让同路段 48 米内的对手减速并中断氮气。',
  },
}
const SPIN = 0.94
export function armDriver() {
  return {
    spin: 0,
    spinDir: 1,
    stun: 0,
    blind: 0,
    jam: 0,
    shield: 0,
    invulnerable: 0,
    recovery: 0,
    smokeKick: 0,
    held: null,
    pickedAt: 0,
    nextDecision: 0,
    uses: 0,
    strikes: 0,
    slips: 0,
    blocks: 0,
    armedAt: 0,
    nextOffer: 0,
  }
}
export function spinAngle(d) {
  if (!d.spin) return 0
  const k = d.spin / SPIN
  return d.spinDir * TAU * (1 - k * k * (3 - 2 * k))
}

const patterns = [
  ['shield', 'rocket'],
  ['peel', 'smoke'],
  ['pulse', 'peel'],
  ['rocket', 'shield'],
  ['smoke', 'peel'],
  ['peel', 'shield'],
  ['pulse', 'smoke'],
  ['peel', 'rocket'],
  ['smoke', 'pulse'],
  ['shield', 'peel'],
  ['rocket', 'smoke'],
  ['pulse', 'peel'],
]

// Stations are reusable once per car, per lap, so a dense field can't strip
// the track bare before the last starter arrives. A loose peel is single-use.
export function placeItems(course) {
  const out = []
  const add = (s, x, type) => out.push({ s, x, type, used: 0, offers: [] })
  const length = course.length,
    count = Math.round(length / 175)
  const rand = randomSource(594 + course.id)
  for (let i = 0; i < count; i++) {
    const nominal = 137 + ((length - 245) * i) / (count - 1)
    // Search both ways from each station for a readable approach, staying off
    // acceleration strips, divider noses and a sharp turn's blind apex.
    let s = null,
      min = Infinity
    for (let j = -9; j <= 9; j++) {
      const candidate = nominal + 8 * j
      const f = course.forkAt(candidate)
      if (candidate < 100 || candidate > length - 60 || (out.length && candidate - out.at(-1).s < 95))
        continue
      if (course.pads.some((a) => Math.abs(a.s - candidate) < 31)) continue
      if (course.ramps.some((a) => candidate >= a.start - 22 && candidate <= a.lip + 46)) continue
      if (course.forks.some((a) => Math.abs(a.start - candidate) < 38 || Math.abs(a.end - candidate) < 29))
        continue
      const cost = Math.abs(j) + Math.abs(course.at(candidate).bend) * 221 + (f ? 0 : 0.12)
      if (cost < min) {
        s = candidate
        min = cost
      }
    }
    if (s === null) continue
    const fork = course.forkAt(s)
    let pair = patterns[i ? 1 + ((i - 1 + course.id * 2) % (patterns.length - 1)) : 0]
    if (i && rand() > 0.51) pair = [pair[1], pair[0]]
    // Keep the opening pair close to the grid lanes, before the first fork.
    const x = i === 0 ? 2.75 : course.half * 0.5
    for (let k = 0; k < 2; k++) {
      const middle = !fork && i !== 0 && i % 3 === 1
      const center = middle && k === Math.floor(i / 3) % 2
      add(
        s,
        center ? 0 : (k ? 1 : -1) * (fork || !i ? x : middle ? 4.43 + rand() * 1.26 : 3.18 + rand() * 2.47),
        pair[k]
      )
    }
  }
  return out
}

const lapOf = (r, d) => Math.max(0, Math.floor(d.s / r.course.length))
const bit = (d, lap, peel) => 1 << (lap * 6 + (peel ? 0 : d.id + 1))
export const available = (it, d, lap) => !(it.used & bit(d, lap, it.type === 'peel'))
// Commit a pair before its road models enter the 137 m sight range.
// Both the renderer and the pickup read the same per-lap, per-driver value.
export const offeredItem = (item, driver, lap) => item.offers?.[lap * 6 + driver.id + 1] ?? item.type

const rankOf = (r, d) => 1 + r.drivers.filter((q) => q !== d && (q.finished || q.s > d.s)).length
function assignOffers(r, d) {
  const items = r.pickups,
    count = items.length
  while (d.nextOffer < count * r.laps) {
    const i = d.nextOffer % count
    const lap = Math.floor(d.nextOffer / count)
    const a = items[i],
      b = items[i + 1]
    if (a.s + lap * r.course.length - d.s > 145) break
    d.nextOffer += 2
    // Leave the first shield/rocket choice intact, and loose peels shared.
    if (!i || !a.offers || !b?.offers) continue
    const rank = rankOf(r, d)
    const key = lap * 6 + d.id + 1
    // A separate deterministic stream means that a map redraw or a pass
    // cannot change the opponent selected by the next rocket.
    const draw = randomSource(r.itemSeed ^ Math.imul(1 + i + key * 67, 0x9e3779b1))
    for (const [item, other] of [
      [a, b],
      [b, a],
    ]) {
      let type = item.type
      if (rank >= 5 && (type === 'smoke' || (type === 'pulse' && draw() < (rank === 6 ? 0.64 : 0.36)))) {
        type = draw() < (rank === 6 ? 0.68 : 0.54) ? 'rocket' : 'shield'
        if (type === offeredItem(other, d, lap)) type = type === 'rocket' ? 'shield' : 'rocket'
      } else if (rank <= 2 && type === 'rocket' && draw() < (rank === 1 ? 0.87 : 0.57)) {
        type = offeredItem(other, d, lap) === 'smoke' ? 'shield' : 'smoke'
      }
      item.offers[key] = type
    }
  }
}
const roadsApart = (c, a, b) => a.x * b.x < 0 && c.forkAt(a.s) && c.forkAt(b.s)
const alert = (r, type, driver, text, tone = 'energy') => {
  if (driver === r.player) r.events.push({ type, text, tone })
}
const flash = (r, d, type, duration = 0.66, color) =>
  r.bursts.push({ type, s: d.s, x: d.x, lift: d.lift, left: duration, duration, driver: d, color })
function interrupt(r, d, clearSteering = false) {
  if (d.air) d.air.fouled = true
  if (d === r.player) {
    r.kick = 0
    r.driftTime = 0
    r.draft = 0
    r.clean = 0
  }
  d.smokeKick = 0
  d.boosting = false
  if (clearSteering) d.steer = d.yaw = d.lateral = d.slide = 0
}

function resisted(r, d, type) {
  if (d.finished || d.invulnerable > 0) return true
  if (d.shield <= 0) return false
  d.shield = 0
  d.blocks++
  d.invulnerable = 1.6
  flash(r, d, 'shield')
  alert(r, 'block', d, '护盾抵挡 · ' + catalogue[type].name)
  return true
}
function protect(r, d, label) {
  d.shield = 8
  alert(r, 'shield', d, label)
}

export function collect(r, d, item) {
  const lap = lapOf(r, d)
  const type = offeredItem(item, d, lap)
  // A held item survives the lap line, collisions and other pickups. Peels
  // still hit a full slot, and a stored shield offers no passive protection.
  if (!r.items || r.finished || d.finished || !available(item, d, lap)) return
  if (type !== 'peel' && d.held) return
  // A pack shares one AI charge at a station so one pickup cannot launch a
  // five-rocket salvo. Every player still gets their own chance at that site.
  if (d.id >= 0 && type !== 'peel') {
    const mask = 62 << (lap * 6)
    if (item.used & mask || r.time < d.armedAt) return
    d.armedAt = r.time + [5.1, 3.65, 2.65][r.difficulty]
  }
  item.used |= bit(d, lap, type === 'peel')
  flash(r, d, 'pickup', 0.45, catalogue[type].color)
  if (type === 'peel') {
    if (resisted(r, d, type)) return
    d.spin = SPIN
    d.spinDir = d.lateral < -0.2 ? -1 : d.lateral > 0.2 ? 1 : d.x < 0 ? 1 : -1
    d.speed *= 0.53
    d.slips++
    d.invulnerable = 3.6
    d.recovery = SPIN + 0.85
    interrupt(r, d, true)
    alert(r, 'peel', d, '压到香蕉皮 · 打滑', 'warn')
    return
  }
  d.held = type
  d.pickedAt = r.time
  if (d === r.player) r.emit('pickup', type)
  else d.nextDecision = r.time + [0.82, 0.58, 0.38][r.difficulty] + 0.04 * d.id
}

// All targeting is resolved at the moment of use. Reading the preview must
// never advance the race's random generator or reserve a target.
function canLock(r, d, q) {
  return (
    !q.finished &&
    q.s > d.s + 1 &&
    q.invulnerable <= 0 &&
    (d === r.player || (r.time >= r.rocketReady && q.s - d.s < [82, 135, 201][r.difficulty])) &&
    !r.missiles.some((m) => m.target === q)
  )
}
function inPulse(r, d, q) {
  return (
    q !== d && !q.finished && q.invulnerable <= 0 && Math.abs(q.s - d.s) <= 48 && !roadsApart(r.course, q, d)
  )
}
// Share the exact lock-on rule with the release path. A rocket can be
// a defence only for as long as it has no eligible target.
export function canDeployShield(r) {
  const d = r.player
  if (!r.items || r.finished || d.finished) return false
  return d.held === 'shield' || (d.held === 'rocket' && !r.rivals.some((q) => canLock(r, d, q)))
}
function followerGap(r, d) {
  let gap = Infinity
  for (const q of r.drivers) {
    if (q.s < d.s && !q.finished && !roadsApart(r.course, q, d)) gap = Math.min(gap, d.s - q.s)
  }
  return gap
}

// A late overtake can put the driver in last place after an offer is
// already visible. Keep the promised smoke, with a short escape boost.
const catchUpSmoke = (r, d) => rankOf(r, d) >= 5 && followerGap(r, d) > 52 && !d.jam && !d.stun && !d.spin

// The first warning must precede impact by the promised amount. The final
// 0.6 s remains the urgent phase, including when the longer cue is available.
export const urgentWindow = 0.6
export const expertWindow = 0.88
export function warningWindow(difficulty) {
  return difficulty === 2 ? expertWindow : urgentWindow
}

export function incoming(r) {
  const p = r.player
  if (!r.items || r.finished || p.invulnerable > 0) return null
  let threat = null
  for (const m of r.missiles) if (m.target === p && (!threat || m.left < threat.left)) threat = m
  for (const b of r.pulses) {
    if ((!threat || b.left < threat.left) && b.targets.includes(p) && inPulse(r, b.owner, p)) threat = b
  }
  return threat
}

// Show only genuine closing traffic on the same deck. The signed
// wrapped distance also handles a car about to lap the player.
export function rearApproach(r) {
  const p = r.player
  if (r.mode || r.finished || r.time < 1) return null
  let closest = null
  for (const q of r.rivals) {
    const gap = mod(p.s - q.s, r.course.length)
    const closing = q.speed - p.speed
    if (
      q.finished ||
      q.stun ||
      gap < 1 ||
      gap > 34 ||
      closing < 1.5 ||
      (gap > 10 && gap / closing > 3) ||
      roadsApart(r.course, p, q) ||
      (closest && gap >= closest.gap)
    )
      continue
    const dx = q.x - p.x
    closest = { gap, side: Math.abs(dx) < 1.45 ? 0 : Math.sign(dx) }
  }
  return closest
}

export function itemHint(r) {
  const d = r.player
  switch (d.held) {
    case 'rocket': {
      const n = r.rivals.filter((q) => canLock(r, d, q)).length
      return n ? '可锁定 ' + n + ' 辆' : '将转为护盾'
    }
    case 'pulse': {
      const n = r.rivals.filter((q) => inPulse(r, d, q)).length
      return n ? '范围内 ' + n + ' 辆' : '范围内无车'
    }
    case 'smoke': {
      if (catchUpSmoke(r, d)) return '追赶加速'
      const gap = followerGap(r, d)
      return gap <= 150 ? '后车 ' + Math.ceil(gap) + ' m' : '后方无近车'
    }
    case 'shield':
      if (d.shield > 0) return '可重置 8 秒'
      const danger = incoming(r)
      return danger ? (danger.target ? '火箭来袭' : '脉冲来袭') : '防御 8 秒'
    default:
      return '驶过图标拾取'
  }
}

export function useItem(r, d = r.player) {
  if (!r.items || r.finished || d.finished || !d.held) return false
  const type = d.held
  d.held = null
  d.uses++
  if (type === 'smoke') {
    // The smoke is anchored to the road behind its owner, never to the camera.
    const s = d.s - 5
    r.clouds.push({ s, x: d.x, owner: d, left: 3.6, hit: 0 })
    const escape = catchUpSmoke(r, d)
    if (escape) {
      if (d === r.player) r.kick = Math.max(r.kick, 0.9)
      else d.smokeKick = 0.9
    }
    alert(r, 'smoke', d, escape ? '烟幕掩护 · 追赶加速' : '已释放后方烟幕')
  } else if (type === 'shield') {
    protect(r, d, '离子护盾 · 已启用')
  } else if (type === 'rocket') {
    const targets = r.drivers.filter((q) => canLock(r, d, q))
    if (!targets.length) {
      protect(r, d, '无可用目标 · 转为护盾')
      return true
    }
    const target = targets[Math.floor(r.roll() * targets.length)]
    if (d !== r.player) r.rocketReady = r.time + [10, 6.3, 4.1][r.difficulty]
    const duration = clamp(0.79 + (target.s - d.s) / 145, 0.93, 2.5)
    r.missiles.push({ owner: d, target, s: d.s + 1.5, x: d.x, left: duration, duration })
    alert(r, 'rocket', d, '火箭锁定 · ' + target.name)
    // The radar owns the warning text and updates it after every overtake.
    if (target === r.player) r.emit('lock')
  } else if (type === 'pulse') {
    // Rivals telegraph their pulse. Only cars originally warned AND still
    // in range on the same road at discharge can be hit. Manual fire stays instant.
    if (d === r.player) discharge(r, d, r.rivals)
    else {
      const targets = r.drivers.filter((q) => inPulse(r, d, q))
      const duration = [1.05, 0.9, expertWindow][r.difficulty]
      r.pulses.push({ owner: d, targets, duration, left: duration })
      if (targets.includes(r.player)) r.emit('lock')
    }
  }
  return true
}

function discharge(r, d, targets) {
  flash(r, d, 'pulse', 0.48)
  let num = 0
  for (const q of targets) {
    if (!inPulse(r, d, q) || resisted(r, q, 'pulse')) continue
    interrupt(r, q)
    q.jam = 1.35
    q.speed *= 0.74
    q.invulnerable = 3.7
    d.strikes++
    num++
    alert(r, 'jam', q, '电磁干扰 · 氮气离线', 'warn')
  }
  alert(r, 'pulse', d, num ? '电磁脉冲 · 命中 ' + num + ' 辆' : '电磁脉冲 · 范围内无目标')
}

// Rivals also carry one item. Give each a reaction time and wait for a useful
// opening instead of firing immediately when the pack crosses a station.
function decideItem(r, d) {
  if (!d.held || r.time < d.nextDecision || d.finished || d.stun || d.spin) return
  d.nextDecision = r.time + 0.13
  const heldFor = r.time - d.pickedAt
  switch (d.held) {
    case 'rocket':
      if (!r.drivers.some((q) => canLock(r, d, q)) && (heldFor < 4 || d.shield > 0)) return
      break
    case 'shield':
      if (d.shield > 0 || d.invulnerable > 0) return
      if (heldFor < 1.4 && !r.missiles.some((m) => m.target === d)) return
      break
    case 'pulse':
      if (!r.drivers.some((q) => inPulse(r, d, q))) return
      break
    case 'smoke':
      if (followerGap(r, d) > 52 && !catchUpSmoke(r, d)) return
      break
  }
  useItem(r, d)
}

function explode(r, m) {
  const d = m.target
  if (d.finished) return
  if (resisted(r, d, 'rocket')) {
    alert(r, 'block', m.owner, '火箭被拦截')
    return
  }
  flash(r, d, 'blast', 0.87)
  interrupt(r, d, true)
  d.stun = 0.73
  d.invulnerable = 9.4
  d.recovery = d.stun + 1.93
  d.speed = 0
  d.shock = 1
  d.pitchRate = 1
  d.hitForward = -1
  d.hitSide = 0
  m.owner.strikes++
  alert(r, 'blast', d, '被火箭命中 · 引擎重启', 'warn')
  alert(r, 'strike', m.owner, '命中 ' + d.name + ' · 对手停驶')
  if (d !== r.player && m.owner !== r.player && Math.abs(d.s - r.player.s) < 65) r.emit('nearBlast')
}

export function initItems(r, seed) {
  r.drivers = [r.player, ...r.rivals]
  r.rocketReady = 0
  r.itemSeed = seed
  r.roll = randomSource(seed)
  r.pickups = r.items ? placeItems(r.course) : []
  r.clouds = []
  r.missiles = []
  r.pulses = []
  r.bursts = []
}
const timers = ['spin', 'stun', 'recovery', 'invulnerable', 'shield', 'blind', 'jam', 'smokeKick']
export function tickItems(r, dt) {
  for (const d of r.drivers) {
    if (d.finished) continue
    assignOffers(r, d)
    d.oldS = d.s
    for (const k of timers) if (d[k] > 0) d[k] = Math.max(d[k] - dt, 0)
  }
  for (let i = r.pulses.length - 1; i >= 0; i--) {
    const b = r.pulses[i],
      owner = b.owner
    b.left -= dt
    if (owner.finished || owner.stun || owner.spin || owner.jam) r.pulses.splice(i, 1)
    else if (b.left <= 1e-8) {
      r.pulses.splice(i, 1)
      discharge(r, owner, b.targets)
    }
  }
  for (const ai of r.rivals) decideItem(r, ai)
  for (const a of [r.clouds, r.bursts, r.missiles]) {
    for (let i = a.length - 1; i >= 0; i--) {
      const event = a[i]
      event.left -= dt
      if (event.left <= 0) {
        if (event.target) explode(r, event)
        a.splice(i, 1)
      }
    }
  }
}

export function checkItems(r) {
  const c = r.course
  for (const d of r.drivers) {
    if (d.finished) continue
    if (d.stun > 0) d.speed = 0
    if (d.stun || d.spin) continue
    const lap = lapOf(r, d),
      s = d.s - lap * c.length
    for (const i of r.pickups) {
      if (
        d.lift > (i.type === 'peel' ? 0.14 : 1.12) ||
        i.s <= d.oldS - lap * c.length ||
        i.s > s ||
        Math.abs(i.x - d.x) > (i.type === 'peel' ? 1.53 : 1.97) ||
        !available(i, d, lap)
      )
        continue
      collect(r, d, i)
      break
    }
    for (const cloud of r.clouds) {
      if (
        d === cloud.owner ||
        d.lift > 4.6 ||
        cloud.hit & (1 << (d.id + 1)) ||
        d.s - cloud.s > 6 ||
        d.s - cloud.s < -11 ||
        Math.abs(d.x - cloud.x) > 5.5 ||
        roadsApart(c, d, cloud)
      )
        continue
      cloud.hit |= 1 << (d.id + 1)
      if (resisted(r, d, 'smoke')) continue
      d.blind = 1.44
      cloud.owner.strikes++
      alert(r, 'blind', d, '驶入烟幕 · 视线受阻', 'warn')
    }
  }
}

// A blinded rival loses its normal ability to avoid peels and line up a
// pickup. The variation is stable across render rates, including on phones.
export function seekItem(r, ai, line) {
  if (ai.blind > 0) return line + Math.sin(ai.s / 12 + ai.id) * 2.2
  const s = mod(ai.s, r.course.length),
    lap = lapOf(r, ai)
  for (const it of r.pickups) {
    const d = it.s - s
    if (d <= 0 || d > 63 || !available(it, ai, lap) || (ai.route && it.x * ai.route <= 0)) continue
    if (it.type === 'peel' && !ai.shield && Math.abs(it.x - line) < 2 && (ai.id + Math.round(it.s)) % 4) {
      return it.x + (it.x >= 0 ? -3.5 : 3.5)
    }
    if (!ai.held && it.type !== 'peel' && Math.abs(it.x - line) < 4.3 && (ai.id + Math.round(it.s)) % 3 === 0)
      return it.x
  }
  return line
}

export function disabledMotion(d, dt, c) {
  if (!d.spin && !d.stun) return false
  if (d.stun > 0) {
    d.speed = d.lateral = d.yaw = 0
  } else {
    d.lateral = 4.9 * Math.sin(spinAngle(d))
    d.x += d.lateral * dt
    d.speed = Math.max(0, d.speed - 4.6 * dt)
    d.yaw = 0
  }
  d.s += (d.speed * dt) / (c.branch(d.s, d.x)?.stretch ?? 1)
  return true
}
