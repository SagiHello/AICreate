import './compat.js'
import '../../src/main.js'

// Only calls from the native container into this local, allowlisted document.
// Never expose Java objects to page scripts.
window.apexBack = () => {
  const screen = document.getElementById('game').dataset.screen
  if (screen === 'home' && !document.getElementById('modal').open) return false
  if (screen !== 'loader') {
    window.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Escape',
        code: 'Escape',
        bubbles: true,
        cancelable: true,
      })
    )
  }
  return true
}
window.apexSuspend = () => {
  window.dispatchEvent(new Event('blur'))
  document.getElementById('score').pause()
}
window.apexInsets = (x, top, bottom) => {
  const style = document.documentElement.style
  for (const [key, pixels] of [
    ['x', x],
    ['t', top],
    ['b', bottom],
  ]) {
    style.setProperty('--safe-' + key, Math.ceil(pixels / (devicePixelRatio || 1)) + 'px')
  }
}

// Fullscreen is controlled by the Android window. WebView does not need
// a second requestFullscreen button or a browser-specific recovery prompt.
document.documentElement.dataset.platform = 'android'
document.querySelector('[data-action="full"]').hidden = true
const modal = document.getElementById('modal')
new MutationObserver(() => {
  if (modal.classList.contains('error')) {
    const note = modal.querySelector('p')
    const tip = '请更新 Android 系统 WebView 并确认设备支持 WebGL 2。若刚刚切回游戏，可尝试重新加载。'
    if (note && note.textContent !== tip) note.textContent = tip
  }
}).observe(modal, { childList: true })
