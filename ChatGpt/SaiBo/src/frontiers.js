import { canvasTexture, rgb } from './geometry.js'
import { randomSource, TAU } from './circuits.js'

const hull = '#172441',
  glass = '#223868',
  silver = '#a4c7e2',
  ivory = '#effcff',
  yellow = '#ffdb36',
  hot = '#ff6e29'
const sides = [-1, 1]

// The sun is drawn in cylindrical coordinates. Match the 695 m radius sky
// cylinder so its silhouette stays round near the horizon.
export function frontierSky(port) {
  return canvasTexture(3584, 768, (g, w, h) => {
    const rand = randomSource(port ? 52829 : 82355)
    const gradient = g.createLinearGradient(0, 0, 0, h)
    const palette = port
      ? ['#080c34', '#182362', '#236ad4', '#3fcaff', '#fccacf', '#efa873', '#392857']
      : ['#080827', '#2a1255', '#5c2163', '#e94554', '#ffa534', '#ff6c27', '#2c1654']
    palette.forEach((color, i) => gradient.addColorStop([0, 0.3, 0.485, 0.583, 0.675, 0.75, 1][i], color))
    g.fillStyle = gradient
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 2230; i++) {
      g.globalAlpha = rand() * 0.82
      g.fillStyle = rand() > 0.55 ? '#fff9e1' : '#c7f6ff'
      g.fillRect(rand() * w, rand() * 441, rand() * 1.65, 1.3)
    }
    g.globalAlpha = 1
    g.save()
    g.translate(w * (port ? 0.471 : 0.522), port ? 419 : 407)
    g.scale(0.909, 1)
    const aura = g.createRadialGradient(0, 0, 27, 0, 0, 344)
    aura.addColorStop(0, port ? '#fffbcc' : '#fff7a0')
    aura.addColorStop(0.22, port ? '#ffee96c9' : '#ffb12edb')
    aura.addColorStop(0.53, port ? '#ff8e7a77' : '#fd391266')
    aura.addColorStop(1, '#f74b2a00')
    g.fillStyle = aura
    g.fillRect(-360, -360, 720, 720)
    if (port) {
      g.beginPath()
      g.arc(0, 0, 62, 0, TAU)
      g.fillStyle = '#fffce0'
      g.fill()
      g.strokeStyle = '#fff2c7a4'
      g.lineWidth = 1.7
      for (const r of [80, 102, 236]) {
        g.beginPath()
        g.arc(0, 0, r, 0, TAU)
        g.stroke()
      }
      // Two orbital traffic lanes and the intermittent lights of distant aircraft.
      for (let i = 0; i < 2; i++) {
        g.beginPath()
        g.strokeStyle = i ? '#eff6ffd1' : '#ccdaff69'
        g.lineWidth = i ? 1.8 : 5.5
        g.ellipse(99, 137, 510, 185, -0.195, 0.99, 5.89)
        g.stroke()
      }
    } else {
      for (let i = 0; i < 390; i++) {
        g.save()
        g.rotate(rand() * TAU)
        g.fillStyle = '#ffc65b44'
        g.fillRect(-0.7, 87, 1.5, 5 + Math.pow(rand(), 3) * 39)
        g.restore()
      }
      for (const [r, fill] of [
        [94, '#ff9425'],
        [91, '#ffdc45'],
        [87, '#fffdb9'],
        [84, '#1e1338'],
      ]) {
        g.beginPath()
        g.arc(0, 0, r, 0, TAU)
        g.fillStyle = fill
        g.fill()
      }
      g.rotate(-0.305)
      for (let j = 0; j < 24; j++) {
        g.beginPath()
        g.ellipse(0, 0, 178 + j * 2.7, 20 + j * 0.45, 0, -0.14, 3.29)
        g.strokeStyle = j % 5 ? '#ff833599' : '#fff288cc'
        g.lineWidth = 1.76
        g.stroke()
      }
    }
    g.restore()
    for (let i = 0; i < 88; i++) {
      g.fillStyle = port ? '#ffcbd955' : '#36093733'
      g.beginPath()
      g.ellipse(
        rand() * w,
        410 + rand() * 121,
        rand() * 201 + 14,
        1.6 + rand() * 6,
        port ? -0.032 : 0.013,
        0,
        TAU
      )
      g.fill()
    }
    // A narrow band of distant silhouettes is kept below the racing line.
    for (let k = 0; k < 3; k++) {
      for (let x = 0; x < w; ) {
        const y = 573 + k * 38 - rand() ** 2 * 91,
          span = 12 + rand() * 63
        if (port) {
          g.fillStyle = ['#7877b2', '#454685', '#1a2862'][k]
          g.fillRect(x, y, span, 315)
          g.fillRect(x + span * 0.3, y - 14, span * 0.5, 15)
          if (rand() < 0.6) {
            g.fillRect(x + 5, y - 38, 1.9, 40)
            g.fillStyle = ivory
            g.fillRect(x + 4, y - 39, 4, 3)
          }
          for (let j = 0; j < 17; j++)
            if (rand() > 0.56) {
              g.fillStyle = rand() > 0.5 ? '#8adaff' : '#ffce95'
              g.fillRect(x + 3, y + 5 + j * 6, span * 0.81, 1)
            }
        } else {
          g.fillStyle = ['#ad3d56', '#6f2956', '#361d49'][k]
          g.beginPath()
          g.moveTo(x - 24, 766)
          g.lineTo(x, y + 38)
          g.lineTo(x + span * 0.34, y)
          g.lineTo(x + span, y + 6)
          g.lineTo(x + span + 26, 768)
          g.fill()
        }
        x += span
      }
    }
    if (port) {
      for (let i = 0; i < 12; i++) {
        const x = rand() * w,
          y = 251 + rand() * 113
        g.beginPath()
        g.moveTo(x, y)
        g.lineTo(x - 170, y + 49)
        g.lineTo(x - 207, y + 63)
        g.closePath()
        g.fillStyle = '#c5feff91'
        g.fill()
      }
    }
  })
}

