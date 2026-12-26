import { mod, randomSource } from './circuits.js'
import { openQuay } from './landmarks.js'

// Only advertisements belong in this rotation. 8 and 9 are corner arrows,
// 12–14 are course markers. Keep those readable at every occurrence.
const posters = [0, 1, 2, 3, 4, 5, 6, 7, 10, 11, 15]
export const upright = (id) => id >= 4 && id <= 7

export function planSigns(c) {
  const count = Math.ceil(c.length / 3.55)
  const step = c.length / count
  const rand = randomSource(97383 + c.id)
  const signs = []
  const bySegment = new Map()
  for (let i = 0; i < count; i++) {
    const side = i % 16 === 3 ? -1 : i % 16 === 10 ? 1 : 0
    const s = i * step
    if (!side || c.tunnel(s + step / 2) || c.viaduct(s + step / 2) || openQuay(c, s, side)) continue
    if (c.ramps.some((a) => s >= a.start - 26 && s < a.lip + (c.id >= 5 ? 143 : 23))) continue
    if (c.deckPair && Math.abs(s - c.deckPair.lower) < 29) continue
    const sign = { i, s, side }
    bySegment.set(i, sign)
    signs.push(sign)
  }
  // Design the seam as well: the last five panels before the start see the
  // first five panels after it. No random retries and no per-frame work.
  for (const [k, sign] of signs.entries()) {
    const possible = posters.filter(
      (id) =>
        !signs.some((other, j) => j < k && other.id === id && Math.min(k - j, signs.length - k + j) <= 5)
    )
    const first = sign.side < 0 ? [1, 2, 1, 1, 0, 2, 3][c.id] : [0, 3, 3, 2, 3, 0, 1][c.id]
    sign.id = sign.s < 55 && possible.includes(first) ? first : possible[Math.floor(rand() * possible.length)]
    sign.height = 3.25 + rand() * 3.1
    sign.tilt = 0.39 + rand() * 0.48
  }
  const towers = []
  return {
    count,
    step,
    signs,
    bySegment,
    lightClear(s, side) {
      // Until a driver has passed a sign, posts just before it can hide
      // the entire image. Reserve an approach, including across the lap line.
      // The climbing lane moves outward and rises under the camera. Its next
      // outside sign can line up with a lamp an entire light spacing earlier.
      if (c.ramps.some((a) => s > a.start - 26 && s < a.lip + 190)) return false
      if (c.deckPair && Math.abs(s - c.deckPair.lower) < 21) return false
      const climbing = c.forkAt(s)?.high === side || c.forkAt(s + 20)?.high === side
      const reserve = climbing ? 54 : 18
      return !signs.some((a) => a.side === side && mod(a.s - s + 5, c.length) < 5 + reserve)
    },
    facade(s, preferred) {
      // Towers can face one another or the close roadside boards. Favor
      // artwork absent from the same neighbourhood, including across the grid.
      const gap = (id) => {
        let d = Infinity
        for (const a of [signs, towers])
          for (const q of a)
            if (q.id === id) {
              const diff = Math.abs(q.s - s)
              d = Math.min(d, diff, c.length - diff)
            }
        return d
      }
      let id = preferred,
        best = gap(preferred)
      if (best < 98)
        for (const candidate of posters) {
          const distance = gap(candidate)
          if (distance > best) {
            best = distance
            id = candidate
          }
          if (best >= 118) break
        }
      towers.push({ s, id })
      return id
    },
  }
}
