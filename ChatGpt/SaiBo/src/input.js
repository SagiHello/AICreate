import { clamp } from './circuits.js'

export const RESTART_MS = 900
const keys = {
  KeyW: 'gas',
  ArrowUp: 'gas',
  KeyS: 'brake',
  ArrowDown: 'brake',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  Space: 'drift',
  ShiftLeft: 'boost',
  ShiftRight: 'boost',
  KeyX: 'boost',
}
export class Controls {
  constructor(profile, actions) {
    this.profile = profile
    this.actions = actions
    this.keys = new Set()
    this.pointers = new Map()
    this.down = []
    this.padActive = false
    this.restartAt = null
    window.addEventListener('keydown', (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return
      const code = e.code
      this.padActive = false
      const racing = actions.racing()
      if (racing && code === 'KeyR') {
        e.preventDefault()
        if (!e.repeat && this.restartAt === null) this.restartAt = performance.now()
        return
      }
      if ((racing && keys[code]) || (keys[code] === 'gas' && actions.launching())) {
        e.preventDefault()
        this.keys.add(code)
        return
      }
      if (e.repeat) return
      if (actions.key(code, e.target)) e.preventDefault()
    })
    window.addEventListener('keyup', (e) => {
      if (e.code === 'KeyR') this.cancelRestart()
      this.keys.delete(e.code)
    })
    // Touch-down, including a second/third finger, is the activation edge.
    // A synthetic click with detail 0 is the keyboard/assistive-tech fallback.
    const item = document.getElementById('use-item')
    item.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !actions.racing() || item.disabled) return
      e.preventDefault()
      this.padActive = false
      actions.do('useItem')
    })
    item.addEventListener('click', (e) => {
      if (e.detail === 0 && actions.racing() && !item.disabled) actions.do('useItem')
    })
    const touch = document.querySelector('#touch')
    touch.addEventListener('pointerdown', (e) => {
      const btn = e.target.closest('[data-hold]')
      if (!btn || !actions.racing()) return
      e.preventDefault()
      this.padActive = false
      btn.setPointerCapture(e.pointerId)
      this.pointers.set(e.pointerId, btn.dataset.hold)
      this.highlight()
    })
    // Pointer capture keeps the pedal under one thumb held while the other
    // glides across steering or switches pedals, including in mobile Safari.
    touch.addEventListener('pointermove', (e) => {
      const old = this.pointers.get(e.pointerId)
      if (!old || !actions.racing()) return
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-hold]')
      const next = el?.dataset.hold
      if (!next || old === next) return
      const isSteering = (x) => x === 'left' || x === 'right'
      if (isSteering(old) !== isSteering(next)) return
      this.pointers.set(e.pointerId, next)
      this.highlight()
    })
    const release = (e) => {
      if (this.pointers.delete(e.pointerId)) this.highlight()
    }
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
      touch.addEventListener(name, release)
    touch.addEventListener('contextmenu', (e) => e.preventDefault())
    window.addEventListener('gamepaddisconnected', () => {
      if (this.padActive && actions.racing()) actions.do('pause')
      this.padActive = false
      this.actuator = null
      this.down = []
    })
    const area = document.querySelector('#rotate-area')
    const fingers = new Map()
    const distance = () => {
      const [a, b] = fingers.values()
      return Math.max(6, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY))
    }
    area.addEventListener('pointerdown', (e) => {
      area.setPointerCapture(e.pointerId)
      fingers.set(e.pointerId, e)
    })
    area.addEventListener('pointermove', (e) => {
      const last = fingers.get(e.pointerId)
      if (!last) return
      const start = fingers.size >= 2 ? distance() : 0
      fingers.set(e.pointerId, e)
      if (start) actions.zoom(distance() / start)
      else actions.rotate((last.clientX - e.clientX) * 0.009, (e.clientY - last.clientY) * 0.004)
    })
    for (const name of ['pointerup', 'lostpointercapture', 'pointercancel'])
      area.addEventListener(name, (e) => fingers.delete(e.pointerId))
    area.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault()
        actions.zoom(Math.exp(-e.deltaY * 0.0013))
      },
      { passive: false }
    )
  }
  highlight() {
    const on = new Set(this.pointers.values())
    for (const el of document.querySelectorAll('[data-hold]'))
      el.classList.toggle('pressed', on.has(el.dataset.hold))
  }
  cancelRestart() {
    if (this.restartAt === null) return
    this.restartAt = null
    document.getElementById('restart-hold').hidden = true
  }
  // Use elapsed real time rather than repeats or the variable render rate.
  updateRestart() {
    if (this.restartAt === null) return
    if (!this.actions.racing()) return this.cancelRestart()
    const progress = Math.max(0, (performance.now() - this.restartAt) / RESTART_MS)
    if (progress >= 1) {
      this.cancelRestart()
      this.actions.do('restart')
      return
    }
    // Avoid a flash for a stray tap.
    if (progress < 0.1) return
    const ring = document.getElementById('restart-hold')
    ring.hidden = false
    ring.style.setProperty('--remaining', 1 - progress)
  }
  clear(keepGas = false) {
    this.cancelRestart()
    for (const key of this.keys) if (!keepGas || keys[key] !== 'gas') this.keys.delete(key)
    this.pointers.clear()
    this.highlight()
  }
  rumble(strength) {
    const motor = this.padActive && this.actuator
    if (!motor?.playEffect) return
    try {
      const result = motor.playEffect('dual-rumble', {
        duration: Math.round(64 + strength * 165),
        startDelay: 0,
        weakMagnitude: Math.min(1, 0.2 + strength * 0.69),
        strongMagnitude: strength ** 1.45,
      })
      result?.catch(() => {})
    } catch {}
  }
  read() {
    this.updateRestart()
    const set = new Set([...this.keys].map((k) => keys[k]).concat([...this.pointers.values()]))
    let axis = 0
    let pad
    try {
      pad = Array.from(navigator.getGamepads?.() || []).find((g) => g && g.mapping === 'standard')
    } catch {}
    this.actuator = pad?.vibrationActuator
    if (pad) {
      const held = (i) => !!pad.buttons[i]?.pressed
      const edge = (i) => held(i) && !this.down[i]
      const rising = [0, 1, 3, 9, 12, 13, 14, 15].filter(edge)
      this.down = pad.buttons.map((v) => v.pressed)
      if (rising.length || this.down.some(Boolean)) this.padActive = true
      for (const i of rising) this.actions.gamepad(i)
      if (held(7)) set.add('gas')
      if (held(6)) set.add('brake')
      if (held(14)) set.add('left')
      if (held(15)) set.add('right')
      if (held(0)) set.add('drift')
      if (held(2)) set.add('boost')
      const u = pad.axes[0] || 0
      axis = Math.sign(u) * clamp((Math.abs(u) - 0.12) / 0.88, 0, 1)
    }
    return {
      steer: Number(set.has('right')) - Number(set.has('left')) || axis,
      throttle: this.profile.automatic || set.has('gas'),
      brake: set.has('brake'),
      drift: set.has('drift'),
      boost: set.has('boost'),
    }
  }
}
