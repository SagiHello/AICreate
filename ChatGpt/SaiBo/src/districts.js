// Authored city blocks. Radii are in metres. Corner 0 is deliberately
// unfilleted on the start straight. Count the following corners clockwise.
// fork = [straight after corner, faster deck side, deck offset, deck height].
export const districts = [
  {
    name: '翡翠熔炉',
    en: 'JADE FOUNDRY',
    area: '能源岛',
    light: '绿焰',
    level: '困难',
    color: '#25ffbc',
    accent: '#ffae2a',
    fog: '#126664',
    sky: 'jade',
    half: 9.8,
    blocks: [
      [0, 0, 6, 0],
      [0, 438, 6, 49],
      [193, 438, 9, 44],
      [193, 262, 14, 40],
      [365, 262, 14, 41],
      [365, 516, 6, 50],
      [854, 516, 6, 47],
      [854, 333, 11, 39],
      [655, 333, 12, 42],
      [655, 143, 7, 46],
      [861, 143, 8, 46],
      [861, -308, 8, 52],
      [517, -308, 17, 45],
      [517, -98, 17, 43],
      [288, -98, 12, 44],
      [288, -266, 9, 41],
      [0, -266, 6, 50],
    ],
    splits: [
      [0, 1, 42, 11],
      [5, -1, 49, 12],
      [10, 1, 41, 10],
    ],
    under: [3, 7, 13],
    span: 11,
    flyovers: [2, 4, 8, 9, 15],
  },
  {
    name: '绯樱回廊',
    en: 'SAKURA LOOP',
    area: '花见街',
    light: '月夜',
    level: '极限',
    color: '#ff699e',
    accent: '#7bbdff',
    fog: '#642d88',
    sky: 'sakura',
    half: 9.5,
    blocks: [
      [0, 0, 7, 0],
      [0, 409, 7, 43],
      [476, 409, 7, 42],
      [476, 235, 12, 38],
      [308, 235, 12, 37],
      [308, 62, 6, 43],
      [650, 62, 10, 49],
      [650, 389, 19, 44],
      [832, 389, 17, 41],
      [832, -130, 17, 44],
      [519, -130, 10, 38],
      [519, -301, 10, 35],
      [346, -301, 6, 36],
      [346, -467, 6, 38],
      [-115, -467, 6, 48],
      [-115, -311, 10, 39],
      [143, -311, 14, 37],
      [143, -143, 11, 36],
      [0, -143, 7, 37],
    ],
    splits: [
      [0, -1, 38, 10],
      [1, 1, 47, 12],
      [8, 1, 55, 14],
      [13, -1, 48, 12],
    ],
    under: [3, 6, 10, 16],
    span: 5,
    flyovers: [4, 7, 9, 12, 15, 17],
  },
]

const limit = (t) => Math.max(0, Math.min(1, t))
// Use circles tangent to each pair of streets and a Hermite grade curve.
// Record the exact entry and exit distances to position gantries/ramps.
export function survey(layout) {
  const v = layout.blocks,
    points = [],
    streets = []
  let length = 0
  function add(x, y, h) {
    const a = points.at(-1)
    if (a) length += Math.hypot(x - a.x, y - a.y, h - a.h)
    points.push({ x, y, h, s: length })
  }
  add(...v[0])
  for (let i = 0; i < v.length; i++) {
    const [x, y, h, r] = v[i],
      [x2, y2, h2, r2] = v[(i + 1) % v.length],
      [nx, ny] = v[(i + 2) % v.length]
    const dx = Math.sign(x2 - x),
      dy = Math.sign(y2 - y)
    const lx = Math.sign(nx - x2),
      ly = Math.sign(ny - y2)
    const run = Math.hypot(x - x2, y - y2) - r - r2
    const from = length
    const samples = Math.ceil(run)
    for (let j = 1; j <= samples; j++) {
      const t = j / samples
      add(x + dx * (r + run * t), y + dy * (r + run * t), h + (h2 - h) * t * t * (3 - 2 * t))
    }
    streets.push({ from, to: length })
    if (!r2) continue
    const cx = x2 - dx * r2 + lx * r2,
      cy = y2 - dy * r2 + ly * r2
    for (let j = 1; j <= 160; j++) {
      const a = (j * Math.PI) / 320,
        u = Math.sin(a),
        w = Math.cos(a)
      add(cx + r2 * (dx * u - lx * w), cy + r2 * (dy * u - ly * w), h2)
    }
  }
  const forks = layout.splits.map(([i, high, width, rise], index) => {
    const { from, to } = streets[i]
    const start = from + (i === 0 ? 90 : 28),
      end = to - 34
    return { index, start, end, high, width, rise, span: end - start }
  })
  const section = (i, p, q) => {
    const { from, to } = streets[i]
    return [(from + (to - from) * p) / length, (from + (to - from) * q) / length]
  }
  const tunnels = layout.under.map((i) => section(i, -0.06, 0.88))
  const bridge = section(layout.span, 0.07, 0.93)
  const bridges = layout.flyovers.map((i) => section(i, 0.53, 0.53)[0])
  const strips = []
  for (const [i, { from, to }] of streets.entries()) {
    const split = forks.find((f) => f.start >= from && f.end <= to)
    if (split) {
      strips.push([(split.start + split.span * 0.36) / length, (split.high * layout.half) / 2])
    } else if (i % 3 !== 0 && to - from > 85) {
      strips.push([(from + (to - from) * 0.39) / length, i % 2 === 0 ? -3.6 : 3.6])
    }
  }
  return { points, length, forks, tunnels, bridge, bridges, strips, streets }
}

// The lane coordinate remains in the driver's local half of the original
// road. At a Y junction we separate those halves in 3D along a smooth arch.
// Distance, slope and curvature all derive from that same displacement.
export function branchGeometry(f, s, side) {
  const high = side === f.high
  const height = high ? f.rise : -2.8
  const spread = side * (high ? f.width : 10.8)
  const t = limit((s - f.start) / f.span)
  const a = Math.PI * 2 * t,
    freq = (2 * Math.PI) / f.span
  const envelope = 0.5 - 0.5 * Math.cos(a)
  const gradient = 0.5 * freq * Math.sin(a)
  const rise = gradient * height,
    shift = gradient * spread
  const flat = Math.hypot(1, shift)
  const bend = (0.5 * freq * freq * spread * Math.cos(a)) / flat ** 3
  return {
    high,
    offset: envelope * spread,
    lift: envelope * height,
    angle: Math.atan(shift),
    slope: Math.atan2(rise, flat),
    stretch: Math.hypot(flat, rise),
    bend,
    bank: -bend * 4.3 * limit(Math.min(s - f.start, f.end - s) / 16),
    t,
  }
}
