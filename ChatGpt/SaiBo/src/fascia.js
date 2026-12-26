import { lerp, TAU, clamp } from './circuits.js'
import { rgb, blendPoint } from './geometry.js'
import { sides, steps, stripe, grid, edge, black, carbon, graphite, metal, bright } from './coachwork.js'

const red = '#ff0732',
  hot = '#ffbbb5',
  cold = '#adfaff',
  white = '#fcffff'
const ellipse = (cx, cy, rx, ry, n = 24) =>
  steps(n, 0, TAU)
    .slice(0, -1)
    .map((t) => [cx + rx * Math.cos(t), cy + ry * Math.sin(t)])
// Radius-blended 2D contours draped over the stamped metal. Layers share
// a centre line, unlike flat decals which intersect a curved bumper.
function rounded(poly, f = 0.16, steps = 3) {
  const path = []
  const between = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i],
      a = between(p, poly[(poly.length + i - 1) % poly.length], f),
      b = between(p, poly[(i + 1) % poly.length], f)
    for (let j = 0; j <= steps; j++) {
      const t = j / steps
      path.push(between(between(a, p, t), between(p, b, t), t))
    }
  }
  return path
}
function inset(batch, fn, points, depth, col, scale = 1, inside = 0) {
  const n = points.length
  const center = points.reduce((a, b) => [a[0] + b[0] / n, a[1] + b[1] / n], [0, 0])
  const ring = (xy, u) => fn(lerp(center[0], xy[0], u), lerp(center[1], xy[1], u), depth)
  const path = [...points, points[0]]
  grid(batch, path, inside ? [inside, scale] : [0, 0.34 * scale, 0.67 * scale, scale], ring, col)
}

