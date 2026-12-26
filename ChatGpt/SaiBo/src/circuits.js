import { districts, survey, branchGeometry } from './districts.js'

// Track coordinates are in metres. x points east, y north, h up.
// The renderer maps (x, y, h) to (x, h, -y).
export const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n))
export const lerp = (a, b, t) => a + (b - a) * t
export const mod = (a, n) => ((a % n) + n) % n
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt))
export const TAU = Math.PI * 2
export const wrapAngle = (a) => mod(a + Math.PI, TAU) - Math.PI
export const pad2 = (n) => String(n).padStart(2, '0')
export const timeText = (secs) => {
  if (!Number.isFinite(secs) || secs <= 0) return '--:--.---'
  const ms = Math.round(secs * 1000)
  return (
    pad2(Math.floor(ms / 60000)) +
    ':' +
    pad2(Math.floor(ms / 1000) % 60) +
    '.' +
    String(ms % 1000).padStart(3, '0')
  )
}
export function randomSource(seed) {
  let v = seed >>> 0
  return () => {
    v = (Math.imul(1664525, v) + 1013904223) >>> 0
    return v / 4294967296
  }
}

const layouts = [
  {
    name: '霓湾高架',
    en: 'NEON BAY',
    area: '新湾区',
    light: '雨夜',
    level: '入门',
    color: '#30eaff',
    accent: '#ff268f',
    fog: '#1648a0',
    sky: 'midnight',
    jumps: [[null, 1158, 0, 18, 1.1]],
    half: 9.6,
    // The first node is the timing gantry. Approach and departure are straight.
    pts: [
      [0, 0, 4],
      [0, 180, 5],
      [42, 291, 8],
      [166, 374, 13],
      [308, 353, 13],
      [378, 251, 7],
      [463, 200, 3],
      [606, 198, 3],
      [705, 114, 6],
      [704, -37, 12],
      [628, -168, 17],
      [529, -202, 18],
      [399, -158, 14],
      [294, -162, 9],
      [179, -235, 4],
      [72, -223, 2],
      [7, -140, 3],
    ],
    strips: [
      [0.036, 0],
      [0.146, 4],
      [0.242, -4],
      [0.34, 3.9],
      [0.452, 0],
      [0.576, 4],
      [0.702, -4],
      [0.8, 3.8],
      [0.91, 0],
    ],
    tunnels: [
      [0.276, 0.332],
      [0.756, 0.81],
    ],
    bridge: [0.485, 0.648],
  },
  {
    name: '赤霞港区',
    en: 'EMBER PORT',
    area: '赤港码头',
    light: '夕照',
    level: '进阶',
    color: '#ffb32c',
    accent: '#25ecf4',
    fog: '#ca6173',
    sky: 'ember',
    jumps: [
      [null, 884, -1.4, 19, 1.16],
      [null, 2352, 1.5, 19, 1.47],
    ],
    half: 9,
    pts: [
      [0, 0, 10],
      [0, 213, 15],
      [69, 337, 20],
      [174, 312, 19],
      [219, 208, 14],
      [294, 151, 7],
      [406, 188, 6],
      [533, 356, 4],
      [665, 398, 6],
      [783, 333, 9],
      [819, 221, 18],
      [811, 69, 21],
      [749, -12, 21],
      [638, -32, 18],
      [582, -87, 9],
      [610, -181, 3],
      [602, -274, 2],
      [495, -308, 4],
      [361, -262, 11],
      [198, -258, 16],
      [80, -221, 16],
      [4, -134, 12],
    ],
    strips: [
      [0.038, 0],
      [0.122, 3.4],
      [0.2, -4],
      [0.3, -3.5],
      [0.424, 4],
      [0.537, 0],
      [0.64, -4],
      [0.76, 4],
      [0.886, -3.4],
    ],
    tunnels: [
      [0.142, 0.201],
      [0.691, 0.744],
    ],
    bridge: [0.346, 0.555],
  },
  {
    name: '极光环线',
    en: 'ION CIRCUIT',
    area: '极光新区',
    light: '极夜',
    level: '挑战',
    color: '#b773ff',
    accent: '#17ffd1',
    fog: '#482692',
    sky: 'ion',
    jumps: [[null, 1092, 0, 19, 1.21]],
    half: 8.6,
    pts: [
      [0, 0, 8],
      [0, 184, 17],
      [47, 289, 21],
      [166, 332, 18],
      [268, 307, 12],
      [277, 219, 5],
      [210, 145, 2],
      [235, 69, 2],
      [350, 49, 3],
      [441, 114, 11],
      [465, 284, 21],
      [540, 390, 25],
      [660, 367, 27],
      [756, 222, 23],
      [721, 106, 17],
      [651, 18, 9],
      [683, -54, 4],
      [800, -107, 1],
      [824, -207, 2],
      [749, -318, 8],
      [610, -344, 10],
      [500, -244, 15],
      [424, -121, 13],
      [328, -120, 10],
      [248, -231, 4],
      [110, -255, 2],
      [9, -166, 3],
    ],
    strips: [
      [0.03, 0],
      [0.131, 3.5],
      [0.217, -3.5],
      [0.305, -3.3],
      [0.386, 3.5],
      [0.454, 0],
      [0.55, -3.4],
      [0.645, 3.4],
      [0.734, 3.4],
      [0.813, -4],
      [0.914, 2.9],
    ],
    tunnels: [
      [0.184, 0.274],
      [0.548, 0.604],
      [0.766, 0.845],
    ],
    bridge: [0.327, 0.46],
  },
]

