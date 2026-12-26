import { Race, STEP } from './race.js'
import { catalogue, useItem } from './items.js'
import { View } from './renderer.js'
import { chassis } from './chassis.js'
import { circuits, cars, mod, clamp } from './circuits.js'
import {
  loadProfile,
  saveProfile,
  saveResult,
  loadGhost,
  clearRecords,
  syncRecords,
  recordKey,
} from './profile.js'
import { Mixer } from './audio.js'
import { Controls } from './input.js'
import { Panels, notify, $ } from './panels.js'
import { Effects, Instruments } from './overlays.js'
import midnight from '../assets/midnight.webp'
import ember from '../assets/ember.webp'
import ion from '../assets/ion.webp'
import jade from '../assets/jade-card.webp'
import sakura from '../assets/sakura-card.webp'
import skyport from '../assets/skyport-card.webp'
import rift from '../assets/rift-card.webp'

const touch =
  matchMedia('(pointer:coarse)').matches ||
  (navigator.maxTouchPoints > 0 && matchMedia('(hover:none)').matches)
const profile = loadProfile(touch, matchMedia('(prefers-reduced-motion:reduce)').matches)
// Shareable race presets select the red Fiero and a district on opening.
// Wait for a deliberate start tap so touch, gamepad and audio unlock normally.
const selection = new URLSearchParams(location.search).get('race')
const district = circuits.find((c) => c.forks.length && c.sky === selection)?.id ?? null
if (district !== null) {
  profile.track = district
  profile.car = 3
  profile.colors[3] = 6
  profile.mode = 0
  profile.items = true
}
const ui = new Panels(profile, [midnight, ember, ion, jade, sakura, skyport, rift])
const mixer = new Mixer(profile, $('score'))
const fx = new Effects()
const hud = new Instruments(profile)
const dialog = $('modal')
let screen = 'home',
  phase = 'idle',
  race = null,
  count = 0,
  accumulator = 0
let view = null,
  viewInit = null
let last = performance.now(),
  t = 0,
  menuTick = -1
let garageCar = 0,
  garagePaint = 0
let perfTime = 0,
  frames = 0,
  smooth = 0
