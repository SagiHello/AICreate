import { clamp, lerp, TAU } from './circuits.js'
import { chassis } from './chassis.js'
import { blendPoint, rgb } from './geometry.js'

export const sides = [-1, 1]
export const black = '#060815',
  carbon = '#171c2e',
  graphite = '#303746',
  metal = '#8997b3',
  bright = '#d9edff',
  windowTint = '#0a1936'
export function grid(batch, us, vs, pt, paint) {
  const index = batch.xyz.length / 3
  const w = us.length
  for (let j = 0; j < vs.length; j++)
    for (let i = 0; i < w; i++) {
      const u = us[i],
        v = vs[j]
      const p = pt(u, v)
      batch._v(p, typeof paint === 'function' ? paint(u, v) : paint, i / (w - 1), j / (vs.length - 1))
      if (i && j) {
        const k = index + w * j + i
        batch.indices.push(k - w - 1, k - w, k, k - w - 1, k, k - 1)
      }
    }
}
export const steps = (n, a = 0, b = 1) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n))
export function edge(batch, points, width, col, thickness = width) {
  for (let i = 1; i < points.length; i++) batch.beam(points[i - 1], points[i], width, thickness, col)
}
export function stripe(batch, fn, n, col) {
  grid(batch, [0, 1], steps(n), (u, v) => fn(v, u), col)
}
// Shape-preserving Hermite interpolation. Zero slope at a local extremum
// keeps the rear haunch and bonnet crests independent of the cabin profile.
export function spline(keys) {
  const tangent = keys.map((p, i) =>
    p.map((v, k) => {
      const b = keys[i + 1],
        a = keys[i - 1]
      const m = a ? (v - a[k]) / (p[0] - a[0]) : 0
      const n = b ? (b[k] - v) / (b[0] - p[0]) : 0
      return !a ? n : !b ? m : m * n > 0 ? (2 * m * n) / (m + n) : 0
    })
  )
  return (val) => {
    const z = clamp(val, keys[0][0], keys.at(-1)[0])
    let i = 0
    while (i < keys.length - 2 && keys[i + 1][0] < z) i++
    const p = keys[i],
      q = keys[i + 1],
      h = q[0] - p[0],
      u = (z - p[0]) / h
    const t = u * u * (3 - 2 * u)
    return p.map(
      (v, k) => lerp(v, q[k], t) + h * u * (1 - u) * ((1 - u) * tangent[i][k] - u * tangent[i + 1][k])
    )
  }
}
// Different sections for the four chassis. Each row defines z, shoulder
// width, centreline elevation, fender crown and the lower shoulder break.
const decks = [
  [
    [-2.29, 0.927, 0.542, 0.596, 0.462],
    [-2.18, 0.974, 0.592, 0.683, 0.5],
    [-1.93, 1.003, 0.646, 0.796, 0.603],
    [-1.65, 1.016, 0.686, 0.846, 0.642],
    [-1.32, 1.018, 0.714, 0.875, 0.685],
    [-0.99, 0.998, 0.75, 0.849, 0.698],
    [-0.69, 0.975, 0.786, 0.814, 0.661],
    [-0.23, 0.961, 0.782, 0.798, 0.645],
    [0.35, 0.968, 0.762, 0.796, 0.655],
    [0.77, 1.008, 0.773, 0.872, 0.706],
    [1.27, 1.068, 0.802, 0.924, 0.737],
    [1.58, 1.061, 0.84, 0.917, 0.718],
    [1.91, 1.04, 0.86, 0.89, 0.685],
    [2.18, 1.008, 0.854, 0.86, 0.63],
    [2.29, 0.95, 0.803, 0.804, 0.577],
  ],
  [
    [-2.45, 0.988, 0.415, 0.507, 0.392],
    [-2.24, 1.028, 0.486, 0.623, 0.515],
    [-2, 1.047, 0.559, 0.751, 0.629],
    [-1.7, 1.067, 0.604, 0.865, 0.666],
    [-1.41, 1.074, 0.652, 0.891, 0.724],
    [-1.1, 1.048, 0.684, 0.861, 0.687],
    [-0.78, 1.006, 0.72, 0.796, 0.612],
    [-0.32, 0.978, 0.72, 0.766, 0.596],
    [0.29, 0.973, 0.703, 0.762, 0.576],
    [0.72, 1.018, 0.749, 0.841, 0.678],
    [1.02, 1.073, 0.81, 0.91, 0.733],
    [1.42, 1.108, 0.859, 0.966, 0.754],
    [1.91, 1.082, 0.881, 0.95, 0.732],
    [2.245, 1.056, 0.894, 0.899, 0.672],
    [2.45, 0.996, 0.827, 0.832, 0.594],
  ],
  [
    [-2.21, 0.942, 0.648, 0.665, 0.545],
    [-2.03, 0.994, 0.688, 0.729, 0.593],
    [-1.76, 1.009, 0.723, 0.809, 0.661],
    [-1.28, 1.023, 0.771, 0.861, 0.766],
    [-0.98, 0.992, 0.792, 0.829, 0.692],
    [-0.75, 0.963, 0.818, 0.815, 0.669],
    [-0.1, 0.925, 0.825, 0.815, 0.66],
    [0.53, 0.957, 0.856, 0.863, 0.692],
    [0.95, 1.008, 0.898, 0.922, 0.737],
    [1.27, 1.05, 0.925, 0.978, 0.812],
    [1.67, 1.012, 0.933, 0.951, 0.754],
    [2.04, 1.018, 0.939, 0.963, 0.737],
    [2.21, 0.959, 0.9, 0.91, 0.689],
  ],
  // Fiero: long low nose, forward glass, pinched doors and a broad rear haunch.
  [
    [-2.36, 0.939, 0.455, 0.534, 0.417],
    [-2.19, 0.994, 0.506, 0.656, 0.487],
    [-1.98, 1.021, 0.565, 0.772, 0.606],
    [-1.67, 1.048, 0.62, 0.857, 0.699],
    [-1.39, 1.055, 0.669, 0.888, 0.728],
    [-1.17, 1.042, 0.682, 0.876, 0.7],
    [-0.94, 1.013, 0.707, 0.833, 0.659],
    [-0.56, 0.971, 0.738, 0.781, 0.616],
    [-0.12, 0.952, 0.732, 0.753, 0.571],
    [0.28, 0.97, 0.725, 0.788, 0.623],
    [0.54, 1.015, 0.753, 0.864, 0.68],
    [0.94, 1.062, 0.779, 0.945, 0.775],
    [1.34, 1.082, 0.799, 0.991, 0.821],
    [1.68, 1.073, 0.825, 0.965, 0.778],
    [1.94, 1.05, 0.837, 0.89, 0.722],
    [2.14, 1.02, 0.846, 0.868, 0.681],
    [2.36, 0.963, 0.801, 0.829, 0.604],
  ],
]
// z, upper half-width, highest point on the glasshouse
const cabins = [
  [
    [-1.095, 0.756, 0.745],
    [-0.825, 0.683, 0.94],
    [-0.43, 0.614, 1.221],
    [-0.174, 0.603, 1.326],
    [0.135, 0.62, 1.355],
    [0.46, 0.64, 1.328],
    [0.78, 0.678, 1.238],
    [1.14, 0.704, 1.083],
    [1.49, 0.749, 0.924],
    [1.724, 0.807, 0.843],
  ],
  [
    [-1.335, 0.736, 0.64],
    [-1.05, 0.664, 0.846],
    [-0.67, 0.604, 1.057],
    [-0.39, 0.567, 1.179],
    [-0.168, 0.564, 1.227],
    [0.176, 0.579, 1.234],
    [0.437, 0.606, 1.209],
    [0.701, 0.652, 1.136],
    [1.315, 0.709, 0.955],
    [1.84, 0.751, 0.864],
  ],
  [
    [-0.895, 0.747, 0.793],
    [-0.55, 0.699, 1.1],
    [-0.26, 0.653, 1.301],
    [0.01, 0.648, 1.363],
    [0.55, 0.655, 1.377],
    [0.848, 0.649, 1.329],
    [1.098, 0.688, 1.21],
    [1.41, 0.737, 1.013],
    [1.63, 0.782, 0.916],
  ],
  [
    [-1.263, 0.734, 0.657],
    [-1.087, 0.696, 0.783],
    [-0.73, 0.61, 1.016],
    [-0.414, 0.562, 1.178],
    [-0.182, 0.548, 1.238],
    [0.027, 0.572, 1.251],
    [0.297, 0.594, 1.225],
    [0.503, 0.622, 1.164],
    [0.72, 0.634, 1.015],
    [0.863, 0.679, 0.871],
    [1.04, 0.698, 0.765],
  ],
]

