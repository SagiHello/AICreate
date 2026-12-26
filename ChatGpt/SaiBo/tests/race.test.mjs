import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Race, STEP, ghostAt, timeAtDistance, ghostDelta } from '../src/race.js'
import { circuits, cars, clamp, timeText, mod, wrapAngle } from '../src/circuits.js'

const advance = (r, seconds, controls = {}) => {
  for (let i = 0; i < Math.round(seconds / STEP); i++) r.step(controls)
}
const close = (a, b, error = 0.00001) => assert.ok(Math.abs(a - b) <= error, a + ' vs ' + b)

test('Road profiles loop without a height, heading or position discontinuity', () => {
  for (const c of circuits) {
    const finish = c.sample(c.length)
    close(finish.x, 0)
    close(finish.y, 0)
    assert.ok(c.length >= 2200)
    for (let i = 0; i < c.nodes.length; i++) {
      const a = c.nodes[i],
        b = c.nodes[(i + 1) % c.nodes.length]
      close(Math.hypot(b.x - a.x, b.y - a.y, b.h - a.h), c.step, 0.003)
      assert.ok(Math.abs(wrapAngle(b.dir - a.dir)) < 0.045)
      assert.ok(Math.abs(a.slope) < 0.14)
      assert.ok(Math.abs(a.bend) * c.half < 0.29)
      assert.ok(Math.abs(a.bank) <= 0.075)
    }
    for (const pad of c.pads) assert.ok(Math.abs(pad.x) + pad.w * 0.5 < c.half)
    for (let s = -400; s < 400; s += 13.4) {
      const a = c.sample(s),
        b = c.sample(s + c.length)
      close(a.x, b.x)
      close(a.h, b.h)
      close(a.y, b.y)
      close(wrapAngle(a.dir - b.dir), 0)
    }
  }
})
test('Launch, transmission, coasting and brake all affect speed', () => {
  for (let car = 0; car < cars.length; car++) {
    const r = new Race({ mode: 1, car })
    advance(r, 0.6)
    close(r.player.s, 0)
    advance(r, 2, { throttle: true })
    assert.ok(r.gear > 1)
    const peak = r.player.speed
    advance(r, 0.34)
    assert.ok(r.player.speed < peak)
    advance(r, 2, { throttle: true, brake: true })
    close(r.player.speed, 0)
    const stop = r.player.s
    advance(r, 1, { brake: true })
    close(r.player.s, stop)
  }
})
test('Boost exhausts normally, needs re-arming, then recharges', () => {
  const r = new Race({ mode: 1 })
  r.player.speed = 25
  r.nitro = 2
  advance(r, 0.05, { throttle: true, boost: true })
  assert.ok(r.nitro < 2 && r.player.boosting)
  advance(r, 0.3, { throttle: true, boost: true })
  assert.ok(r.burnLocked && !r.player.boosting)
  advance(r, 0.3, { throttle: true })
  assert.ok(!r.burnLocked && r.nitro > 0)
  advance(r, 0.01, { throttle: true, boost: true })
  assert.ok(r.player.boosting)
})
test('A drift needs steering and speed, then awards exit boost', () => {
  const r = new Race({ mode: 1 })
  r.nitro = 3
  advance(r, 1, { steer: 1, drift: true })
  close(r.totalSlide, 0)
  r.player.speed = 33
  advance(r, 0.5, { throttle: true, steer: 0.61, drift: true })
  assert.ok(r.totalSlide > 15 && r.nitro > 11)
  assert.ok(r.player.yaw > 0.27)
  r.step({ throttle: true })
  assert.ok(r.kick > 0)
  assert.equal(r.drain().filter((e) => e.type === 'drift').length, 1)
})
test('A timed pass over a pad charges once, including on the next lap', () => {
  const r = new Race({ track: 0 })
  const pad = r.course.pads[0]
  for (let k = 0; k < 2; k++) {
    r.player.s = pad.s + k * r.course.length - 0.12
    r.player.x = pad.x
    r.player.speed = 36
    r.nitro = 12
    r.lap = k + 1
    advance(r, 0.3, { throttle: true })
    assert.ok(r.nitro >= 36 && r.nitro < 37)
    assert.equal(r.pads, k + 1)
    assert.equal(r.drain().filter((e) => e.type === 'pad').length, 1)
  }
  const skip = new Race({ mode: 1 })
  skip.player.s = pad.s - 0.1
  skip.player.speed = 35
  skip.player.x = 5
  advance(skip, 0.2, { throttle: true })
  assert.equal(skip.pads, 0)
})
test('Wall and rival contacts stay inside the barriers and penalize the driver', () => {
  const race = new Race({ mode: 1 })
  race.player.speed = 58
  race.player.x = race.safety - 0.003
  race.player.lateral = 7
  race.step({ throttle: true, steer: 1 })
  assert.ok(race.player.speed < 52)
  assert.equal(race.impacts, 1)
  advance(race, 0.1, { throttle: true, steer: 1 })
  assert.equal(race.impacts, 1)
  const race2 = new Race()
  const p = race2.player,
    enemy = race2.rivals[4]
  enemy.x = p.x
  enemy.s = p.s + 4.23
  p.speed = 46
  race2.step({ throttle: true })
  // A centred rear-end contact separates the cars along the road.
  assert.equal(race2.impacts, 1)
  assert.ok(Math.abs(enemy.x - p.x) < 0.15)
  assert.ok(enemy.s - p.s >= 4.47)
  assert.ok(enemy.speed > 16 && p.speed < 35)
  assert.ok(Math.abs(p.x) <= race2.safety)
})
test('Slipstream only charges inside the wake of an opponent', () => {
  const r = new Race()
  r.rivals.length = 1
  const a = r.rivals[0],
    p = r.player
  p.s = 0
  p.x = -2.16
  p.speed = 24
  r.nitro = 0
  a.x = p.x
  a.s = 17
  a.speed = 24
  advance(r, 0.92, { throttle: true })
  assert.ok(r.draft > 0.65 && r.nitro > 4)
  p.x = 5
  advance(r, 0.42, { throttle: true })
  assert.equal(r.draft, 0)
})
function pilot(r) {
  const p = r.player
  const look = p.s + p.speed * 0.17
  const k = r.course.branch(look, p.x)?.bend ?? r.course.at(look).bend
  // Anticipate the fast deck and hold the selected lane until the merge.
  const fork = r.course.forkAt(p.s)
  const upcoming = fork ? null : r.nextFork()
  const side = fork ? Math.sign(p.x) : upcoming && upcoming.distance < 100 ? upcoming.high : 0
  const lane = side * r.course.half * 0.5
  return {
    throttle: true,
    steer: clamp(
      (k * p.speed ** 2 * 0.22 - (p.x - lane + p.lateral * 0.12) * 2.5) / (8 + p.speed * 0.091),
      -1,
      1
    ),
    drift: Math.abs(k) > 0.007,
    boost: Math.abs(k) < 0.004 && (r.nitro > 25 || p.boosting),
  }
}
test('All 84 car, course and difficulty combinations finish legal two-lap races', () => {
  for (const c of circuits)
    for (const car of cars)
      for (let difficulty = 0; difficulty < 3; difficulty++) {
        const r = new Race({ track: c.id, car: car.body, difficulty })
        assert.equal(r.place, 6)
        while (!r.finished && r.time < Math.max(180, c.length / 22)) {
          r.step(pilot(r))
          assert.ok(r.nitro >= 0 && r.nitro <= 100)
          assert.ok(Math.abs(r.player.x) <= r.safety + 0.01)
          assert.ok(r.player.speed * 3.6 <= car.max + 78)
          assert.ok(r.place >= 1 && r.place <= 6)
        }
        assert.equal(r.lapTimes.length, 2)
        assert.equal(r.lap, 2)
        assert.ok(r.finished && r.time > 35 && r.progress === 1)
        close(
          r.lapTimes.reduce((a, b) => a + b),
          r.time
        )
        assert.equal(r.events.filter((e) => e.type === 'lap').length, 1)
        assert.equal(r.events.filter((e) => e.type === 'finish').length, 1)
        assert.equal(r.place, 1 + r.rivals.filter((v) => v.finished && v.finished < r.time).length)
        const end = r.time
        advance(r, 1, { throttle: true })
        close(r.time, end)
      }
})
test('Expert wins reward cornering, passes and boost on every course', () => {
  for (const c of circuits) {
    const solo = new Race({ track: c.id, difficulty: 2 })
    const skilled = new Race({ track: c.id, difficulty: 2 })
    while (!solo.finished && solo.time < Math.max(180, c.length / 22)) solo.step({ throttle: true })
    while (!skilled.finished && skilled.time < Math.max(180, c.length / 22)) skilled.step(pilot(skilled))
    assert.ok(skilled.finished && skilled.place === 1)
    assert.ok(solo.finished && solo.place > 1)
    assert.ok(solo.time > skilled.time * 1.28)
    assert.ok(skilled.totalSlide > 120)
  }
})
test('Time trial ghost can be interpolated forward or inverted to produce a delta', () => {
  const r = new Race({ mode: 1 })
  assert.equal(r.rivals.length, 0)
  advance(r, 0.5)
  while (!r.finished && r.time < 120) r.step(pilot(r))
  assert.equal(r.lapTimes.length, 1)
  assert.ok(r.trace.length > 1200)
  close(timeAtDistance(r.trace, 0), 0)
  for (let t = 1; t < r.time - 0.08; t += 0.042) {
    const a = ghostAt(r.trace, t)
    close(timeAtDistance(r.trace, a.s), t, 0.018)
    assert.ok(Math.abs(a.x) <= r.safety + 0.01)
  }
  assert.equal(ghostAt(r.trace, r.time + 1), null)
  assert.equal(timeAtDistance(r.trace, r.target + 10), null)
})
test('Timing display carries correctly and classic modulo works before the start line', () => {
  assert.equal(timeText(59.9997), '01:00.000')
  assert.equal(timeText(34.45), '00:34.450')
  assert.equal(timeText(NaN), '--:--.---')
  assert.equal(mod(-0.25, 1), 0.75)
})

