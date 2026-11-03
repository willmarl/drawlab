import {
  distance,
  meanPerpendicularDeviation,
  type LineSegment,
  type Point,
} from "./line-geometry"

export type ScoreBreakdown = {
  total: number
  start: number
  end: number
  straightness: number
  /** Ideal oriented so start matches stroke direction */
  oriented: LineSegment
}

function scoreFromError(errorPx: number, fullCreditPx: number, zeroAtPx: number): number {
  if (errorPx <= fullCreditPx) {
    return 100
  }
  if (errorPx >= zeroAtPx) {
    return 0
  }
  const t = (errorPx - fullCreditPx) / (zeroAtPx - fullCreditPx)
  return Math.round((1 - t) * 100)
}

/**
 * Score a stroke against ideal endpoints.
 * Auto-orients: if stroke starts nearer to ideal.end, treat as reversed.
 */
export function scoreStroke(
  stroke: Point[],
  ideal: LineSegment,
  shortSidePx: number
): ScoreBreakdown {
  if (stroke.length < 2) {
    return {
      total: 0,
      start: 0,
      end: 0,
      straightness: 0,
      oriented: ideal,
    }
  }

  const strokeStart = stroke[0]!
  const strokeEnd = stroke[stroke.length - 1]!

  const distToIdealStart = distance(strokeStart, ideal.start)
  const distToIdealEnd = distance(strokeStart, ideal.end)
  const oriented: LineSegment =
    distToIdealStart <= distToIdealEnd
      ? ideal
      : { start: ideal.end, end: ideal.start }

  const startError = distance(strokeStart, oriented.start)
  const endError = distance(strokeEnd, oriented.end)
  const meanDev = meanPerpendicularDeviation(stroke, oriented)

  const endpointFull = Math.max(4, shortSidePx * 0.008)
  const endpointZero = Math.max(24, shortSidePx * 0.08)
  const straightFull = Math.max(1.5, shortSidePx * 0.003)
  const straightZero = Math.max(10, shortSidePx * 0.03)

  const start = scoreFromError(startError, endpointFull, endpointZero)
  const end = scoreFromError(endError, endpointFull, endpointZero)
  const straightness = scoreFromError(meanDev, straightFull, straightZero)

  const total = Math.round(start * 0.25 + end * 0.25 + straightness * 0.5)

  return { total, start, end, straightness, oriented }
}