let lastQuality = profile.quality
const keysActive = () => screen === 'drive' && ['racing', 'count'].includes(phase) && !ui.kind
const controls = new Controls(profile, {
  racing: keysActive,
  launching: () => screen === 'loader' && phase === 'grid',
  do: act,
  key,
  gamepad,
  rotate: (delta, vertical) => {
    if (view && screen === 'garage') {
      view.drag += delta
      if (view.inspect >= 0) {
        if (view.inspect === 3) view.drag = clamp(view.drag, 0.94, 2.21)
        view.tilt = clamp(view.tilt + vertical, 0.019, view.inspect === 3 ? 0.55 : 0.906)
      }
    }
  },
  zoom: (delta) => {
    if (screen === 'garage' && view?.inspect >= 0) view.zoom = clamp(view.zoom * delta, 0.78, 2.04)
  },
})
function display(name) {
  screen = name
  $('snack').textContent = ''
  $('game').dataset.screen = screen
  for (const id of ['home', 'garage', 'drive', 'loader']) $(id).hidden = id !== name
  $('world').hidden = !['drive', 'garage'].includes(name)
  $('motion').hidden = name !== 'drive'
  document.activeElement?.blur()
  controls.clear(phase === 'grid')
}
function resize() {
  const w = innerWidth,
    h = innerHeight
  if (!w || !h) return
  fx.resize(w, h)
  if (view) view.resize(w, h, profile.quality)
  if (screen === 'home') ui.home()
  if (ui.kind === 'events') ui.events()
  if (screen === 'garage' && view) view.showCar(0, t, profile.reduced)
  if (screen === 'drive') {
    hud.lastMap = -1
    if (phase === 'paused' || phase === 'results') draw(0)
  }
}
function applyProfile(persist = true) {
  document.documentElement.classList.toggle('no-motion', profile.reduced)
  if (profile.reduced) fx.menu(null)
  mixer.apply()
  ui.home()
  hud.apply()
  if (view && lastQuality !== profile.quality) {
    view.eco = false
    view.scale = 1
    view.resize(innerWidth, innerHeight, profile.quality)
    if (screen === 'drive') draw(0)
  }
  lastQuality = profile.quality
  if (persist) saveProfile(profile)
}
async function loading(text, ready, nextPhase = 'idle') {
  if (screen === 'loader') return
  ui.hide()
  phase = nextPhase
  display('loader')
  $('loading-name').textContent = text
  mixer.switch('home')
  // Yield twice to paint the loading frame before compiling any shaders.
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  try {
    viewInit ??= new View($('world')).init()
    view = await viewInit
    view.resize(innerWidth, innerHeight, profile.quality)
    ready()
    last = performance.now()
  } catch (e) {
    console.error(e)
    viewInit = null
    home()
    ui.error()
  }
}
function start() {
  mixer.prepare()
  const track = circuits[profile.track]
  loading(
    '正在进入 ' + track.name,
    () => {
      race = new Race({ ...profile, ghost: loadGhost(profile), paint: profile.colors[profile.car] })
      view.setRace(race)
      display('drive')
      fx.particles = []
      hud.start(race)
      mixer.lastGear = 1
      accumulator = 0
      count = 3
      phase = 'count'
      frames = 0
      perfTime = 0
      smooth = 0
      draw(0)
      mixer.cue('count')
      if (document.hidden) pause()
    },
    'grid'
  )
}
function garage() {
  $('garage').classList.remove('inspecting')
  $('inspector').hidden = true
  if (view) view.inspect = -1
  garageCar = profile.car
  garagePaint = profile.colors[garageCar]
  loading('正在进入车库', () => {
    display('garage')
    showCar()
    view.showCar(0, t, profile.reduced)
  })
}
function inspect(n) {
  const open = n >= 0
  const spec = chassis[garageCar],
    car = cars[garageCar]
  $('inspector').hidden = !open
  $('garage').classList.toggle('inspecting', open)
  $('inspector-name').textContent = car.name + '  /  ' + car.model
  const length = Math.round((spec.rear - spec.front) * 1000)
  const spacing = Math.round((spec.axles[1] - spec.axles[0]) * 1000)
  $('inspector-info').textContent = '车长 ' + length + ' mm　·　轴距 ' + spacing + ' mm'
  document
    .querySelectorAll('[data-action="inspectAngle"]')
    .forEach((el) => el.setAttribute('aria-pressed', String(+el.dataset.value === n)))
  view.inspection(n)
}
function showCar() {
  ui.garage(garageCar, garagePaint)
  view.setGarage(garageCar, garagePaint)
  if (view.inspect >= 0) inspect(view.inspect)
}
function home() {
  ui.hide()
  phase = 'idle'
  display('home')
  race = null
  mixer.switch('home')
  ui.home()
}
function pause() {
  if (!keysActive()) return
  phase = 'paused'
  controls.clear()
  mixer.switch('pause')
  ui.pause()
}
function resume() {
  if (phase !== 'paused') return
  ui.hide()
  controls.clear()
  phase = count > 0 ? 'count' : 'racing'
  last = performance.now()
  if (!count) mixer.switch('race')
}
function close() {
  if (ui.kind === 'confirmClear') return ui.records()
  if (ui.kind === 'records') return ui.settings()
  if (ui.kind === 'results') {
    home()
    return
  }
  if (ui.kind === 'pause') {
    resume()
    return
  }
  if (ui.returnTo === 'pause') {
    ui.returnTo = ''
    ui.pause()
    return
  }
  ui.hide()
}
function refreshRecords() {
  if (race?.ghost && profile.records[recordKey(profile)]?.time !== race.ghost.time) {
    race.ghost = null
    if (phase === 'paused') draw(0)
  }
  if (ui.kind === 'events') ui.events()
}
async function full() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
  } catch {
    notify('此浏览器不支持全屏模式')
  }
}
function act(action, param) {
  const n = Number(param)
  if (screen === 'loader') return
  if (ui.located) ui.finishLocation()
  if (action === 'useItem') {
    // Resolve once on the input edge, outside the fixed-step loop. An empty
    // press cannot be spent on a pickup that arrives during a later step.
    if (phase === 'racing' && keysActive() && useItem(race)) {
      hud.item(race, controls.padActive)
      for (const event of race.drain()) handleEvent(event)
    }
    return
  }
  if (action !== 'sound')
    mixer.cue(
      ['close', 'home'].includes(action)
        ? 'back'
        : ['start', 'drive', 'acceptRace'].includes(action)
          ? 'select'
          : 'click'
    )
  switch (action) {
    case 'start':
    case 'restart':
      return start()
    case 'home':
      return home()
    case 'garage':
      return garage()
    case 'inspect':
      inspect(0)
      break
    case 'returnGarage':
      inspect(-1)
      break
    case 'inspectAngle':
      inspect(n)
      break
    case 'magnify':
      view.zoom = clamp(view.zoom * 1.15 ** n, 0.78, 2.04)
      break
    case 'prevCar':
    case 'nextCar':
      garageCar = mod(garageCar + (action === 'prevCar' ? -1 : 1), cars.length)
      garagePaint = profile.colors[garageCar]
      showCar()
      break
    case 'paint':
      garagePaint = n
      showCar()
      $('paints').children[n]?.focus({ preventScroll: true })
      break
    case 'drive':
      profile.car = garageCar
      profile.colors[garageCar] = garagePaint
      saveProfile(profile)
      home()
      notify('已选用 ' + cars[garageCar].name + '  /  ' + cars[garageCar].model)
      break
    case 'guide':
    case 'settings':
      if (ui.kind === 'pause') ui.returnTo = 'pause'
      ui[action]()
      break
    case 'close':
      close()
      break
    case 'records':
      if (ui.kind === 'settings' || ui.kind === 'confirmClear') ui.records()
      break
    case 'askClear':
      if (ui.kind === 'records') ui.confirmClear(param === 'all' ? 'all' : n)
      break
    case 'confirmClear': {
      if (ui.kind !== 'confirmClear' || ui.pendingScope == null) return
      const scope = ui.pendingScope
      if (!clearRecords(profile, scope)) {
        ui.records('清除未完成，请检查本地存储权限后重试。', true)
        return
      }
      refreshRecords()
      ui.records(
        scope === 'all'
          ? '已清除全部赛道的纪录和影子车'
          : '已清除「' + circuits[scope].name + '」的纪录和影子车'
      )
      break
    }
    case 'mode':
      ui.draft.mode = n === 1 ? 1 : 0
      ui.draft.items = n === 2
      ui.events()
      break
    case 'track':
    case 'difficulty':
      ui.draft[action] = n
      ui.events()
      break
    case 'events':
      ui.events(true)
      break
    case 'newEvent':
      home()
      ui.events(true)
      break
    case 'acceptRace':
      Object.assign(profile, ui.draft)
      ui.hide()
      applyProfile()
      break
    case 'pause':
      pause()
      break
    case 'resume':
      resume()
      break
    case 'full':
      full()
      break
    case 'camera':
      profile.camera = 1 - profile.camera
      applyProfile()
      break
    case 'sound':
      profile.mute = !profile.mute
      applyProfile()
      mixer.cue('click')
      if (ui.kind === 'settings') ui.settings()
      else if (!ui.kind) notify(profile.mute ? '已静音' : '声音已开启')
      break
    case 'toggle':
    case 'pov':
    case 'quality':
      if (action === 'toggle') {
        profile[param] = !profile[param]
      } else if (action === 'pov') profile.camera = n
      else profile.quality = n
      applyProfile()
      if (ui.kind === 'events') ui.events()
      else ui.settings()
      break
    case 'reload':
      location.reload()
      break
  }
}
function moveFocus(direction) {
  const el = ui.kind ? dialog : screen === 'garage' ? $('garage') : $('game')
  const list = Array.from(el.querySelectorAll('button:not(:disabled),input,a[href]')).filter(
    (e) => e.offsetWidth > 0
  )
  if (!list.length) return
  let index = list.indexOf(document.activeElement)
  if (index < 0) index = direction > 0 ? -1 : 0
  list[mod(index + direction, list.length)].focus()
}
function key(code, target) {
  if (code === 'Escape' && ui.kind) {
    act('close')
    return true
  }
  if (screen === 'loader') return false
  if (code === 'KeyM') {
    act('sound')
    return true
  }
  if (code === 'KeyF') {
    full()
    return true
  }
  if (ui.kind) {
    if (ui.kind === 'pause' && code === 'KeyP') {
      act('resume')
      return true
    }
    if (ui.kind === 'results' && code === 'KeyR') {
      act('restart')
      return true
    }
    if (code.startsWith('Arrow') && target.tagName !== 'INPUT') {
      if (ui.kind === 'events' && (code === 'ArrowLeft' || code === 'ArrowRight')) {
        act('track', mod(ui.draft.track + (code === 'ArrowRight' ? 1 : -1), circuits.length))
      } else moveFocus(['ArrowUp', 'ArrowLeft'].includes(code) ? -1 : 1)
      return true
    }
    return false
  }
  if (keysActive()) {
    if (['Escape', 'KeyP'].includes(code)) act('pause')
    else if (code === 'KeyC') act('camera')
    else if (code === 'KeyE') act('useItem')
    else return code === 'Tab'
    return true
  }
  if (screen === 'garage') {
    if (code === 'Escape') act(view.inspect >= 0 ? 'returnGarage' : 'home')
    else if (code === 'KeyV') act(view.inspect >= 0 ? 'returnGarage' : 'inspect')
    else if (view.inspect >= 0 && /^(Digit|Numpad)[1-4]$/.test(code)) inspect(Number(code.at(-1)) - 1)
    else if (view.inspect >= 0 && ['Equal', 'Minus'].includes(code)) act('magnify', code === 'Equal' ? 1 : -1)
    else if (code === 'KeyA' || code === 'ArrowLeft') act('prevCar')
    else if (code === 'KeyD' || code === 'ArrowRight') act('nextCar')
    else if (code === 'Enter' && target.tagName !== 'BUTTON') act('drive')
    else return false
    return true
  }
  if (screen === 'home' && !ui.kind) {
    if ((code === 'Enter' || code === 'Space') && target.tagName !== 'BUTTON') act('start')
    else if (code === 'KeyG') act('garage')
    else if (code === 'KeyT') act('events')
    else if (code === 'KeyH') act('guide')
    else if (code.startsWith('Arrow')) moveFocus(['ArrowUp', 'ArrowLeft'].includes(code) ? -1 : 1)
    else return false
    return true
  }
  return false
}
function gamepad(i) {
  if (screen === 'loader') return
  if (keysActive()) {
    if (i === 9) act('pause')
    else if (i === 3) act('camera')
    else if (i === 1) act('useItem')
    return
  }
  if (i === 9 && phase === 'paused') {
    act('resume')
    return
  }
  if (i === 1) {
    if (ui.kind) act('close')
    else if (screen === 'garage') act(view.inspect >= 0 ? 'returnGarage' : 'home')
    return
  }
  if (i === 0) {
    if (document.activeElement?.matches('button,a[href]')) document.activeElement.click()
    else if (!ui.kind) act(screen === 'garage' ? 'drive' : 'start')
    return
  }
  if (screen === 'garage' && !ui.kind && i >= 14) {
    act(i === 14 ? 'prevCar' : 'nextCar')
    return
  }
  if (i >= 12) moveFocus(i === 12 || i === 14 ? -1 : 1)
}
function draw(dt) {
  if (!race || !view) return
  view.race(race, dt, t, profile)
  hud.update(race, count, controls.padActive)
  fx.draw(race, view, profile, t, dt)
}
function handleEvent(event) {
  if (event.type === 'hit' || event.type === 'scrape') {
    if (!profile.reduced) view.sparks.burst(event, race.course, profile.quality)
    if (event.type === 'scrape') return
    mixer.impact(event)
    if (!profile.reduced) controls.rumble(event.value)
  } else if (event.type !== 'finish') mixer.cue(event.type)
  if (event.text) {
    if (!profile.reduced && ['blast', 'peel', 'jam'].includes(event.type))
      controls.rumble(event.type === 'blast' ? 0.93 : 0.38)
    hud.message(race, event.text, event.tone, 1.46, true)
    return
  }
  switch (event.type) {
    case 'pickup': {
      const name = catalogue[event.value].name
      const prompt = profile.touch ? '点按释放' : controls.padActive ? '按 B 释放' : '按 E 释放'
      hud.message(race, '已拾取' + name + ' · ' + prompt, 'energy', 1.38)
      break
    }
    case 'hit':
      if (event.value > 0.21 && !event.quiet) {
        const label = { wall: '撞上护栏', nose: '追尾减速', side: '侧面碰撞', rear: '后方受撞' }[event.kind]
        hud.message(race, label, 'warn', 0.48 + 0.31 * event.value)
      }
      break
    case 'lap':
      hud.message(race, '最后一圈', '', 1.88)
      break
    case 'pass':
      if (event.value === 1 && race.player.shock < 0.12) hud.message(race, '领先车群', '', 1.05)
      break
    case 'land':
      if (!profile.reduced && event.value > 0.36) controls.rumble(event.value * 0.42)
      hud.message(
        race,
        '飞跃 ' +
          Math.round(event.distance) +
          ' m' +
          (event.full ? ' · 氮气已满' : event.bonus ? ' · 氮气 +' + event.bonus : ''),
        'energy',
        1.24
      )
      break
    case 'pad':
      hud.message(race, '加速带  +  氮气补给', 'energy', 0.92)
      break
    case 'drift':
      hud.release(race, event)
      break
  }
}
function drive(dt, input) {
  if (count > 0) {
    const next = Math.max(0, count - dt)
    if (next > 0 && Math.ceil(next) < Math.ceil(count)) mixer.cue('count')
    if (!next) {
      dt = Math.max(0, dt - count)
      phase = 'racing'
      mixer.switch('race')
      mixer.cue('go')
    }
    count = next
  }
  if (!count) {
    accumulator += dt
    while (accumulator >= STEP && !race.finished) {
      race.step(input)
      accumulator -= STEP
    }
    if (race.events.length) for (const event of race.drain()) handleEvent(event)
    mixer.update(race, input)
  }
  draw(dt)
  if (race.finished) {
    const result = saveResult(profile, race)
    phase = 'results'
    mixer.switch('podium')
    mixer.cue('finish')
    controls.clear()
    ui.finish(race, result)
  }
}
// Adjust internal resolution on slower GPUs. HUD text stays at native resolution.
function qualityFrame(dt) {
  if (!view || dt <= 0 || document.hidden) return
  perfTime += dt
  frames++
  if (perfTime < 2.3) return
  const fps = frames / perfTime
  perfTime = frames = 0
  const scale = view.scale
  // On a sustained slow touch device, save a second scene pass before losing
  // more resolution. This changes the current renderer, never the saved preset.
  if (profile.touch && profile.quality === 1 && !view.eco && fps < 27 && scale < 0.75) {
    view.eco = true
    view.resize(innerWidth, innerHeight, profile.quality)
  }
  if (fps < 43 && scale > 0.65) {
    view.scale = Math.max(0.64, scale - 0.13)
    smooth = 0
  } else if (fps > 57 && scale < 1 && ++smooth >= 3) {
    view.scale = Math.min(1, scale + 0.08)
    smooth = 0
  }
  if (scale !== view.scale) view.resize(innerWidth, innerHeight, profile.quality)
}
function frame(now) {
  const dt = Math.min(0.15, Math.max(0, (now - last) / 1000))
  last = now
  if (!document.hidden) {
    const input = controls.read()
    if (screen === 'home') {
      if (!profile.reduced && !ui.kind && now - menuTick >= 32) {
        menuTick = now
        fx.menu(now * 0.001)
      }
    } else if (screen === 'garage' && !ui.kind) {
      t += dt
      view.showCar(dt, t, profile.reduced)
      qualityFrame(dt)
    } else if (keysActive()) {
      t += dt
      drive(dt, input)
      qualityFrame(dt)
    }
  }
  requestAnimationFrame(frame)
}

