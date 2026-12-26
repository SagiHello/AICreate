import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Race, STEP } from '../src/race.js'
import { circuits, cars, TAU, clamp, mod } from '../src/circuits.js'
import {
  collect,
  useItem,
  itemHint,
  available,
  spinAngle,
  catalogue,
  incoming,
  offeredItem,
  rearApproach,
  tickItems,
} from '../src/items.js'
import { roadBounds, manifold } from '../src/contact.js'

const wait = (r, seconds, input = {}) => {
  for (let i = 0; i < Math.round(seconds / STEP); i++) r.step(input)
}
const scenario = (track = 0) => {
  const r = new Race({ track, items: true, seed: 986 })
  r.pickups = []
  r.player.s = 12
  r.drivers.forEach((d, i) => {
    if (i) d.s = -50 - i * 45
    d.x = 0
  })
  return r
}
const grab = (r, type, d = r.player) => collect(r, d, { type, used: 0 })
function activate(r, type, d = r.player) {
  grab(r, type, d)
  assert.equal(d.held, type)
  assert.equal(useItem(r, d), true)
  assert.equal(d.held, null)
}

test('Only item races populate all tracks, with reusable stations and time trials always clean', () => {
  for (const track of circuits) {
    const race = new Race({ track: track.id, items: true })
    assert.deepEqual(new Set(race.pickups.map((i) => i.type)), new Set(Object.keys(catalogue)))
    assert.equal(new Race({ track: track.id, items: false }).pickups.length, 0)
    assert.equal(new Race({ track: track.id, mode: 1, items: true }).pickups.length, 0)
    for (const i of race.pickups) {
      assert.ok(Math.abs(i.x) < track.half - 1.52)
      assert.ok(i.s > 90 && i.s < track.length - 19)
      assert.ok(
        track.pads.every((p) => Math.abs(p.s - i.s) >= 31),
        track.name + ' item overlaps pad ' + i.s
      )
    }
    const p = race.player
    const item = race.pickups.find((i) => i.type === 'shield')
    p.s = item.s - 0.14
    p.x = item.x
    p.speed = 86
    race.step({ throttle: true })
    assert.equal(p.shield, 0)
    assert.equal(p.held, 'shield')
    assert.equal(p.uses, 0)
    assert.ok(!available(item, p, 0) && available(item, p, 1))
    wait(race, 0.06, { throttle: true })
    assert.equal(p.uses, 0)
    assert.equal(useItem(race), true)
    assert.equal(p.shield, 8)
    assert.equal(p.uses, 1)
    p.s = track.length + item.s - 0.14
    p.x = item.x
    p.route = 0
    race.lap = 2
    race.step({ throttle: true })
    assert.equal(p.uses, 1)
    assert.equal(p.held, 'shield')
    assert.equal(useItem(race), true)
    assert.equal(p.uses, 2)
    assert.equal(available(item, p, 1), false)
  }
})

test('All four pickups stay inert until explicitly released and never fire twice', () => {
  for (const type of ['shield', 'smoke', 'pulse', 'rocket']) {
    const r = scenario()
    const p = r.player
    assert.equal(useItem(r), false)
    p.speed = 30
    r.pickups = [{ type, s: p.s + 0.1, x: 0, used: 0 }]
    r.step({ throttle: true })
    assert.equal(p.held, type)
    assert.equal(r.bursts.at(-1).type, 'pickup')
    assert.equal(r.drain().filter((e) => e.type === 'pickup' && e.value === type).length, 1)
    // Even the shield's entire lifetime can pass while the item is stored.
    wait(r, 8.5, { throttle: true })
    assert.equal(p.held, type)
    assert.equal(p.uses, 0)
    assert.equal(p.shield, 0)
    assert.deepEqual([r.clouds.length, r.missiles.length, r.bursts.length], [0, 0, 0])
    assert.ok(r.rivals.every((d) => !d.jam && !d.blind && !d.stun))
    const a = r.rivals[0]
    a.s = p.s + 15
    a.invulnerable = 0
    assert.equal(useItem(r), true)
    assert.equal(useItem(r), false)
    assert.equal(p.held, null)
    assert.equal(p.uses, 1)
    if (type === 'smoke') {
      assert.equal(r.clouds.length, 1)
      assert.equal(r.clouds[0].s, p.s - 5)
      assert.equal(r.clouds[0].x, p.x)
    }
    if (type === 'shield') assert.equal(p.shield, 8)
    if (type === 'rocket') assert.equal(r.missiles.length, 1)
    if (type === 'pulse') {
      assert.equal(r.bursts.at(-1).type, 'pulse')
      assert.ok(a.jam > 1)
    }
  }
})

