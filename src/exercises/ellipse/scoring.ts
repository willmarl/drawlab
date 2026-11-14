import { distance, type Point } from "@/lib/line-geometry"

import {
  ellipseCircumference,
  sampleEllipse,
  type EllipseTarget,
} from "./geometry"

export type EllipseScore = {
  total: number
  /** How close the stroke sits on the ideal oval */
  contour: number
  /** How much of the oval the stroke actually covers */
  coverage: number
  /** How well the stroke meets itself */
  closure: number
}

function scoreFromError(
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

function distPointToSeg(p: Point, a: Point, b: Point): number {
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

function distToPolyline(p: Point, poly: Point[], closed: boolean): number {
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

export function scoreEllipseStroke(
  stroke: Point[],
  target: EllipseTarget,
  shortSidePx: number
): EllipseScore {
  if (stroke.length < 2) {
    return { total: 0, contour: 0, coverage: 0, closure: 0 }
  }

  const ideal = sampleEllipse(target, 80)
  let contourSum = 0
  for (const p of stroke) {
    contourSum += distToPolyline(p, ideal, true)
  }
  const contourError = contourSum / stroke.length

  let coverageSum = 0
  for (const p of ideal) {
    coverageSum += distToPolyline(p, stroke, false)
  }
  const coverageError = coverageSum / ideal.length

  const closureError = distance(stroke[0]!, stroke[stroke.length - 1]!)
  const radius = (target.rx + target.ry) / 2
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

/** A loop counts when it travels a real share of the oval, even if it closes. */
export function isMeaningfulLoop(
  stroke: Point[],
  target: EllipseTarget,
  pathLength: number
): boolean {
  if (stroke.length < 8) {
    return false
  }
  const circ = ellipseCircumference(target.rx, target.ry)
  return pathLength >= Math.max(24, circ * 0.45)
}
