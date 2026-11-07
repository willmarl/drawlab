import { distance, type LineSegment, type Point } from "@/lib/line-geometry"
import { scoreStroke, type ScoreBreakdown } from "@/lib/scoring"

import { quadEdges, type Quad } from "./geometry"

export type EdgeAttempt = {
  edgeIndex: number
  stroke: Point[]
  score: ScoreBreakdown
}

export type QuadScore = {
  total: number
  edges: ScoreBreakdown[]
}

/** Cost of assigning a stroke to an ideal edge (best orientation). */
function edgeMatchCost(stroke: Point[], edge: LineSegment): number {
  if (stroke.length < 2) {
    return Infinity
  }
  const s0 = stroke[0]!
  const s1 = stroke[stroke.length - 1]!
  const forward = distance(s0, edge.start) + distance(s1, edge.end)
  const reverse = distance(s0, edge.end) + distance(s1, edge.start)
  return Math.min(forward, reverse)
}

/**
 * Match a new stroke to the nearest unmatched ideal edge.
 * Returns edge index or -1 if none left.
 */
export function matchStrokeToEdge(
  stroke: Point[],
  quad: Quad,
  usedEdgeIndexes: Set<number>
): number {
  const edges = quadEdges(quad)
  let bestIndex = -1
  let bestCost = Infinity
  for (let i = 0; i < edges.length; i++) {
    if (usedEdgeIndexes.has(i)) {
      continue
    }
    const cost = edgeMatchCost(stroke, edges[i]!)
    if (cost < bestCost) {
      bestCost = cost
      bestIndex = i
    }
  }
  return bestIndex
}

export function scoreQuadAttempt(edgeAttempts: EdgeAttempt[]): QuadScore {
  // Re-score is already on each attempt; average totals
  if (edgeAttempts.length === 0) {
    return { total: 0, edges: [] }
  }
  const edges = edgeAttempts
    .slice()
    .sort((a, b) => a.edgeIndex - b.edgeIndex)
    .map((e) => e.score)
  const total = Math.round(
    edges.reduce((sum, e) => sum + e.total, 0) / edges.length
  )
  return { total, edges }
}

export function scoreEdgeStroke(
  stroke: Point[],
  edge: LineSegment,
  shortSidePx: number
): ScoreBreakdown {
  return scoreStroke(stroke, edge, shortSidePx)
}