test('Full slot keeps the chosen item across laps. Stored shields do not cancel peel traps', () => {
  const r = scenario()
  const p = r.player
  grab(r, 'shield')
  const spare = { type: 'rocket', used: 0 }
  collect(r, p, spare)
  assert.equal(p.held, 'shield')
  assert.equal(spare.used, 0)
  p.speed = 40
  p.s = r.course.length - 0.1
  r.step()
  assert.equal(r.lap, 2)
  assert.equal(p.held, 'shield')
  grab(r, 'peel')
  assert.ok(p.spin > 0 && !p.shield && p.slips === 1 && p.blocks === 0)
  assert.equal(p.held, 'shield')
  wait(r, 1)
  assert.ok(useItem(r))
  collect(r, p, spare)
  assert.equal(p.held, 'rocket')
  assert.equal(p.uses, 1)
  assert.equal(p.shield, 8)
})

test('Rocket preview tracks overtakes, only samples randomness on use, and converts if the lead changes', () => {
  const r = scenario()
  const p = r.player
  const [a, b] = r.rivals
  a.s = p.s + 33
  let rolls = 0
  r.roll = () => {
    rolls++
    return 0
  }
  grab(r, 'rocket')
  assert.match(itemHint(r), /1 辆/)
  b.s = p.s + 30
  assert.match(itemHint(r), /2 辆/)
  a.s = p.s - 12
  assert.match(itemHint(r), /1 辆/)
  assert.equal(rolls, 0)
  assert.equal(useItem(r), true)
  assert.equal(r.missiles[0].target, b)
  assert.equal(rolls, 1)
  grab(r, 'rocket')
  assert.match(itemHint(r), /护盾/)
  useItem(r)
  assert.equal(p.shield, 8)
  assert.equal(rolls, 1)
})

test('Pulse preview and damage both follow the current road and distance at release', () => {
  const r = scenario(3)
  const f = r.course.forks[0]
  const p = r.player
  p.s = (f.start + f.end) / 2
  p.x = 3
  const [a, b] = r.rivals
  a.x = b.x = 4
  a.s = p.s + 21
  b.s = p.s - 65
  grab(r, 'pulse')
  assert.match(itemHint(r), /1 辆/)
  a.x = -4
  assert.match(itemHint(r), /无车/)
  b.s = p.s - 25
  assert.match(itemHint(r), /1 辆/)
  useItem(r)
  assert.ok(!a.jam && b.jam)
  assert.equal(p.strikes, 1)
})

test('A held shield can be activated at the last moment to block an incoming rocket', () => {
  const r = scenario()
  const p = r.player
  grab(r, 'shield')
  const a = r.rivals[0]
  a.s = p.s - 30
  activate(r, 'rocket', a)
  assert.match(itemHint(r), /火箭来袭/)
  wait(r, r.missiles[0].duration - 0.04)
  assert.ok(!p.shield && !p.blocks)
  assert.equal(useItem(r), true)
  wait(r, 0.07)
  assert.equal(p.blocks, 1)
  assert.ok(!p.shield && !p.stun && !a.strikes)
})

test('Time trials, classic racing and completed races ignore inventory input. Restart clears the slot', () => {
  for (const r of [new Race({ items: false }), new Race({ mode: 1, items: true })]) {
    grab(r, 'pulse')
    assert.equal(r.player.held, null)
    assert.equal(useItem(r), false)
  }
  const r = scenario()
  const p = r.player
  grab(r, 'rocket')
  r.lap = 2
  p.s = r.target - 0.02
  p.speed = 49
  r.step()
  assert.ok(r.finished)
  assert.equal(useItem(r), false)
  assert.equal(p.uses, 0)
  assert.equal(scenario().player.held, null)
})