export function fascias(parts, shape) {
  const { shell, detail, lamps, color, accent, simple } = parts
  const { model: k, at, front, rear } = shape
  const gt = k === 0,
    hyper = k === 1,
    fiero = k === 3,
    mist = k === 2
  function end(direction) {
    const section = at(direction < 0 ? front : rear)
    const { w, top, around } = section
    const face = (x, y, d = 0) => [
      x,
      y,
      around(x) + direction * (d + 0.031 * Math.sin((y - 0.142) * 5.5) * (1 - (x / w) ** 6)),
    ]
    const border = simple ? 14 : 34
    for (const side of sides) {
      const xs = steps(border, 0, w)
      grid(
        shell,
        xs,
        [0, 0.052, 0.16, 0.38, 0.6, 0.82, 0.93, 0.985, 1],
        (x, t) => {
          const [a, b, c] = top(side * x)
          const p = face(a, lerp(0.146, b, t))
          p[2] = lerp(p[2], c, t ** 6)
          p[0] *= 1 + 0.006 * (1 - t) ** 4
          return p
        },
        (x, t) => rgb(color, 0.42 + 0.58 * Math.min(1, t * 1.72))
      )
      const lip = (v, u) => {
        const x = w * v * 1.054
        const outer = 0.134 + 0.04 * v ** 9
        return face(side * x, outer, 0.044 + u * 0.097)
      }
      stripe(detail, lip, border, carbon)
      stripe(
        detail,
        (v, u) => {
          const p = lip(v, 1)
          p[1] -= u * 0.049
          return p
        },
        border,
        black
      )
      stripe(
        detail,
        (v, u) => {
          const p = lip(v, 1.025)
          p[1] -= u * 0.012 + 0.003
          return p
        },
        border,
        gt && direction > 0 ? graphite : accent
      )
      stripe(detail, (v, u) => blendPoint(lip(v, 0), face(side * v * w, 0.214, -0.039), u), border, black)
    }
    // Close the splitter returns all the way to the wheel opening.
    for (const s of sides) {
      const z0 =
        direction < 0 ? shape.axles[0] - shape.opening - 0.018 : shape.axles[1] + shape.opening + 0.018
      const from = around(w) + direction * 0.047
      const fin = (u, v) => {
        const z = lerp(from, z0, v)
        const x = lerp(w * 1.054, at(z).w + 0.03, v)
        return [s * (x - 0.108 * u), 0.146 + 0.032 * (1 - v) ** 3 - 0.029 * u, z]
      }
      grid(detail, [0, 0.32, 0.8, 1], steps(9), fin, carbon)
      stripe(
        detail,
        (v, u) => {
          const p = fin(0, v)
          p[1] -= 0.075 * u
          return p
        },
        9,
        black
      )
      stripe(
        detail,
        (v, u) => {
          const p = fin(0, v)
          p[0] += s * 0.003
          p[1] -= 0.047 + u * 0.011
          return p
        },
        9,
        accent
      )
    }
    return face
  }
  const nose = end(-1),
    tail = end(1)
  // End points carry their own heights. The hot filament lies just under
  // the centre of a wider coloured lens and follows the complete curve.
  function trace(batch, fn, xy, depth, h, c, n = 10) {
    for (let i = 1; i < xy.length; i++) {
      const [x, y] = xy[i - 1],
        [a, b] = xy[i]
      const norm = Math.max(0.001, Math.hypot(a - x, b - y))
      const segments = Math.max(1, Math.ceil(norm * n))
      stripe(
        batch,
        (t, u) =>
          fn(
            lerp(x, a, t) + ((u - 0.5) * h * (y - b)) / norm,
            lerp(y, b, t) + ((u - 0.5) * h * (a - x)) / norm,
            depth
          ),
        segments,
        c
      )
    }
  }
  function vents(fn, poly, lines) {
    const rim = rounded(poly, 0.17, simple ? 1 : 4)
    inset(detail, fn, rim, 0.034, graphite)
    inset(detail, fn, rim, 0.041, black, 0.94)
    if (!simple) for (const [a, b] of lines) trace(detail, fn, [a, b], 0.05, 0.011, graphite)
  }

  const brace = hyper ? 0.506 : fiero ? 0.526 : mist ? 0.424 : 0.446
  const intake = rounded(
    [
      [-brace, 0.177],
      [-brace + 0.096, gt ? 0.394 : 0.327],
      [brace - 0.096, gt ? 0.394 : 0.327],
      [brace, 0.177],
    ],
    0.124
  )
  inset(detail, nose, intake, 0.051, black)
  if (!simple)
    for (let i = -16; i <= 16; i++) {
      const x = (i * (brace - 0.013)) / 16
      trace(
        detail,
        nose,
        [
          [x, 0.18],
          [x * 0.77, gt ? 0.382 : 0.315],
        ],
        0.058,
        0.005,
        graphite
      )
    }
  trace(
    detail,
    nose,
    [
      [-brace + 0.025, 0.202],
      [brace - 0.025, 0.202],
    ],
    0.073,
    0.015,
    carbon
  )
  for (const s of sides) {
    const f = (x, y, d) => nose(s * x, y, d)
    const r = (x, y, d) => tail(s * x, y, d)
    const hood = (x, z, dy = 0.005) => {
      const a = at(z),
        p = a.top(x * s)
      p[1] += dy
      return p
    }
    if (fiero) {
      const bucket = rounded(
        [
          [0.493, -2.223],
          [0.874, -2.183],
          [0.927, -1.799],
          [0.834, -1.895],
          [0.708, -2.074],
          [0.537, -2.139],
        ],
        0.14
      )
      inset(detail, hood, bucket, 0.016, graphite)
      inset(detail, hood, bucket, 0.024, black, 0.94)
      const eyebrow = [
        [0.521, -2.189],
        [0.858, -2.145],
        [0.895, -1.917],
      ]
      trace(detail, hood, eyebrow, 0.039, 0.041, cold, 27)
      trace(detail, hood, eyebrow, 0.044, 0.017, white, 27)
      for (let j = 0; j < 4; j++) {
        const x = 0.605 + j * 0.067
        trace(
          detail,
          hood,
          [
            [x, -2.135 + 0.012 * j],
            [x + 0.033, -2.113 + 0.015 * j],
          ],
          0.038,
          0.023,
          white
        )
      }
      const scoop = rounded(
        [
          [0.041, -2.031],
          [0.416, -2.009],
          [0.376, -1.804],
          [0.143, -1.906],
        ],
        0.22
      )
      inset(detail, hood, scoop, 0.012, carbon)
      inset(detail, hood, scoop, 0.016, black, 0.87)
      trace(
        detail,
        hood,
        [
          [0.063, -2.004],
          [0.397, -1.967],
        ],
        0.021,
        0.013,
        graphite
      )
      trace(
        detail,
        hood,
        [
          [0.436, -2.098],
          [0.457, -1.733],
          [0.577, -1.358],
        ],
        0.007,
        0.019,
        rgb(color, 0.58),
        28
      )
      vents(
        f,
        [
          [0.465, 0.166],
          [0.516, 0.347],
          [0.881, 0.452],
          [0.915, 0.173],
        ],
        steps(4, 0.562, 0.831).map((x) => [
          [x, 0.195],
          [x + 0.039, 0.277 + 0.21 * (x - 0.52)],
        ])
      )
      trace(
        detail,
        f,
        [
          [0.47, 0.171],
          [0.664, 0.247],
          [0.879, 0.402],
        ],
        0.066,
        0.029,
        rgb(color, 0.78),
        26
      )
      trace(
        detail,
        f,
        [
          [0.617, 0.229],
          [0.824, 0.2],
          [0.903, 0.261],
        ],
        0.074,
        0.012,
        accent
      )
    } else if (gt) {
      // Elliptical projector buckets set into the raised fender tops.
      const oval = ellipse(0.767, -2.016, 0.164, 0.224, simple ? 18 : 52)
      inset(detail, hood, oval, 0.009, graphite)
      inset(detail, hood, oval, 0.014, black, 0.938)
      inset(detail, hood, oval, 0.019, '#456481', 0.873, 0.785)
      inset(detail, hood, oval, 0.022, white, 0.85, 0.777)
      inset(detail, hood, oval, 0.023, '#0c1c32', 0.765)
      inset(detail, hood, ellipse(0.767, -2.012, 0.073, 0.094), 0.027, '#384f64')
      inset(detail, hood, ellipse(0.767, -2.012, 0.052, 0.074), 0.031, '#081429')
      inset(detail, hood, ellipse(0.767, -2.025, 0.036, 0.033), 0.037, bright)
      for (const y of [-1, 1])
        for (const x of [-1, 1]) {
          const z = -2.01 + y * 0.077,
            a = 0.766 + x * 0.077
          trace(
            detail,
            hood,
            [
              [a - 0.021, z],
              [a + 0.021, z],
            ],
            0.041,
            0.028,
            cold
          )
        }
      vents(
        f,
        [
          [0.446, 0.173],
          [0.393, 0.408],
          [0.846, 0.456],
          [0.879, 0.214],
        ],
        steps(4, 0.217, 0.39).map((y) => [
          [0.466, y],
          [0.823, y + 0.014],
        ])
      )
      trace(
        detail,
        f,
        [
          [0.498, 0.474],
          [0.816, 0.498],
        ],
        0.045,
        0.032,
        black
      )
      trace(
        detail,
        f,
        [
          [0.52, 0.478],
          [0.795, 0.497],
        ],
        0.055,
        0.012,
        white
      )
      // Twin extractor vents at the top of a low central hood.
      const scoop = rounded(
        [
          [0.071, -1.893],
          [0.361, -1.844],
          [0.303, -1.616],
          [0.09, -1.669],
        ],
        0.14
      )
      inset(detail, hood, scoop, 0.009, graphite)
      inset(detail, hood, scoop, 0.014, black, 0.915)
      for (let i = 0; i < 3; i++)
        trace(
          detail,
          hood,
          [
            [0.097, -1.84 + 0.066 * i],
            [0.319, -1.802 + 0.066 * i],
          ],
          0.02,
          0.019,
          carbon
        )
    } else if (hyper) {
      // Swept, forked daytime runners with separate matrix cells down
      // the outside shoulder and a narrow illuminated brow.
      const optic = rounded(
        [
          [0.304, -2.188],
          [0.888, -2.127],
          [0.988, -1.696],
          [0.84, -1.902],
          [0.586, -1.981],
        ],
        0.117
      )
      inset(detail, hood, optic, 0.018, black)
      const spine = [
        [0.369, -2.149],
        [0.854, -2.086],
        [0.974, -1.777],
      ]
      trace(detail, hood, spine, 0.036, 0.046, cold, 20)
      trace(detail, hood, spine, 0.04, 0.017, white, 22)
      trace(
        detail,
        hood,
        [
          [0.81, -2.084],
          [0.682, -2.012],
          [0.526, -2.047],
        ],
        0.035,
        0.022,
        white
      )
      for (let j = 0; j < 8; j++) {
        const x = 0.608 + 0.029 * j
        trace(
          detail,
          hood,
          [
            [x, -2.079 + j * 0.008],
            [x + 0.011, -2.046 + j * 0.009],
          ],
          0.041,
          0.012,
          bright
        )
      }
      vents(
        f,
        [
          [0.55, 0.168],
          [0.433, 0.318],
          [0.921, 0.451],
          [0.886, 0.215],
        ],
        []
      )
      for (let j = 0; j < 6; j++) {
        const x = 0.741 + 0.026 * j
        trace(
          detail,
          f,
          [
            [x - 0.083, 0.22],
            [x, 0.341 + 0.011 * j],
          ],
          0.066,
          0.015,
          j === 5 ? accent : metal
        )
      }
      trace(
        detail,
        f,
        [
          [0.901, 0.407],
          [0.642, 0.264],
          [0.786, 0.175],
        ],
        0.077,
        0.025,
        cold
      )
      const slot = rounded(
        [
          [0.035, -2.019],
          [0.461, -1.858],
          [0.33, -1.412],
          [0.096, -1.803],
        ],
        0.16
      )
      inset(detail, hood, slot, 0.01, carbon)
      inset(detail, hood, slot, 0.015, black, 0.85)
      trace(
        detail,
        hood,
        [
          [0.054, -2.017],
          [0.439, -1.851],
        ],
        0.026,
        0.022,
        accent
      )
    } else {
      // Mist: an intersecting V frame around a tall, two-storey grille.
      const centre = rounded(
        [
          [-0.021, 0.276],
          [0.263, 0.276],
          [0.447, 0.606],
          [0, 0.582],
        ],
        0.095
      )
      inset(detail, f, centre, 0.056, carbon)
      inset(detail, f, centre, 0.059, black, 0.944)
      for (const y of [0.335, 0.396, 0.46, 0.519])
        trace(
          detail,
          f,
          [
            [0, y],
            [0.245 + (y - 0.316) * 0.495, y],
          ],
          0.062,
          0.009,
          graphite,
          16
        )
      trace(
        detail,
        f,
        [
          [0, 0.309],
          [0.267, 0.309],
          [0.43, 0.591],
        ],
        0.071,
        0.047,
        metal,
        25
      )
      trace(
        detail,
        f,
        [
          [0, 0.348],
          [0.267, 0.348],
          [0.425, 0.606],
        ],
        0.081,
        0.013,
        bright,
        25
      )
      trace(
        detail,
        f,
        [
          [0, 0.461],
          [0.355, 0.46],
        ],
        0.083,
        0.058,
        graphite
      )
      trace(
        detail,
        f,
        [
          [0, 0.488],
          [0.353, 0.482],
        ],
        0.088,
        0.009,
        metal
      )
      const bar = rounded(
        [
          [0.405, 0.457],
          [0.467, 0.602],
          [0.89, 0.638],
          [0.842, 0.458],
        ],
        0.16
      )
      inset(detail, f, bar, 0.043, black)
      trace(
        detail,
        f,
        [
          [0.454, 0.551],
          [0.87, 0.604],
          [0.816, 0.493],
        ],
        0.058,
        0.021,
        cold
      )
      for (let j = 0; j < 3; j++) {
        const x = 0.432 + j * 0.114
        trace(
          detail,
          f,
          [
            [x, 0.468 + 0.012 * j],
            [x + 0.072, 0.472 + 0.012 * j],
          ],
          0.062,
          0.032,
          white
        )
      }
      vents(
        f,
        [
          [0.482, 0.164],
          [0.448, 0.369],
          [0.844, 0.414],
          [0.927, 0.173],
        ],
        steps(3, 0.208, 0.326).map((y) => [
          [0.51, y],
          [0.808, y + 0.018],
        ])
      )
      trace(
        detail,
        f,
        [
          [0.838, 0.428],
          [0.921, 0.232],
        ],
        0.063,
        0.024,
        accent
      )
      const cooling = rounded(
        [
          [0.24, -1.824],
          [0.473, -1.749],
          [0.424, -1.312],
          [0.279, -1.468],
        ],
        0.106
      )
      inset(detail, hood, cooling, 0.008, graphite)
      inset(detail, hood, cooling, 0.011, black, 0.866)
      for (let i = 0; i < 4; i++)
        trace(
          detail,
          hood,
          [
            [0.272 + 0.007 * i, -1.763 + i * 0.079],
            [0.453 - i * 0.008, -1.689 + i * 0.079],
          ],
          0.024,
          0.024,
          graphite
        )
      const lens = rounded(
        [
          [0.532, -2.179],
          [0.842, -2.158],
          [0.921, -1.773],
          [0.818, -1.843],
        ],
        0.12
      )
      inset(detail, hood, lens, 0.009, black)
      trace(
        detail,
        hood,
        [
          [0.563, -2.17],
          [0.846, -2.104],
          [0.896, -1.846],
        ],
        0.018,
        0.024,
        cold,
        23
      )
    }
    if (!simple) {
      // A small forged marque of our own on the hood and boot lid.
      const z0 = front + (gt ? 0.202 : 0.147)
      const symbol = [
        [0.009, z0 + 0.062],
        [0.093, z0 - 0.046],
        [0.046, z0 - 0.036],
        [0, z0 + 0.007],
      ]
      inset(detail, hood, symbol, 0.011, black)
      inset(detail, hood, symbol, 0.015, metal, 0.8)
      inset(detail, hood, symbol, 0.022, accent, 0.58)
      if (gt) {
        const mark = [
          [0.003, 0.619],
          [0.065, 0.566],
          [0.033, 0.57],
          [0, 0.592],
        ]
        inset(detail, r, mark, 0.065, carbon)
        inset(detail, r, mark, 0.068, bright, 0.7)
      }
    }
    const seam = gt ? 0.478 : hyper || fiero ? 0.452 : 0.606
    const finish = gt ? -1.058 : hyper || fiero ? -1.312 : -0.893
    trace(
      detail,
      hood,
      [
        [seam * 0.813, front + 0.041],
        [seam, front + 0.432],
        [seam + 0.11, finish],
      ],
      0.007,
      0.008,
      graphite,
      22
    )
    if (!simple) {
      trace(
        detail,
        hood,
        [
          [seam + 0.11, finish],
          [0.18, finish - 0.042],
          [0, finish - 0.04],
        ],
        0.008,
        0.008,
        carbon,
        16
      )
      for (let j = 0; j < (gt ? 5 : 3); j++) {
        const z = shape.axles[0] + 0.012 + j * 0.071
        trace(
          detail,
          hood,
          [
            [0.793, z + 0.018],
            [0.936, z - 0.024],
          ],
          0.014,
          0.032,
          black,
          24
        )
        trace(
          detail,
          hood,
          [
            [0.836, z + 0.026],
            [0.923, z + 0.004],
          ],
          0.018,
          0.006,
          metal
        )
      }
    }
    // Continuous rear mask with recesses, a layered diffuser and a
    // different tail signature for each model.
    const mask = fiero
      ? [
          [0, 0.601],
          [0, 0.755],
          [0.473, 0.768],
          [0.941, 0.79],
          [0.903, 0.508],
          [0.765, 0.45],
          [0.615, 0.563],
          [0.376, 0.612],
        ]
      : gt
        ? [
            [0, 0.636],
            [0, 0.775],
            [0.729, 0.78],
            [0.924, 0.74],
            [0.879, 0.628],
            [0.72, 0.584],
            [0.347, 0.635],
          ]
        : hyper
          ? [
              [0, 0.597],
              [0, 0.785],
              [0.93, 0.781],
              [0.859, 0.443],
              [0.684, 0.484],
              [0.462, 0.608],
            ]
          : [
              [0, 0.577],
              [0, 0.833],
              [0.794, 0.832],
              [0.894, 0.747],
              [0.872, 0.531],
              [0.537, 0.52],
            ]
    const lens = rounded(
      mask.map(([x, y]) => [x === 0 ? -0.024 : x, y]),
      0.084
    )
    inset(detail, r, lens, 0.042, '#260b1a')
    inset(detail, r, lens, 0.048, black, 0.969)
    if (fiero) {
      // Twin elongated jewel lenses recessed into a black negative space.
      for (let j = 0; j < 2; j++) {
        const x = 0.333 + j * 0.292,
          y = 0.672 + j * 0.027
        const jewel = rounded(
          [
            [x, y - 0.051],
            [x + 0.012, y + 0.046],
            [x + 0.255, y + 0.067],
            [x + 0.251, y - 0.017],
            [x + 0.17, y - 0.043],
          ],
          0.284,
          4
        )
        inset(detail, r, jewel, 0.054, graphite, 1.09)
        inset(lamps, r, jewel, 0.064, red, 1, 0.59)
        inset(lamps, r, jewel, 0.069, hot, 0.833, 0.725)
        inset(detail, r, jewel, 0.073, black, 0.54)
        trace(
          lamps,
          r,
          [
            [x + 0.074, y],
            [x + 0.189, y + 0.014],
          ],
          0.077,
          0.013,
          red
        )
      }
      trace(
        lamps,
        r,
        [
          [0, 0.717],
          [0.217, 0.717],
        ],
        0.067,
        0.023,
        red
      )
      trace(
        detail,
        r,
        [
          [0.262, 0.554],
          [0.565, 0.486],
          [0.724, 0.368],
          [0.901, 0.411],
        ],
        0.051,
        0.013,
        metal,
        23
      )
      vents(
        r,
        [
          [0.367, 0.244],
          [0.404, 0.459],
          [0.827, 0.411],
          [0.875, 0.214],
        ],
        steps(5, 0.531, 0.806).map((x) => [
          [x, 0.247],
          [x + 0.026, 0.357],
        ])
      )
    } else if (gt) {
      const line = [
        [0, 0.725],
        [0.65, 0.725],
        [0.883, 0.701],
        [0.83, 0.649],
        [0.68, 0.638],
        [0.463, 0.665],
      ]
      trace(lamps, r, line, 0.066, 0.036, red, 24)
      trace(lamps, r, line, 0.071, 0.012, hot, 28)
      for (let j = 0; j < 12; j++) {
        const x = 0.48 + 0.03 * j
        trace(
          lamps,
          r,
          [
            [x, 0.688],
            [x + 0.013, 0.657 + 0.016 * Math.cos(j * 0.31)],
          ],
          0.069,
          0.013,
          red
        )
      }
      trace(
        detail,
        r,
        [
          [0.068, 0.594],
          [0.476, 0.566],
          [0.795, 0.521],
        ],
        0.046,
        0.018,
        graphite
      )
      vents(
        r,
        [
          [0.585, 0.276],
          [0.607, 0.454],
          [0.892, 0.491],
          [0.851, 0.314],
        ],
        steps(3, 0.316, 0.419).map((y) => [
          [0.632, y],
          [0.844, y + 0.034],
        ])
      )
      trace(
        lamps,
        r,
        [
          [0.648, 0.448],
          [0.842, 0.475],
        ],
        0.06,
        0.014,
        red
      )
    } else if (hyper) {
      const line = [
        [0, 0.678],
        [0.408, 0.678],
        [0.505, 0.743],
        [0.882, 0.73],
        [0.753, 0.513],
      ]
      trace(lamps, r, line, 0.061, 0.033, red, 26)
      trace(lamps, r, line, 0.065, 0.012, hot, 26)
      trace(
        lamps,
        r,
        [
          [0.756, 0.515],
          [0.574, 0.613],
          [0.72, 0.712],
        ],
        0.074,
        0.019,
        red
      )
      for (let j = 0; j < 13; j++) {
        const x = 0.134 + 0.048 * j,
          y = 0.752 - 0.034 * Math.cos(j * 0.34)
        trace(
          lamps,
          r,
          [
            [x - 0.023, y - 0.034],
            [x, y - 0.001],
          ],
          0.071,
          0.011,
          j > 9 ? hot : red
        )
      }
      for (let j = 0; j < 4; j++) {
        trace(
          detail,
          r,
          [
            [0.872 - 0.044 * j, 0.256],
            [0.906 - 0.044 * j, 0.425],
          ],
          0.05,
          0.029,
          carbon
        )
      }
    } else {
      for (const x of [0.475, 0.748]) {
        const rad = x > 0.6 ? 0.131 : 0.108
        const circle = ellipse(x, 0.681, rad, rad, simple ? 16 : 40)
        inset(detail, r, circle, 0.056, graphite)
        inset(lamps, r, circle, 0.065, red, 0.95, 0.578)
        inset(lamps, r, circle, 0.067, hot, 0.833, 0.759)
        inset(detail, r, circle, 0.07, black, 0.54)
        inset(lamps, r, circle, 0.072, red, 0.346, 0.225)
      }
      trace(
        lamps,
        r,
        [
          [0, 0.764],
          [0.309, 0.764],
          [0.363, 0.73],
        ],
        0.06,
        0.017,
        red
      )
      vents(
        r,
        [
          [0.689, 0.266],
          [0.684, 0.486],
          [0.867, 0.474],
          [0.834, 0.256],
        ],
        steps(4, 0.299, 0.416).map((y) => [
          [0.709, y],
          [0.818, y],
        ])
      )
    }
    trace(
      detail,
      r,
      [
        [0, 0.396],
        [0.329, 0.396],
        [0.607, 0.209],
        [0.888, 0.228],
      ],
      0.063,
      0.027,
      carbon
    )
    trace(
      detail,
      r,
      [
        [0.319, 0.376],
        [0.572, 0.184],
        [0.85, 0.195],
      ],
      0.07,
      0.012,
      accent
    )
    const x0 = gt ? 0.166 : hyper ? 0.503 : fiero ? 0.367 : 0.527,
      cy = hyper ? 0.347 : fiero ? 0.35 : 0.267
    const duct = rounded(
      [
        [0, 0.128],
        [0, 0.381],
        [0.306, 0.382],
        [0.597, 0.206],
        [0.918, 0.244],
        [0.921, 0.122],
      ],
      0.063
    )
    inset(detail, r, duct, 0.059, carbon)
    if (!simple)
      for (let j = 0; j < 11; j++) {
        const x = 0.066 * j + 0.032
        trace(
          detail,
          r,
          [
            [x, 0.148],
            [x + 0.03, 0.17 + 0.149 * clamp(1.45 - 2 * x, 0, 1)],
          ],
          0.067,
          0.012,
          black
        )
      }
    for (const x of [gt ? 0.386 : 0.199, gt ? 0.567 : 0.332, 0.714, 0.882]) {
      const a = r(x, 0.076, 0.206),
        b = r(x, 0.224, 0.1),
        c = r(x, 0.107, -0.336)
      detail.quad(a, b, c, r(x, 0.062, -0.226), graphite)
      detail.beam(a, b, 0.019, 0.022, x === 0.882 ? accent : black)
      detail.beam(a, c, 0.021, 0.017, black)
    }
    for (let i = 0; i < (gt ? 0 : simple ? 1 : 3); i++) {
      const y = 0.229 + i * 0.049
      trace(
        detail,
        r,
        [
          [0.738, y],
          [0.872, y + 0.017],
        ],
        0.044,
        0.012,
        black
      )
    }
    // Rolled nickel lips, a bevelled inner bore and a dark recessed core.
    for (const centerX of mist ? [x0, 0.744] : [x0]) {
      const ring = (theta, j) => {
        const rx =
          [0.115, 0.119, 0.12, 0.112, 0.104, 0.098, 0.094, 0.089][j] * (hyper ? 1.36 : mist ? 0.816 : 1)
        const dy = Math.sin(theta) * rx * (hyper ? 0.596 : 0.915)
        const dx = Math.cos(theta) * rx
        return r(centerX + dx, cy + dy, [0.055, 0.115, 0.133, 0.146, 0.15, 0.145, 0.132, 0.075][j])
      }
      const angles = steps(simple ? 16 : 36, 0, TAU)
      grid(detail, angles, [0, 1, 2, 3, 4, 5, 6, 7], ring, (t, j) => {
        const gleam = 0.52 + 0.36 * Math.sin(t) + 0.11 * Math.sin(t * 4)
        return rgb(
          [black, '#536481', '#848ca7', bright, metal, '#38415b', carbon, black][j],
          j > 4 ? 0.61 : gleam
        )
      })
      grid(detail, angles, [0, 1], (t, j) => (j ? ring(t, 7) : r(centerX, cy, 0.076)), black)
    }
  }
  trace(
    lamps,
    tail,
    [
      [-0.118, 0.377],
      [0.118, 0.377],
    ],
    0.086,
    0.021,
    red
  )
  // Machined plate mount with an inset frame.
  const plate = rounded(
    [
      [-0.255, 0.424],
      [-0.255, 0.55],
      [0.255, 0.55],
      [0.255, 0.424],
    ],
    0.087
  )
  inset(detail, tail, plate, 0.047, metal)
  inset(detail, tail, plate, 0.052, black, 0.969)
  return {
    face: tail,
    port: [
      gt ? 0.166 : hyper ? 0.503 : fiero ? 0.367 : 0.527,
      hyper ? 0.347 : fiero ? 0.35 : 0.267,
      rear + 0.19,
    ],
  }
}