test('Six classified finishers use simulated crossing times, with no change to the player finish frame', () => {
  for (const items of [true, false])
    for (const track of circuits.keys()) {
      const r = new Race({ track, items, seed: 1405, difficulty: 0, paint: 6 })
      while (!r.finished && r.time < Math.max(210, r.course.length / 21)) r.step(pilot(r))
      assert.ok(r.finished)
      const snapshot = () =>
        JSON.stringify([r.time, r.lapTimes, r.drivers, r.events, r.pickups, r.routes, r.missiles])
      const before = snapshot()
      const order = r.standings()
      let batch = order.next()
      let n = 0
      while (!batch.done && n++ < 602) batch = order.next()
      assert.ok(batch.done)
      const rows = batch.value
      assert.equal(rows.length, 6)
      assert.equal(new Set(rows.map((d) => d.id)).size, 6)
      assert.equal(rows[r.place - 1].id, -1)
      assert.equal(rows[r.place - 1].time, r.time)
      assert.equal(rows[r.place - 1].paint, 6)
      for (const [index, row] of rows.entries()) {
        assert.ok(row.time >= rows[0].time && Number.isFinite(row.gap))
        if (index) assert.ok(row.time >= rows[index - 1].time)
        close(row.gap, row.time - rows[0].time)
      }
      assert.equal(snapshot(), before)
      assert.equal(r.standings().next().value, rows)
    }
})