function local(c, s, x) {
  const n = c.sample(s, x)
  const co = Math.cos(n.dir),
    sn = Math.sin(n.dir)
  return (u, y, d = 0) => [n.x + u * co + d * sn, n.h + y, -n.y + u * sn - d * co]
}

// Cantilevered air traffic control cab with an octagonal glass gallery.
function tower(b, c, s, side, k) {
  const p = local(c, s, side * 43),
    top = 32 + (k % 4) * 6
  const ring = (i, h, r) => p(Math.cos((i * TAU) / 12) * r, h, Math.sin((i * TAU) / 12) * r)
  for (let i = 0; i < 12; i++) {
    for (const [a, d, r, t, col] of [
      [-52, -2, 12, 9, hull],
      [-2, top - 8, 7, 3.9, silver],
      [top - 8, top - 3, 4, 11, hull],
      [top - 3, top - 2.5, 11, 11, yellow],
      [top - 2.5, top - 1, 11, 8, glass],
      [top - 1, top + 4, 8, 12, '#156696'],
      [top + 4, top + 4.6, 12, 13, ivory],
      [top + 4.6, top + 6, 13, 7, hull],
      [top + 6, top + 7, 7, 0.1, glass],
    ])
      b.quad(
        ring(i, a, r),
        ring(i + 1, a, r),
        ring(i + 1, d, t),
        ring(i, d, t),
        rgb(col, 0.7 + 0.29 * Math.sin(i * 0.52))
      )
    b.beam(ring(i, top - 1, 8.1), ring(i, top + 4, 12.2), 0.33, 0.38, hull)
    b.beam(ring(i, top + 3.5, 11.72), ring(i + 1, top + 3.5, 11.72), 0.18, 0.19, c.color)
    if (i % 3 === 0) b.beam(ring(i, 0, 7.1), ring(i, top - 7, 4.3), 0.51, 0.46, c.color)
  }
  b.beam(p(0, top + 6), p(0, top + 21), 0.63, 0.68, silver)
  b.beam(p(-6, top + 12), p(6, top + 13), 1.49, 1.19, ivory)
  b.box(...p(0, top + 21), 1, 1.24, 1, '#ff4136')
}