// Cubic Hermite through the authored points. The second pass is an arc-length
// lookup table, so positions, braking markers and AI all use the same distance.
function spline(points, i, t) {
  const n = points.length
  const a = points[mod(i - 1, n)],
    b = points[i],
    c = points[(i + 1) % n],
    d = points[(i + 2) % n]
  return b.map(
    (v, k) =>
      v +
      0.5 * t * (c[k] - a[k] + t * (2 * a[k] - 5 * v + 4 * c[k] - d[k] + t * (3 * (v - c[k]) + d[k] - a[k])))
  )
}
function makeCircuit(layout, id) {
  const plan = layout.blocks ? survey(layout) : null
  const raw = plan?.points ?? []
  const forks = plan?.forks ?? []
  let length = plan?.length ?? 0
  if (plan) {
    const { tunnels, bridge, strips, bridges, streets } = plan
    layout = { ...layout, tunnels, bridge, strips, bridges, streets }
  }
  for (let i = 0; i < (layout.pts?.length || 0); i++) {
    for (let j = 0; j <= 128; j++) {
      if (j === 0 && i) continue
      const [x, y, h] = spline(layout.pts, i, j / 128),
        prev = raw.at(-1)
      if (prev) length += Math.hypot(x - prev.x, y - prev.y, h - prev.h)
      raw.push({ x, y, h, s: length })
    }
  }
  const count = Math.ceil(length)
  const step = length / count
  const nodes = []
  let r = 1
  for (let k = 0; k < count; k++) {
    const s = k * step
    while (raw[r].s < s) r++
    const a = raw[r - 1],
      b = raw[r],
      t = (s - a.s) / (b.s - a.s)
    nodes.push({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), h: lerp(a.h, b.h, t) })
  }
  const get = (i) => nodes[mod(i, count)]
  nodes.forEach((n, i) => {
    const a = get(i - 2),
      b = get(i + 2)
    n.dir = Math.atan2(b.x - a.x, b.y - a.y)
    n.slope = Math.atan2(b.h - a.h, step * 4)
  })
  nodes.forEach((n, i) => {
    n.bend = wrapAngle(get(i + 7).dir - get(i - 7).dir) / (14 * step)
    n.bank = clamp(-n.bend * 4.3, -0.075, 0.075)
  })
  const forkAt = (s) => {
    if (!forks.length) return null
    const d = mod(s, length)
    for (const f of forks) if (d >= f.start && d < f.end) return f
    return null
  }
  const branch = (s, side) => {
    const f = side && forkAt(s)
    return f ? branchGeometry(f, mod(s, length), Math.sign(side)) : null
  }
  function sample(s, side = 0, route = side) {
    const q = mod(s / step, count),
      i = Math.floor(q),
      a = nodes[i],
      b = nodes[(i + 1) % count],
      t = q - i
    const dir = a.dir + t * wrapAngle(b.dir - a.dir)
    const alt = branch(s, route)
    const bank = alt?.bank ?? lerp(a.bank, b.bank, t)
    const shift = side + (alt?.offset || 0)
    const edge = alt ? side - Math.sign(route) * layout.half * 0.5 : side
    return {
      x: lerp(a.x, b.x, t) + shift * Math.cos(dir),
      y: lerp(a.y, b.y, t) - shift * Math.sin(dir),
      h: lerp(a.h, b.h, t) + edge * bank + (alt?.lift || 0),
      dir: dir + (alt?.angle || 0),
      bank,
      slope: alt?.slope ?? lerp(a.slope, b.slope, t),
      bend: alt?.bend ?? lerp(a.bend, b.bend, t),
    }
  }
  const at = (s) => nodes[Math.floor(mod(s / step, count))]
  // The upper deck runs west and the approach below it runs north.
  // Keep the two decks independent for timing, collisions and scene visibility.
  let deckPair = null
  if (layout.crossing) {
    const [top, bottom] = layout.crossing.map((i) => layout.streets[i])
    const a = sample(top.from),
      b = sample(bottom.to)
    deckPair = { upper: top.from + a.x - b.x, lower: bottom.to - (b.y - a.y) }
  }
  const inRange = (s, [start, end]) => {
    const u = mod(s, length) / length
    return u >= start && u <= end
  }
  const ramps = layout.jumps.map(([street, offset, x, len, rise]) => {
    const start = (street === null ? 0 : layout.streets[street].from) + offset
    return { start, lip: start + len, x, len, rise, half: 4.9 }
  })
  // Leave an unobstructed run-up and room to touch down. Keep displaced
  // acceleration strips on the approach so players can use them to jump.
  const pads = layout.strips.map(([t, x]) => ({ s: t * length, x, w: 4.25, len: 11 }))
  for (const ramp of ramps)
    for (const pad of pads)
      if (pad.s > ramp.start - 18 && pad.s < ramp.lip + 19 + (770 * ramp.rise * 2) / ramp.len) {
        pad.s = ramp.start - 24
        pad.x = ramp.x
      }
  const path = nodes.filter((v, i) => i % 6 === 0)
  const envelope = forks.length ? [] : path
  if (forks.length) {
    for (let s = 0; s < length; s += 5) {
      if (forkAt(s)) for (const side of [-1, 1]) envelope.push(sample(s, side * layout.half * 0.5))
      else envelope.push(sample(s))
    }
  }
  const xs = envelope.map((p) => p.x),
    ys = envelope.map((p) => p.y)
  const bounds = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  return {
    ...layout,
    id,
    length,
    step,
    nodes,
    forks,
    forkAt,
    branch,
    envelope,
    sample,
    at,
    pads,
    ramps,
    deckPair,
    bounds,
    path,
    tunnel: (s) => layout.tunnels.some((range) => inRange(s, range)),
    viaduct: (s) => inRange(s, layout.bridge),
  }
}
export const circuits = [...layouts, ...districts].map(makeCircuit)
export const cars = [
  {
    name: '弧光',
    model: 'ARC-01',
    type: '均衡型',
    max: 280,
    accel: 15.6,
    grip: 1,
    boost: 1,
    body: 0,
    stats: [81, 82, 84],
  },
  {
    name: '星隼',
    model: 'FALCON-7',
    type: '极速型',
    max: 302,
    accel: 14.1,
    grip: 0.89,
    boost: 1.07,
    body: 1,
    stats: [99, 71, 68],
  },
  {
    name: '雾刃',
    model: 'MIST-X',
    type: '操控型',
    max: 266,
    accel: 17.2,
    grip: 1.16,
    boost: 0.97,
    body: 2,
    stats: [72, 94, 98],
  },
  {
    name: '赤焰',
    model: 'FIERO V12',
    type: '爆发型',
    max: 292,
    accel: 16.6,
    grip: 0.95,
    boost: 1.08,
    body: 3,
    stats: [92, 90, 76],
  },
]
export const paints = [
  ['极地白', '#f1f4ff', '#e4ff16'],
  ['离子青', '#09dff8', '#fdffff'],
  ['相位紫', '#8c51ff', '#17ffd7'],
  ['熔岩橙', '#ff5619', '#fff29d'],
  ['脉冲粉', '#ff3183', '#ffda16'],
  ['暗夜黑', '#252d48', '#69faff'],
  ['竞速红', '#ef1830', '#ffc320'],
]
export const difficulties = ['休闲', '标准', '专家']
export const modes = ['街头竞速', '计时挑战']
export const opponents = ['NOVA', 'LINX', 'KITE', 'RAY', 'VEX']