test('Rivals keep smoke and pulse charges until another driver approaches', () => {
  for (const type of ['smoke', 'pulse']) {
    const r = scenario()
    const a = r.rivals[0]
    a.s = 155
    grab(r, type, a)
    wait(r, 1.1)
    assert.equal(a.held, type)
    assert.equal(a.uses, 0)
    r.player.s = a.s - 26
    wait(r, 0.24)
    assert.equal(a.held, null)
    assert.equal(a.uses, 1)
  }
})

test('A peel can be dodged or hit once per lap. A hit rotates 360 degrees, costs speed and returns control', () => {
  const r = scenario(),
    p = r.player
  const item = { type: 'peel', x: 0, s: 12.2, used: 0 }
  r.pickups = [item]
  p.speed = 62
  p.x = 3.5
  r.step({ throttle: true })
  assert.ok(!p.spin)
  p.x = 0
  p.s = 12
  r.step({ throttle: true })
  assert.equal(p.slips, 1)
  assert.ok(p.spin > 0.9 && p.speed < 34)
  assert.ok(!available(item, r.rivals[0], 0) && available(item, r.rivals[0], 1))
  wait(r, 0.47, { throttle: true, boost: true, steer: 1 })
  assert.ok(Math.abs(Math.abs(spinAngle(p)) - Math.PI) < 0.05)
  assert.equal(p.boosting, false)
  wait(r, 0.46)
  assert.ok(Math.abs(spinAngle(p)) > TAU - 0.025)
  wait(r, 0.3, { throttle: true, steer: 1 })
  assert.equal(spinAngle(p), 0)
  assert.ok(p.steer > 0.82 && p.speed > 29)
  assert.equal(r.drain().filter((e) => e.type === 'peel').length, 1)
})

test('Smoke remains behind the releasing car, blinds the pursuer once, then clears', () => {
  const r = scenario(),
    p = r.player,
    a = r.rivals[0]
  a.s = 26
  activate(r, 'smoke', a)
  assert.ok(r.clouds[0].s < a.s)
  r.step()
  assert.ok(p.blind > 1.35 && !a.blind)
  assert.equal(a.strikes, 1)
  wait(r, 1.5)
  assert.equal(p.blind, 0)
  wait(r, 2.3)
  assert.equal(r.clouds.length, 0)
  assert.equal(a.strikes, 1)
  const other = scenario()
  other.rivals[0].s = 5
  other.rivals[1].s = 17
  activate(other, 'smoke')
  other.step()
  assert.ok(other.rivals[0].blind && !other.player.blind && !other.rivals[1].blind)
})

test('Missiles randomly select a live car ahead, never behind or finished, with warning and a real stop', () => {
  const choices = new Set()
  for (const roll of [0.01, 0.57, 0.97]) {
    const r = scenario(),
      p = r.player
    r.roll = () => roll
    r.rivals[0].s = 47
    r.rivals[1].s = 90
    r.rivals[2].s = 114
    r.rivals[3].s = 126
    r.rivals[3].finished = 1
    activate(r, 'rocket')
    const { target, duration } = r.missiles[0]
    choices.add(target.id)
    wait(r, duration - 0.08)
    assert.ok(target.speed > 4 && !target.stun)
    wait(r, 0.12)
    assert.equal(r.missiles.length, 0)
    assert.ok(target.stun > 0.61)
    assert.equal(target.speed, 0)
    const s = target.s
    wait(r, 0.36)
    assert.equal(target.s, s)
    wait(r, 1.04)
    assert.ok(target.speed > 14 && !target.stun)
    assert.equal(p.strikes, 1)
  }
  assert.deepEqual([...choices], [0, 1, 2])
  const r = scenario()
  activate(r, 'rocket')
  assert.ok(!r.missiles.length && r.player.shield === 8)
  r.player.shield = 0
  r.rivals[0].s = -15
  r.player.speed = 41
  activate(r, 'rocket', r.rivals[0])
  assert.ok(r.drain().some((e) => e.type === 'lock'))
  wait(r, 1.09, { throttle: true, boost: true })
  assert.ok(r.player.stun && !r.player.speed && !r.player.boosting && r.player.invulnerable)
  assert.ok(r.drain().some((e) => e.type === 'blast'))
})