function aircraft(b, c, s, side, k) {
  const p = local(c, s, side * 6),
    h = 26 + (k % 4) * 5
  const pt = (u, y, v) => p(u * side, h + y + u * 0.08, v - u * 0.15)
  const body = (u, r, a) => pt(u, Math.sin((a * TAU) / 10) * r, Math.cos((a * TAU) / 10) * r)
  const stations = [
    [-25, 0.54],
    [-17, 2.4],
    [9, 2.37],
    [17, 1.59],
    [22, 0.15],
  ]
  for (let j = 1; j < stations.length; j++)
    for (let i = 0; i < 10; i++) {
      const [u, r] = stations[j - 1],
        [v, t] = stations[j]
      b.quad(
        body(u, r, i),
        body(v, t, i),
        body(v, t, i + 1),
        body(u, r, i + 1),
        i === 5 || i === 9 ? c.color : i < 5 ? ivory : glass
      )
    }
  for (const a of sides) {
    b.tri(pt(9, 0.31, 0), pt(-11, 1.7, 24 * a), pt(-9, 0.1, 0), silver)
    b.beam(pt(9, 0.31, 0), pt(-11, 1.7, 24 * a), 0.37, 0.28, ivory)
    b.beam(pt(-9, 1.7, 22 * a), pt(-11, 1.7, 24 * a), 0.65, 0.54, a > 0 ? c.color : hot)
    b.tri(pt(-15, 0, 0), pt(-24, 1, 10 * a), pt(-23, 0.13, 0), yellow)
    b.beam(pt(6, -1, 9 * a), pt(-4, -1, 9 * a), 2.87, 2.76, hull, true)
    b.beam(pt(4, -1, 9 * a), pt(5.4, -1, 9 * a), 2.96, 2.83, yellow)
    b.beam(pt(-4, -1, 9 * a), pt(-4.3, -1, 9 * a), 2.28, 2.31, c.color)
    b.beam(pt(-5, -1, 9 * a), pt(-42, -1, 9 * a), 0.15, 0.12, c.color)
  }
  b.tri(pt(-15, 0, 0), pt(-25, 10, 0), pt(-24, 0, 0), yellow)
}

// Schedule a single banking pass as the driver comes into view. Movement
// uses the race clock, so a pause or a replay freezes the aircraft as well.
function flyBy(c, s, side) {
  const dir = c.at(s).dir,
    co = Math.cos(dir),
    sn = Math.sin(dir)
  let crossing = 0,
    last = -1
  return (mesh, range, p, time, reduced) => {
    if (!mesh.visible || time < last) last = -1
    if (!mesh.visible) return
    if (last < 0) crossing = time + Math.max(0, range - 84) / Math.max(52, p.speed)
    last = time
    const along = reduced ? 0 : (time - crossing) * 21.5
    if (along > 146) {
      mesh.visible = false
      return
    }
    mesh.position.set(along * (side * co - 0.15 * sn), along * 0.08, along * (side * sn + 0.15 * co))
  }
}

function rock(b, c, s, side, k) {
  const p = local(c, s, side * (37 + (k % 3) * 4))
  const rand = randomSource(k + 151),
    high = 21 + rand() * 56
  const radii = Array.from({ length: 8 }, () => 0.81 + 0.24 * rand())
  const q = (i, r, y) =>
    p(
      Math.cos((i * TAU) / 8) * r * radii[Math.floor(i) % 8] + side * (y * 0.06),
      y,
      Math.sin((i * TAU) / 8) * r * radii[Math.floor(i) % 8]
    )
  const strata = [
    [-73, 22],
    [-5, 21],
    [high * 0.37, 17],
    [high * 0.51, 18],
    [high * 0.52, 16],
    [high * 0.9, 14],
    [high, 9],
  ]
  for (let i = 0; i < 8; i++) {
    for (let j = 1; j < strata.length; j++) {
      const [h, r] = strata[j - 1],
        [a, t] = strata[j]
      const col = rgb(
        ['', '#291838', '#5f2842', '#783347', '#fa6525', '#532040', '#b75445'][j],
        0.51 + rand() * 0.63
      )
      b.quad(q(i, r, h), q(i + 1, r, h), q(i + 1, t, a), q(i, t, a), col)
    }
    // Irregular amber seams catch the light well below the skyline.
    if (i % 2 === k % 2) {
      const radius = side > 0 ? 20 : 20.4
      const p1 = q(i, radius, 2),
        p2 = q(i + 0.29, radius - 0.4, high * 0.14)
      b.beam(p1, p2, 0.22, 0.16, hot)
      b.beam(p2, q(i + 0.23, 18.45, high * 0.31), 0.16, 0.21, yellow)
    }
    b.tri(q(i, 9, high), q(i + 1, 9, high), p(0, high + 1.8), '#cc704c')
    if (i % 3 === 0) {
      b.beam(q(i, 16.5, high * 0.53), q(i, 14.5, high * 0.84), 0.46, 0.36, c.accent)
      b.beam(q(i, 14.5, high * 0.84), q(i, 9.45, high + 0.3), 0.46, 0.36, hot)
    }
  }
  b.beam(p(0, high), p(0, high + 7), 0.33, 0.34, hull)
  b.box(...p(0, high + 7), 0.94, 1, 1, yellow)
}

