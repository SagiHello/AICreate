// The Android 11 system image still ships with WebView 83. Keep these
// shims private to the APK. A current WebView always uses its native methods.
for (const proto of [Array.prototype, String.prototype]) {
  if (!proto.at) {
    Object.defineProperty(proto, 'at', {
      configurable: true,
      writable: true,
      value(index) {
        const i = Math.trunc(index) || 0
        return this[i < 0 ? this.length + i : i]
      },
    })
  }
}

if (typeof window.structuredClone !== 'function') {
  // Only the race snapshot uses this fallback. Preserve shared references
  // between drivers, rockets, clouds and contacts, including cyclic references.
  window.structuredClone = (value) => {
    const seen = new Map()
    function copy(v) {
      if (v === null || typeof v !== 'object') return v
      if (seen.has(v)) return seen.get(v)
      const out = Array.isArray(v) ? new Array(v.length) : {}
      seen.set(v, out)
      for (const key of Object.keys(v)) out[key] = copy(v[key])
      return out
    }
    return copy(value)
  }
}

const probe = document.createElement('div')
probe.style.cssText = 'position:absolute;display:flex;flex-direction:column;row-gap:1px'
probe.append(document.createElement('i'), document.createElement('i'))
document.body.appendChild(probe)
if (probe.scrollHeight !== 1) document.documentElement.classList.add('old-flex')
probe.remove()