test('Final order keeps an already finished car ahead and times a rival still on the approach', () => {
  const r = new Race()
  r.time = 85
  r.lap = 2
  r.split = 40
  Object.assign(r.player, { s: r.target - 0.1, x: -4, speed: 47 })
  for (const [i, d] of r.rivals.entries()) {
    Object.assign(d, { s: r.target - 20 * (i + 1), x: 3, speed: 50 })
  }
  Object.assign(r.rivals[2], { s: r.target + 25, finished: 84 })
  r.step({ throttle: true })
  assert.equal(r.place, 2)
  const order = r.standings()
  let result
  do {
    result = order.next()
  } while (!result.done)
  const [first, second, third] = result.value
  assert.equal(first.id, 2)
  close(first.time, 84)
  close(second.gap, r.time - 84)
  assert.equal(third.id, 0)
  assert.ok(third.time > 85.3 && third.time < 85.45)
})

test('Ghost timing stays live between samples and up to the exact finish even on old records', () => {
  const r = new Race({ mode: 1 })
  r.ghost = { trace: [0, 0, 0, 0, 400, 0, 0, 0, 800, 0, 0, 0], time: 0.18 }
  r.target = 10
  r.player.s = 6
  r.time = 0.4
  close(ghostDelta(r), 0.3)
  r.player.s = 6.6
  close(ghostDelta(r), 0.29)
  r.time = 0.6
  close(ghostDelta(r), 0.49)
  r.player.s = 9
  close(ghostDelta(r), 0.6 - (2 / 15 + 0.18) * 0.5)
  r.player.s = 10
  close(ghostDelta(r), 0.42)
  r.ghost = null
  assert.equal(ghostDelta(r), null)
})