export function aero(parts, shape) {
  const { shell, detail, wing, color, accent, simple } = parts
  const { model: k, rear, at } = shape
  const span = [1.111, 1.065, 0.972, 0.911][k],
    h = [1.304, 1.054, 1.198, 0.874][k]
  const gt = k === 0,
    hyper = k === 1,
    baseZ = rear - (gt ? 0.16 : hyper ? 0.254 : 0.115)
  for (const s of sides) {
    const p = (x, y, z) => [s * x, y, z]
    const fin = (u, v) => {
      const x = span * u,
        y = h + u ** 4 * (gt ? 0.035 : hyper ? 0.082 : 0.029)
      return p(
        x,
        y + 0.043 * Math.sin(Math.PI * v) + 0.033 * v ** 3,
        baseZ + v * (gt ? 0.268 : 0.237) + 0.103 * u ** 2 - (gt ? 0.172 : 0.137)
      )
    }
    if (k === 2) {
      grid(shell, steps(22), steps(9), fin, color)
      stripe(detail, (u, v) => blendPoint(fin(u, 1), [s * span * u, h - 0.023, fin(u, 1)[2]], v), 22, carbon)
      stripe(
        detail,
        (u, v) => {
          const a = fin(u, 0.147 + 0.679 * v)
          a[1] += 0.006
          return a
        },
        21,
        graphite
      )
      const support = (v, u) => {
        const x = 0.675 + 0.076 * v,
          z = rear - 0.333 + 0.167 * v + u * 0.143
        return p(x, lerp(at(z).top(s * x)[1], h + 0.028, v), z)
      }
      grid(shell, steps(8), steps(4), support, color)
      for (const side of [0, 1]) detail.beam(support(0, side), support(1, side), 0.046, 0.049, graphite, true)
      const end = (u, v) => p(0.969, 1.156 + 0.134 * u + 0.039 * v, 2.032 + 0.26 * v + 0.028 * u)
      grid(detail, [0, 1], [0, 1], end, carbon)
      detail.beam(end(0.8, 0.09), end(0.8, 0.94), 0.013, 0.018, accent)
      continue
    }
    if (k === 3) {
      // Single painted ducktail with a recessed central Gurney flap.
      grid(
        shell,
        steps(16),
        [0, 0.09, 0.276, 0.647, 0.939, 1],
        (u, v) => {
          const z = 1.866 + v * 0.494
          const a = at(z).top(s * span * u),
            b = fin(u, 1)
          return blendPoint(a, b, v ** 2.1)
        },
        color
      )
      stripe(
        shell,
        (u, v) => {
          const a = fin(u, 1)
          return blendPoint(a, at(rear).top(a[0]), v)
        },
        16,
        rgb(color, 0.69)
      )
      stripe(
        detail,
        (u, v) => {
          const a = fin(u, 0.831 + 0.167 * v)
          a[1] += 0.014
          return a
        },
        16,
        carbon
      )
      continue
    }
    // Inverted airfoil. Upper and lower camber, aluminium slot and end plates.
    const aero = hyper ? wing : detail
    const rows = steps(simple ? 6 : 15)
    grid(aero, rows, [0, 0.06, 0.18, 0.5, 0.81, 0.94, 1], fin, (u, v) => (v === 0.94 ? graphite : carbon))
    grid(
      aero,
      rows,
      [0, 0.115, 0.37, 0.769, 1],
      (u, v) => {
        const a = fin(u, v)
        a[1] -= 0.037 * Math.sin(v * Math.PI) + 0.018
        return a
      },
      black
    )
    for (const e of [0, 1]) {
      stripe(
        aero,
        (u, v) => {
          const a = fin(u, e)
          a[1] -= 0.018 * v
          return a
        },
        12,
        e ? graphite : black
      )
    }
    stripe(
      aero,
      (u, v) => {
        const a = fin(u, v * 0.093 + 0.885)
        a[1] += 0.012
        return a
      },
      15,
      hyper ? accent : black
    )
    const m = gt ? 0.574 : 0.637
    if (gt) {
      const profile = [
        [1.72, 0.885],
        [1.862, 0.882],
        [1.985, 1.214],
        [2.097, 1.321],
        [2.178, 1.361],
        [2.165, 1.405],
        [2.016, 1.384],
        [1.89, 1.26],
      ]
      for (const sign of sides) {
        detail.polygon(
          [profile[0], profile[1], profile[2], profile[7]].map(([z, y]) => p(m + 0.023 * sign, y, z)),
          black
        )
        detail.polygon(
          profile.slice(2).map(([z, y]) => p(m + 0.023 * sign, y, z)),
          graphite
        )
      }
      for (let i = 0; i < profile.length; i++) {
        const q = profile[i],
          r = profile[(i + 1) % profile.length]
        detail.quad(
          p(m - 0.023, q[1], q[0]),
          p(m + 0.023, q[1], q[0]),
          p(m + 0.023, r[1], r[0]),
          p(m - 0.023, r[1], r[0]),
          i === 6 ? metal : carbon
        )
      }
      detail.box(s * m, 0.889, 1.826, 0.129, 0.045, 0.282, carbon)
      if (!simple)
        edge(
          detail,
          [p(m + 0.026, 1.077, 1.846), p(m + 0.026, 1.25, 1.918), p(m + 0.026, 1.339, 2.028)],
          0.008,
          metal
        )
    } else {
      detail.beam(p(m, 0.869, 1.908), p(m, 0.998, 2.15), 0.103, 0.093, black)
      wing.beam(p(m, 0.829, 1.959), p(m, 1.077, 2.207), 0.056, 0.057, metal)
    }
    const plate = [
      [0, -0.1],
      [0.156, -0.091],
      [0.367, 0.051],
      [0.346, 0.143],
      [0.085, 0.129],
      [-0.069, 0.043],
    ]
    const panel = (q, i = 0) => p(span + i, h + q[1], baseZ + q[0] - 0.17)
    for (const i of [-0.01, 0.01])
      aero.polygon(
        plate.map((q) => panel(q, i)),
        carbon
      )
    for (let j = 0; j < plate.length; j++) {
      const a = plate[j],
        b = plate[(j + 1) % plate.length]
      aero.quad(
        panel(a, 0.01),
        panel(a, -0.01),
        panel(b, -0.01),
        panel(b, 0.01),
        j === 2 ? accent : j === 3 ? metal : black
      )
    }
    for (let j = 0; j < 3; j++) {
      const f = j * 0.048
      const face = [
        [0.033 + f, -0.021],
        [0.063 + f, -0.021],
        [0.184 + f, 0.083],
        [0.154 + f, 0.083],
      ]
      aero.quad(...face.map((q) => panel(q, 0.012)), j === 2 ? accent : metal)
    }
    if (gt)
      for (let i = 0; i < 10; i++) {
        const x = 0.041 + i * 0.045
        stripe(
          detail,
          (t, u) => {
            const a = at(1.646 + 0.256 * t).top(s * (x + u * 0.029))
            a[1] += 0.009
            return a
          },
          6,
          black
        )
      }
  }
}
