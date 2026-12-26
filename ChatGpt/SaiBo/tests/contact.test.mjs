import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Race, STEP } from '../src/race.js'
import { chassis } from '../src/chassis.js'
import { barrierLimit, contacts, manifold } from '../src/contact.js'
import { randomSource } from '../src/circuits.js'

function setup() {
  const race = new Race()
  race.rivals.length = 1
  const p = race.player,
    b = race.rivals[0]
  Object.assign(p, { s: 12, x: 0, speed: 50 })
  Object.assign(b, { s: 12, x: 0, speed: 50 })
  return { p, b, race }
}
const hits = (r) => r.events.filter((e) => e.type === 'hit')

test('Light contact can grind without a crash, normal speed governs impact and vibration', () => {
  const result = []
  for (const vx of [0.44, 4, 14]) {
    const r = new Race({ mode: 1 }),
      p = r.player
    Object.assign(p, { speed: 60, x: r.safety - 0.001, lateral: vx })
    r.step({ throttle: true })
    result.push([p.speed, p.shock])
    assert.equal(hits(r).length, vx < 1 ? 0 : 1)
    if (vx < 1) assert.ok(p.scrape > 0)
    else {
      assert.ok(p.lateral < 0)
      assert.equal(hits(r)[0].side, 1)
    }
  }
  assert.ok(result[0][0] > result[1][0] && result[1][0] > result[2][0])
  assert.ok(result[0][1] < result[1][1] && result[1][1] < result[2][1])
})
test('Holding a turn into either guardrail produces sustained contact, then releases cleanly', () => {
  for (const side of [-1, 1]) {
    const r = new Race({ mode: 1 }),
      p = r.player
    Object.assign(p, { speed: 61, x: side * (r.safety - 0.001), lateral: 7 * side })
    for (let i = 0; i < 180; i++) {
      r.step({ throttle: true, steer: side })
      assert.ok(Math.abs(p.x) <= barrierLimit(r.course, p) + 1e-5)
    }
    assert.equal(hits(r).length, 1)
    assert.equal(hits(r)[0].kind, 'wall')
    assert.ok(p.scrape > 0.3)
    assert.ok(r.events.filter((e) => e.type === 'scrape').length > 10)
    for (let j = 0; j < 85; j++) r.step({ throttle: true, steer: -side })
    assert.ok(p.scrape < 0.01 && p.shock < 0.01 && p.hit === 0)
    assert.ok(Math.abs(p.impactPitch) + Math.abs(p.impactRoll) < 0.001)
  }
})
test('Rotated body reaches the rail before a parallel car, for each wheelbase', () => {
  for (let car = 0; car < chassis.length; car++) {
    const r = new Race({ mode: 1, car }),
      p = r.player
    const straight = barrierLimit(r.course, p)
    p.yaw = 0.34
    assert.ok(barrierLimit(r.course, p) < straight - 0.46)
    Object.assign(p, { x: straight - 0.14, speed: 52, lateral: 4 })
    contacts(r, STEP)
    assert.ok(hits(r).length === 1 && hits(r)[0].s > p.s + 1)
    assert.ok(p.x <= barrierLimit(r.course, p))
  }
})
test('A high-speed bump transfers momentum without sideways teleportation or tunnelling', () => {
  const { p, b, race: r } = setup()
  p.speed = 96
  b.speed = 3
  b.s = p.s + 6.6
  for (let i = 0; i < 12; i++) {
    r.step({ throttle: true })
    assert.ok(p.s < b.s)
    assert.equal(manifold(p, b, r.course), null)
  }
  assert.ok(b.speed > p.speed && p.speed < 60)
  assert.equal(hits(r).length, 1)
  assert.equal(hits(r)[0].kind, 'nose')
  assert.ok(Math.abs(p.x) < 0.25)
})
test('Rear contact speeds up the leading car and preserves longitudinal momentum', () => {
  const { p, b, race: r } = setup()
  p.speed = 27
  b.speed = 64
  b.s -= 4.41
  const momentum = () => p.speed * chassis[p.car].mass + b.speed * chassis[b.car].mass
  const before = momentum()
  contacts(r, STEP)
  assert.ok(p.speed > 27 && b.speed < 64 && p.s > b.s)
  assert.ok(Math.abs(momentum() - before) < 0.001)
  assert.equal(hits(r)[0].kind, 'rear')
  assert.ok(hits(r)[0].s < p.s - 1.9)
})
test('Sideswipe against a pinned rival stays on the road and preserves free space', () => {
  const { p, b, race: r } = setup()
  b.x = barrierLimit(r.course, b)
  p.x = b.x - 2.01
  p.lateral = 12
  contacts(r, STEP)
  assert.equal(hits(r)[0].kind, 'side')
  assert.equal(manifold(p, b, r.course), null)
  assert.ok(b.x <= barrierLimit(r.course, b) + 1e-5)
  assert.ok(b.lateral > p.lateral)
})
test('Rounded corners permit near misses that an axis-aligned box rejects', () => {
  const { p, b, race: r } = setup()
  b.x = 2.06
  b.s += 4.54
  assert.equal(manifold(p, b, r.course), null)
  b.s -= 0.51
  assert.ok(manifold(p, b, r.course))
  b.x += 0.97
  assert.equal(manifold(p, b, r.course), null)
})
test('Overlap across the finish line uses the short wrapped distance', () => {
  const { p, b, race: r } = setup()
  p.s = r.course.length - 2.4
  b.s = 1.6
  p.speed = 58
  b.speed = 30
  contacts(r, STEP)
  assert.equal(hits(r)[0].kind, 'nose')
  assert.ok(b.s > 1.6 && b.s < 2.5 && p.s > r.course.length - 3)
  assert.equal(manifold(p, b, r.course), null)
})
test('The two-body solve is symmetric across random poses, including narrow sections', () => {
  const rand = randomSource(6217)
  const { p, b, race: r } = setup()
  let samples = 0
  for (let i = 0; i < 3500; i++) {
    Object.assign(p, {
      car: i % chassis.length,
      s: rand() * r.course.length,
      x: (rand() - 0.5) * 10,
      yaw: rand() - 0.5,
      speed: 60,
      lateral: 0,
    })
    Object.assign(b, {
      car: (i + 1) % chassis.length,
      s: p.s + rand() * 10 - 5,
      x: p.x + rand() * 5 - 2.5,
      yaw: rand() - 0.5,
      speed: 51,
      lateral: 3,
    })
    const a = manifold(p, b, r.course),
      other = manifold(b, p, r.course)
    assert.equal(!a, !other)
    if (!a) continue
    assert.ok(Math.abs(a.depth - other.depth) < 0.0001)
    contacts(r, STEP)
    for (const d of [p, b])
      assert.ok(Number.isFinite(d.speed) && Math.abs(d.x) <= barrierLimit(r.course, d) + 1e-5)
    const residual = manifold(p, b, r.course)
    assert.ok(!residual || residual.depth < 0.001)
    samples++
  }
  assert.ok(samples > 2100)
})

test('Sustained rail drag builds after a brush and wall messages are rate limited independently of impulses', () => {
  for (const side of [-1, 1])
    for (let car = 0; car < 4; car++) {
      const race = new Race({ mode: 1, car }),
        p = race.player
      Object.assign(p, { speed: 61, x: side * (race.safety - 0.001), lateral: 7 * side })
      for (let i = 0; i < 360; i++) race.step({ throttle: true, steer: side })
      assert.ok(p.speed * 3.6 < 110 && p.speed * 3.6 > 65)
      for (let i = 0; i < 60; i++) race.step({ throttle: true, steer: -side })
      assert.equal(p.contactTime, 0)
      assert.ok(Math.abs(p.x) < race.safety - 1)
    }
  const r = new Race({ mode: 1 })
  for (const t of [1, 1.4, 2, 2.5]) {
    r.time = t
    Object.assign(r.player, { s: 40, x: r.safety + 0.1, lateral: 8, speed: 52 })
    contacts(r, STEP)
  }
  assert.deepEqual(
    hits(r).map((v) => v.quiet),
    [false, true, true, false]
  )
  assert.equal(r.impacts, 4)
})