export function contour(model) {
  const spec = chassis[model],
    profile = spline(decks[model]),
    roof = spline(cabins[model])
  const { front, rear, axles, radius } = spec
  const opening = radius + 0.045
  const at = (z) => {
    const [, w, c, h, b] = profile(z)
    // The front plan view and rear bumper both wrap around the body.
    const around = (x) =>
      z +
      (0.267 *
        (model === 1 ? 1.21 : model === 3 ? 1.35 : model === 2 ? 0.79 : 1) *
        clamp(1 - (z - front) / 0.47, 0, 1) ** 2 -
        0.233 * clamp(1 - (rear - z) / 0.45, 0, 1) ** 2) *
        Math.abs(x / w) ** 3.35
    const a = Math.min(...axles.map((pos) => Math.abs(pos - z)))
    const foot = a <= opening + 0.000001 ? radius + Math.sqrt(Math.max(0, opening ** 2 - a * a)) : 0.154
    const roll = Math.max(b, foot + 0.008)
    const arch = clamp(1 - Math.max(0, a - opening) / 0.255, 0, 1)
    const crown = Math.max(h, roll + 0.045)
    const top = (x) => {
      const u = Math.abs(x) / w
      const q = clamp((u - 0.245) / 0.509, 0, 1)
      const f = q * q * (3 - 2 * q)
      const incline = (crown - c) * f
      const drop = clamp((u - 0.754) / 0.246, 0, 1)
      const y = c + incline - (crown - roll) * drop ** (model === 1 ? 2.15 : 2.78)
      return [x, y, around(x)]
    }
    const flank = (side, t) => {
      const h = lerp(roll, foot, t)
      const waist = model === 1 ? 0.074 : model === 2 ? 0.031 : model === 3 ? 0.09 : 0.048
      const q = (1 - arch) * waist * Math.sin(t * 2.56)
      const outer = w - q + arch * 0.012 * t + (1 - arch) * (0.041 * t ** 7 - 0.037 * t)
      return [side * outer, h, around(side * w)]
    }
    return { w, c, foot, roll, top, flank, around }
  }
  // Centreline to the base of the side glass. The cabin sinks into the
  // deck at either end, so there are no exposed triangles next to pillars.
  const [z0, z1] = [cabins[model][0][0], cabins[model].at(-1)[0]]
  const glassAt = (s, z) => {
    const [, cap, elevation] = roof(z)
    const { top, w } = at(z)
    const sill = w * (model === 1 ? 0.853 : 0.884)
    const base = top(sill)[1] - 0.018
    const weight = clamp((elevation - base) / 0.33, 0, 1)
    const rim = elevation - 0.056 * weight
    const panel = (t) => [s * cap * t, elevation - 0.04 * weight * t * t - 0.016 * weight * t ** 8, z]
    const window = (t) => [
      s * (lerp(cap, sill, t) + 0.022 * weight * Math.sin(Math.PI * t)),
      lerp(rim, base, t),
      z,
    ]
    return { panel, window, cap, base }
  }
  return { ...spec, model, at, profile, opening, glassAt, z0, z1 }
}

