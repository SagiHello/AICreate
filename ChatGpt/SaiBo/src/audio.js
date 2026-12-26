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
  apply() {
    const profile = this.profile
    const active = !profile.mute && !document.hidden
    const driving = this.state === 'race'
    const music = this.state === 'race' || this.state === 'podium'
    if (this.ctx) this.set(this.out.gain, active ? profile.effects * 0.01 : 0, 0.022)
    this.score.volume = profile.music * 0.0084
    this.score.muted = !active
    if (music && this.awake && active && profile.music > 0) {
      if (this.score.paused) this.score.play().catch(() => {})
    } else this.score.pause()
    if (!driving && this.ctx)
      for (const sound of [this.engine, this.valves, this.motor, this.road, this.skid, this.turbo])
        this.set(sound.volume, 0, 0.044)
  }
  switch(state) {
    this.state = state
    this.apply()
  }
  tone(freq, to, len, level = 0.15, kind = 'sine', delay = 0) {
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
    src.connect(bus).connect(this.out)
    src.start(t)
    src.stop(t + len + 0.01)
  }
  hiss(low, high, duration, gain) {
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
    src.connect(f).connect(a).connect(this.out)
    src.start(t)
    src.stop(t + duration)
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
      case 'pad':
      case 'drift':
        this.hiss(420, 5900, 0.58, 0.38)
        this.tone(212, 1332, 0.44, 0.11)
        break
      case 'boost':
        this.hiss(90, 2450, 0.93, 0.69)
        this.tone(743, 172, 0.35, 0.09, 'triangle')
        break
      case 'hit':
        this.hiss(1720, 71, 0.38, 0.97)
        this.tone(121, 29, 0.32, 0.48, 'triangle')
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
    this.set(this.road.volume, Math.min(0.22, p.speed * 0.00241))
    this.set(this.road.filter, 185 + 2.32 * p.speed)
    this.set(this.skid.volume, p.slide * 0.196 + (p.braking && speed > 6 ? 0.139 : 0))
    this.set(this.skid.filter, 1720 + Math.sin(r.time * 24) * 227)
    this.set(this.turbo.volume, p.boosting ? 0.048 : 0)
  }
}
