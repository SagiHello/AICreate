import { cars, circuits, paints } from './circuits.js'

const KEY = 'neon-apex:v1'
const REPLAY_TAG = 'neon-apex:ghost:v1:'
export const safeInt = (n, lo, hi, base) => (Number.isInteger(n) && n >= lo && n <= hi ? n : base)
function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key))
  } catch {
    return null
  }
}
function store(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
function isTime(n) {
  return Number.isFinite(n) && n > 0 && n < 86400
}
export function loadProfile(touch = false, reduced = false) {
  const prev = read(KEY) || {}
  const num = (name, max, base = 0) => safeInt(prev[name], 0, max, base)
  const bool = (name, base = false) => (typeof prev[name] === 'boolean' ? prev[name] : base)
  const saved = {}
  for (let t = 0; t < circuits.length; t++)
    for (let k = 0; k < 7; k++) {
      const id = t + '-' + k
      const r = prev.records?.[id]
      if (!isTime(r?.time) || !cars[r?.car]) continue
      saved[id] = { time: r.time, car: numCar(r.car), rank: safeInt(r.rank, 1, 6, 6) }
    }
  return {
    track: num('track', circuits.length - 1),
    mode: num('mode', 1),
    items: bool('items', true),
    difficulty: num('difficulty', 2, 1),
    car: numCar(prev.car),
    colors: cars.map((c, i) => safeInt(prev.colors?.[i], 0, paints.length - 1, [0, 4, 1, 6][i])),
    quality: num('quality', 2, touch ? 1 : 2),
    camera: num('camera', 1),
    music: num('music', 100, 52),
    effects: num('effects', 100, 68),
    mute: bool('mute'),
    automatic: bool('automatic', touch),
    touch: bool('touch', touch),
    reduced: bool('reduced', reduced),
    showGhost: bool('showGhost', true),
    records: saved,
  }
}
function numCar(n) {
  return safeInt(n, 0, cars.length - 1, 0)
}
export const saveProfile = (profile) => store(KEY, profile)
export const recordKey = (profile, track = profile.track) =>
  track + '-' + (profile.mode ? 3 : profile.difficulty + (profile.items ? 4 : 0))
export function loadGhost(profile) {
  if (!profile.mode || !profile.showGhost) return null
  const g = read(REPLAY_TAG + profile.track)
  if (
    !g ||
    !Array.isArray(g.trace) ||
    g.trace.length < 8 ||
    g.trace.length > 36004 ||
    g.trace.length % 4 !== 0 ||
    !g.trace.every(Number.isFinite) ||
    g.time !== profile.records[recordKey(profile)]?.time
  )
    return null
  return {
    car: numCar(g.car),
    paint: safeInt(g.paint, 0, paints.length - 1, 0),
    trace: g.trace,
    time: g.time,
  }
}
export function saveResult(profile, race) {
  const key = recordKey(profile)
  const old = profile.records[key]
  const pb = !old || old.time > race.time
  if (pb) profile.records[key] = { time: race.time, car: race.car, rank: race.place }
  else if (race.place < old.rank) old.rank = race.place
  const saved = saveProfile(profile)
  const storedGhost =
    pb && race.mode && race.time <= 600 && saved
      ? store(REPLAY_TAG + profile.track, {
          time: race.time,
          car: race.car,
          paint: race.paint,
          trace: race.trace,
        })
      : false
  return { pb, old, saved, storedGhost }
}