export function shellSurfaces(parts, shape) {
  const { shell, detail, color, simple } = parts,
    { front, rear, axles, opening, at, model } = shape
  const n = simple ? 23 : 46
  const keys = [...steps(n, front, rear), ...decks[model].map((x) => x[0])]
  for (const axle of axles) {
    keys.push(axle - opening - 0.005, axle + opening + 0.005)
    for (const a of steps(simple ? 14 : 36, 0, Math.PI)) keys.push(axle + Math.cos(a) * opening)
  }
  const zs = Array.from(new Set(keys.map((x) => +x.toFixed(6)))).sort((a, b) => a - b)
  const sections = zs.map(at)
  const shoulder = simple
    ? [0, 0.41, 0.65, 0.79, 0.87, 0.94, 0.98, 1]
    : [
        0, 0.14, 0.25, 0.335, 0.42, 0.53, 0.61, 0.68, 0.724, 0.768, 0.81, 0.849, 0.883, 0.919, 0.948, 0.974,
        0.99, 1,
      ]
  for (const s of sides) {
    grid(shell, shoulder, sections, (u, a) => a.top(u * a.w * s), color)
    grid(
      shell,
      simple ? [0, 0.38, 0.72, 1] : [0, 0.06, 0.18, 0.35, 0.55, 0.74, 0.9, 0.96, 1],
      sections,
      (u, a) => a.flank(s, u),
      (u) => rgb(color, 1 - 0.42 * u ** 2)
    )
    // Narrow rolled lip with dark return into the wheel house. It follows
    // the same circular opening as the skin, including the vertical ends.
    for (const z0 of axles) {
      const track = (rad, i) => {
        const angle = Math.PI * clamp(i, 0, 1)
        const z = z0 + Math.cos(angle) * rad
        const y = i < 0 || i > 1 ? 0.157 : shape.radius + Math.sin(angle) * rad
        return [s * at(z).w, y, z]
      }
      const angles = [-0.1, ...steps(simple ? 16 : 40), 1.1]
      const radii = [-0.014, -0.008, 0.005, 0.018, 0.044, 0.062]
      const xShift = [0.004, 0.023, 0.03, 0.028, 0.012, -0.025]
      const p = (k, i) => {
        const [x, y, z] = track(opening + radii[k], i)
        return [x + s * xShift[k], y, z]
      }
      grid(shell, [1, 2, 3, 4, 5], angles, p, (k) => rgb(color, k === 1 ? 0.4 : k === 5 ? 0.87 : 1))
      grid(detail, [0, 1], angles, p, black)
      grid(
        detail,
        [0, 1],
        angles,
        (k, i) => {
          const a = p(0, i)
          return k ? [s * 0.68, a[1], a[2]] : a
        },
        black
      )
      grid(
        detail,
        [0, 1],
        angles,
        (k, i) => {
          const a = p(0, i)
          return [s * 0.684, k ? a[1] : 0.165, a[2]]
        },
        black
      )
    }
  }
  detail.box(0, 0.213, 0, 1.54, 0.214, rear - front - 0.4, black)
}

