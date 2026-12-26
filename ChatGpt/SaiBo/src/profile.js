import { cars, circuits, paints } from './circuits.js'

import { replayWithJumps } from './jumps.js'
import { GHOST_HZ } from './race.js'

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

// Count actual replay files too, including an orphan left by an older version.
export function recordInventory(profile) {
  return circuits.map((_, track) => {
    const bests = Object.keys(profile.records).filter((key) => key.startsWith(track + '-')).length
    let ghost = false
    try {
      // Inspect presence without decoding every frame of all long replays.
      ghost = localStorage.getItem(REPLAY_TAG + track) !== null
    } catch {
      // The browser may still allow in-memory scores.
    }
    return { bests, ghost }
  })
}

// Only accept a specific circuit id or the explicit all-tracks scope. Keep the
// saved garage, controls, audio and any fields written by another version.
export function clearRecords(profile, scope) {
  const tracks = circuits.map((_, i) => i).filter((i) => scope === 'all' || i === scope)
  if (!tracks.length) return false
  const prune = (records) => {
    const kept = { ...records }
    for (const track of tracks) {
      for (let mode = 0; mode < 7; mode++) delete kept[track + '-' + mode]
    }
    return kept
  }
  const removed = []
  try {
    const raw = localStorage.getItem(KEY)
    const saved = raw === null ? null : JSON.parse(raw)
    for (const track of tracks) {
      const key = REPLAY_TAG + track
      const replay = localStorage.getItem(key)
      if (replay === null) continue
      localStorage.removeItem(key)
      removed.push([key, replay])
    }
    // Commit the small profile last. An exception must not clear the in-memory
    // scoreboard, nor leave the player with a false success notification.
    if (saved?.records) {
      saved.records = prune(saved.records)
      localStorage.setItem(KEY, JSON.stringify(saved))
    }
  } catch {
    for (const [key, replay] of removed) {
      try {
        localStorage.setItem(key, replay)
      } catch {
        // A browser can revoke access or run out of space mid-operation.
      }
    }
    return false
  }
  profile.records = prune(profile.records)
  return true
}

// Keep an already-open tab from writing deleted times back on a settings change.
export function syncRecords(profile, key) {
  if (key !== KEY && key !== null) return false
  const next = loadProfile().records
  if (JSON.stringify(next) === JSON.stringify(profile.records)) return false
  profile.records = next
  return true
}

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
    trace: g.lift ? g.trace : replayWithJumps(circuits[profile.track], g.trace, GHOST_HZ),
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
          lift: true,
          trace: race.trace,
        })
      : false
  return { pb, old, saved, storedGhost }
}
