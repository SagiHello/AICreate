import * as T from 'three'
import { Batch, plain, glowPlane, flare, canvasTexture, rgb, mixColor, blendPoint } from './geometry.js'
import { paints, TAU, clamp } from './circuits.js'

// The car points towards -Z. The three shells share a 2.9 m wheelbase but have
// different front splitters, deck profiles, glasshouses, wings and light clusters.
const BLACK = '#080b19',
  RUBBER = '#0a0c17',
  INK = '#11152b',
  STEEL = '#596480',
  ALLOY = '#c3d6ff'
const LAMP = '#ff123b',
  CORE = '#fff1dd',
  GLASS = '#0f1c37'
const sides = [-1, 1]
const profile = [
  // z     half width   shoulder   hood/deck   lower width
  [-2.38, 0.76, 0.38, 0.51, 0.88],
  [-2.27, 0.96, 0.49, 0.61, 1.015],
  [-2.08, 1.045, 0.64, 0.707, 1.055],
  [-1.79, 1.09, 0.775, 0.798, 1.055],
  [-1.47, 1.107, 0.82, 0.852, 1.06],
  [-1.14, 1.071, 0.786, 0.82, 1.038],
  [-0.89, 1.018, 0.761, 0.825, 1.005],
  [-0.63, 0.996, 0.758, 0.843, 0.975],
  [-0.1, 0.973, 0.755, 0.835, 0.957],
  [0.43, 0.99, 0.759, 0.834, 0.981],
  [0.9, 1.048, 0.796, 0.862, 1.032],
  [1.15, 1.097, 0.825, 0.91, 1.069],
  [1.46, 1.137, 0.864, 0.952, 1.105],
  [1.8, 1.113, 0.846, 0.939, 1.103],
  [2.065, 1.096, 0.78, 0.927, 1.075],
  [2.31, 1.008, 0.718, 0.88, 1.006],
  [2.365, 0.956, 0.695, 0.829, 0.964],
]
const canopies = [
  [
    [-1.08, 0.832, 0.855],
    [-0.52, 0.755, 1.185],
    [-0.31, 0.724, 1.281],
    [0.05, 0.711, 1.319],
    [0.44, 0.721, 1.304],
    [0.7, 0.736, 1.246],
    [1.37, 0.834, 0.98],
    [1.72, 0.878, 0.907],
  ],
  [
    [-1.2, 0.837, 0.84],
    [-0.56, 0.733, 1.118],
    [-0.28, 0.69, 1.206],
    [0.06, 0.668, 1.246],
    [0.35, 0.666, 1.231],
    [0.56, 0.696, 1.196],
    [1.23, 0.739, 0.957],
    [1.69, 0.803, 0.932],
  ],
  [
    [-0.94, 0.847, 0.856],
    [-0.43, 0.787, 1.234],
    [-0.24, 0.762, 1.32],
    [0.1, 0.752, 1.365],
    [0.57, 0.752, 1.357],
    [0.91, 0.768, 1.278],
    [1.45, 0.837, 1.063],
    [1.74, 0.901, 0.9],
  ],
]

