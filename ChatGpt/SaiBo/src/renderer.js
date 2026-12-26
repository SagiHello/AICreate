import * as T from 'three'
import { createArt } from './art.js'
import { Pipeline, wetRoad } from './pipeline.js'
import { createCity, skyMesh } from './city.js'
import { createVehicle } from './vehicle.js'
import { circuits, clamp, damp, mod, TAU } from './circuits.js'
import { Batch, plain, point, vec, disposeTree } from './geometry.js'
import { ghostAt } from './race.js'

const UP = new T.Vector3(0, 1, 0)
const WORLD = (course, s, x, y = 0) => vec(point(course.sample(s, x), y))

function garage(art, mirror) {
  const root = new T.Group(),
    c = circuits[0]
  const sky = skyMesh(art, c)
  root.add(sky)
  const solid = new Batch(),
    deck = new Batch()
  const dark = '#11152f',
    rim = '#455276',
    yellow = '#dfff21',
    blue = '#11e3ff',
    pink = '#ff208b'
  const v = (i, r, y) => [Math.sin((i * TAU) / 144) * r, y, Math.cos((i * TAU) / 144) * r]
  const ring = (i, r, depth, col, y = 0.03) => {
    solid.quad(v(i, r, y), v(i + 1, r, y), v(i + 1, r + depth, y), v(i, r + depth, y), col)
  }
  for (let i = 0; i < 144; i++) {
    ring(i, 3.45, 0.061, i % 36 < 4 ? yellow : rim)
    ring(i, 3.59, 0.019, rim)
    ring(i, 3.82, 0.081, i % 18 < 3 ? '#edf5ff' : dark)
    if (i % 2 === 0) ring(i, 4.11, 0.037, i % 4 === 0 ? blue : rim)
    ring(i, 5.81, 0.019, blue)
    ring(i, 7.13, 0.55, dark)
    ring(i, 7.66, 0.027, pink)
    const col = i < 30 || i > 120 ? blue : pink
    solid.beam(v(i, 11, 0), v(i + 1, 11, 0), 0.54, 0.36, dark)
    solid.beam(v(i, 11, 0.21), v(i + 1, 11, 0.21), 0.13, 0.055, col)
    solid.beam(v(i, 11, 1.04), v(i + 1, 11, 1.04), 0.16, 0.11, dark)
    solid.beam(v(i, 11, 1.09), v(i + 1, 11, 1.09), 0.061, 0.061, rim)
    if (i % 3 === 0) solid.beam(v(i, 11, 0), v(i, 11, 1.08), 0.09, 0.14, rim)
    solid.beam(v(i, 9.8, 5), v(i + 1, 9.8, 5), 1.03, 0.61, dark)
    solid.beam(v(i, 9.8, 4.64), v(i + 1, 9.8, 4.64), 0.19, 0.123, col)
    if (i % 18 === 0) {
      solid.beam(v(i, 10.42, -1), v(i, 9.9, 7), 0.51, 0.74, dark, true)
      solid.beam(v(i, 10.1, 0), v(i, 9.61, 4.81), 0.136, 0.231, col)
      solid.beam(v(i, 10.4, 2.66), v(i, 7.42, 5.11), 0.26, 0.18, rim, true)
    }
  }
  deck.quad([-15, 0, 15], [15, 0, 15], [15, 0, -15], [-15, 0, -15], '#ffffff')
  const floor = deck.put(root, wetRoad(art, c, mirror))
  floor.material.uniforms.deck.value = true
  solid.put(root, plain())
  return { root, sky, surface: floor }
}

