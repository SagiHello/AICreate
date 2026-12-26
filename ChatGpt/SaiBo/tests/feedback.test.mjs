import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Race, STEP } from '../src/race.js'
import { driftLevel, driftBoost } from '../src/drift.js'
import { canDeployShield, incoming, useItem, tickItems, warningWindow, urgentWindow } from '../src/items.js'
import { contacts, manifold } from '../src/contact.js'
import { chassis } from '../src/chassis.js'
import { circuits } from '../src/circuits.js'
import { planSigns } from '../src/signage.js'

test('Drift meter crosses its marks on the fixed clock and reports the actual exit boost', () => {
  for (const [ticks, stage] of [
    [41, 0],
    [42, 1],
    [95, 1],
    [96, 2],
    [161, 2],
    [162, 3],
    [420, 3],
  ]) {
    const r = new Race({ mode: 1 })
    r.player.speed = 37
    // Hold the wheel off-centre on a straight, including the first tick.
    r.player.steer = 0.23
    for (let i = 0; i < ticks; i++) {
      r.step({ steer: 0.23, throttle: true, drift: true })
      if (ticks > 162) r.player.x = 0
    }
    assert.equal(driftLevel(r.driftTime), stage)
    const expected = stage ? Math.min(0.93, 0.2 + r.driftTime * 0.23) : 0
    assert.equal(driftBoost(r.driftTime), expected)
    r.step({ throttle: true })
    const events = r.drain().filter((e) => e.type === 'drift')
    assert.equal(events.length, stage ? 1 : 0)
    if (stage) {
      assert.equal(events[0].level, stage)
      assert.equal(events[0].value, r.kick)
      assert.equal(r.kick, expected)
    }
    assert.equal(r.driftTime, 0)
  }
})

test('Braking, EMP and a hard hit cannot grant a drift boost on release', () => {
  for (const stop of ['brake', 'jam', 'hit']) {
    const r = new Race({ mode: 1 })
    r.player.speed = 48
    r.driftTime = 1.4
    if (stop !== 'brake') r.player[stop] = 0.4
    r.step({ brake: stop === 'brake' })
    assert.equal(r.kick, 0)
    assert.equal(r.driftTime, 0)
    assert.ok(!r.events.some((e) => e.type === 'drift'))
  }
})

test('A convertible rocket prompts for defence only while release would actually make a shield', () => {
  const r = new Race({ items: true, difficulty: 2, seed: 818 })
  const p = r.player,
    a = r.rivals[0]
  r.pickups = []
  p.s = 47
  p.held = 'rocket'
  a.s = 38
  a.held = 'pulse'
  assert.ok(useItem(r, a))
  const roll = r.roll
  r.roll = () => {
    throw new Error('Preview consumed random state')
  }
  assert.equal(incoming(r).duration, 0.88)
  assert.equal(canDeployShield(r), true)
  a.s = p.s + 3
  assert.equal(canDeployShield(r), false)
  a.invulnerable = 0.1
  assert.equal(canDeployShield(r), true)
  a.invulnerable = 0
  a.s = p.s - 8
  for (let i = 0; i < 101; i++) tickItems(r, STEP)
  assert.ok(incoming(r).left < 0.05)
  assert.ok(canDeployShield(r))
  assert.ok(useItem(r))
  assert.equal(p.shield, 8)
  assert.equal(canDeployShield(r), false)
  for (let i = 0; i < 6; i++) tickItems(r, STEP)
  assert.equal(p.blocks, 1)
  assert.equal(p.jam, 0)
  assert.equal(incoming(r), null)
  assert.equal(p.uses, 1)
  r.roll = roll
})

test('Route badge follows the actual divider decision on both laps, both sides and all 19 forks', () => {
  for (const track of [3, 4, 5, 6]) {
    const c = circuits[track]
    for (const f of c.forks)
      for (const lap of [1, 2])
        for (const side of [-1, 1]) {
          const r = new Race({ track })
          r.lap = lap
          r.time = 24
          Object.assign(r.player, { s: (lap - 1) * c.length + f.start - 0.16, speed: 50, x: 2 * side })
          assert.equal(r.nextFork()?.index, f.index)
          r.step({ throttle: true })
          assert.equal(r.nextFork(), null)
          const entry = r.routeChoice
          assert.deepEqual(entry, { side, high: side === f.high, index: f.index, until: r.time + 0.8 })
          assert.equal(r.routes[f.index], side)
          for (let i = 0; i < 98; i++) r.step({ throttle: true })
          assert.ok(r.time > entry.until)
          assert.equal(r.routeChoice, entry, 'Do not restart the badge inside the branch')
        }
  }
})