function enamel(isGlass = false) {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    uniforms: { uTime: { value: 0 }, uGlass: { value: isGlass ? 1 : 0 }, uWarm: { value: 0 } },
    vertexShader:
      'varying vec3 albedo, n, pos; void main(){ albedo=color; n=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.); pos=mv.xyz; gl_Position=projectionMatrix*mv; }',
    fragmentShader: [
      'varying vec3 albedo,n,pos; uniform float uTime,uGlass,uWarm;',
      'float strip(float x,float w){return 1.-smoothstep(0.,w,abs(x));}',
      'void main(){',
      'vec3 V=normalize(-pos),N=normalize(n); if(dot(N,V)<0.)N=-N;',
      'vec3 R=reflect(-V,N);float f=pow(1.-max(0.,dot(V,N)),3.);',
      'vec3 cool=mix(vec3(.018,.62,1.),vec3(1.,.4,.13),uWarm);',
      'vec3 pink=mix(vec3(1.,.043,.36),vec3(1.,.1,.08),uWarm);',
      'vec3 rim=mix(cool,pink,smoothstep(-.7,.7,R.x));',
      'vec3 diff=albedo*(.30+max(N.y,0.)*.58+N.z*.23)*vec3(.88,.92,1.09);',
      'float tower=.45+.55*smoothstep(.04,.75,sin(R.x*13.+R.z*7.+uTime*2.));',
      'float band=strip(R.y-.28+.12*sin(R.x*4.+uTime),.088)+.51*strip(R.y-.43+.12*sin(R.x*4.+uTime),.021);',
      'float glint=strip(sin(R.x*4.+R.z*2.4+uTime*.75),.085)*smoothstep(-.23,.63,R.y);',
      'vec3 env=(.18+1.65*band)*rim*tower+glint*vec3(.58,.85,1.)+vec3(.33,.52,1.)*max(0.,R.y)*.32;',
      'vec3 col=diff*.81+env*(.23+f*.60)+rim*.16*abs(N.x)+vec3(.094,.049,.14)*f;',
      'if(uGlass>.5)col=albedo*(.45+.37*N.y)+env*(.18+f*.43)+rim*.19*f;',
      'gl_FragColor=vec4(col,1.);',
      '#include <tonemapping_fragment>',
      '#include <colorspace_fragment>',
      '}',
    ].join('\n'),
  })
}