export class View {
  constructor(canvas) {
    this.pipeline = new Pipeline(canvas)
    this.scene = new T.Scene()
    this.cam = new T.PerspectiveCamera(55, 16 / 9, 0.09, 1070)
    this.scene.background = new T.Color('#0b1232')
    this.scene.fog = new T.Fog('#1e488d', 25, 375)
    this.vehicles = new T.Group()
    this.scene.add(this.vehicles)
    this.boost = 0
    this.lean = 0
    this.scale = 1
    this.drag = 0
    this.key = ''
    this.active = ''
  }
  async init() {
    this.art = await createArt()
    return this
  }
  resize(width, height, quality) {
    this.w = width
    this.h = height
    this.quality = quality
    this.pipeline.setSize(width, height, quality, this.scale)
    this.cam.aspect = width / height
    this.cam.updateProjectionMatrix()
  }
  _build(stage) {
    if (stage === this.key) return
    this.key = stage
    if (this.env) {
      this.scene.remove(this.env.root)
      disposeTree(this.env.root, this.art.keep)
    }
    const pit = stage === 'pit',
      c = pit ? circuits[0] : circuits[stage]
    this.env = pit ? garage(this.art, this.pipeline.mirror) : createCity(c, this.art, this.pipeline.mirror)
    this.scene.add(this.env.root)
    this.scene.fog.color.set(c.fog)
    this.scene.fog.far = pit ? 440 : 375
  }
  setGarage(car, paint) {
    this._build('pit')
    if (this.active !== 'pit') this.drag = 0.91
    this.active = 'pit'
    disposeTree(this.vehicles, this.art.keep)
    this.car = createVehicle(car, paint, this.art)
    this.vehicles.add(this.car.group)
  }
  showCar(dt, time, reduced = false) {
    const cam = this.cam,
      portrait = cam.aspect <= 0.94
    const h = this.h
    // Keep the physical eye inside the 10 m gallery. On tall screens a wider
    // lens fits the car without putting the camera behind windows or columns.
    const dist = portrait ? Math.max(8.21, 9.8 / cam.aspect) : Math.max(7.31, 14.21 / cam.aspect)
    const r = Math.min(dist, 9.21)
    cam.fov = (2 * Math.atan((Math.tan(Math.PI / 10) * dist) / r) * 180) / Math.PI
    const ang = reduced ? this.drag : this.drag + 0.135 * Math.sin(0.39 * time)
    cam.position.set(r * Math.sin(ang), 1.02 + r * 0.151, r * Math.cos(ang))
    cam.up.copy(UP)
    cam.lookAt(0, 0.72, 0)
    cam.setViewOffset(this.w, h, portrait ? 0 : -0.166 * this.w, portrait ? h * 0.155 : h * 0.026, this.w, h)
    this.env.sky.position.copy(cam.position)
    this.env.sky.position.y += 87
    this.car.animate({ steer: 0.11 }, dt, time)
    this.pipeline.render(this.scene, cam, this.env.surface, new T.Vector3(), UP, {
      boost: 0,
      hit: 0,
      time,
      reduced,
    })
  }
  setRace(race) {
    this.cam.clearViewOffset()
    this.active = 'race'
    this._build(race.course.id)
    disposeTree(this.vehicles, this.art.keep)
    this.fleet = [race.player, ...race.rivals].map((data, index) => {
      const car = createVehicle(data.car ?? race.car, data.paint ?? race.paint, this.art, {
        simple: index !== 0,
      })
      this.vehicles.add(car.group)
      return car
    })
    this.ghost = null
    if (race.ghost) {
      this.ghost = createVehicle(race.ghost.car, race.ghost.paint, this.art, { ghost: true, simple: true })
      this.vehicles.add(this.ghost.group)
    }
    this.lean = 0
    this.boost = 0
    this.sway = 0
  }
  _pose(model, course, driver, dt, time) {
    const n = course.sample(driver.s, driver.x)
    model.group.position.set(...point(n, 0.014))
    model.group.rotation.set(n.slope, -n.dir - (driver.yaw || 0), n.bank, 'YXZ')
    model.animate(driver, dt, time, course.id === 1 ? 1 : 0)
    return n
  }
  race(race, dt, time, settings) {
    const { course: c, player: p } = race,
      { camera, reduced } = settings
    const cam = this.cam,
      pov = camera === 1
    const here = this._pose(this.fleet[0], c, p, dt, time)
    this.fleet[0].group.visible = !pov
    this.positions = []
    for (let i = 0; i < race.rivals.length; i++) {
      const car = this.fleet[i + 1],
        ai = race.rivals[i]
      const gap = mod(ai.s - p.s + c.length / 2, c.length) - c.length / 2
      car.group.visible = gap > -5.05 && gap < 248 && (gap > -2.65 || Math.abs(ai.x - p.x) > 1.6)
      if (car.group.visible) this._pose(car, c, ai, dt, time)
      this.positions.push({ gap, id: i, world: car.group.position })
    }
    if (this.ghost) {
      const ai = ghostAt(race.ghost.trace, race.time)
      this.ghost.group.visible =
        !!ai && ai.s > p.s - 3 && ai.s < p.s + 220 && (Math.abs(ai.s - p.s) > 4.6 || Math.abs(ai.x - p.x) > 2.3)
      if (this.ghost.group.visible) this._pose(this.ghost, c, ai, dt, time)
    }
    this.boost = damp(this.boost, p.boosting ? 1 : race.kick > 0 ? 0.58 : 0, 6, dt)
    this.lean = damp(
      this.lean,
      reduced ? 0 : clamp(-p.steer * 0.026 - here.bend * p.speed * 0.026, -0.054, 0.054),
      5,
      dt
    )
    this.sway = damp(this.sway, clamp(p.lateral * 0.051, -0.61, 0.61), 8, dt)
    const hit = reduced ? 0 : p.hit * 2.12
    const speed = clamp(p.speed / 86, 0, 1.1)
    const narrow = clamp(1.28 - cam.aspect, 0, 0.91)
    const back = 7.64 + narrow * 3.99 + this.boost * 0.41
    const height = 2.69 + narrow * 1.5 + speed * 0.23
    const aim = 12.7 + speed * 3
    const side = clamp(p.x * 0.947 - this.sway, -c.half + 1.28, c.half - 1.28)
    const offset = pov ? 1.45 : -back
    cam.position.copy(WORLD(c, p.s + offset, pov ? p.x : side, pov ? 1.288 : height))
    cam.position.x += Math.sin(time * 137) * 0.091 * hit
    cam.position.y += Math.cos(time * 93) * 0.098 * hit
    cam.up.copy(UP)
    cam.lookAt(WORLD(c, p.s + aim, p.x * 0.895 + this.sway * 0.58, pov ? 0.5 : 0.41))
    cam.rotateZ(this.lean + here.bank * 0.45)
    cam.fov = (pov ? 70 : 54) + narrow * 8.4 + (reduced ? 3 : speed * 6.5 + this.boost * 6.4)
    if (narrow > 0.27 && !pov)
      cam.setViewOffset(this.w, this.h, 0, this.h * (narrow - 0.27) * 0.061, this.w, this.h)
    else if (cam.view?.enabled) cam.clearViewOffset()
    cam.updateProjectionMatrix()
    this.env.focus(p, cam, this.quality)
    const normal = UP.clone().applyEuler(new T.Euler(here.slope, -here.dir, here.bank, 'YXZ'))
    this.pipeline.render(this.scene, cam, this.env.surface, vec(point(here)), normal, {
      boost: reduced ? 0 : this.boost,
      hit,
      time,
      reduced,
    })
  }
  project(world, height = 0) {
    const v = world.clone()
    v.y += height
    v.project(this.cam)
    return { x: (v.x + 1) * this.w * 0.5, y: (1 - v.y) * this.h * 0.5, show: v.z > 0 && v.z < 1 }
  }
  playerAnchor(x, y, z) {
    return this.project(this.fleet[0].group.localToWorld(new T.Vector3(x, y, z)))
  }
}
