import { test } from 'node:test'
import assert from 'node:assert/strict'
import { loadProfile, saveProfile, saveResult, recordKey, loadGhost } from '../src/profile.js'

const data = new Map()
globalThis.localStorage = {
  getItem: (k) => data.get(k) || null,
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
  assert.deepEqual(p.colors, [0, 4, 2])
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
