import { distance, type Point } from "./line-geometry"

/** Full marks up to `fullCreditPx`, linear down to zero at `zeroAtPx`. */
export function scoreFromError(
  errorPx: number,
  fullCreditPx: number,
  zeroAtPx: number
): number {
  if (errorPx <= fullCreditPx) {
    return 100
  }
  if (errorPx >= zeroAtPx) {
    return 0
  }
  const t = (errorPx - fullCreditPx) / (zeroAtPx - fullCreditPx)
  return Math.round((1 - t) * 100)
}

export function distPointToSeg(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len2 = dx * dx + dy * dy
  if (len2 < 1e-6) {
    return distance(p, a)
  }
  const t = Math.max(
    0,
    Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2)
  )
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
}

export function distToPolyline(
  p: Point,
  poly: Point[],
  closed: boolean
): number {
  let best = Infinity
  const segments = closed ? poly.length : poly.length - 1
  for (let i = 0; i < segments; i++) {
    const d = distPointToSeg(p, poly[i]!, poly[(i + 1) % poly.length]!)
    if (d < best) {
      best = d
    }
  }
  return best
}

/** Length of a polyline; `closed` adds the last → first segment. */
export function polylineLength(points: Point[], closed = false): number {
  let total = 0
  for (let i = 1; i < points.length; i++) {
    total += distance(points[i - 1]!, points[i]!)
  }
  if (closed && points.length > 2) {
    total += distance(points[points.length - 1]!, points[0]!)
  }
  return total
}

export function centroid(points: Point[]): Point {
  const n = points.length || 1
  let x = 0
  let y = 0
  for (const p of points) {
    x += p.x
    y += p.y
  }
  return { x: x / n, y: y / n }
}

export type LoopScore = {
  total: number
  /** How close the stroke sits on the ideal curve. */
  contour: number
  /** How much of the curve the stroke covers. */
  coverage: number
  /** How well the stroke meets itself. */
  closure: number
}

/**
 * Score a freehand loop against an ideal closed curve (sampled, not repeated).
 * Tolerances scale with the curve's size and the canvas.
 */
export function scoreLoop(
  stroke: Point[],
  ideal: Point[],
  shortSidePx: number
): LoopScore {
  if (stroke.length < 2 || ideal.length < 8) {
    return { total: 0, contour: 0, coverage: 0, closure: 0 }
  }

  let contourSum = 0
  for (const p of stroke) {
    contourSum += distToPolyline(p, ideal, true)
  }
  let coverageSum = 0
  for (const p of ideal) {
    coverageSum += distToPolyline(p, stroke, false)
  }
  const contourError = contourSum / stroke.length
  const coverageError = coverageSum / ideal.length
  const closureError = distance(stroke[0]!, stroke[stroke.length - 1]!)

  const radius = polylineLength(ideal, true) / (2 * Math.PI)
  const scale = Math.max(shortSidePx, radius * 2, 1)

  const contour = scoreFromError(
    contourError,
    Math.max(2, scale * 0.004),
    Math.max(16, radius * 0.22)
  )
  const coverage = scoreFromError(
    coverageError,
    Math.max(3, scale * 0.006),
    Math.max(20, radius * 0.35)
  )
  const closure = scoreFromError(
    closureError,
    Math.max(8, radius * 0.1),
    Math.max(36, radius * 0.55)
  )

  const total = Math.round(contour * 0.45 + coverage * 0.4 + closure * 0.15)
  return { total, contour, coverage, closure }
}

export function loopParts(score: LoopScore) {
  return [
    { label: "fit", value: score.contour },
    { label: "cover", value: score.coverage },
    { label: "close", value: score.closure },
  ]
}

/** A loop counts when it travels a real share of the curve, even if it closes. */
export function isMeaningfulLoop(stroke: Point[], ideal: Point[]): boolean {
  if (stroke.length < 8) {
    return false
  }
  return (
    polylineLength(stroke) >= Math.max(24, polylineLength(ideal, true) * 0.45)
  )
}

export function average(values: number[]): number {
  if (values.length === 0) {
    return 0
  }
  return Math.round(values.reduce((a, b) => a + b, 0) / values.length)
}
