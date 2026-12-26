// The three marks are milestones on the same continuous boost curve.
// Compare against the fixed clock with a small tolerance at the exact tick.
export const driftMarks = [0.35, 0.8, 1.35]
export const driftColors = ['#d4efff', '#43dfff', '#ffac39', '#df86ff']
export function driftLevel(seconds) {
  for (let i = driftMarks.length - 1; i >= 0; i--) {
    if (seconds + 1e-9 >= driftMarks[i]) return i + 1
  }
  return 0
}

export function driftBoost(seconds) {
  return driftLevel(seconds) ? Math.min(0.93, 0.2 + seconds * 0.23) : 0
}