function skin(shell, detail, glass, model, color, accent) {
  const p = profile.map(([z, w, a, b, l]) => [
    z,
    w,
    a + (model === 2 ? 0.024 : 0),
    b + (model === 1 && z < -0.8 ? -0.036 : 0),
    l,
  ])
  const arch = (z) => Math.min(...[-1.46, 1.46].map((f) => Math.abs(z - f)))
  const cut = (z) => (arch(z) < 0.46 ? 0.36 + Math.sqrt(Math.max(0, 0.455 ** 2 - arch(z) ** 2)) : 0.143)
  for (const sign of sides) {
    function section([z, w, a, b, l]) {
      return [
        [0, b, z],
        [sign * w * 0.71, b - 0.012, z],
        [sign * w * 0.955, Math.max(a + 0.024, cut(z) + 0.028), z],
        [sign * w, Math.max(a - 0.05, cut(z)), z],
        [sign * l, cut(z), z],
      ]
    }
    for (let j = 1; j < p.length; j++) {
      const a = section(p[j - 1]),
        b = section(p[j])
      for (let k = 0; k < 4; k++) {
        shell.quad(a[k], a[k + 1], b[k + 1], b[k], rgb(color, [0.99, 1, 0.88, 0.69][k]))
      }
      detail.beam(a[3], b[3], 0.008, 0.009, mixColor(color, BLACK, 0.7))
      if (j <= 6 || j >= 13) {
        const l = blendPoint(a[0], a[1], model === 1 ? 0.2 : 0.77),
          r = blendPoint(b[0], b[1], model === 1 ? 0.2 : 0.77)
        detail.beam(l, r, model === 1 ? 0.075 : 0.014, 0.009, model === 1 ? accent : INK)
      }
    }
    // Extra flared fenders, recessed wheel wells and a double-edged arch lip.
    for (const z0 of [-1.46, 1.46]) {
      const outer = z0 > 0 ? 1.114 : 1.086
      const at = (i, k) => {
        const t = (clamp(i, 0, 20) * Math.PI) / 20
        const radius = [0.409, 0.429, 0.477, 0.493][k]
        const dy = i < 0 || i > 20 ? -0.204 : Math.sin(t) * radius
        return [sign * (outer + [0.014, 0.031, 0.012, -0.047][k]), 0.353 + dy, z0 + Math.cos(t) * radius]
      }
      for (let i = -1; i < 21; i++) {
        for (let k = 0; k < 3; k++) {
          const q = [at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k)]
          if (!k) detail.quad(...q, BLACK)
          else shell.quad(...q, rgb(color, k === 1 ? 0.95 : 0.8))
        }
        const a = at(i, 0),
          b = at(i + 1, 0)
        detail.quad(a, b, [sign * 0.76, b[1], b[2]], [sign * 0.76, a[1], a[2]], BLACK)
      }
    }
    const x = sign
    // Door, blade, side duct and livery.
    detail.box(x * 0.993, 0.154, 0, 0.124, 0.138, 2.04, INK)
    detail.box(x * 1.022, 0.104, 0.015, 0.124, 0.051, 2.19, BLACK)
    detail.box(x * 1.087, 0.13, 0, 0.011, 0.022, 2.05, accent)
    detail.quad(
      [x * 1.055, 0.19, 0.94],
      [x * 0.998, 0.26, 0.34],
      [x * 1.012, 0.599, 0.56],
      [x * 1.073, 0.704, 0.92],
      BLACK
    )
    detail.quad(
      [x * 1.066, 0.227, 0.894],
      [x * 1.02, 0.25, 0.46],
      [x * 1.037, 0.487, 0.612],
      [x * 1.076, 0.637, 0.916],
      INK
    )
    for (let j = 0; j < 3; j++) {
      const z = -0.83 + j * 0.264
      const x1 = x * (1.014 - j * 0.011),
        x2 = x * (1.008 + j * 0.013)
      detail.quad(
        [x1, 0.211, z],
        [x1, 0.211, z + 0.191],
        [x2, 0.46 + j * 0.091, z + 0.7],
        [x2, 0.46 + j * 0.091, z + 0.53],
        accent
      )
    }
    detail.beam([x * 1.016, 0.745, -0.805], [x * 1.014, 0.235, -0.727], 0.012, 0.009, INK)
    detail.beam([x * 0.998, 0.67, 0.116], [x * 1.01, 0.678, 0.349], 0.024, 0.022, STEEL)
    detail.beam([x * 0.858, 0.852, -0.674], [x * 1.088, 0.963, -0.79], 0.054, 0.035, INK)
    detail.box(x * 1.079, 0.986, -0.772, 0.218, 0.113, 0.156, BLACK, x * -0.26)
    detail.box(x * 1.074, 0.991, -0.692, 0.176, 0.074, 0.019, STEEL, x * -0.26)
    detail.box(x * 1.125, 0.986, -0.862, 0.102, 0.027, 0.015, accent)
  }
  // Glasshouse. Pillars and louvers remain separate from the tinted glass.
  const cabin = canopies[model]
  for (const side of sides) {
    const line = ([z, w, y]) => [
      [0, y, z],
      [side * w * 0.89, y - 0.024, z],
      [side * w, y - 0.071, z],
      [side * (0.888 + 0.028 * z), 0.812 + 0.043 * z, z],
    ]
    for (let j = 1; j < cabin.length; j++) {
      const a = line(cabin[j - 1]),
        b = line(cabin[j])
      const roof = j === 3 || j === 4 || (j === 5 && model === 2)
      const mat = roof ? shell : glass
      mat.quad(a[0], a[1], b[1], b[0], roof ? color : GLASS)
      shell.quad(a[1], a[2], b[2], b[1], color)
      const sail = j >= 6
      const flat = j === 1 || j === 7
      if (!flat) (sail ? shell : glass).quad(a[2], a[3], b[3], b[2], sail ? rgb(color, 0.8) : GLASS)
      else shell.quad(a[2], a[3], b[3], b[2], color)
      detail.beam(a[2], b[2], 0.021, 0.015, INK)
      detail.beam(a[3], b[3], 0.04, 0.025, INK)
      if (j === 2 || j === 4 || j === 5) detail.beam(a[2], a[3], 0.041, 0.021, BLACK)
      if (roof && model === 1) detail.beam(a[0], b[0], 0.14, 0.021, accent)
    }
    for (let i = 0; i < (model === 2 ? 3 : 6); i++) {
      const t = 0.04 + i * 0.164
      const [z, w, y] = cabin[5].map((v, k) => v + (cabin[6][k] - v) * t)
      detail.beam([0, y + 0.013, z], [side * w * 0.88, y - 0.008, z], 0.057, 0.024, BLACK)
      detail.beam([0, y + 0.032, z - 0.019], [side * w * 0.88, y + 0.011, z - 0.019], 0.012, 0.009, STEEL)
    }
  }
  detail.box(0, 0.265, 0.02, 1.67, 0.32, 4.35, BLACK)
  detail.box(0, 0.42, 0, 1.73, 0.17, 1.9, INK)
}
function fascia(shell, b, lights, model, color, accent) {
  // From the driver's view the layered rear is the largest object on screen.
  const tube = (a, d, c, w = 0.035, h = 0.026) => b.beam(a, d, w, h, c)
  b.box(0, 0.503, 2.29, 1.935, 0.641, 0.16, BLACK)
  b.box(0, 0.654, 2.368, 1.91, 0.274, 0.052, INK)
  b.box(0, 0.69, 2.4, 1.91, 0.205, 0.025, BLACK)
  b.box(0, 0.554, 2.398, 1.906, 0.035, 0.038, STEEL)
  b.box(0, 0.303, 2.335, 1.898, 0.213, 0.096, INK)
  b.box(0, 0.161, 2.332, 2.01, 0.088, 0.238, BLACK)
  b.box(0, 0.108, 2.35, 1.98, 0.047, 0.245, INK)
  b.box(0, 0.073, 2.364, 1.665, 0.025, 0.225, STEEL)
  b.box(0, 0.435, -2.28, 1.68, 0.26, 0.125, INK)
  b.box(0, 0.241, -2.29, 1.97, 0.232, 0.175, BLACK)
  b.box(0, 0.127, -2.287, 2.065, 0.067, 0.315, INK)
  b.box(0, 0.099, -2.334, 2.123, 0.022, 0.303, accent)
  b.box(0, 0.394, -2.396, 0.86, 0.269, 0.035, BLACK)
  b.box(0, 0.331, -2.415, 0.824, 0.052, 0.035, STEEL)
  if (model === 0) {
    lights.box(0, 0.723, 2.427, 1.764, 0.022, 0.021, LAMP)
    b.box(0, 0.854, 2.31, 1.965, 0.032, 0.116, BLACK)
  }
  for (const s of sides) {
    const pt = (x, y, z = 2.427) => [s * x, y, z]
    shell.quad(pt(0, 0.81, 2.367), pt(0.952, 0.79, 2.367), pt(1.012, 0.874, 2.308), pt(0, 0.874, 2.312), color)
    shell.quad(pt(0, 0.426, 2.38), pt(0.885, 0.442, 2.428), pt(0.976, 0.547, 2.41), pt(0, 0.544, 2.405), color)
    shell.quad(
      pt(0.904, 0.227, 2.397),
      pt(1.01, 0.274, 2.339),
      pt(0.98, 0.556, 2.393),
      pt(0.791, 0.512, 2.441),
      rgb(color, 0.79)
    )
    shell.quad(
      pt(0.965, 0.533, 2.407),
      pt(1.033, 0.568, 2.249),
      pt(1.092, 0.762, 2.112),
      pt(0.953, 0.793, 2.366),
      color
    )
    shell.quad(
      pt(0.929, 0.152, 2.382),
      pt(1.068, 0.168, 2.126),
      pt(1.073, 0.58, 2.154),
      pt(0.984, 0.614, 2.378),
      rgb(color, 0.63)
    )
    b.quad(
      pt(0.98, 0.626, 2.409),
      pt(1.061, 0.651, 2.237),
      pt(1.083, 0.775, 2.12),
      pt(0.927, 0.793, 2.405),
      BLACK
    )
    for (let k = 0; k < 4; k++)
      tube(pt(0.602 + 0.082 * k, 0.166, 2.406), pt(0.498 + 0.092 * k, 0.366, 2.395), INK, 0.021, 0.065)
    for (let k = 0; k < 3; k++) {
      const x = 0.395 + k * 0.234
      b.quad(pt(x, 0.069, 2.5), pt(x, 0.069, 2.078), pt(x, 0.25, 2.145), pt(x, 0.19, 2.453), STEEL)
      tube(pt(x, 0.069, 2.5), pt(x, 0.192, 2.454), k === 2 ? accent : BLACK, 0.037, 0.033)
    }
    tube(pt(0.394, 0.1, 2.453), pt(0.5, 0.372, 2.413), accent, 0.025, 0.022)
    tube(pt(0.5, 0.372, 2.413), pt(0.812, 0.38, 2.413), accent, 0.022, 0.012)
    tube(pt(0.32, 0.399, 2.408), pt(0.801, 0.427, 2.432), BLACK, 0.019, 0.017)
    const path = (coords, width, h, c, z = 2.447) => {
      for (let i = 1; i < coords.length; i++) {
        const a = coords[i - 1],
          d = coords[i]
        lights.beam(pt(...a, z), pt(...d, z), width, h, c)
      }
    }
    if (model === 0) {
      const pts = [
        [0.174, 0.703],
        [0.721, 0.703],
        [0.792, 0.757],
        [0.933, 0.757],
        [0.84, 0.665],
        [0.73, 0.665],
        [0.666, 0.627],
        [0.365, 0.627],
      ]
      path(pts, 0.031, 0.041, LAMP)
      path(pts, 0.014, 0.013, CORE, 2.473)
    } else if (model === 1) {
      for (let i = 0; i < 3; i++) {
        const x = 0.64 + i * 0.107
        path(
          [
            [x, 0.76],
            [x - 0.117, 0.62],
          ],
          0.05,
          0.054,
          LAMP
        )
        path(
          [
            [x, 0.762],
            [x - 0.115, 0.628],
          ],
          0.02,
          0.021,
          CORE,
          2.476
        )
      }
      path(
        [
          [0.028, 0.66],
          [0.435, 0.66],
          [0.513, 0.751],
        ],
        0.032,
        0.02,
        LAMP
      )
      path(
        [
          [0.083, 0.767],
          [0.426, 0.767],
        ],
        0.024,
        0.016,
        LAMP
      )
    } else {
      path(
        [
          [0.066, 0.746],
          [0.895, 0.746],
          [0.849, 0.62],
          [0.484, 0.62],
          [0.404, 0.692],
        ],
        0.03,
        0.048,
        LAMP
      )
      path(
        [
          [0.066, 0.746],
          [0.895, 0.746],
          [0.849, 0.62],
          [0.484, 0.62],
        ],
        0.018,
        0.016,
        CORE,
        2.468
      )
    }
    lights.beam(pt(0.939, 0.739, 2.437), pt(1.095, 0.791, 2.137), 0.037, 0.04, LAMP)
    tube(pt(0.015, 0.708, 2.469), pt(0.068, 0.627, 2.469), ALLOY, 0.014, 0.026)
    // Front air intakes and wrap-around headlights.
    b.quad(
      pt(0.393, 0.427, -2.419),
      pt(0.976, 0.436, -2.309),
      pt(0.943, 0.616, -2.295),
      pt(0.391, 0.553, -2.399),
      BLACK
    )
    tube(pt(0.402, 0.51, -2.439), pt(0.931, 0.574, -2.327), '#eeffff', 0.04, 0.047)
    tube(pt(0.922, 0.577, -2.328), pt(1.032, 0.639, -2.16), '#65efff', 0.049, 0.031)
    tube(pt(0.508, 0.425, -2.416), pt(0.434, 0.174, -2.423), rgb(color, 0.78), 0.069, 0.089)
    tube(pt(0.805, 0.407, -2.369), pt(0.905, 0.184, -2.376), accent, 0.035, 0.046)
    for (let k = 0; k < 5; k++)
      tube(pt(0.51, 0.194 + k * 0.044, -2.407), pt(0.819, 0.194 + k * 0.043, -2.38), STEEL, 0.021, 0.014)
    for (let k = 0; k < 4; k++)
      tube(
        pt(0.381, 0.787 + 0.012 * k, -1.801 + 0.076 * k),
        pt(0.585, 0.787 + 0.012 * k, -1.799 + 0.076 * k),
        INK,
        0.032,
        0.025
      )
  }
  // Exhaust blades. A 16-gon rim is sufficient at chase distance.
  for (const s of sides) {
    const x = s * (model === 0 ? 0.171 : 0.664)
    const v = (k, r, z) => [x + Math.cos((k * TAU) / 16) * r, 0.279 + Math.sin((k * TAU) / 16) * r, z]
    for (let k = 0; k < 16; k++) {
      b.quad(v(k, 0.13, 2.32), v(k + 1, 0.13, 2.32), v(k + 1, 0.13, 2.499), v(k, 0.13, 2.499), INK)
      b.quad(
        v(k, 0.13, 2.499),
        v(k + 1, 0.13, 2.499),
        v(k + 1, 0.101, 2.501),
        v(k, 0.101, 2.501),
        k < 8 ? ALLOY : STEEL
      )
      b.tri(v(k, 0.103, 2.5), v(k + 1, 0.103, 2.5), v(k, 0, 2.5), BLACK)
    }
  }
  lights.box(0, 0.402, 2.434, 0.26, 0.038, 0.027, LAMP)
  // Spoiler with slotted uprights, carbon cross-plane, and endplate graphics.
  const span = [1.176, 1.213, 1.018][model],
    y = [1.298, 1.158, 1.029][model]
  b.box(0, y, 2.093, span * 2, 0.058, 0.261, BLACK)
  b.box(0, y + 0.018, 2.219, span * 2, 0.035, 0.035, STEEL)
  b.box(0, y + 0.041, 2.228, span * 1.985, 0.017, 0.017, model === 2 ? color : INK)
  for (const s of sides) {
    const x = s * [0.624, 0.798, 0.835][model]
    tube([x, 0.862, 1.842], [x, y, 2.141], INK, 0.069, 0.093)
    tube([x, 0.869, 2.132], [x, y, 2.041], BLACK, 0.047, 0.048)
    b.box(x, 0.924, 2.025, 0.141, 0.052, 0.404, INK)
    const a = s * span
    b.quad([a, y - 0.113, 1.845], [a, y - 0.121, 2.124], [a, y + 0.091, 2.332], [a, y + 0.092, 1.873], INK)
    b.box(a, y, 2.202, 0.043, 0.168, 0.105, BLACK)
    tube([a, y - 0.036, 2.242], [a, y + 0.086, 2.319], accent, 0.037, 0.023)
    for (let j = 0; j < 3; j++)
      tube(
        [a + s * 0.008, y - 0.057, 1.891 + j * 0.064],
        [a + s * 0.008, y + 0.04, 1.973 + j * 0.064],
        accent,
        0.015,
        0.033
      )
  }
}
function wheelGeometry(side, model, simple) {
  const b = new Batch(),
    n = simple ? 16 : 32
  const v = (k, r, depth = 0) => [side * depth, Math.sin((k * TAU) / n) * r, Math.cos((k * TAU) / n) * r]
  const bands = [
    [0.257, 0.171],
    [0.278, 0.171],
    [0.293, 0.171],
    [0.344, 0.17],
    [0.372, 0.14],
    [0.38, 0.103],
    [0.38, -0.112],
    [0.368, -0.157],
    [0.275, -0.168],
  ]
  const colors = [STEEL, '#24283f', RUBBER, '#14172a', '#111321', RUBBER, BLACK, INK]
  for (let k = 0; k < n; k++) {
    for (let j = 0; j < bands.length - 1; j++) {
      b.quad(
        v(k, ...bands[j]),
        v(k + 1, ...bands[j]),
        v(k + 1, ...bands[j + 1]),
        v(k, ...bands[j + 1]),
        colors[j]
      )
    }
    b.tri(v(k, 0.26, 0.11), v(k + 1, 0.26, 0.11), v(k, 0, 0.11), INK)
    b.tri(v(k, 0.093, 0.186), v(k + 1, 0.093, 0.186), v(k, 0, 0.191), k % 2 ? INK : '#262a3a')
    b.tri(v(k, 0.04, 0.192), v(k + 1, 0.04, 0.192), v(k, 0, 0.194), STEEL)
    if (!simple)
      b.quad(
        v(k, 0.247, 0.135),
        v(k + 1, 0.247, 0.135),
        v(k + 1, 0.104, 0.135),
        v(k, 0.104, 0.135),
        k % 4 === 0 ? INK : '#393e56'
      )
  }
  const spokes = [6, 8, 5][model]
  for (let i = 0; i < spokes; i++) {
    const k = (n * i) / spokes
    b.quad(
      v(k - 0.92, 0.058, 0.19),
      v(k + 0.92, 0.058, 0.19),
      v(k + 0.86, 0.266, 0.172),
      v(k - 0.24, 0.266, 0.172),
      BLACK
    )
    b.beam(v(k + 0.66, 0.087, 0.19), v(k + 0.83, 0.261, 0.177), 0.012, 0.013, STEEL)
    if (!simple) b.beam(v(k, 0.085, 0.19), v(k + 1.57, 0.261, 0.179), 0.021, 0.017, INK)
  }
  return b.geometry(true)
}

