import { clamp } from './circuits.js'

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
    window.addEventListener('keydown', (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return
      const code = e.code
      const racing = actions.racing()
      if (racing && keys[code]) {
        e.preventDefault()
        this.keys.add(code)
        return
      }
      if (e.repeat) return
      if (actions.key(code, e.target)) e.preventDefault()
    })
    window.addEventListener('keyup', (e) => this.keys.delete(e.code))
    const touch = document.querySelector('#touch')
    touch.addEventListener('pointerdown', (e) => {
      const btn = e.target.closest('[data-hold]')
      if (!btn || !actions.racing()) return
      e.preventDefault()
      btn.setPointerCapture(e.pointerId)
      this.pointers.set(e.pointerId, btn.dataset.hold)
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
    })
    const area = document.querySelector('#rotate-area')
    let dragId = null,
      last = 0
    area.addEventListener('pointerdown', (e) => {
      if (dragId !== null) return
      dragId = e.pointerId
      last = e.clientX
      area.setPointerCapture(dragId)
    })
    area.addEventListener('pointermove', (e) => {
      if (e.pointerId !== dragId) return
      actions.rotate((last - e.clientX) * 0.009)
      last = e.clientX
    })
    area.addEventListener('lostpointercapture', () => {
      dragId = null
    })
  }
  highlight() {
    const on = new Set(this.pointers.values())
    for (const el of document.querySelectorAll('[data-hold]'))
      el.classList.toggle('pressed', on.has(el.dataset.hold))
  }
  clear() {
    this.keys.clear()
    this.pointers.clear()
    this.highlight()
  }
  read() {
    const set = new Set([...this.keys].map((k) => keys[k]).concat([...this.pointers.values()]))
    let axis = 0
    let pad
    try {
      pad = Array.from(navigator.getGamepads?.() || []).find((g) => g && g.mapping === 'standard')
    } catch {}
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
