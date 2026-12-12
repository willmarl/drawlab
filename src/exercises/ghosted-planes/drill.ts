import { densify } from "@/drill/demo"
import type { DrillDefinition, StrokeRecord } from "@/drill/types"
import { average } from "@/lib/curve-scoring"
import { distance, type LineSegment, type Point } from "@/lib/line-geometry"
import { scoreStroke, type ScoreBreakdown } from "@/lib/scoring"
import { isMeaningfulStroke } from "@/lib/stroke-validity"

import {
  averageSideLength,
  quadDiagonals,
  quadEdges,
  spawnUnevenQuad,
  type Quad,
} from "./geometry"

type SegmentKind = "side" | "cross"

type PlaneRecord = StrokeRecord & {
  kind: SegmentKind
  index: number
  score: ScoreBreakdown
}

/** Cost of assigning a stroke to a segment, in either direction. */
function matchCost(stroke: Point[], seg: LineSegment): number {
  const s0 = stroke[0]!
  const s1 = stroke[stroke.length - 1]!
  return Math.min(
    distance(s0, seg.start) + distance(s1, seg.end),
    distance(s0, seg.end) + distance(s1, seg.start)
  )
}

/** Index of the nearest segment not yet used, or -1. */
export function matchSegment(
  stroke: Point[],
  segments: LineSegment[],
  used: Set<number>
): number {
  let best = -1
  let bestCost = Infinity
  segments.forEach((seg, i) => {
    if (used.has(i)) {
      return
    }
    const cost = matchCost(stroke, seg)
    if (cost < bestCost) {
      bestCost = cost
      best = i
    }
  })
  return best
}

const SIDES = 4
const CROSSES = 2

/**
 * Ghosted planes: connect four dots with straight sides, optionally followed
 * by both diagonals (the drawabox version adds them to find the centre).
 */
function planesDrill(
  withDiagonals: boolean
): DrillDefinition<Quad, PlaneRecord> {
  const needed = (current: PlaneRecord[]) => {
    const sides = current.filter((r) => r.kind === "side").length
    if (sides < SIDES) {
      return { kind: "side" as const, done: sides, of: SIDES }
    }
    const crosses = current.length - sides
    return { kind: "cross" as const, done: crosses, of: CROSSES }
  }

  const openSegments = (target: Quad, current: PlaneRecord[]) => {
    const step = needed(current)
    const segments =
      step.kind === "side" ? quadEdges(target) : quadDiagonals(target)
    const used = new Set(
      current.filter((r) => r.kind === step.kind).map((r) => r.index)
    )
    return { step, segments, used }
  }

  return {
    storageKey: withDiagonals
      ? "drawlab.crossed-square.v1"
      : "drawlab.uneven-square.v1",
    history: "last",
    copy: {
      sizeLabel: "size",
      newTarget: "New points",
      instructions: withDiagonals
        ? "Draw four sides, then both diagonals (any order within each step). Best of the round vs the pass bar adjusts Elo."
        : "Connect all four dots with straight sides (any order). Best of the round vs the pass bar adjusts Elo.",
      eloMeaning: "Higher Elo means a larger plane.",
    },
    spawn: ({ width, height, sizePx, centered }) =>
      spawnUnevenQuad(width, height, sizePx, { centered }),
    anchors: (q) => q.corners,
    acceptStroke: (stroke, current, { target, shortSide }) => {
      const { step, segments, used } = openSegments(target, current)
      const open = segments.filter((_, i) => !used.has(i))
      const idealLength =
        step.kind === "side"
          ? averageSideLength(target)
          : average(open.map((s) => distance(s.start, s.end)))
      if (!isMeaningfulStroke(stroke, idealLength, shortSide)) {
        return { kind: "smudge" }
      }
      const index = matchSegment(stroke, segments, used)
      if (index < 0) {
        return { kind: "ignore" }
      }
      return {
        kind: "accept",
        record: {
          stroke,
          kind: step.kind,
          index,
          score: scoreStroke(stroke, segments[index]!, shortSide),
        },
      }
    },
    isAttemptComplete: (current) =>
      current.length >= SIDES + (withDiagonals ? CROSSES : 0),
    demoStroke: (target, current) => {
      const { segments, used } = openSegments(target, current)
      const seg = segments.find((_, i) => !used.has(i))
      return seg ? densify([seg.start, seg.end]) : null
    },
    scoreAttempt: (strokes) => {
      const of = (kind: SegmentKind) =>
        strokes.filter((r) => r.kind === kind).map((r) => r.score)
      const all = strokes.map((r) => r.score)
      const parts = [
        { label: "sides", value: average(of("side").map((s) => s.total)) },
      ]
      if (withDiagonals) {
        parts.push({
          label: "cross",
          value: average(of("cross").map((s) => s.total)),
        })
      }
      parts.push({
        label: "straight",
        value: average(all.map((s) => s.straightness)),
      })
      return { total: average(all.map((s) => s.total)), parts }
    },
    progress: (current) => {
      const step = needed(current)
      const label = step.kind === "side" ? "Side" : "Cross"
      return `${label} ${Math.min(step.done + 1, step.of)} / ${step.of}`
    },
    drawGuide: (pen, _quad, last) => {
      for (const r of last.strokes) {
        const { start, end } = r.score.oriented
        pen.segment(start, end, {
          color: pen.palette.guide,
          width: 2.5,
          dash: [6, 6],
        })
      }
    },
    drawTarget: (pen, { target }) => {
      target.corners.forEach((p, i) => {
        pen.dot(p, { filled: i === 0, label: String(i + 1) })
      })
    },
  }
}

export const unevenSquareDrill = planesDrill(false)
export const crossedSquareDrill = planesDrill(true)