export function createVehicle(model, paint, maps, { ghost = false, simple = false } = {}) {
  const group = new T.Group(),
    body = new T.Group()
  group.add(body)
  const shell = new Batch(),
    detail = new Batch(),
    lamps = new Batch(),
    glass = new Batch()
  const [, color, accent] = paints[paint]
  skin(shell, detail, glass, model, color, accent)
  fascia(shell, detail, lamps, model, color, accent)
  const ghostMat = ghost
    ? new T.ShaderMaterial({
        transparent: true,
        depthWrite: true,
        side: T.DoubleSide,
        vertexShader:
          'varying float facet; void main(){facet=abs((normalMatrix*normal).z);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: [
          'varying float facet; void main(){',
          'float line=step(.52,fract(gl_FragCoord.y/4.));',
          'vec3 paint=mix(vec3(.001,.065,.126),vec3(.08,.77,1.),1.-facet*.59);',
          'gl_FragColor=vec4(paint*(.38+.72*line),.59+.15*line);',
          '#include <colorspace_fragment>',
          '}',
        ].join('\n'),
      })
    : null
  const paintMat = ghostMat || enamel(),
    windowMat = ghostMat || enamel(true)
  const details = ghostMat || plain()
  const brake = ghostMat || plain()
  shell.put(body, paintMat, true)
  glass.put(body, windowMat, true)
  detail.put(body, details, ghost)
  lamps.put(body, brake, ghost)
  const wheels = []
  for (const s of sides) {
    const geo = wheelGeometry(s, model, simple)
    for (const z of [-1.46, 1.46]) {
      const wheel = new T.Mesh(geo, details)
      wheel.position.set(s * (z > 0 ? 0.952 : 0.921), 0.379, z)
      group.add(wheel)
      wheels.push(wheel)
    }
  }
  const tails = [],
    jets = []
  if (!ghost) {
    glowPlane(group, maps.shadow, 0, 0.038, 0, 3.34, 5.99, '#00000b', 0.98, true)
    glowPlane(group, maps.shine, 0, 0.056, 0.46, 3.86, 7.3, accent, 0.28)
    for (const s of sides) {
      tails.push(flare(body, maps.shine, s * 0.636, 0.698, 2.516, 1.51, 0.473, '#ff0028', 0.76))
      if (!simple) {
        const reflected = glowPlane(group, maps.shine, s * 0.663, 0.047, 2.69, 1.03, 3.95, '#ff0832', 0.65)
        tails.push(reflected)
        glowPlane(group, maps.shine, s * 0.59, 0.041, -4.18, 2.8, 6.9, '#a0cdff', 0.34)
        flare(body, maps.shine, s * 0.73, 0.532, -2.465, 1.07, 0.43, '#8afaff', 0.93)
      }
      const x = s * (model === 0 ? 0.171 : 0.664)
      const jetsGroup = new T.Group()
      jetsGroup.position.set(x, 0.28, 2.508)
      body.add(jetsGroup)
      for (const [rad, length, c, op] of [
        [0.081, 0.66, '#dfffff', 0.98],
        [0.128, 1.06, '#09dafa', 0.61],
        [0.166, 1.36, '#385aff', 0.32],
      ]) {
        const geo = new T.ConeGeometry(rad, length, 10)
        const mesh = new T.Mesh(
          geo,
          new T.MeshBasicMaterial({
            color: c,
            transparent: true,
            opacity: op,
            depthWrite: false,
            blending: T.AdditiveBlending,
          })
        )
        mesh.rotation.x = Math.PI / 2
        mesh.position.z = length / 2
        jetsGroup.add(mesh)
      }
      flare(jetsGroup, maps.shine, 0, 0.06, 0.3, 1.08, 0.71, '#12dfff', 0.9)
      glowPlane(jetsGroup, maps.shine, 0, -0.216, 1.21, 1.26, 3.47, '#00b8ff', 1)
      jetsGroup.visible = false
      jets.push(jetsGroup)
    }
    if (!simple) {
      const plate = canvasTexture(256, 56, (ctx, w, h) => {
        ctx.fillStyle = '#070817'
        ctx.fillRect(0, 0, w, h)
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.font = 'italic 900 42px Arial'
        ctx.fillStyle = '#f7f8ff'
        ctx.fillText('NEON', 75, 31)
        ctx.fillStyle = accent
        ctx.fillText('APEX', 188, 31)
      })
      const badge = new T.Mesh(new T.PlaneGeometry(0.449, 0.098), new T.MeshBasicMaterial({ map: plate }))
      badge.position.set(0, 0.481, 2.436)
      body.add(badge)
    }
  }
  let spin = 0
  function animate(obj, dt, t, warm = 0) {
    const speed = obj.speed || 0,
      s = obj.steer || 0,
      slide = obj.slide || 0
    spin = (spin - (speed * dt) / 0.378) % TAU
    for (const m of wheels) {
      m.rotation.order = 'YXZ'
      m.rotation.x = spin
      m.rotation.y = m.position.z < 0 ? -s * (0.31 - 0.54 * slide) : 0
    }
    body.rotation.z = s * 0.031 * clamp(speed / 35, 0, 1)
    body.rotation.x = obj.braking && speed > 3 ? -0.025 : obj.boosting ? 0.012 : 0
    if (ghost) return
    for (const m of [paintMat, windowMat]) {
      m.uniforms.uTime.value = modTime(obj.s || 0, t)
      m.uniforms.uWarm.value = warm
    }
    for (const light of tails) light.material.opacity = obj.braking ? 1 : 0.71 + Math.sin(t * 8) * 0.023
    brake.color.setScalar(obj.braking ? 2.2 : 1)
    for (const jet of jets) {
      jet.visible = !!obj.boosting
      jet.scale.z = 0.89 + 0.2 * Math.sin(t * 77) + 0.061 * Math.cos(t * 113)
    }
  }
  return { group, body, wheels, animate }
}
const modTime = (s, t) => s * 0.035 + t * 0.17
