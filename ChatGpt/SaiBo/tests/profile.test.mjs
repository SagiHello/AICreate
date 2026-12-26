import { circuits } from '../src/circuits.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  loadProfile,
  saveProfile,
  saveResult,
  recordKey,
  loadGhost,
  clearRecords,
  recordInventory,
  syncRecords,
} from '../src/profile.js'

const data = new Map()
globalThis.localStorage = {
  getItem: (k) => data.get(k) || null,
  removeItem: (k) => data.delete(k),
  setItem: (k, v) => {
    data.set(k, v)
  },
}
const result = { time: 32.18, car: 1, paint: 2, trace: [0, 0, 0, 0, 122, 50, 0, 0], mode: 1, place: 1 }

test('Safe defaults and validation reject invalid saved settings', () => {
  data.set('neon-apex:v1', 'not json')
  const clean = loadProfile(true)
  assert.equal(clean.touch, true)
  assert.equal(clean.automatic, true)
  data.set(
    'neon-apex:v1',
    JSON.stringify({ car: 300, track: -1, music: 370, colors: ['9', null, 2], camera: 'b', touch: '0' })
  )
  const p = loadProfile()
  assert.equal(p.track, 0)
  assert.equal(p.touch, false)
  assert.equal(p.music, 52)
  assert.equal(p.car, 0)
  assert.deepEqual(p.colors, [0, 4, 2, 6])
})
test('Records split by track and race type, and a slower finish never overwrites a replay', () => {
  data.clear()
  const p = loadProfile()
  p.mode = 1
  const r = saveResult(p, result)
  assert.ok(r.saved && r.pb && r.storedGhost)
  const again = loadProfile()
  assert.deepEqual(loadGhost(again).trace, result.trace)
  assert.ok(!saveResult(p, { ...result, time: 42.5, trace: [] }).pb)
  assert.equal(loadGhost(again).time, result.time)
  again.difficulty = 2
  assert.equal(again.records[recordKey(again)].time, result.time)
  again.track = 1
  assert.equal(loadGhost(again), null)
  again.track = 0
  again.mode = 0
  assert.equal(loadGhost(again), null)
  assert.equal(again.records[recordKey(again)], undefined)
  saveResult(again, { ...result, time: 62, mode: 0, place: 2 })
  assert.equal(again.records[recordKey(again)].rank, 2)
  again.difficulty = 1
  assert.equal(again.records[recordKey(again)], undefined)
})
test('A full or disabled storage area is non-fatal', () => {
  const old = globalThis.localStorage
  globalThis.localStorage = {
    getItem: () => {
      throw Error('blocked')
    },
    setItem: () => {
      throw Error('full')
    },
  }
  const p = loadProfile()
  p.mode = 1
  assert.equal(saveProfile(p), false)
  assert.equal(saveResult(p, result).saved, false)
  assert.equal(p.records[recordKey(p)].time, result.time)
  globalThis.localStorage = old
})

test('An old street PB survives the item-mode upgrade, with a separate score and new red paint', () => {
  data.clear()
  data.set(
    'neon-apex:v1',
    JSON.stringify({
      difficulty: 1,
      mode: 0,
      track: 0,
      colors: [2, 5, 1],
      records: { '0-1': { car: 2, time: 71, rank: 2 } },
    })
  )
  const p = loadProfile(true)
  assert.deepEqual(p.colors, [2, 5, 1, 6])
  assert.equal(p.items, true)
  assert.equal(recordKey(p), '0-5')
  assert.ok(saveResult(p, { ...result, car: 3, mode: 0, time: 64.1 }).pb)
  p.items = false
  assert.equal(p.records[recordKey(p)].time, 71)
  p.track = 4
  p.car = 3
  p.difficulty = 2
  p.items = true
  saveResult(p, { ...result, mode: 0, time: 145.3, car: 3, place: 4 })
  const restored = loadProfile()
  assert.equal(recordKey(restored), '4-6')
  assert.equal(restored.records['0-5'].time, 64.1)
  assert.equal(restored.records['0-1'].time, 71)
  assert.equal(restored.records['4-6'].car, 3)
  assert.equal(restored.colors[restored.car], 6)
  restored.mode = 1
  assert.equal(recordKey(restored), '4-3')
})