function tap(delta, offset, time, nearFork) {
  const r = new Race({ track: 4, car: 3 })
  r.rivals.length = 1
  const p = r.player,
    q = r.rivals[0]
  r.time = time
  const s = nearFork ? r.course.forks[0].start - 10 : 20
  Object.assign(p, { speed: 190 / 3.6, x: 1, s })
  Object.assign(q, { speed: (190 - delta) / 3.6, x: 1 + offset, s: s + 4.78 })
  const momentum = () => chassis[p.car].mass * p.speed + chassis[q.car].mass * q.speed
  const before = momentum()
  r.kick = 0.57
  r.driftTime = 0.81
  contacts(r, STEP)
  assert.ok(Math.abs(momentum() - before) < 1e-7)
  assert.equal(manifold(p, q, r.course), null)
  assert.ok(p.s < q.s)
  return r
}

test('Small bumper taps yield without a crash, lane change or drift reset', () => {
  for (const [time, fork, delta] of [
    [3, false, 23],
    [8, true, 23],
    [8, false, 9],
  ]) {
    for (const dx of [0, 0.45, -0.45]) {
      const r = tap(delta, dx, time, fork)
      assert.ok(r.player.speed * 3.6 > 183)
      assert.equal(r.impacts, 0)
      assert.equal(r.kick, 0.57)
      assert.equal(r.driftTime, 0.81)
      assert.ok(Math.abs(r.player.lateral) < 0.7)
      assert.equal(Math.sign(r.player.lateral), dx ? -Math.sign(dx) : 0)
      for (let i = 0; i < 72; i++) {
        r.step({ throttle: true })
        assert.ok(r.player.s < r.rivals[0].s)
      }
    }
  }
})
test('A hard rear-end crash still breaks a drift and exchanges the same impulse near a fork', () => {
  const normal = tap(60, 0.45, 8, false)
  for (const [time, fork] of [
    [2, false],
    [8, true],
  ]) {
    const r = tap(60, 0.45, time, fork)
    assert.equal(r.player.speed, normal.player.speed)
    assert.ok(r.player.speed * 3.6 < 154)
    assert.equal(r.impacts, 1)
    assert.equal(r.kick, 0)
    assert.equal(r.driftTime, 0)
  }
})

test('Outer-deck lamps leave a full extra span of space before elevated billboards', () => {
  const c = circuits[4],
    f = c.forks[1]
  const plan = planSigns(c)
  const rush = plan.signs.find((s) => s.id === 15 && s.side === f.high && s.s > f.start && s.s < f.end)
  assert.ok(rush && f.high === 1)
  const mast = plan.step * 140
  assert.ok(rush.s - mast > 45 && rush.s - mast < 54)
  assert.equal(plan.lightClear(mast, 1), false)
  for (const road of circuits.slice(3)) {
    const signs = planSigns(road)
    for (const ad of signs.signs) {
      const at = ad.s - 53
      if (road.forkAt(at)?.high === ad.side) assert.equal(signs.lightClear(at, ad.side), false)
    }
  }
})

test('Expert drift has 0.88 s to defend, with a distinct 0.6 s urgent cue and unchanged lower levels', () => {
  assert.equal(urgentWindow, 0.6)
  for (const [difficulty, windup, edge] of [
    [0, 1.05, 0.6],
    [1, 0.9, 0.6],
    [2, 0.88, 0.88],
  ]) {
    const r = new Race({ items: true, difficulty, seed: 27 })
    const p = r.player,
      opponent = r.rivals[0]
    r.pickups = []
    p.s = 46
    p.held = 'shield'
    p.speed = 40
    p.steer = 0.23
    opponent.s = 32
    opponent.held = 'pulse'
    r.driftTime = 0.62
    assert.ok(useItem(r, opponent))
    assert.equal(incoming(r).duration, windup)
    assert.equal(warningWindow(r.difficulty), edge)
    assert.ok(windup >= edge)
    if (difficulty !== 2) continue
    for (let i = 0; i < 99; i++) tickItems(r, STEP)
    assert.ok(incoming(r).left > 0 && incoming(r).left < 0.06)
    assert.ok(useItem(r))
    for (let i = 0; i < 9; i++) tickItems(r, STEP)
    assert.equal(incoming(r), null)
    assert.equal(p.jam, 0)
    assert.equal(p.blocks, 1)
    assert.equal(r.driftTime, 0.62)
  }
})
