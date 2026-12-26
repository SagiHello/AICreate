import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Race, ghostAt, GHOST_HZ, STEP } from '../src/race.js'
import { gravity, nextRamp, shoulder, deckHeight, replayWithJumps } from '../src/jumps.js'
import { circuits } from '../src/circuits.js'
import { manifold } from '../src/contact.js'
import { checkItems, useItem } from '../src/items.js'

const near = (a, b, t = 1e-6) => assert.ok(Math.abs(a - b) < t, a + ' vs ' + b)
const setup = (track = 5, index = 0, speed = 75, mode = 1) => {
  const race = new Race({ track, mode, car: 1, items: !mode, seed: 323 })
  const p = race.player,
    c = race.course,
    ramp = c.ramps[index]
  p.s = ramp.start - 1
  p.x = ramp.x
  p.speed = speed
  race.nitro = 75
  return { race, p, c, ramp }
}
function until(r, predicate, ctrl = { throttle: true }, duration = 5) {
  for (let i = 0; i < duration / STEP; i++) {
    if (predicate()) return
    r.step(ctrl)
  }
  assert.fail('Stalled at ' + r.course.name + ' ' + r.player.s + ' m')
}

test('All 16 launch decks have a smooth entry and a bypass on either side', () => {
  assert.deepEqual(
    circuits.map((c) => c.ramps.length),
    [1, 2, 1, 1, 1, 4, 6]
  )
  for (const c of circuits)
    for (const a of c.ramps) {
      assert.ok(c.half - Math.abs(a.x) - a.half > 1.55)
      near(deckHeight(a, a.start, a.x), 0)
      near(deckHeight(a, a.lip, a.x), a.rise)
      near(deckHeight(a, a.start + 0.5 * a.len, a.x), a.rise * 0.25)
      for (const side of [-1, 1]) {
        near(shoulder(a, a.x + side * a.half), 0)
        assert.ok(shoulder(a, a.x + side * (a.half - 1)) > 0)
      }
      assert.ok(c.pads.every((p) => p.s < a.start - 9 || p.s > a.lip + 12))
      for (let s = a.start - 5; s <= a.lip + 40; s++) {
        assert.ok(!c.forkAt(s) && !c.tunnel(s))
      }
    }
  assert.ok(circuits[5].length > 8000 && circuits[6].length > 10000)
  const port = circuits[5],
    [over, under] = port.crossing.map((n) => port.streets[n])
  const high = port.sample(over.from + Math.abs(port.at(over.from).x))
  const low = port.sample(under.to - Math.abs(port.at(over.from).y))
  assert.ok(Math.hypot(high.x - low.x, high.y - low.y) < 1.5)
  assert.ok(high.h - low.h > 12)
})
test('Maximum boost clears each flight path before a tunnel, hard corner, fork or finish', () => {
  for (const c of circuits)
    for (const j of c.ramps.keys()) {
      const { race, p, ramp } = setup(c.id, j, 105.25)
      assert.ok(nextRamp(race).aligned)
      const fast = { throttle: true, boost: true }
      until(race, () => p.air, fast)
      let apex = 0
      while (p.air) {
        assert.ok(race.time < 3 && !c.tunnel(p.s) && !c.forkAt(p.s) && p.s < c.length - 13)
        assert.ok(Math.abs(c.at(p.s).bend) < 0.011)
        apex = Math.max(apex, p.lift)
        race.step(fast)
      }
      assert.ok(apex > 2 && apex < 13)
      assert.ok(race.longestJump > 55 && race.longestJump < 195)
      assert.equal(p.jumps, 1)
      assert.equal(p.lift, 0)
      assert.equal(race.events.filter((e) => e.type === 'takeoff').length, 1)
      assert.equal(race.events.filter((e) => e.type === 'land').length, 1)
      if (c.streets)
        assert.ok(c.streets.find((st) => ramp.start >= st.from && ramp.start < st.to).to > p.s + 15)
    }
})
test('Entry speed determines time aloft and distance. Lateral bypass stays on the asphalt', () => {
  const distances = []
  for (const speed of [29, 49, 78]) {
    const { race, p, ramp } = setup(5, 0, speed)
    race.nitro = 10
    until(race, () => p.air)
    const vy = p.air.vy,
      h = p.air.h
    for (let k = 0; k < 10; k++) race.step({ throttle: true, drift: true, steer: 0.29 })
    near(p.air.h, h + vy * 10 * STEP - (gravity * (10 * STEP) ** 2) / 2)
    assert.equal(race.driftTime, 0)
    until(race, () => !p.air)
    assert.ok(p.s > ramp.lip && p.compression > 0 && race.nitro > 15)
    distances.push(race.longestJump)
  }
  assert.ok(distances[0] < distances[1] && distances[1] < distances[2])
  for (const side of [-1, 1]) {
    const { race, p, ramp } = setup()
    p.x = 6.44 * side
    assert.equal(nextRamp(race).aligned, false)
    for (let i = 0; i < 200; i++) {
      race.step({ throttle: true })
      assert.equal(p.lift, 0)
    }
    assert.ok(p.s > ramp.lip)
    assert.equal(p.jumps, 0)
    assert.equal(race.longestJump, 0)
  }
})
test('Stopping on the curve, rolling off slowly and clearing the same jump next lap are safe', () => {
  const { race, p, c, ramp } = setup(5, 0, 0, 0)
  p.s = ramp.lip - 1
  race.pickups = []
  for (let i = 0; i < 50; i++) race.step({ brake: true })
  assert.ok(!p.air && p.lift > 1.7)
  until(race, () => p.air)
  until(race, () => !p.air)
  assert.equal(p.jumps, 0)
  p.s = c.length + ramp.start - 1
  p.speed = 66
  race.lap = 2
  until(race, () => p.air)
  until(race, () => !p.air)
  assert.equal(p.jumps, 1)
})
test('Airborne cars pass above traffic and peels while a missile can still hit and bring one down', () => {
  const { race, p } = setup(5, 0, 78, 0)
  race.pickups = []
  until(race, () => p.lift > 4.93)
  const a = race.rivals[0]
  a.s = p.s
  a.x = p.x
  a.lift = 0
  assert.equal(manifold(p, a, race.course), null)
  a.lift = p.lift
  assert.ok(manifold(p, a, race.course))
  a.lift = 0
  a.s = p.s - 15
  p.oldS = p.s - 0.5
  const item = { s: p.s - 0.25, x: p.x, type: 'peel', used: 0 }
  race.pickups = [item]
  checkItems(race)
  assert.equal(item.used, 0)
  assert.equal(p.spin, 0)
  race.missiles = [{ target: p, owner: a, left: STEP * 0.5, duration: 0.95 }]
  race.step()
  assert.ok(p.stun && p.air && p.speed === 0)
  until(race, () => !p.air)
  assert.equal(p.lift, 0)
  assert.equal(race.events.find((e) => e.type === 'land').bonus, 0)
})
test('Rivals launch and settle while the player can deploy a held shield in flight', () => {
  const { race, p, ramp } = setup(5, 0, 70, 0)
  const a = race.rivals[0]
  race.pickups = []
  a.s = ramp.start - 2
  a.x = 1.2
  a.speed = 69
  p.x = -2
  until(race, () => p.air && a.air)
  p.held = 'shield'
  assert.ok(useItem(race))
  assert.equal(p.shield, 8)
  until(race, () => !p.air && !a.air)
  assert.equal(a.jumps, 1)
  assert.equal(p.jumps, 1)
})
test('Ghost interpolation retains pitch, altitude and boost, and legacy replay times stay untouched', () => {
  const { race, p, c } = setup()
  race.trace.length = 0
  race.lastTrace = -1
  race._trace()
  const frames = []
  for (let i = 0; i < 240; i++) {
    race.step({ throttle: true, boost: i < 63 })
    if (i % 8 === 7) frames.push([race.time, p.lift, p.rampAngle, p.boosting])
  }
  assert.ok(frames.some((f) => f[1] > 3) && frames.some((f) => f[2] < -0.04))
  for (const [time, h, angle, boost] of frames.slice(0, -1)) {
    const d = ghostAt(race.trace, time + 1e-8)
    near(d.lift, h, 0.006)
    near(d.rampAngle, angle, 0.0006)
    assert.equal(d.boosting, boost)
  }
  const old = race.trace.map((v, i) => (i % 4 === 3 ? v & 1 : v))
  const copy = old.slice(),
    out = replayWithJumps(c, old, GHOST_HZ)
  assert.deepEqual(copy, old)
  assert.ok(out.some((v, i) => i % 4 === 3 && v > 100))
  assert.deepEqual(
    out.map((v, i) => (i % 4 === 3 ? v & 1 : v)),
    old
  )
  assert.deepEqual(replayWithJumps(c, race.trace, GHOST_HZ), race.trace)
})