test('Touch defaults stay independent of the saved throttle choice after upgrading', () => {
  data.clear()
  assert.equal(loadProfile(true).automatic, true)
  assert.equal(loadProfile(false).automatic, false)
  for (const touch of [false, true]) {
    for (const automatic of [false, true]) {
      saveProfile({ ...loadProfile(), touch, automatic })
      const p = loadProfile(!touch)
      assert.equal(p.touch, touch)
      assert.equal(p.automatic, automatic)
    }
  }
})

function fullProfile() {
  data.clear()
  const p = loadProfile(true)
  p.automatic = false
  p.music = 29
  p.colors[1] = 6
  for (let i = 0; i < circuits.length; i++) {
    p.track = i
    for (let j = 0; j < 7; j++) {
      p.mode = +(j === 3)
      p.difficulty = j < 3 ? j : j === 3 ? 1 : j - 4
      p.items = j > 3
      saveResult(p, { ...result, mode: p.mode, time: 71 + i + j / 100 })
    }
  }
  data.set('other-game:save', 'keep')
  data.set('neon-apex:ghost:v1:10', 'keep')
  return p
}

test('A track reset removes exactly its seven times and its own ghost, then a new lap can be saved', () => {
  const p = fullProfile()
  assert.deepEqual(recordInventory(p), Array(circuits.length).fill({ bests: 7, ghost: true }))
  const before = structuredClone(p)
  const otherGhost = data.get('neon-apex:ghost:v1:1')
  assert.ok(clearRecords(p, 0))
  assert.equal(Object.keys(p.records).length, (circuits.length - 1) * 7)
  assert.deepEqual(loadProfile(), p)
  assert.equal(data.has('neon-apex:ghost:v1:0'), false)
  assert.equal(data.get('neon-apex:ghost:v1:1'), otherGhost)
  for (const [key, record] of Object.entries(before.records))
    assert.deepEqual(p.records[key], key.startsWith('0-') ? undefined : record)
  assert.equal(p.automatic, false)
  p.track = 0
  p.mode = 1
  const next = saveResult(p, { ...result, time: 108 })
  assert.ok(next.pb && next.saved && next.storedGhost)
  assert.equal(loadGhost(loadProfile()).time, 108)
})
test('Reset all keeps paints, control settings and unrelated storage. Stale tabs receive deletion', () => {
  const p = fullProfile()
  const other = loadProfile()
  const keep = { ...p, records: {} }
  assert.ok(clearRecords(p, 'all'))
  assert.deepEqual(loadProfile(), keep)
  assert.equal(data.get('other-game:save'), 'keep')
  assert.equal(data.get('neon-apex:ghost:v1:10'), 'keep')
  assert.deepEqual(recordInventory(p), Array(circuits.length).fill({ bests: 0, ghost: false }))
  assert.equal(syncRecords(other, 'unrelated'), false)
  assert.equal(syncRecords(other, 'neon-apex:v1'), true)
  other.music = 67
  saveProfile(other)
  assert.deepEqual(loadProfile().records, {})
})
test('No implicit reset scope. Interrupted deletion preserves scores and rolls back removed ghosts', () => {
  const p = fullProfile()
  const before = structuredClone(p),
    disk = new Map(data)
  for (const scope of [null, undefined, '', -1, circuits.length, '0', false, NaN])
    assert.equal(clearRecords(p, scope), false)
  assert.deepEqual(data, disk)
  const storage = globalThis.localStorage
  try {
    for (const fail of ['getItem', 'removeItem', 'setItem']) {
      globalThis.localStorage = {
        ...storage,
        [fail](key, value) {
          if (key === (fail === 'removeItem' ? 'neon-apex:ghost:v1:2' : 'neon-apex:v1'))
            throw Error('storage unavailable')
          return storage[fail](key, value)
        },
      }
      assert.equal(clearRecords(p, 'all'), false)
      assert.deepEqual(p, before)
      assert.deepEqual(data, disk)
    }
  } finally {
    globalThis.localStorage = storage
  }
})