document.addEventListener('click', (e) => {
  const action = e.target.closest('[data-action]')
  if (action && !action.disabled) act(action.dataset.action, action.dataset.value)
})
window.addEventListener('storage', (event) => {
  if (!syncRecords(profile, event.key)) return
  refreshRecords()
  if (ui.kind === 'records' || ui.kind === 'confirmClear') ui.records('另一页面已更新纪录，请重新选择。')
})
dialog.addEventListener('input', (e) => {
  const input = e.target
  if (input.type !== 'range') return
  profile[input.id] = Number(input.value)
  input.nextElementSibling.textContent = input.value
  applyProfile()
})
dialog.addEventListener('change', (e) => {
  if (e.target.id === 'effects') mixer.cue('click')
})
dialog.addEventListener('cancel', (e) => {
  e.preventDefault()
  act('close')
})
dialog.addEventListener('click', (e) => {
  if (e.target !== dialog || ['pause', 'results'].includes(ui.kind)) return
  const a = dialog.getBoundingClientRect()
  if (e.clientX < a.left || e.clientX > a.right || e.clientY < a.top || e.clientY > a.bottom) act('close')
})
document.addEventListener('fullscreenchange', () => {
  $('full-icon').setAttribute('href', document.fullscreenElement ? '#i-contract' : '#i-expand')
  const b = $('full-icon').closest('button')
  b.title = document.fullscreenElement ? '退出全屏 (F)' : '全屏 (F)'
  b.setAttribute('aria-label', b.title)
})
if (!document.fullscreenEnabled) $('full-icon').closest('button').hidden = true
window.addEventListener('blur', () => {
  controls.clear()
  pause()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    controls.clear()
    pause()
  }
  last = performance.now()
  mixer.apply()
})
function wake() {
  if (!mixer.awake || mixer.ctx?.state === 'suspended') mixer.unlock()
}
window.addEventListener('pointerdown', wake, { capture: true })
window.addEventListener('keydown', wake, { capture: true })
let resizeId
function scheduleResize() {
  cancelAnimationFrame(resizeId)
  resizeId = requestAnimationFrame(resize)
}
window.addEventListener('resize', scheduleResize)
window.visualViewport?.addEventListener('resize', scheduleResize)
window.addEventListener('orientationchange', () => {
  controls.clear()
  scheduleResize()
})
$('world').addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  pause()
  ui.error()
})
$('world').addEventListener('webglcontextrestored', () => {
  home()
  view = null
  viewInit = null
})
display('home')
applyProfile(false)
if (district !== null) ui.locate()
resize()
requestAnimationFrame(frame)
