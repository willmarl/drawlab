import { distance, type Point } from "./line-geometry"

/** Polyline length of a stroke. */
export function pathLength(stroke: Point[]): number {
  if (stroke.length < 2) {
    return 0
  }
  let total = 0
  for (let i = 1; i < stroke.length; i++) {
    total += distance(stroke[i - 1]!, stroke[i]!)
  }
  return total
}

/**
 * True if the stroke is large enough to count as an intentional attempt
 * (not an accidental tap / smidge).
 *
 * Rejects when path length or end-to-end span falls below a threshold
 * based on canvas size and the intended segment length.
 */
export function isMeaningfulStroke(
  stroke: Point[],
  idealLengthPx: number,
  shortSidePx: number
): boolean {
  if (stroke.length < 2) {
    return false
  }

  const minSpanPx = Math.max(
    12,
    shortSidePx * 0.02,
    idealLengthPx * 0.18
  )
  const length = pathLength(stroke)
  const endToEnd = distance(stroke[0]!, stroke[stroke.length - 1]!)

  if (length < minSpanPx) {
    return false
  }
  if (endToEnd < minSpanPx * 0.6) {
    return false
  }
  return true
}