test('Shield absorbs a missile in flight and one peel or pulse. Jam interrupts boost and expires', () => {
  const r = scenario(),
    p = r.player,
    a = r.rivals[0]
  a.s = 87
  activate(r, 'rocket')
  activate(r, 'shield', a)
  wait(r, 1.46)
  assert.ok(!a.shield && !a.stun && a.blocks === 1)
  activate(r, 'shield')
  grab(r, 'peel')
  assert.ok(!p.spin && !p.shield && p.blocks === 1)
  wait(r, 2)
  p.speed = 36
  p.boosting = true
  r.rivals[1].s = p.s + 15
  r.rivals[1].x = 4
  activate(r, 'pulse', r.rivals[1])
  assert.ok(p.boosting && !p.jam && incoming(r)?.left === 0.9)
  for (let i = 0; i < 108; i++) tickItems(r, STEP)
  assert.ok(!p.boosting && p.jam > 1 && p.speed < 28)
  wait(r, 0.54, { throttle: true, boost: true })
  assert.ok(!p.boosting)
  wait(r, 1, { throttle: true, boost: true })
  assert.ok(p.boosting && !p.jam)
  const q = scenario()
  q.rivals[0].s = q.player.s - 15
  q.rivals[1].s = q.player.s + 22
  q.rivals[2].s = q.player.s + 90
  activate(q, 'shield', q.rivals[1])
  activate(q, 'pulse')
  assert.equal(q.player.strikes, 1)
  assert.ok(q.rivals[0].jam && !q.rivals[1].jam && !q.rivals[2].jam)
})

test('A single station cannot launch an AI salvo and allies cannot eat a player pickup', () => {
  const r = scenario()
  const item = { type: 'rocket', used: 0 }
  for (const d of r.rivals) collect(r, d, item)
  assert.equal(r.missiles.length, 0)
  assert.equal(r.rivals.filter((d) => d.held === 'rocket').length, 1)
  assert.ok(available(item, r.player, 0))
  collect(r, r.player, item)
  wait(r, 0.67)
  assert.equal(r.missiles.length, 1)
  assert.equal(r.player.uses, 0)
  assert.equal(r.player.held, 'rocket')
  assert.equal(useItem(r), true)
  assert.equal(r.player.uses, 1)
  assert.equal(available(item, r.player, 0), false)
})

test('All 19 junctions have two continuous physical decks, a shorter cut and a longer raised boost line', () => {
  const tracks = circuits.filter((c) => c.forks.length)
  assert.deepEqual(
    tracks.map((c) => c.forks.length),
    [3, 4, 5, 7]
  )
  assert.deepEqual(
    tracks.map((c) => c.blocks.length - 1),
    [16, 18, 24, 32]
  )
  for (const c of tracks)
    for (const f of c.forks) {
      assert.ok(c.pads.some((a) => a.s > f.start && a.s < f.end && Math.sign(a.x) === f.high))
      const length = []
      for (const sign of [-f.high, f.high]) {
        const x = (sign * c.half) / 2
        let total = 0
        let next = c.sample(f.start - 0.3, x)
        for (let s = f.start; s < f.end + 0.31; s += 0.3) {
          const pt = c.sample(s, x)
          const d = Math.hypot(next.x - pt.x, next.y - pt.y, next.h - pt.h)
          assert.ok(d > 0.29 && d < 0.365)
          assert.ok(Math.abs(pt.slope) < 0.16)
          assert.ok(!c.tunnel(s) && !c.viaduct(s))
          total += d
          next = pt
        }
        length.push(total)
        const r = new Race({ track: c.id, mode: 1 })
        const p = r.player
        p.s = f.start - 3
        p.x = x
        p.speed = 50
        while (p.s < f.end + 2 && r.time < Math.max(17, f.span / 24)) {
          // Try hard to cross the centre barrier at speed.
          const steer = p.s < f.start + 36 ? 0 : -sign
          r.step({ throttle: true, steer })
          if (c.forkAt(p.s)) {
            const [lo, hi] = roadBounds(c, p)
            assert.ok(p.x >= lo - 0.002 && p.x <= hi + 0.002 && p.x * sign > 0)
          }
        }
        assert.ok(p.s > f.end && p.route === 0)
        assert.equal(r.routes[f.index], sign)
      }
      assert.ok(length[1] > length[0] + 8)
      const s = (f.start + f.end) / 2
      const upper = c.sample(s, f.high * 5),
        lower = c.sample(s, -f.high * 5)
      assert.ok(upper.h - lower.h > 12)
      assert.ok(Math.hypot(upper.x - lower.x, upper.y - lower.y) > 50)
      const r = scenario(c.id),
        d = r.rivals[0]
      r.player.s = d.s = s
      r.player.x = 0.6
      d.x = -0.6
      assert.equal(manifold(r.player, d, c), null)
      activate(r, 'pulse')
      assert.equal(d.jam, 0)
      activate(r, 'smoke', d)
      r.step()
      assert.equal(r.player.blind, 0)
    }
})