export function greenhouse(parts, shape) {
  const { model: k, glassAt, z0, z1 } = shape
  const { shell, glass, detail, accent, color, simple } = parts
  const roofStart = [-0.231, -0.34, -0.117, -0.329][k],
    roofEnd = [0.503, 0.358, 0.744, 0.34][k]
  const post = [0.482, 0.288, 0.62, 0.241][k]
  const rearPillar = [0.79, 0.467, 0.823, 0.467][k],
    rearPost = [1.15, 0.832, 1.14, 0.763][k]
  const windowFront = [-0.964, -1.148, -0.782, -1.099][k]
  for (const side of sides) {
    const line = (z) => glassAt(side, z)
    const offset = (p, o = 0.006) => [p[0] + side * o, p[1] + o * 0.46, p[2]]
    for (const [a, b, solid] of [
      [z0, roofStart, 0],
      [roofStart, roofEnd, 1],
      [roofEnd, z1, 0],
    ]) {
      const z = steps(simple ? 6 : 16, a, b)
      const w = solid ? 1 : k === 0 ? 0.929 : 0.914
      grid(
        solid && k !== 1 ? shell : glass,
        steps(simple ? 4 : 9, 0, w),
        z,
        (u, t) => line(t).panel(u),
        solid && k !== 1 ? color : windowTint
      )
      if (!solid) {
        grid(shell, [w, 0.965, 1], z, (u, t) => line(t).panel(u), color)
        stripe(
          detail,
          (v, u) => {
            const p = line(lerp(a, b, v)).panel(w - 0.024 * u)
            p[1] += 0.004
            return p
          },
          simple ? 6 : 20,
          black
        )
      }
    }
    const strips = [
      [(v) => z0, () => windowFront, false],
      [() => windowFront, (v) => post + 0.076 * v, true],
      [(v) => post + 0.076 * v, (v) => rearPillar + (rearPost - rearPillar) * v, true],
      [(v) => rearPillar + (rearPost - rearPillar) * v, () => z1, false],
    ]
    const windowV = [0, 0.058, 0.107, 0.25, 0.46, 0.71, 0.871, 0.93, 1]
    for (const [start, end, transparent] of strips) {
      const at = (u, v) => line(lerp(start(v), end(v), u)).window(v)
      const n = simple ? 6 : Math.ceil(19 * (end(0.5) - start(0.5))) + 2
      const slices = steps(n)
      if (transparent) {
        grid(shell, slices, [0, 0.063], at, color)
        grid(detail, slices, [0.063, 0.104], at, black)
        grid(
          glass,
          slices,
          windowV.slice(2, -1),
          (u, v) => at(u, ((v - 0.107) * (0.92 - 0.104)) / 0.823 + 0.104),
          windowTint
        )
        grid(detail, slices, [0.92, 0.958], at, black)
        grid(shell, slices, [0.958, 1], at, color)
        stripe(detail, (v, u) => offset(at(0.972 + u * 0.028, v)), simple ? 3 : 7, black)
        if (!simple) stripe(detail, (v, u) => offset(at(v, 0.936 + 0.011 * u)), n, graphite)
      } else grid(shell, slices, windowV, at, color)
    }
    if (!simple) {
      for (const z of [roofStart, roofEnd]) {
        stripe(
          detail,
          (v, u) => {
            const p = line(z + 0.013 * u).panel(v * 0.921)
            p[1] += 0.004
            return p
          },
          10,
          black
        )
      }
      // Upper end of the door shut line, roof gutters and a rear belt seal.
      stripe(detail, (v, u) => offset(line(lerp(windowFront, 1.18, v)).window(0.954 + 0.012 * u)), 32, carbon)
      if (k !== 1)
        stripe(
          detail,
          (v, u) => {
            const p = line(lerp(roofStart, roofEnd, v)).panel(0.866 + 0.024 * u)
            p[1] += 0.003
            return p
          },
          14,
          carbon
        )
    }
    if (!simple) {
      // Parked wiper arms follow the windshield instead of floating above it.
      const z = z0 + (k === 1 ? 0.195 : 0.166)
      const wipe = (u, v, dy) => {
        const a = line(z + 0.019 * v + 0.036 * u).panel(u * 0.847)
        a[1] += 0.012 + dy
        return a
      }
      stripe(detail, (v, u) => wipe(v, u, 0), 16, black)
      stripe(detail, (v, u) => wipe(0.059 + v * 0.43, u + 0.809 * (1 - v), 0.008), 10, graphite)
      const band = (v, u) => {
        const a = line(z - 0.029 - 0.031 * u).panel(v * 0.918)
        a[1] += 0.006
        return a
      }
      stripe(detail, band, 18, carbon)
    }
    if (k === 1) {
      // Flying buttresses straddle the exposed central glass on the V-shaped deck.
      const start = 0.366,
        end = 1.998
      const ridge = (t, u) => {
        const z = lerp(start, end, t),
          d = glassAt(side, z)
        const a = d.panel(0.942),
          b = shape.at(z).top(side * 0.895)
        const x = lerp(a[0], b[0], t) + side * (0.044 * u + 0.018)
        const y = lerp(a[1], b[1], t) + 0.078 * Math.sin(t * Math.PI)
        return [x, y - 0.034 * u * u, z]
      }
      grid(shell, [-1, -0.67, 0, 0.7, 1], steps(simple ? 8 : 20), (u, t) => ridge(t, u), color)
      for (const j of sides)
        stripe(
          detail,
          (v, u) => {
            const a = ridge(v, j)
            a[1] -= 0.092 * u
            return a
          },
          14,
          carbon
        )
      for (let j = 0; j < 6; j++) {
        const z = 0.91 + j * 0.131
        grid(
          detail,
          [0, 0.65, 1],
          [0, 0.69, 1],
          (u, v) => {
            const a = line(z + v * 0.07).panel(0.68 * u)
            a[1] += 0.006 + 0.029 * v
            return a
          },
          carbon
        )
      }
    }
    if (k === 3) {
      // Two hollow flying buttresses meet a stepped, visible engine lid.
      const bridge = (u, v) => {
        const z = 0.28 + 1.63 * v
        const top = shape.at(z).top(side * (0.568 + 0.164 * v + 0.095 * u))
        const y = 1.205 - 0.345 * v + 0.049 * Math.sin(v * Math.PI)
        return [top[0], Math.max(top[1] + 0.002, y - 0.048 * u * u), z]
      }
      grid(shell, [-1, -0.68, 0, 0.74, 1], steps(simple ? 9 : 26), bridge, color)
      for (const dir of sides)
        stripe(
          shell,
          (v, u) => {
            const p = bridge(dir, v)
            p[1] -= u * (0.037 + 0.057 * Math.sin(v * Math.PI))
            return p
          },
          18,
          dir === -1 ? carbon : rgb(color, 0.76)
        )
      const lid = (x, z, h) => {
        const p = shape.at(z).top(side * x)
        p[1] = Math.max(p[1] + 0.018, 1.023 - 0.167 * (z - 0.8)) + h
        return p
      }
      grid(
        glass,
        steps(10),
        steps(13),
        (u, v) => lid((0.46 + 0.102 * v) * u, 0.647 + v * 1.292, 0),
        '#122030'
      )
      for (let j = 0; j < 7; j++) {
        const z = 1.02 + j * 0.118
        stripe(
          detail,
          (u, v) => lid(0.063 + (0.34 + j * 0.012) * u, z + 0.049 * v - 0.054 * u, 0.015 + 0.029 * v),
          8,
          j % 3 ? carbon : graphite
        )
        if (!simple)
          stripe(
            detail,
            (u, v) => lid(0.102 + (0.292 + j * 0.012) * u, z + 0.041 + 0.01 * v - 0.049 * u, 0.047),
            10,
            j % 2 ? metal : color
          )
      }
      stripe(detail, (v, u) => lid(0.039 * u, 0.728 + 1.166 * v, 0.014), 17, carbon)
    }
    if (k === 0 && !simple) {
      // Heated glass traces with a third stop lamp in the engine cover.
      for (let i = 0; i < 7; i++)
        stripe(
          detail,
          (v, u) => {
            const p = line(0.707 + 0.1 * i + 0.004 * u).panel(v * 0.9)
            p[1] += 0.004
            return p
          },
          11,
          '#394051'
        )
    }
  }
}

