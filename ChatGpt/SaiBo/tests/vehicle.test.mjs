import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Texture, Vector3 } from 'three'
import { createVehicle, raceLod } from '../src/vehicle.js'
import { contour } from '../src/coachwork.js'
import { chassis } from '../src/chassis.js'
import { disposeTree } from '../src/geometry.js'
import { ContactFX } from '../src/impact.js'
import { planSigns } from '../src/signage.js'
import { circuits } from '../src/circuits.js'

// Only the nameplate needs a canvas. The rest of the model is fully
// procedural, so geometry and animation can be checked without a GPU.
globalThis.document = { createElement: () => ({ getContext: () => ({ fillRect() {}, fillText() {} }) }) }
const build = (car, simple = false) =>
  createVehicle(car, car, { shadow: new Texture(), shine: new Texture() }, { simple })
const approx = (a, b, eps = 0.0001) => assert.ok(Math.abs(a - b) < eps, a + ' vs ' + b)
function inspect(v) {
  let tris = 0
  v.group.traverse((obj) => {
    const g = obj.geometry
    if (!g) return
    const pos = g.attributes.position,
      index = g.getIndex()
    for (const entry of Object.values(g.attributes)) {
      assert.ok(entry.array.every(Number.isFinite))
      assert.equal(pos.count, entry.count)
    }
    assert.ok(index.array.every((i) => i >= 0 && i < pos.count))
    tris += index.count / 3
  })
  return tris
}

test('Vehicle batches remain finite with valid indices and a lighter traffic mesh', () => {
  for (let k = 0; k < chassis.length; k++) {
    const v = build(k),
      traffic = build(k, true)
    const hero = inspect(v),
      ai = inspect(traffic)
    assert.ok(hero > 36000 && hero < 79000)
    assert.ok(ai < hero * 0.41 && ai < 26000)
    const geometry = v.body.children[2].geometry
    const all = geometry.attributes.position
    const s = chassis[k]
    // The splitter must reach the front edge and return to both arches.
    for (const side of [-1, 1]) {
      const qs = []
      for (let i = 0; i < all.count; i++) {
        if (all.getZ(i) < s.front - 0.057 && all.getY(i) < 0.155 && all.getX(i) * side > 0.16) qs.push(i)
      }
      assert.ok(qs.length > 35)
      const using = new Set(geometry.index.array)
      assert.ok(qs.every((i) => using.has(i)))
    }
    disposeTree(v.group)
    disposeTree(traffic.group)
  }
})
test('Wheels clear their arches, spin about their own axis and steer at the front only', () => {
  for (let k = 0; k < chassis.length; k++) {
    const v = build(k),
      cfg = contour(k)
    assert.equal(v.wheels.length, 4)
    assert.ok(cfg.opening > cfg.radius + 0.035)
    for (const wheel of v.wheels) {
      approx(wheel.position.y, cfg.radius)
      assert.ok(cfg.axles.includes(wheel.position.z))
      approx(cfg.at(wheel.position.z).foot, cfg.radius + cfg.opening)
    }
    v.animate({ speed: 41, steer: 0.65, braking: true, impactRoll: 0.019 }, 1 / 60, 4)
    for (const wheel of v.wheels) {
      assert.ok(wheel.rotation.x < 0)
      assert.equal(wheel.rotation.y < 0, wheel.position.z < 0)
    }
    assert.ok(v.body.rotation.x < 0 && v.body.rotation.z > 0)
    disposeTree(v.group)
  }
})
test('Falcon active rear aero rises with speed and rotates around the mounted blade', () => {
  const v = build(1)
  const aero = v.body.children[4]
  const p = new Vector3(0, 1.06, 2.2)
  const height = () => aero.localToWorld(p.clone()).y
  const start = height()
  for (let i = 0; i < 90; i++) v.animate({ speed: 68 }, 1 / 60, i / 60)
  assert.ok(height() > start + 0.14)
  v.animate({ speed: 68, braking: true }, 1 / 60, 1.5)
  assert.ok(aero.rotation.x < -0.1)
  approx(height(), start + 0.161, 0.025)
  for (let i = 0; i < 90; i++) v.animate({ speed: 0 }, 1 / 60, 2 + i / 60)
  approx(height(), start)
  disposeTree(v.group)
})
test('Impact particle pool is bounded, ages out, and respects reduced motion', () => {
  const v = build(0, true),
    fx = new ContactFX(v.group, new Texture())
  const e = { s: 930, x: -4.6, side: -1, kind: 'wall', value: 0.94, speed: 69 }
  for (let j = 0; j < 12; j++) fx.burst(e, circuits[1], 2)
  fx.draw(circuits[1], e, 1 / 60, false)
  assert.ok(fx.mesh.visible && fx.flash.visible)
  assert.ok(fx.mesh.geometry.drawRange.count <= fx.vertices.count)
  assert.ok(fx.vertices.array.every(Number.isFinite))
  for (let i = 0; i < 68; i++) fx.draw(circuits[1], e, 1 / 60, false)
  assert.ok(!fx.mesh.visible && !fx.flash.visible)
  fx.burst(e, circuits[1], 1)
  fx.draw(circuits[1], e, 1 / 60, true)
  assert.equal(fx.particles.length, 0)
  assert.ok(!fx.mesh.visible && !fx.flash.visible)
  disposeTree(v.group)
})

test('Distant rivals use a single cheap silhouette without changing the close inspection model', () => {
  for (let k = 0; k < chassis.length; k++) {
    const v = build(k, true)
    const base = inspect(v)
    raceLod(v, k, k)
    assert.ok(inspect(v) - base < 500)
    const [high, low] = v.group.children
    assert.ok(v.distance(12, 1) && high.visible && low.layers.isEnabled(2) && !low.layers.isEnabled(0))
    assert.ok(!v.distance(82, 1) && !high.visible && low.layers.isEnabled(0))
    assert.ok(v.distance(82, 2) && high.visible)
    disposeTree(v.group)
  }
})

test('All seven circuits space roadside posters across the lap seam and clear the lamp approaches', () => {
  for (const c of circuits) {
    const plan = planSigns(c)
    assert.equal(new Set(plan.signs.map((a) => a.id)).size, 11)
    for (const [index, a] of plan.signs.entries()) {
      for (let j = 1; j <= 5; j++) assert.notEqual(a.id, plan.signs[(index + j) % plan.signs.length].id)
      for (const d of [-17, -3, 0, 4]) assert.equal(plan.lightClear(a.s + d, a.side), false)
    }
    const sunset = plan.facade(35, 2)
    assert.notEqual(plan.facade(35, sunset), sunset)
  }
})
