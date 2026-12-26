import { $ } from './panels.js'
import { timeAtDistance } from './race.js'
import { drawMap } from './maps.js'
import { recordKey } from './profile.js'
import { clamp, mod, opponents, paints, pad2, timeText, randomSource, TAU } from './circuits.js'

export class Effects {
  constructor() {
    const rand = randomSource(0xf00d)
    this.specks = Array.from({ length: 172 }, () => [rand(), rand(), rand(), rand()])
    this.particles = []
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
  sparks(race, view, settings) {
    if (settings.reduced || settings.camera) return
    const sign = Math.sign(race.player.x) || 1
    const anchor = view.playerAnchor(sign * 1.06, 0.4, 1.39)
    for (let i = 0; i < 30; i++) {
      const duration = 0.12 + Math.random() * 0.33
      this.particles.push({
        anchor,
        time: duration,
        life: duration,
        dx: sign * (Math.random() * 540 - 160),
        dy: Math.random() * 485 - 120,
        kind: 'spark',
      })
    }
  }
  draw(race, view, settings, t, dt) {
    const { w, h, c } = this,
      p = race.player
    c.clearRect(0, 0, w, h)
    const v = clamp(p.speed / 91, 0, 1.1)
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
      if (!settings.camera && p.speed > 8 && (p.slide > 0.19 || wet)) {
        const damp = p.slide > 0.19
        for (const side of [-1, 1]) {
          const anchor = view.playerAnchor(side * 0.979, 0.091, 1.71)
          const life = damp ? 0.42 : 0.24
          if (damp || Math.random() < 0.43)
            this.particles.push({
              anchor,
              time: life,
              life,
              dx: side * (30 + Math.random() * 116) - p.lateral * 12,
              dy: Math.random() * 107 + 55,
              kind: 'haze',
              alpha: damp ? 0.38 : 0.17,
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
        if (part.kind === 'spark') {
          c.strokeStyle = part.time > 0.23 ? '#fff3a3' : '#ff873d'
          c.lineWidth = 2
          c.beginPath()
          c.moveTo(x, y)
          c.lineTo(x + part.dx * 0.052, y + part.dy * 0.052)
          c.stroke()
        } else {
          const radius = (12 + age * 180) * Math.min(1.61, h / 560)
          const g = c.createRadialGradient(x, y, 0, x, y, radius)
          g.addColorStop(0, '#d4efff')
          g.addColorStop(1, '#8bdcff00')
          c.globalAlpha *= part.alpha
          c.fillStyle = g
          c.fillRect(x - radius, y - radius, radius * 2, radius * 2)
        }
      }
      this.particles = this.particles.filter((o) => o.time > 0)
    }
    c.globalAlpha = 1
    // Small, uncluttered call signs only on racers near enough to overtake.
    if (race.ghost && view.ghost?.group.visible) {
      const v = view.project(view.ghost.group.position, 2.23)
      if (v.show && v.y > h * 0.21 && v.y < h * 0.61) {
        const size = clamp(h * 0.018, 11, 19)
        c.globalAlpha = 1
        c.fillStyle = '#04192ade'
        c.fillRect(v.x - size * 2.51, v.y - size * 0.71, size * 5.01, size * 1.58)
        c.fillStyle = '#8afffc'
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
    this.lastMap = -1
    this.labels = {}
  }
  start(r) {
    this.labels = {}
    this.lastMap = -1
    this.messageUntil = 0
    $('drive').classList.toggle('trial', !!r.mode)
    document.querySelector('.place-block').hidden = !!r.mode
    $('lap-title').textContent = r.mode ? '计时挑战' : '圈数'
    $('race-note').textContent = ''
    $('record').className = ''
    $('race-call').textContent = ''
    $('start-hint').textContent = ''
    this.apply()
  }
  apply() {
    $('drive').classList.toggle('touch-on', this.p.touch)
    $('drive').classList.toggle('auto', this.p.automatic)
  }
  message(r, text, tone = '', duration = 1.14) {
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
  update(r, count) {
    const p = r.player
    const speed = Math.round(p.speed * 3.6)
    this.text('place', pad2(r.place))
    this.text('timer', r.time > 0 ? timeText(r.time) : '00:00.000')
    const lap = r.mode ? Math.round(r.progress * 100) + '%' : pad2(r.lap)
    if (this.labels.lap !== lap) {
      $('lap').innerHTML = '<b>' + lap + '</b>' + (r.mode ? '' : '<em> / ' + pad2(r.laps) + '</em>')
      this.labels.lap = lap
    }
    const record = this.p.records[recordKey(this.p)]?.time
    const at = r.ghost && p.s > 3 ? timeAtDistance(r.ghost.trace, p.s) : null
    const diff = at == null ? 0 : r.time - at
    this.text(
      'record',
      at == null
        ? record
          ? '最佳  ' + timeText(record)
          : r.course.name
        : (diff > 0 ? '落后  +' : '领先  −') + Math.abs(diff).toFixed(2) + ' s'
    )
    $('record').className = at == null ? '' : diff > 0 ? 'behind' : 'live'
    this.text('speed', String(speed).padStart(3, '0'))
    this.text('gear', r.gear)
    $('rpm').style.width = clamp(3 + (speed / r.spec.max) * 91, 3, 100) + '%'
    $('charge').style.width = Math.max(0, r.nitro) + '%'
    $('drive').classList.toggle('boosting', p.boosting || r.kick > 0)
    if (r.time - this.lastMap > 0.045 || this.lastMap < 0) {
      drawMap($('map'), r.course, r, true)
      const turn = r.nextTurn()
      this.nav.hidden = !turn || count > 0
      if (turn) {
        this.nav.classList.toggle('leftward', turn.side < 0)
        this.nav.classList.toggle('hard', turn.hard)
        this.navi.textContent =
          turn.distance <= 20 ? (turn.hard ? '急弯' : '入弯') : Math.round(turn.distance / 10) * 10 + ' m'
      }
      this.lastMap = r.time
    }
    this.call(count > 0 ? String(Math.ceil(count)) : r.time < 0.72 ? 'GO!' : '')
    if (r.time >= this.messageUntil) {
      const drift = r.driftTime > 0.23
      this.text(
        'race-note',
        drift
          ? '漂移  ' + r.driftTime.toFixed(1) + ' s'
          : p.boosting
            ? '氮气加速'
            : r.draft > 0.46
              ? '尾流蓄能'
              : ''
      )
      $('race-note').dataset.tone = drift ? '' : 'energy'
      if (!drift && !p.boosting && r.draft <= 0.46 && $('race-note').textContent)
        $('race-note').textContent = ''
    } else this.labels['race-note'] = null
    const hint = this.p.automatic
      ? '自动油门开启　·　左右转向'
      : this.p.touch
        ? '按住油门起步'
        : '按住 <kbd>W</kbd> 或 <kbd>↑</kbd> 加速'
    const tip = count > 0 || (!speed && !this.p.automatic && r.time > 1) ? hint : ''
    if (tip !== this.labels.tip) {
      $('start-hint').innerHTML = tip
      this.labels.tip = tip
    }
  }
}
