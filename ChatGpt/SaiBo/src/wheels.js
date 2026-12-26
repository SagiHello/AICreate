import { Batch, rgb } from './geometry.js'
import { TAU } from './circuits.js'
import { grid, steps, sides, black, carbon, graphite, metal, bright } from './coachwork.js'

// Turn the axle profile into a single indexed spindle. The disc and rim
// rotate with the tyre, the painted brake calliper stays on the upright.
export function rim(side, shape, simple) {
  const k = shape.model,
    b = new Batch()
  const n = simple ? 20 : 64,
    a = steps(n, 0, TAU)
  const unit = shape.radius / 0.365
  const pt = (t, r, z) => [side * z, Math.sin(t) * r * unit, Math.cos(t) * r * unit]
  const ring = (bands, cols, angles = a) => {
    grid(
      b,
      angles,
      bands,
      (t, [r, d]) => pt(t, r, d),
      (t, item) => {
        const id = bands.indexOf(item)
        return cols[id] || cols.at(-1)
      }
    )
  }
  ring(
    [
      [0.263, 0.143],
      [0.268, 0.155],
      [0.273, 0.158],
      [0.281, 0.154],
      [0.286, 0.151],
      [0.314, 0.154],
      [0.344, 0.143],
      [0.358, 0.119],
      [0.365, 0.095],
    ],
    [carbon, bright, metal, black, '#11121a', '#191c26', '#10131b', '#20212b', '#111217']
  )
  if (simple)
    ring(
      [
        [0.365, 0.095],
        [0.365, -0.112],
        [0.331, -0.135],
        [0.252, -0.136],
      ],
      [black, black, carbon, black]
    )
  else {
    const grooves = [
      [0.365, 0.095],
      [0.365, 0.079],
      [0.359, 0.074],
      [0.359, 0.069],
      [0.365, 0.066],
      [0.365, 0.028],
      [0.358, 0.023],
      [0.358, 0.017],
      [0.365, 0.013],
      [0.365, -0.022],
      [0.358, -0.026],
      [0.358, -0.032],
      [0.365, -0.036],
      [0.365, -0.086],
      [0.357, -0.115],
      [0.316, -0.142],
      [0.264, -0.142],
    ]
    ring(
      grooves,
      grooves.map(([r]) => (r === 0.358 || r === 0.359 ? black : '#15151a'))
    )
    for (let j = 0; j < 50; j++) {
      const t = (j / 50) * TAU
      b.quad(
        pt(t, 0.364, 0.108),
        pt(t + 0.028, 0.364, 0.111),
        pt(t + 0.071, 0.366, 0.07),
        pt(t + 0.059, 0.366, 0.07),
        '#080914'
      )
    }
    ring(
      [
        [0.282, 0.153],
        [0.284, 0.1545],
        [0.29, 0.155],
        [0.292, 0.154],
      ],
      ['#141519', '#353748', '#272734', '#15151f']
    )
    ring(
      [
        [0.329, 0.155],
        [0.333, 0.153],
      ],
      ['#373844', black]
    )
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 11; j++) {
        const t = i * Math.PI + 0.932 + j * 0.043
        b.quad(
          pt(t, 0.303, 0.158),
          pt(t + 0.026, 0.303, 0.158),
          pt(t + 0.029, 0.319, 0.156),
          pt(t + 0.009, 0.319, 0.156),
          j > 7 ? '#e5ff61' : metal
        )
      }
  }
  ring(
    [
      [0.257, -0.139],
      [0.258, 0.096],
      [0.255, 0.146],
      [0.261, 0.149],
      [0.267, 0.151],
    ],
    [black, '#141625', carbon, bright, graphite]
  )
  // Vented rotor, with two offset circles of drilled holes.
  ring(
    [
      [0, 0.066],
      [0.13, 0.067],
      [0.225, 0.064],
      [0.235, 0.062],
      [0.236, 0.045],
      [0.257, 0.013],
    ],
    ['#2b2f43', '#495160', '#848b98', '#4d5565', black, black]
  )
  ring(
    [
      [0, 0.095],
      [0.104, 0.091],
      [0.125, 0.075],
      [0.127, 0.072],
    ],
    [carbon, graphite, carbon, black]
  )
  if (!simple) {
    for (let j = 0; j < 26; j++)
      for (const r of [0.171, 0.207]) {
        const t = (TAU * (j + (r < 0.2 ? 0.46 : 0))) / 26
        b.quad(
          pt(t - 0.035, r - 0.006, 0.071),
          pt(t + 0.033, r - 0.006, 0.071),
          pt(t + 0.033, r + 0.005, 0.071),
          pt(t - 0.031, r + 0.005, 0.071),
          black
        )
      }
    ring(
      [
        [0.154, 0.071],
        [0.156, 0.071],
      ],
      [metal, graphite]
    )
    ring(
      [
        [0.222, 0.07],
        [0.224, 0.07],
      ],
      [metal, graphite]
    )
  }
  // A deep forged Y, a directional turbine, and five broad swept blades.
  const count = [5, 9, 6, 5][k]
  for (let i = 0; i < count; i++) {
    const t = (TAU * i) / count
    const pieces = k === 0 || k === 3 ? [-1, 1] : [1]
    for (const j of pieces) {
      const radii = k === 0 ? [0.046, 0.09, 0.146, 0.198, 0.255, 0.267] : [0.045, 0.083, 0.145, 0.233, 0.267]
      const blade = (u, r, offset = 0) => {
        const d = (r - 0.045) / 0.222
        const v =
          k === 3
            ? j * (0.035 + 0.185 * d ** 1.6) + side * 0.19 * d
            : k === 0
              ? j * (0.052 + 0.205 * d * d)
              : k === 1
                ? -0.46 * d ** 1.55 * side
                : 0.31 * d * side
        const width =
          k === 3
            ? 0.02 + 0.012 * (1 - d)
            : k === 0
              ? 0.012 + 0.011 * (1 - d) ** 4
              : k === 1
                ? 0.019 + 0.019 * d * d
                : 0.033 + 0.006 * d * d
        const thick = 0.158 - 0.055 * Math.sin((d + 0.109) * 2.75) + 0.012 * (1 - d) + offset
        return pt(t + v + (u * width) / r, r, thick + 0.008 * (1 - Math.abs(u)))
      }
      grid(b, [-1, -0.77, -0.27, 0.51, 0.85, 1], radii, blade, (u) =>
        u === -0.77
          ? bright
          : u === -0.27
            ? k === 0
              ? metal
              : graphite
            : u === 0.51
              ? carbon
              : u === 0.85
                ? metal
                : black
      )
      for (const l of sides) grid(b, [0, -0.021], radii, (u, r) => blade(l, r, u), carbon)
      if (!simple && k !== 0)
        grid(b, [0.51, 0.62], radii, (u, r) => blade(u, r, 0.003), k === 1 ? bright : metal)
    }
  }
  ring(
    [
      [0, 0.181],
      [0.036, 0.181],
      [0.044, 0.176],
      [0.046, 0.169],
      [0.057, 0.163],
      [0.074, 0.159],
      [0.082, 0.144],
    ],
    [carbon, black, metal, graphite, black, graphite, black]
  )
  ring(
    [
      [0.014, 0.185],
      [0.025, 0.185],
      [0.032, 0.182],
    ],
    [metal, bright, carbon],
    steps(6, 0, TAU)
  )
  if (!simple)
    for (let i = 0; i < 5; i++) {
      const t = (TAU * i) / 5
      b.quad(
        pt(t - 0.084, 0.056, 0.17),
        pt(t + 0.084, 0.056, 0.17),
        pt(t + 0.079, 0.067, 0.17),
        pt(t - 0.079, 0.067, 0.17),
        bright
      )
    }
  return b.geometry(true)
}
export function caliper(side, shape, color) {
  const b = new Batch(),
    r = shape.radius / 0.365
  const c = shape.model === 0 ? '#ff3430' : shape.model === 1 ? '#ffae24' : color
  const angle = steps(10, -0.58, 0.58)
  const v = (t, rad, dep) => [side * dep, Math.sin(t) * rad * r, Math.cos(t) * rad * r]
  grid(
    b,
    angle,
    [0.149, 0.172, 0.231, 0.248],
    (t, x) => v(t, x, 0.084),
    (_, x) => (x > 0.243 ? '#641725' : c)
  )
  for (const rad of [0.15, 0.247]) grid(b, angle, [0.058, 0.084], (t, y) => v(t, rad, y), rgb(c, 0.59))
  for (let i = 0; i < 4; i++)
    grid(b, steps(2, -0.24 + i * 0.125, -0.2 + i * 0.125), [0.185, 0.21], (t, x) => v(t, x, 0.088), bright)
  return b.geometry(true)
}
