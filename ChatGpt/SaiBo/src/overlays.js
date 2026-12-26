import { $, itemIcon } from './panels.js'
import { driftColors, driftMarks, driftLevel } from './drift.js'
import { chassis } from './chassis.js'
import {
  catalogue,
  itemHint,
  incoming,
  rearApproach,
  canDeployShield,
  warningWindow,
  urgentWindow,
} from './items.js'
import { nextRamp } from './jumps.js'
import { ghostDelta } from './race.js'
import { drawMap } from './maps.js'
import { recordKey } from './profile.js'
import { clamp, mod, opponents, paints, pad2, timeText, randomSource, TAU } from './circuits.js'

export class Effects {
  constructor() {
    const rand = randomSource(0xf00d)
    this.specks = Array.from({ length: 172 }, () => [rand(), rand(), rand(), rand()])
    this.particles = []
    this.smoke = document.createElement('canvas')
    this.smoke.width = this.smoke.height = 192
    const fog = this.smoke.getContext('2d')
    const gradient = fog.createRadialGradient(96, 96, 0, 96, 96, 96)
    gradient.addColorStop(0, '#b295cced')
    gradient.addColorStop(0.48, '#806298bd')
    gradient.addColorStop(1, '#51406b00')
    fog.fillStyle = gradient
    fog.fillRect(0, 0, 192, 192)
    this.c = $('motion').getContext('2d')
    this.rain = $('weather').getContext('2d')
  }
  resize(w, h) {
    this.w = w
    this.h = h
    for (const ctx of [this.c, this.rain]) {
      ctx.canvas.width = w
      ctx.canvas.height = h
    }
  }
  menu(t) {
    const { rain: c, w, h } = this
    c.clearRect(0, 0, w, h)
    if (t === null) return
    c.lineWidth = 1.1
    for (let i = 0; i < this.specks.length; i++) {
      const [a, b, v, f] = this.specks[i]
      const y = ((b + t * (0.72 + v * 0.8)) % 1) * (h + 120) - 57
      const x = mod(a * w - y * 0.38, w)
      const len = 12 + f * 31
      c.strokeStyle = 'rgba(172,221,255,' + (0.045 + 0.16 * v) + ')'
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x - len * 0.36, y + len)
      c.stroke()
    }
  }
  // These markers follow the road plane one car length ahead of the nose.
  // Their separation comes from the chassis, field of view and current lens.
  widthGuides(race, view, color, accent, touch) {
    const { c, w, h } = this
    const p = race.player
    const half = chassis[p.car].width
    const length = touch ? (h > w ? 4.85 : 5.35) : 4.32
    const lift = clamp(h / 630, 0.72, 1.65)
    c.save()
    for (const sign of [-1, 1]) {
      const at = view.roadAnchor(
        race.course,
        p.s + length,
        p.x + sign * half,
        p.route || Math.sign(p.x),
        Math.max(0, p.lift + length * p.rampAngle)
      )
      const x = clamp(at.x, 0.12 * w, 0.88 * w)
      const y = clamp(at.y, h * 0.605, h * 0.81)
      c.save()
      c.translate(x, y)
      c.scale(sign * lift, lift)
      c.beginPath()
      c.moveTo(-39, 3)
      c.lineTo(-15, 0)
      c.lineTo(0, 0)
      c.lineTo(15, 22)
      c.lineTo(7, 18)
      c.lineTo(-4, 7)
      c.closePath()
      c.fillStyle = color
      c.strokeStyle = '#03071bd9'
      c.lineWidth = 3
      c.stroke()
      c.fill()
      c.beginPath()
      c.moveTo(-20, 1.3)
      c.lineTo(-1, 1.3)
      c.lineTo(8, 14)
      c.lineWidth = 1.9
      c.strokeStyle = accent
      c.stroke()
      c.restore()
    }
    c.restore()
  }
  draw(race, view, settings, t, dt) {
    const { w, h, c } = this,
      p = race.player
    c.clearRect(0, 0, w, h)
    const v = clamp(p.speed / 91, 0, 1.1)
    if (settings.camera || settings.reduced) this.particles.length = 0
    if (settings.camera) this.widthGuides(race, view, paints[p.paint][1], paints[p.paint][2], settings.touch)
    if (!settings.reduced) {
      const power = Math.max(clamp((v - 0.51) * 0.57, 0, 0.36), view.boost)
      const wet = race.course.id === 0 && !race.course.tunnel(p.s)
      const count = wet ? this.specks.length : Math.ceil(power * 91)
      const cy = h * 0.427
      for (let i = 0; i < count; i++) {
        const [a, b, z, f] = this.specks[i]
        const l = w * 0.52,
          angle = TAU * a
        const r = mod(b + t * (0.39 + f * 1.43 + power * 0.38), 1)
        const x = Math.cos(angle) * (0.04 + r * r) * l,
          y = Math.sin(angle) * h * 0.68 * (0.04 + r * r)
        if (Math.abs(x) > l || Math.abs(y) > 0.66 * h) continue
        const bottom = cy + y
        const alpha = (wet ? 0.13 : 0) + power * 0.5 * z
        const dx = x * (0.04 + power * 0.22) * v
        const dy = y * (0.04 + power * 0.2) * v
        c.globalAlpha = alpha * r
        c.lineWidth = 0.4 + z * 1.21
        c.strokeStyle = i % 5 === 0 ? '#40eaff' : i % 3 === 0 ? '#ffa5f3' : '#deedff'
        c.beginPath()
        c.moveTo(w / 2 + x, bottom)
        c.lineTo(w / 2 + x + dx, bottom + dy + (wet ? f * 13 : 0))
        c.stroke()
      }
      c.globalAlpha = 1
      if (race.course.id >= 3 && !race.course.tunnel(p.s)) {
        const petals = race.course.id === 4,
          ice = race.course.sky === 'skyport'
        for (let i = 0; i < 49; i++) {
          const [a, b, q, v] = this.specks[i]
          const u = mod(b + t * (0.16 + v * 0.3 + p.speed * 0.0026), 1)
          const x = w * (0.5 + (a - 0.5) * (0.54 + u * 1.17)) + 18 * Math.sin(q * TAU + u * 8)
          const y = h * (petals ? u : 1 - u)
          c.globalAlpha = Math.min(1, u * 8, (1 - u) * 8) * q * 0.92
          c.fillStyle = petals
            ? i % 2
              ? '#ff87b6'
              : '#ffd3f0'
            : ice
              ? '#c3faff'
              : i % 3
                ? '#ffae28'
                : '#ffed91'
          c.beginPath()
          c.ellipse(x, y, 1 + u * (petals ? 3.8 : 1.7), 0.64 + q * 1.19, 7 * q + u * 10, 0, TAU)
          c.fill()
        }
        c.globalAlpha = 1
      }
      const landing = p.compression > 0.155 && p.landingForce > 0.36
      if (
        dt > 0 &&
        !p.air &&
        !settings.camera &&
        p.speed > 8 &&
        (p.slide > 0.19 || wet || p.spin || landing)
      ) {
        const damp = p.slide > 0.19 || p.spin || landing
        const level = p.spin || p.jam ? 0 : driftLevel(race.driftTime)
        for (const side of [-1, 1]) {
          const anchor = view.playerAnchor(
            side * chassis[p.car].width * 0.91,
            0.091,
            chassis[p.car].axles[1] + 0.3
          )
          const life = landing ? 0.21 : damp ? 0.42 : 0.24
          if ((damp || Math.random() < 0.43) && this.particles.length < 92)
            this.particles.push({
              anchor,
              time: life,
              life,
              dx: side * (landing ? 164 + Math.random() * 87 : 30 + Math.random() * 116) - p.lateral * 12,
              dy: Math.random() * 113 + (level ? 122 : 55),
              level,
              alpha: Math.min(1.25, dt * 60) * (level ? 0.34 : damp ? 0.33 : 0.17),
            })
        }
      }
      for (const part of this.particles) {
        part.time -= dt
        if (part.time <= 0) continue
        const age = part.life - part.time
        const x = part.anchor.x + part.dx * age,
          y = part.anchor.y + part.dy * age
        c.globalAlpha = part.time / part.life
        const radius = (12 + age * 180) * Math.min(1.61, h / 560)
        const g = c.createRadialGradient(x, y, 0, x, y, radius)
        const color = driftColors[part.level]
        g.addColorStop(0, color)
        g.addColorStop(1, color + '00')
        c.globalAlpha *= part.alpha
        c.fillStyle = g
        c.fillRect(x - radius, y - radius, radius * 2, radius * 2)
        if (part.level && age < 0.23) {
          c.globalAlpha = 1 - age / 0.23
          c.strokeStyle = color
          c.lineWidth = 1 + part.level * 0.48
          c.beginPath()
          c.moveTo(x, y)
          c.lineTo(x + part.dx * 0.064, y + part.dy * (0.057 + 0.016 * part.level))
          c.stroke()
        }
      }
      this.particles = this.particles.filter((o) => o.time > 0)
    }
    c.globalAlpha = 1
    // The smoke sits behind the instruments, so steering hints and buttons
    // remain readable even while the road and rival labels disappear.
    if (p.blind > 0) {
      const fade = clamp(Math.min((1.45 - p.blind) * 7, p.blind * 1.9), 0, 1)
      const time = settings.reduced ? 0 : 1.45 - p.blind
      for (let i = 0; i < 11; i++) {
        const [a, b, q, v] = this.specks[i]
        const x = w * (0.5 + (a - 0.5) * 1.18 + Math.sin(time * 2 + v * 6) * 0.107)
        const y = h * (0.43 + (b - 0.5) * 0.49 - time * 0.076)
        const radius = Math.min(w, h) * (0.45 + 0.36 * q + 0.1 * time)
        c.globalAlpha = fade * 0.47
        c.drawImage(this.smoke, x - radius, y - radius, 2 * radius, 2 * radius)
      }
      c.globalAlpha = fade * 0.41
      c.drawImage(this.smoke, -w * 0.19, -h * 0.14, w * 1.38, h * 1.16)
      c.globalAlpha = 1
      if (fade > 0.25) return
    }
    if (p.jam) {
      c.fillStyle = '#66ff98'
      c.globalAlpha = 0.13 * Math.min(1, p.jam * 3)
      for (let i = 0; i < 6; i++) c.fillRect(0, mod(i * 71 + (settings.reduced ? 0 : t * 120), h), w, i + 1)
      c.globalAlpha = 1
    }
    // Small, uncluttered call signs only on racers near enough to overtake.
    if (race.ghost && view.ghost?.group.visible) {
      const v = view.project(view.ghost.group.position, 2.23)
      if (v.show && v.y > h * 0.21 && v.y < h * 0.61) {
        const size = clamp(h * 0.018, 11, 19)
        c.globalAlpha = 1
        c.fillStyle = '#211038ed'
        c.fillRect(v.x - size * 2.51, v.y - size * 0.71, size * 5.01, size * 1.58)
        c.fillStyle = '#e5c4ff'
        c.font = 'italic 700 ' + size + 'px Raj,Arial'
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.fillText('GHOST', v.x, v.y + 1)
      }
    }
    if (race.time < 0.35) return
    const candidates = []
    const size = clamp(h * 0.016, 10, 18)
    for (const other of view.positions) {
      const d = other.gap
      if (d < 1.5 || d > 74) continue
      const { x, y, show } = view.project(other.world, 2.08 + Math.max(0, d - 10) * 0.019)
      if (
        !show ||
        y < 0.21 * h ||
        y > h * 0.62 ||
        candidates.some((p) => Math.abs(p.x - x) < size * 6 && Math.abs(p.y - y) < size * 2.1)
      )
        continue
      candidates.push({ x, y })
      if (candidates.length > 3) break
      c.globalAlpha = clamp((74 - d) / 23, 0, 0.91)
      c.fillStyle = '#050b20df'
      c.fillRect(x - size * 2.19, y - size * 0.88, size * 4.38, size * 1.58)
      c.fillStyle = paints[race.rivals[other.id].paint][1]
      c.fillRect(x - size * 2.2, y - size * 0.88, size * 0.25, size * 1.58)
      c.font = '700 ' + size + 'px Raj,Arial'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillStyle = 'white'
      c.fillText(opponents[other.id], x, y)
      c.beginPath()
      c.moveTo(x - 4, y + size * 0.9)
      c.lineTo(x, y + size * 1.25)
      c.lineTo(x + 4, y + size * 0.9)
      c.fill()
    }
    c.globalAlpha = 1
  }
}
export class Instruments {
  constructor(profile) {
    this.p = profile
    this.nav = $('navigator')
    this.navi = this.nav.querySelector('span')
    this.segments = document.querySelectorAll('.drift-segments i')
    this.segments.forEach((seg, index) => seg.style.setProperty('--band', driftColors[index + 1]))
    this.lastMap = -1
    this.labels = {}
  }
  start(r) {
    this.labels = {}
    this.lastMap = -1
    this.messageUntil = 0
    this.released = this.lastChoice = null
    for (const id of ['drift-meter', 'shield-rim', 'warning-rim', 'route-confirm', 'counter'])
      $(id).hidden = true
    this.priorityUntil = 0
    $('junction').hidden = true
    $('effect-state').hidden = true
    $('radar').hidden = true
    $('use-item').classList.remove('defend')
    const slot = $('use-item')
    slot.hidden = !r.items
    slot.disabled = true
    slot.dataset.item = ''
    $('drive').classList.toggle('item-race', r.items)
    $('drive').classList.toggle('trial', !!r.mode)
    document.querySelector('.place-block').hidden = !!r.mode
    $('lap-title').textContent = r.mode ? '计时挑战' : '圈数'
    $('race-note').textContent = ''
    $('record').className = ''
    $('race-call').textContent = ''
    $('start-hint').textContent = ''
    if (r.mode && this.p.showGhost && !r.ghost) {
      const pb = this.p.records[recordKey(this.p)]
      this.message(r, pb ? '刷新纪录后保存影子车' : '首圈完赛后生成影子车', 'ghost', 2.1)
    }
    this.apply()
  }
  apply() {
    $('drive').classList.toggle('touch-on', this.p.touch)
    $('drive').classList.toggle('auto', this.p.automatic)
    $('drive').classList.toggle('cockpit', this.p.camera === 1)
  }
  message(r, text, tone = '', duration = 1.14, item = false) {
    if (!item && r.time < this.priorityUntil) return
    if (item) this.priorityUntil = r.time + duration - 0.16
    $('race-note').textContent = text
    $('race-note').dataset.tone = tone
    this.messageUntil = r.time + duration
  }
  call(text) {
    if (this.labels.call === text) return
    this.labels.call = text
    const el = $('race-call')
    el.textContent = text
    el.classList.toggle('go', text === 'GO!')
    el.classList.remove('pop')
    if (text) {
      void el.offsetWidth
      el.classList.add('pop')
    }
  }
  text(id, value) {
    if (this.labels[id] !== value) {
      $(id).textContent = value
      this.labels[id] = value
    }
  }
  item(r, pad = false) {
    if (!r.items) return
    const slot = $('use-item')
    if (r.finished) {
      slot.hidden = true
      slot.disabled = true
      return
    }
    const held = r.player.held
    const key = pad ? 'B' : 'E'
    const converts = held === 'rocket' && canDeployShield(r)
    const status = (converts ? 'convert' : held || 'empty') + (this.p.touch ? 'touch' : key)
    if (status !== this.labels.slot) {
      this.labels.slot = status
      const entry = catalogue[held]
      slot.disabled = !entry
      slot.dataset.item = held || ''
      slot.style.setProperty('--item', entry?.color ?? '#adc2d9')
      slot.setAttribute(
        'aria-label',
        converts ? '释放火箭并转为护盾' : entry ? '释放道具 · ' + entry.name : '道具槽为空，驶过道具拾取'
      )
      $('item-symbol').innerHTML = entry
        ? itemIcon(held)
        : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 9 5v10l-9 5-9-5V7Z M8 12h8m-4-4v8"/></svg>'
      const title = entry ? (this.p.touch ? '释放' + entry.short : entry.name) : '道具槽'
      this.text('item-name', converts ? '火箭转盾' : title)
      this.text('item-key', key)
      this.slotAt = -1
    }
    if (this.slotAt < 0 || r.time - this.slotAt >= 0.08) {
      this.slotAt = r.time
      this.text('item-tip', !held && this.p.touch ? '等待拾取' : converts ? '无锁定目标' : itemHint(r))
    }
  }
  release(r, event) {
    this.released = { level: event.level, duration: event.value, until: r.time + event.value }
  }
  drift(r) {
    const el = $('drift-meter')
    const time = r.driftTime
    const active = time > 0 && !r.player.jam
    if (active || !r.kick || r.time >= this.released?.until) this.released = null
    el.hidden = r.finished || (!active && !this.released)
    if (el.hidden) return
    const level = active ? driftLevel(time) : this.released.level
    if (el.dataset.level !== String(level)) {
      el.dataset.level = level
      el.style.setProperty('--stage', driftColors[level])
    }
    const label = level ? ['', '一段', '二段', '三段'][level] : '蓄力'
    this.text('drift-label', active ? '漂移 · ' + label : label + '加速')
    this.text(
      'drift-seconds',
      (active ? Math.floor((time + 1e-9) * 100) / 100 : this.released.duration).toFixed(2) + ' s'
    )
    const remaining = active ? 1 : clamp((this.released.until - r.time) / this.released.duration, 0, 1)
    for (let i = 0; i < driftMarks.length; i++) {
      const begin = driftMarks[i - 1] || 0
      const progress = active ? (time - begin) / (driftMarks[i] - begin) : remaining * level - i
      this.segments[i].style.setProperty('--fill', clamp(progress, 0, 1))
    }
  }
  route(r, count) {
    const el = $('route-confirm')
    const choice = r.routeChoice
    const entered = !count && !r.finished && r.player.route && choice && r.time < choice.until
    el.hidden = !entered
    if (!entered) return false
    if (choice !== this.lastChoice) {
      this.lastChoice = choice
      el.className = choice.high ? 'high' : 'low'
      el.firstElementChild.textContent = choice.side > 0 ? '↗' : '↖'
      el.lastElementChild.textContent = choice.high ? '已进入 · 加速高架' : '已进入 · 内侧捷径'
    }
    // Do this on the physics transition, without waiting for the next map redraw.
    $('junction').hidden = this.nav.hidden = true
    return true
  }
  radar(r, pad) {
    const el = $('radar')
    const threat = incoming(r)
    const rear = !threat && rearApproach(r)
    const protectedNow = threat && r.player.shield > threat.left
    const defend = !!threat && !protectedNow && canDeployShield(r)
    const glow = $('shield-rim')
    const shield = r.player.shield
    glow.hidden = !this.p.camera || !shield || r.finished
    if (!glow.hidden)
      glow.style.opacity =
        shield > 1.5 || this.p.reduced ? '0.8' : (0.65 + 0.32 * Math.cos(shield * Math.PI * 3)).toFixed(2)
    const edge = $('warning-rim')
    edge.hidden = !threat || protectedNow || threat.left > warningWindow(r.difficulty)
    if (!edge.hidden) {
      edge.classList.toggle('missile', !!threat.target)
      edge.style.opacity = this.p.reduced
        ? '0.52'
        : threat.left > urgentWindow
          ? '0.46'
          : (0.64 + 0.27 * Math.cos(threat.left * 19)).toFixed(2)
    }
    el.hidden = !(threat || rear)
    const slot = $('use-item')
    slot.classList.toggle('defend', defend)
    const verb = pad ? '按 B 开盾' : this.p.touch ? '点按开盾' : '按 E 开盾'
    const prompt = defend ? verb : protectedNow ? '护盾已开' : ''
    $('counter').hidden = !prompt
    this.text('counter', prompt)
    if (el.hidden) return
    const kind = threat ? (threat.target ? 'rocket' : 'pulse') : 'rear'
    if (kind !== this.labels.warning) {
      this.labels.warning = kind
      el.dataset.kind = kind
      $('radar-symbol').innerHTML = threat
        ? itemIcon(kind)
        : '<svg viewBox="0 0 24 24"><path d="m4 6 8 7 8-7M4 12l8 7 8-7"/></svg>'
    }
    if (threat) {
      this.text(
        'radar-text',
        kind === 'rocket' ? '火箭锁定' : threat.left <= urgentWindow ? '脉冲来袭' : '脉冲蓄能'
      )
      this.text('radar-range', (Math.ceil(threat.left * 10) / 10).toFixed(1) + ' s')
      el.style.setProperty('--eta', clamp(threat.left / threat.duration, 0, 1))
    } else {
      el.dataset.side = String(rear.side)
      this.text('radar-text', ['左后方', '正后方', '右后方'][rear.side + 1])
      this.text('radar-range', Math.ceil(rear.gap) + ' m')
    }
  }
  update(r, count, pad = false) {
    const p = r.player
    this.item(r, pad)
    const speed = Math.round(p.speed * 3.6)
    this.text('place', pad2(r.place))
    this.text('timer', r.time > 0 ? timeText(r.time) : '00:00.000')
    const lap = r.mode ? Math.round(r.progress * 100) + '%' : pad2(r.lap)
    if (this.labels.lap !== lap) {
      $('lap').innerHTML = '<b>' + lap + '</b>' + (r.mode ? '' : '<em> / ' + pad2(r.laps) + '</em>')
      this.labels.lap = lap
    }
    const record = this.p.records[recordKey(this.p)]?.time
    const diff = ghostDelta(r)
    const level = diff == null ? '' : Math.abs(diff) < 0.0005 ? 'even' : diff > 0 ? 'behind' : 'live'
    this.text(
      'record',
      diff == null
        ? record
          ? '最佳  ' + timeText(record)
          : r.course.name
        : level === 'even'
          ? '并行  ±0.000 s'
          : (diff > 0 ? '落后  +' : '领先  −') + Math.abs(diff).toFixed(3) + ' s'
    )
    if (this.labels.delta !== level) {
      $('record').className = level
      this.labels.delta = level
    }
    this.text('speed', String(speed).padStart(3, '0'))
    const gear = r.gear
    if (this.labels.gear !== gear || this.labels.kmh !== speed) {
      this.labels.kmh = speed
      this.text('gear', gear)
      $('gear').parentElement.setAttribute('aria-label', gear + ' 挡，时速 ' + speed + ' 公里')
    }
    $('rpm').style.width = clamp(3 + (speed / r.spec.max) * 91, 3, 100) + '%'
    $('charge').style.width = Math.max(0, r.nitro) + '%'
    $('drive').classList.toggle('boosting', p.boosting || r.kick > 0)
    this.radar(r, pad)
    this.drift(r)
    const confirming = this.route(r, count)
    if (r.time - this.lastMap > 0.045 || this.lastMap < 0) {
      drawMap($('map'), r.course, r, true)
      const turn = r.nextTurn()
      const fork = r.nextFork(),
        split = $('junction')
      split.hidden = !fork || count > 0 || confirming
      if (!split.hidden) {
        const [a, meters, b] = split.children
        a.textContent = fork.high < 0 ? '↖ 加速' : '↖ 捷径'
        b.textContent = fork.high > 0 ? '加速 ↗' : '捷径 ↗'
        a.className = fork.high < 0 ? 'high' : 'low'
        b.className = fork.high > 0 ? 'high' : 'low'
        meters.textContent = fork.distance < 8 ? '选路' : Math.ceil(fork.distance) + ' m'
      }
      this.nav.hidden = !turn || count > 0 || !!fork || confirming
      const state = $('effect-state')
      const effect = p.stun
        ? ['引擎重启', p.stun, 0.73, '#ff8056']
        : p.spin
          ? ['打滑', p.spin, 0.94, '#ffdf34']
          : p.blind
            ? ['烟幕', p.blind, 1.44, '#db9cff']
            : p.jam
              ? ['干扰', p.jam, 1.35, '#89ff82']
              : p.shield
                ? ['护盾', p.shield, 8, '#38ffff']
                : null
      state.hidden = !effect
      $('drive').classList.toggle('affected', !!effect)
      if (effect) {
        const [name, left, total, color] = effect
        state.style.color = color
        state.firstElementChild.style.transform = 'scaleX(' + clamp(left / total, 0, 1) + ')'
        state.lastElementChild.textContent = name + ' ' + left.toFixed(1) + 's'
      }
      if (turn) {
        this.nav.classList.toggle('leftward', turn.side < 0)
        this.nav.classList.toggle('hard', turn.hard)
        this.navi.textContent =
          turn.distance <= 20
            ? turn.hard
              ? r.course.forks.length
                ? '90°'
                : '急弯'
              : '入弯'
            : Math.round(turn.distance / 10) * 10 + ' m'
      }
      this.lastMap = r.time
    }
    this.call(count > 0 ? String(Math.ceil(count)) : r.time < 0.72 ? 'GO!' : '')
    const ramp = nextRamp(r)
    const cue =
      p.air && p.speed > 22
        ? '腾空  ' + Math.round(p.s - p.air.s) + ' m'
        : ramp && p.speed > 7
          ? ramp.left > 0
            ? (ramp.aligned ? '跳板' : ramp.ramp.x > p.x ? '跳板 ↗' : '↖ 跳板') +
              '  ' +
              Math.ceil(ramp.left) +
              ' m'
            : ramp.aligned
              ? '准备起飞'
              : ''
          : ''
    if (cue && r.time >= this.priorityUntil) {
      this.text('race-note', cue)
      $('race-note').dataset.tone = 'jump'
    } else if (r.time >= this.messageUntil || $('race-note').dataset.tone === 'jump') {
      const msg =
        r.driftTime || this.released ? '' : p.boosting ? '氮气加速' : r.draft > 0.46 ? '尾流蓄能' : ''
      this.text('race-note', msg)
      $('race-note').dataset.tone = 'energy'
    } else this.labels['race-note'] = null
    const hint = this.p.automatic
      ? '自动油门开启　·　左右转向'
      : this.p.touch
        ? '按住油门起步'
        : '按住 <kbd>W</kbd> 或 <kbd>↑</kbd> 加速'
    const tip = count > 0 || (!speed && !this.p.automatic && r.time > 1 && !p.stun && !p.recovery) ? hint : ''
    if (tip !== this.labels.tip) {
      $('start-hint').innerHTML = tip
      this.labels.tip = tip
    }
  }
}
