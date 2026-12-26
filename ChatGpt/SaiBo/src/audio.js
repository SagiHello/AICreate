import { clamp } from './circuits.js'

// The score is the bundled recording. Web Audio supplies only the interactive
// mechanical and UI sound effects and follows the physics rather than frame rate.
export class Mixer {
  constructor(profile, score) {
    this.profile = profile
    this.score = score
    this.ctx = null
    this.state = 'home'
    this.awake = false
    this.cached = false
    this.buffering = false
    this.lastGear = 1
  }
  unlock() {
    this.awake = true
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!this.ctx && Ctx) {
      try {
        this.ctx = new Ctx()
        this.out = this.ctx.createGain()
        const lim = this.ctx.createDynamicsCompressor()
        lim.threshold.value = -9
        lim.ratio.value = 7
        this.out.connect(lim).connect(this.ctx.destination)
        this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate)
        const samples = this.noise.getChannelData(0)
        for (let j = 0; j < samples.length; j++) samples[j] = Math.random() * 2 - 1
        this.engine = this.osc('sawtooth', 54, 'lowpass', 346)
        this.valves = this.osc('triangle', 107, 'lowpass', 600)
        this.motor = this.osc('sine', 223, 'bandpass', 480)
        this.road = this.osc('noise', 0, 'lowpass', 285)
        this.skid = this.osc('noise', 0, 'bandpass', 1340)
        this.turbo = this.osc('noise', 0, 'highpass', 1510)
        this.grind = this.osc('noise', 0, 'bandpass', 2680)
        this.rattle = this.osc('noise', 0, 'bandpass', 396)
      } catch {
        this.ctx = null
      }
    }
    if (this.ctx?.state === 'suspended') this.ctx.resume().catch(() => {})
    this.apply()
  }
  osc(type, hz, ft, cutoff) {
    const ctx = this.ctx
    const src = type === 'noise' ? ctx.createBufferSource() : ctx.createOscillator()
    if (type === 'noise') {
      src.buffer = this.noise
      src.loop = true
    } else {
      src.type = type
      src.frequency.value = hz
    }
    const filter = ctx.createBiquadFilter()
    filter.type = ft
    filter.frequency.value = cutoff
    filter.Q.value = 0.7
    const g = ctx.createGain()
    g.gain.value = 0
    src.connect(filter).connect(g).connect(this.out)
    src.start()
    return { source: src, volume: g.gain, filter: filter.frequency }
  }
  set(param, value, duration = 0.072) {
    param.setTargetAtTime(value, this.ctx.currentTime, duration)
  }
  // A paused <audio> stream can cancel the in-flight range request. Keep
  // one score per page and let it finish loading even across a restart.
  prepare() {
    if (this.cached || this.buffering || !this.profile.music || this.profile.mute) return
    const audio = this.score
    if (!/^https?:$/.test(location.protocol) || !/^https?:/.test(audio.src)) {
      this.cached = true
      return
    }
    this.buffering = true
    fetch(audio.src)
      .then((res) => {
        if (!res.ok) throw new Error('Music unavailable')
        return res.blob()
      })
      .then((blob) => {
        audio.src = URL.createObjectURL(blob)
      })
      .catch(() => {
        // Leave the direct media URL intact for the browser's native fallback.
      })
      .finally(() => {
        this.buffering = false
        this.cached = true
        this.apply()
      })
  }
  apply() {
    const profile = this.profile
    const active = !profile.mute && !document.hidden
    const driving = this.state === 'race'
    const music = this.state === 'race' || this.state === 'podium'
    if (this.ctx) this.set(this.out.gain, active ? profile.effects * 0.01 : 0, 0.022)
    this.score.volume = profile.music * 0.0084
    this.score.muted = !active
    if (music && this.awake && active && profile.music > 0) {
      this.prepare()
      if (!this.buffering && this.score.paused) this.score.play().catch(() => {})
    } else if (!this.score.paused) this.score.pause()
    if (!driving && this.ctx)
      for (const sound of [
        this.engine,
        this.valves,
        this.motor,
        this.road,
        this.skid,
        this.turbo,
        this.grind,
        this.rattle,
      ])
        this.set(sound.volume, 0, 0.044)
  }
  switch(state) {
    this.state = state
    this.apply()
  }
  tone(freq, to, len, level = 0.15, kind = 'sine', delay = 0, dest = this.out) {
    const c = this.ctx
    if (!c || this.profile.mute) return
    const t = c.currentTime + delay,
      src = c.createOscillator(),
      bus = c.createGain()
    src.type = kind
    src.frequency.setValueAtTime(freq, t)
    src.frequency.exponentialRampToValueAtTime(to, t + len)
    bus.gain.setValueAtTime(0.0001, t)
    bus.gain.exponentialRampToValueAtTime(level, t + 0.006)
    bus.gain.exponentialRampToValueAtTime(0.0001, t + len)
    src.connect(bus).connect(dest)
    src.start(t)
    src.stop(t + len + 0.01)
  }
  hiss(low, high, duration, gain, dest = this.out) {
    const c = this.ctx
    if (!c || this.profile.mute) return
    const src = c.createBufferSource(),
      t = c.currentTime
    src.buffer = this.noise
    const f = c.createBiquadFilter(),
      a = c.createGain()
    f.type = 'bandpass'
    f.Q.value = 1.4
    f.frequency.setValueAtTime(low, t)
    f.frequency.exponentialRampToValueAtTime(high, t + duration)
    a.gain.setValueAtTime(0.0001, t)
    a.gain.exponentialRampToValueAtTime(gain, t + 0.017)
    a.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    src.connect(f).connect(a).connect(dest)
    src.start(t)
    src.stop(t + duration)
  }
  impact(e) {
    const ctx = this.ctx
    if (!ctx || this.profile.mute) return
    const level = e.value
    const dest = ctx.createStereoPanner?.() || this.out
    if (dest !== this.out) {
      dest.pan.value = clamp(e.side * 0.67, -0.85, 0.85)
      dest.connect(this.out)
    }
    const metal = e.kind === 'wall'
    // Body impact, rim chatter and diminishing ringing of the guardrail.
    this.tone(metal ? 148 : 99, 34, 0.116 + 0.29 * level, 0.46 * level, 'triangle', 0, dest)
    this.hiss(metal ? 2910 : 1650, 105, 0.16 + 0.233 * level, 0.83 * level, dest)
    this.hiss(6350, 1151, 0.085 + 0.088 * level, 0.327 * level, dest)
    if (level > 0.32) {
      this.tone(metal ? 819 : 313, metal ? 458 : 131, 0.18 + 0.13 * level, 0.083 * level, 'sine', 0.017, dest)
      this.tone(226, 63, 0.212, 0.204 * level, 'triangle', 0.049, dest)
    }
  }
  cue(name) {
    if (!this.ctx || this.profile.mute) return
    switch (name) {
      case 'count':
        this.tone(550, 550, 0.26, 0.21, 'triangle')
        break
      case 'go':
        this.tone(1190, 1210, 0.71, 0.22, 'triangle')
        this.hiss(220, 2300, 0.54, 0.33)
        break
      case 'takeoff':
        this.hiss(390, 3600, 0.54, 0.225)
        break
      case 'land':
        this.hiss(430, 80, 0.18, 0.33)
        this.tone(115, 42, 0.205, 0.24, 'sine')
        this.hiss(1510, 380, 0.09, 0.11)
        break
      case 'pad':
      case 'drift':
        this.hiss(420, 5900, 0.58, 0.38)
        this.tone(212, 1332, 0.44, 0.11)
        break
      case 'pickup':
        this.tone(550, 1830, 0.17, 0.12, 'triangle')
        this.tone(1140, 1780, 0.095, 0.058, 'sine', 0.075)
        break
      case 'shield':
      case 'block':
        this.tone(381, 1680, 0.24, 0.15, 'triangle')
        this.hiss(3600, 1410, 0.33, 0.16)
        break
      case 'pulse':
      case 'jam':
        this.tone(2360, 135, 0.42, 0.09, 'sawtooth')
        this.hiss(740, 80, 0.51, 0.37)
        break
      case 'smoke':
      case 'blind':
        this.hiss(5200, 186, 0.83, 0.53)
        break
      case 'peel':
        this.tone(913, 154, 0.78, 0.17, 'triangle')
        this.hiss(900, 2300, 0.78, 0.37)
        break
      case 'rocket':
        this.hiss(334, 4300, 0.5, 0.41)
        this.tone(159, 1950, 0.41, 0.11)
        break
      case 'lock':
        this.tone(940, 1120, 0.37, 0.08, 'square')
        break
      case 'strike':
      case 'blast':
      case 'nearBlast': {
        const amp = name === 'nearBlast' ? 0.29 : 1
        this.hiss(1650, 79, 0.77, 0.92 * amp)
        this.tone(245, 41, 0.6, 0.55 * amp)
        break
      }
      case 'boost':
        this.hiss(90, 2450, 0.93, 0.69)
        this.tone(743, 172, 0.35, 0.09, 'triangle')
        break
      case 'pass':
        this.hiss(676, 137, 0.34, 0.17)
        break
      case 'lap':
        this.tone(1190, 1320, 0.31, 0.21)
        break
      case 'finish':
        this.hiss(220, 5400, 1.28, 0.54)
        this.tone(180, 1180, 1.2, 0.2, 'triangle')
        break
      case 'select':
        this.tone(540, 980, 0.103, 0.12)
        break
      case 'back':
        this.tone(579, 220, 0.145, 0.14)
        break
      case 'shift':
        this.hiss(346, 1240, 0.201, 0.205)
        break
      default:
        this.tone(790, 433, 0.075, 0.095)
    }
  }
  update(r, input) {
    if (!this.ctx || this.state !== 'race') return
    const p = r.player,
      gear = r.gear,
      speed = p.speed * 3.6
    const accel = input.throttle && !p.braking
    const start = [0, 0, 48, 91, 139, 184, 228, 267][gear]
    const range = [0, 48, 43, 48, 45, 44, 39, 99][gear]
    const part = clamp((speed - start) / range, 0, 1)
    if (gear > this.lastGear) this.cue('shift')
    this.lastGear = gear
    const rev = (gear > 1 ? 73 + part * 42 : 28 + part * 79) + Math.sin(r.time * 27) * 0.81
    const load = accel ? 0.125 : 0.062
    this.set(this.engine.source.frequency, rev, 0.042)
    this.set(this.engine.filter, rev * (accel ? 4.81 : 2.39))
    this.set(this.engine.volume, load)
    this.set(this.valves.source.frequency, rev * 1.997, 0.035)
    this.set(this.valves.volume, 0.054 + (accel ? 0.018 : 0))
    this.set(this.motor.source.frequency, rev * 4.09)
    this.set(this.motor.volume, load * 0.21)
    this.set(this.road.volume, p.air ? 0.021 : Math.min(0.22, p.speed * 0.00241))
    this.set(this.road.filter, 185 + 2.32 * p.speed)
    this.set(this.skid.volume, p.air ? 0 : p.slide * 0.196 + (p.braking && speed > 6 ? 0.139 : 0))
    this.set(this.skid.filter, 1720 + Math.sin(r.time * 24) * 227)
    this.set(this.turbo.volume, p.boosting ? 0.048 : 0)
    const scrape = p.scrape * (0.74 + 0.26 * Math.sin(r.time * 119))
    this.set(this.grind.volume, scrape * 0.287, 0.019)
    this.set(this.grind.filter, 1100 + speed * 5.3 + Math.sin(r.time * 45) * 306, 0.013)
    this.set(this.rattle.volume, scrape * 0.286, 0.022)
    this.set(this.rattle.filter, 376 + speed * 0.7, 0.021)
  }
}