test('84 item races with drivers on both decks reach the podium with bounded car motion', () => {
  for (const c of circuits)
    for (const car of cars)
      for (const difficulty of [0, 1, 2]) {
        const r = new Race({
          track: c.id,
          car: car.body,
          difficulty,
          items: true,
          seed: 1383 + c.id * 5 + car.body,
        })
        const p = r.player
        while (!r.finished && r.time < Math.max(230, c.length / 20)) {
          const look = p.s + p.speed * 0.15
          const k = c.branch(look, p.x)?.bend ?? c.at(look).bend
          const f = c.forkAt(p.s),
            up = !f ? r.nextFork() : null
          const lane = f
            ? Math.sign(p.x) * c.half * 0.5
            : up && up.distance < 90
              ? (r.lap === 1 ? 1 : -1) * c.half * 0.5
              : 0
          const steer = clamp(
            (k * p.speed ** 2 * 0.218 - (p.x - lane + p.lateral * 0.123) * 3.2) /
              ((8 + p.speed * 0.091) * car.grip),
            -1,
            1
          )
          if (p.held && r.time - p.pickedAt >= 0.72) assert.equal(useItem(r), true)
          r.step({
            throttle: true,
            steer,
            drift: Math.abs(k) > 0.006,
            boost: Math.abs(k) < 0.004 && (r.nitro > 24 || p.boosting),
          })
          for (const d of r.drivers) {
            assert.ok(d.speed >= 0 && d.speed < 108 && Number.isFinite(d.x + d.s + d.yaw))
            assert.ok(Math.abs(d.x) < c.half)
            const fork = c.forkAt(d.s)
            if (fork && mod(d.s, c.length) > fork.start + 12 && mod(d.s, c.length) < fork.end - 12)
              assert.ok(Math.abs(d.x) > 1 && d.x * d.route > 0)
          }
          assert.ok(r.nitro >= 0 && r.nitro <= 100)
        }
        assert.ok(r.finished && r.player.uses > 0 && r.lapTimes.length === 2)
        assert.ok(r.place >= 1 && r.place <= 6)
        assert.equal(r.place, 1 + r.rivals.filter((d) => d.finished && d.finished < r.time).length)
      }
})

