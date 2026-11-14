import { distance, type LineSegment, type Point } from "@/lib/line-geometry"
import type { ScoreBreakdown } from "@/lib/scoring"
import { scoreStroke } from "@/lib/scoring"
import {
  quadDiagonals,
  quadEdges,
  type Quad,
} from "@/exercises/uneven-square/geometry"
import type { EdgeAttempt } from "@/exercises/uneven-square/scoring"

export type { EdgeAttempt }

export type CrossedScore = {
  total: number
  edges: ScoreBreakdown[]
  diagonals: ScoreBreakdown[]
}

/** Cost of assigning a stroke to an ideal segment (best orientation). */
function segmentMatchCost(stroke: Point[], segment: LineSegment): number {
  if (stroke.length < 2) {
    return Infinity
  }
  const s0 = stroke[0]!
  const s1 = stroke[stroke.length - 1]!
  const forward = distance(s0, segment.start) + distance(s1, segment.end)
  const reverse = distance(s0, segment.end) + distance(s1, segment.start)
  return Math.min(forward, reverse)
}

function matchStrokeToSegments(
  stroke: Point[],
  segments: LineSegment[],
  usedIndexes: Set<number>
): number {
  let bestIndex = -1
  let bestCost = Infinity
  for (let i = 0; i < segments.length; i++) {
    if (usedIndexes.has(i)) {
      continue
    }
    const cost = segmentMatchCost(stroke, segments[i]!)
    if (cost < bestCost) {
      bestCost = cost
      bestIndex = i
    }
  }
  return bestIndex
}

export function matchStrokeToEdge(
  stroke: Point[],
  quad: Quad,
  usedEdgeIndexes: Set<number>
): number {
  return matchStrokeToSegments(stroke, quadEdges(quad), usedEdgeIndexes)
}

export function matchStrokeToDiagonal(
  stroke: Point[],
  quad: Quad,
  usedDiagonalIndexes: Set<number>
): number {
  return matchStrokeToSegments(stroke, quadDiagonals(quad), usedDiagonalIndexes)
}

export function scoreSegmentStroke(
  stroke: Point[],
  segment: LineSegment,
  shortSidePx: number
): ScoreBreakdown {
  return scoreStroke(stroke, segment, shortSidePx)
}

export function scoreCrossedAttempt(
  edgeAttempts: EdgeAttempt[],
  diagonalAttempts: EdgeAttempt[]
): CrossedScore {
  const edges = edgeAttempts
    .slice()
    .sort((a, b) => a.edgeIndex - b.edgeIndex)
    .map((e) => e.score)
  const diagonals = diagonalAttempts
    .slice()
    .sort((a, b) => a.edgeIndex - b.edgeIndex)
    .map((e) => e.score)
  const all = [...edges, ...diagonals]
  if (all.length === 0) {
    return { total: 0, edges: [], diagonals: [] }
  }
  const total = Math.round(all.reduce((sum, e) => sum + e.total, 0) / all.length)
  return { total, edges, diagonals }
}