export function flanks(parts, shape) {
  const { shell, detail, color, accent, simple } = parts
  const { model: k, at, axles, opening } = shape
  for (const s of sides) {
    const pt = (x, y, z) => [s * x, y, z]
    const surface = (z, u, pad = 0.006) => {
      const p = at(z).flank(s, u)
      p[0] += s * pad
      return p
    }
    const near = axles[0] + opening + 0.01,
      far = axles[1] - opening - 0.01
    const rocker = (t, u) => {
      const z = lerp(near - 0.05, far + 0.06, t)
      const x = at(z).w + 0.039 - 0.017 * Math.sin(t * Math.PI)
      return pt(
        x + (0.067 * u - 0.01),
        0.139 + 0.108 * t ** 7 + 0.058 * (1 - t) ** 7 + 0.008 * Math.sin(t * TAU),
        z
      )
    }
    grid(detail, [-1.6, 0, 0.31], steps(14), (u, v) => rocker(v, u), carbon)
    stripe(
      detail,
      (v, u) => {
        const p = rocker(v, 0.31)
        p[1] -= 0.056 * u
        return p
      },
      14,
      black
    )
    stripe(
      detail,
      (v, u) => {
        const p = rocker(v, 0.335)
        p[1] -= 0.004 + 0.014 * u
        return p
      },
      14,
      accent
    )
    grid(
      shell,
      steps(22),
      [0, 0.38, 0.82, 1],
      (v, u) => blendPoint(surface(lerp(near, far, v), 0.83), rocker(v, 0.12), u),
      color
    )
    // Sculpted duct and turbine vanes. Follow the side skin to keep the
    // negative space legible when viewed at a grazing angle.
    if (k === 3) {
      // Scalloped quarter intake. A painted blade sweeps down the door,
      // arches out from the skin, then dives into the opening behind it.
      const duct = (v, u) => {
        const z = lerp(-0.123 + 0.515 * v, far - 0.06 - 0.044 * v, u)
        const t = lerp(0.005 + 0.48 * (1 - u) ** 2, 0.776 + 0.104 * u, v)
        return surface(z, t, 0.019 + 0.088 * u * (1 - v))
      }
      grid(detail, steps(12), steps(10), duct, black)
      for (let j = 0; j < 4; j++)
        stripe(
          detail,
          (v, u) => {
            const p = duct(0.175 + j * 0.177 + u * 0.027, 0.56 + 0.397 * v)
            p[0] += s * 0.011
            return p
          },
          8,
          graphite
        )
      grid(
        shell,
        steps(19),
        [0, 0.18, 0.5, 0.84, 1],
        (v, u) => {
          const t = 0.87 - 0.85 * v * v + u * (0.057 + 0.081 * v)
          return surface(
            lerp(near + 0.07, far - 0.029, v),
            t,
            0.027 + v * v * 0.122 + 0.018 * Math.sin(Math.PI * u)
          )
        },
        color
      )
      stripe(
        detail,
        (v, u) =>
          surface(
            lerp(near + 0.07, far - 0.029, v),
            0.916 - 0.811 * v * v + 0.021 * u,
            0.039 + 0.133 * v * v
          ),
        26,
        carbon
      )
    } else if (k !== 0) {
      const a = k === 1 ? -0.152 : 0.246,
        b = far - 0.003
      const scoop = (v, u) => {
        const z = lerp(a + 0.32 * (1 - v), b - 0.045 * v, u)
        return surface(z, lerp(0.03 + 0.59 * (1 - u) ** 2, 0.912, v), 0.016 + 0.038 * u * (1 - v))
      }
      grid(detail, steps(9), steps(8), (u, v) => scoop(v, u), black)
      for (let j = 0; j < 4; j++) {
        stripe(
          detail,
          (t, u) => {
            const p = scoop(0.213 + 0.175 * j + 0.047 * u, 0.585 + 0.383 * t)
            p[0] += s * 0.009
            return p
          },
          7,
          j === 3 ? graphite : carbon
        )
      }
      stripe(
        shell,
        (t, u) => {
          const p = scoop(t, 1 - 0.066 * u)
          p[0] += s * 0.022
          return p
        },
        10,
        rgb(color, 0.81)
      )
      if (k === 1) {
        stripe(
          shell,
          (v, u) => {
            const z = lerp(a - 0.45, far, v)
            return surface(z, 0.934 - (0.693 * v ** 2 + 0.123 * u * v), 0.057 + 0.022 * u)
          },
          18,
          color
        )
        stripe(
          detail,
          (v, u) => surface(lerp(a - 0.45, far, v), 0.94 - 0.691 * v * v + 0.025 * u, 0.063),
          18,
          accent
        )
      }
    }
    const seam = (points) => {
      const path = spline(points)
      stripe(
        detail,
        (t, u) => {
          const [, z, a] = path(t)
          return surface(z + 0.009 * u, a, 0.009)
        },
        simple ? 6 : 18,
        black
      )
    }
    seam([
      [0, near + 0.11, 0.015],
      [0.3, near + 0.087, 0.39],
      [0.7, near + 0.132, 0.8],
      [1, near + 0.25, 0.922],
    ])
    seam([
      [0, k === 1 ? 0.405 : 0.58, 0],
      [0.25, k === 1 ? 0.237 : 0.567, 0.177],
      [0.67, k === 0 ? 0.59 : 0.2, 0.73],
      [1, k === 0 ? 0.536 : 0.087, 0.93],
    ])
    if (!simple) {
      // Razor-thin light catch on the door waist, flush latch and release.
      stripe(
        detail,
        (t, u) => surface(lerp(near + 0.1, 0.565, t), 0.165 + 0.012 * u - 0.062 * t, 0.006),
        20,
        rgb(color, 0.36)
      )
      const z = k === 1 ? 0.23 : k === 3 ? 0.1 : 0.395
      stripe(detail, (v, u) => surface(z + 0.159 * v, 0.077 + 0.055 * u, 0.012), 6, black)
      stripe(detail, (v, u) => surface(z + 0.012 + 0.126 * v, 0.081 + 0.032 * u, 0.017), 5, metal)
    }
    if (k === 0 || k === 2) {
      const length = k === 2 ? 0.928 : 1.259
      for (let i = 0; i < 2; i++) {
        stripe(
          detail,
          (t, u) => {
            const z = near + 0.066 + t * length
            return surface(z, 0.761 + i * 0.076 + u * (i ? 0.021 : 0.054) - 0.038 * t, 0.012)
          },
          17,
          i ? accent : carbon
        )
      }
      for (let i = 0; i < 3; i++) {
        stripe(
          detail,
          (v, u) => surface(near + 0.11 + 0.077 * i + 0.046 * u + v * 0.095, 0.6 + v * 0.24, 0.016),
          8,
          i === 1 ? accent : graphite
        )
      }
    }
    // Streamlined mirror housing with a separate black stem and silver insert.
    const pos = k === 1 ? -0.713 : k === 3 ? -0.738 : -0.607
    const c = at(pos).w + 0.086
    const y = k === 1 ? 0.886 : k === 3 ? 0.911 : 0.948
    detail.beam(pt(0.806, y - 0.139, pos + 0.092), pt(c - 0.022, y - 0.023, pos), 0.044, 0.029, black, true)
    const mirror = (theta, u) => {
      const q = Math.cos(theta),
        v = Math.sin(theta)
      const radius = Math.sqrt(Math.max(0, 1 - u * u))
      return pt(
        c + 0.114 * q * radius + 0.017 * u,
        y + 0.052 * v * radius,
        pos + 0.103 * u + 0.028 * q * radius
      )
    }
    grid(shell, steps(simple ? 8 : 20, 0, TAU), [-1, -0.91, -0.66, -0.35, 0, 0.33, 0.52], mirror, (theta) =>
      Math.sin(theta) < -0.05 ? carbon : color
    )
    grid(detail, steps(18, 0, TAU), [0.515, 0.679], mirror, black)
    grid(
      detail,
      steps(18, 0, TAU),
      [0, 0.941],
      (theta, u) => blendPoint(pt(c + 0.012, y, pos + 0.068), mirror(theta, 0.68), u),
      '#94b1d2'
    )
    if (!simple)
      edge(
        detail,
        [pt(c + 0.052, y - 0.006, pos - 0.073), pt(c + 0.109, y - 0.003, pos + 0.007)],
        0.009,
        accent
      )
  }
}