test('Offers depend on approach rank, stay in sync with the road model, and do not roll for rockets', () => {
  const counts = []
  for (const rank of [1, 2, 3, 4, 5, 6]) {
    const totals = { shield: 0, rocket: 0, pulse: 0, smoke: 0 }
    for (const c of circuits)
      for (let seed = 0; seed < 8; seed++) {
        const r = new Race({ track: c.id, seed, items: true })
        r.roll = () => assert.fail('A pickup consumed a rocket-targeting roll')
        const p = r.player
        for (let lap = 0; lap < 2; lap++)
          for (let i = 0; i < r.pickups.length; i += 2) {
            const station = r.pickups.slice(i, i + 2)
            p.s = lap * c.length + station[0].s - 142
            r.rivals.forEach((d, j) => {
              d.s = p.s + (j < rank - 1 ? 1 : -1) * 30
              d.finished = 0
            })
            tickItems(r, STEP)
            const choices = station.map((it) => offeredItem(it, p, lap))
            assert.notEqual(choices[0], choices[1])
            if (!i) assert.deepEqual(choices, ['shield', 'rocket'])
            for (const [j, it] of station.entries()) {
              if (it.type === 'peel') {
                assert.equal(choices[j], 'peel')
                continue
              }
              if (i) totals[choices[j]]++
            }
            // Change order in the last few metres. The item already displayed
            // must still be the one the driver picks up.
            p.s = lap * c.length + station[0].s
            r.rivals.forEach((d) => (d.s = p.s + 5))
            tickItems(r, STEP)
            for (const [j, it] of station.entries()) {
              if (it.type === 'peel') continue
              p.held = null
              collect(r, p, it)
              assert.equal(p.held, choices[j])
            }
          }
      }
    counts.push(totals)
  }
  assert.ok(counts[0].smoke > counts[1].smoke && counts[1].smoke > counts[2].smoke)
  assert.equal(counts[4].smoke + counts[5].smoke, 0)
  assert.ok(counts[5].rocket > counts[4].rocket && counts[4].rocket > counts[2].rocket)
  assert.ok(counts[5].shield > counts[2].shield)
})

test('An already stored smoke gives a short boost only on release, in the last two without a pursuer', () => {
  const r = scenario(),
    p = r.player
  grab(r, 'smoke')
  r.rivals.forEach((d) => (d.s = p.s + 15))
  assert.match(itemHint(r), /追赶/)
  assert.equal(r.kick, 0)
  useItem(r)
  assert.equal(r.kick, 0.9)
  assert.equal(r.clouds.length, 1)
  r.kick = 0
  r.rivals[0].s = p.s - 25
  grab(r, 'smoke')
  assert.match(itemHint(r), /25 m/)
  useItem(r)
  assert.equal(r.kick, 0)
})

test('Rear radar filters out slower, finished and separated traffic and respects direction', () => {
  const r = scenario(4),
    p = r.player,
    q = r.rivals[0],
    f = r.course.forks[0]
  r.time = 8
  p.s = f.start + f.span / 2
  p.x = 3
  p.speed = 35
  q.s = p.s - 18
  q.x = -3
  q.speed = 48
  assert.equal(rearApproach(r), null)
  q.x = 5
  assert.deepEqual(rearApproach(r), { side: 1, gap: 18 })
  q.x = 1.4
  assert.equal(rearApproach(r).side, -1)
  q.speed = 34
  assert.equal(rearApproach(r), null)
  q.speed = 50
  q.finished = 8
  assert.equal(rearApproach(r), null)
  q.finished = 0
  q.x = 2
  p.s = r.course.length + 2
  q.s = -7
  assert.deepEqual(rearApproach(r), { side: 0, gap: 9 })
})

test('AI pulses give a real window to shield, escape or take the other deck, without surprising late arrivals', () => {
  for (const outcome of ['block', 'escape', 'fork', 'interrupt', 'hit']) {
    const r = scenario(4),
      p = r.player,
      [q, late] = r.rivals,
      f = r.course.forks[1]
    r.time = 6
    p.s = f.start + f.span / 2
    p.x = 3
    q.s = p.s - 18
    q.x = 2
    late.s = p.s + 56
    late.x = 4
    grab(r, 'shield')
    activate(r, 'pulse', q)
    assert.match(itemHint(r), /脉冲/)
    assert.equal(incoming(r).duration, 0.9)
    for (let i = 0; i < 103; i++) tickItems(r, STEP)
    assert.ok(!p.jam && incoming(r).left > 0)
    if (outcome === 'block') useItem(r)
    if (outcome === 'escape') p.s = q.s + 50
    if (outcome === 'fork') p.x = -3
    if (outcome === 'interrupt') q.spin = 0.5
    late.s = q.s + 7
    for (let i = 0; i < 8; i++) tickItems(r, STEP)
    assert.equal(incoming(r), null)
    assert.equal(!!p.jam, outcome === 'hit')
    assert.equal(p.blocks, outcome === 'block' ? 1 : 0)
    assert.equal(!!late.jam, false)
    assert.equal(r.pulses.length, 0)
  }
})