function accelerator(b, c, s, k) {
  const p = local(c, s, 0)
  const bank = Math.sin(k * 0.97)
  const q = (i, d = 0, z = 0) =>
    p(
      Math.cos((i * TAU) / 40) * (20 + d),
      4 + Math.sin((i * TAU) / 40) * (20 + d),
      z + 7.4 * bank * Math.cos((i * TAU) / 40)
    )
  for (let i = 0; i < 40; i++) {
    if ((i + k) % 10 === 0 || (i > 24 && i < 36)) continue
    b.beam(q(i), q(i + 1), 1.74, 2.18, hull, true)
    b.beam(q(i, -0.85, -1.08), q(i + 1, -0.85, -1.08), 0.36, 0.49, k % 2 ? c.color : c.accent)
    b.beam(q(i, 0.6, -1.08), q(i + 1, 0.6, -1.08), 0.25, 0.22, i % 2 ? ivory : hot)
    if (i % 3 === 1) b.beam(q(i, 1.21, 0), q(i, 2.9, 0), 1.6, 1.39, glass)
  }
}

export function vistas(c, build) {
  const port = c.sky === 'skyport'
  for (const [k, street] of c.streets.entries()) {
    const { from, to } = street,
      mid = (from + to) * 0.5
    const side = k % 2 ? 1 : -1
    const air = c.ramps.find((r) => r.start > from && r.lip < to)
    if (c.tunnel(mid) || c.viaduct(mid)) continue
    if (port) {
      build(mid, (b) => tower(b, c, mid, side, k))
      if (air) {
        const s = air.lip + 163
        build(s, (b) => tower(b, c, s, -side, k + 2))
      }
      if (air) {
        const s = air.lip + 113
        build(s, (b) => aircraft(b, c, s, side, k), flyBy(c, s, side))
        build(air.lip + 68, (b) => {
          for (const sign of sides)
            for (let s = air.start - 62; s < air.lip + 155; s += 9) {
              const edge = (c.half - 1.09) * sign
              const pt = (a, y) => {
                const n = c.sample(a, edge)
                return [n.x, n.h + y, -n.y]
              }
              b.beam(pt(s, 0.083), pt(s + 3.2, 0.083), 0.41, 0.032, sign < 0 ? ivory : yellow)
            }
        })
      }
    } else {
      for (let s = from + 22; s < to - 18; s += 53) {
        const k0 = k + Math.floor(s / 51)
        build(s, (b) => {
          rock(b, c, s, side, k0)
          if (k0 % 3 !== 1) rock(b, c, s, -side, k0 + 6)
        })
      }
      if (air) {
        const gates = [
          [33, 78, 123],
          [57, 74],
          [21, 112],
          [22, 39, 84, 101],
          [48, 63, 78],
          [34, 60, 86, 112, 138],
        ][c.ramps.indexOf(air)] ?? [50, 90]
        for (const [j, dist] of gates.entries()) {
          const s = air.lip + dist
          build(s, (b) => accelerator(b, c, s, k + j))
        }
      }
    }
  }
}
