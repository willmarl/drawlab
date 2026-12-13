import { polylineLength } from "@/lib/curve-scoring"
import type { Point } from "@/lib/line-geometry"

import type { InkPoint } from "./pen"
import type { DrillDefinition, Score, StrokeRecord } from "./types"

/**
 * Re-run saved strokes through the drill's own rules. That rebuilds the
 * records its drawing and guide code expect, and the score.
 */
export function rebuildAttempt<T, R extends StrokeRecord>(
  def: DrillDefinition<T, R>,
  target: T,
  strokes: InkPoint[][],
  shortSide: number
): { records: R[]; score: Score | null } {
  const records: R[] = []
  const ctx = { target, shortSide }
  for (const stroke of strokes) {
    const outcome = def.acceptStroke(stroke, records, ctx)
    if (outcome.kind === "accept") {
      records.push(outcome.record)
    }
  }
  return {
    records,
    score: def.isAttemptComplete(records, target)
      ? def.scoreAttempt(records, ctx)
      : null,
  }
}

export type Box = { x: number; y: number; w: number; h: number }

/** A square box around the target and the strokes, with some air. */
export function frameAttempt(points: Point[], pad = 0.12): Box {
  if (points.length === 0) {
    return { x: 0, y: 0, w: 100, h: 100 }
  }
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  const x0 = Math.min(...xs)
  const x1 = Math.max(...xs)
  const y0 = Math.min(...ys)
  const y1 = Math.max(...ys)
  const side = Math.max(x1 - x0, y1 - y0, 40) * (1 + pad * 2)
  return {
    x: (x0 + x1) / 2 - side / 2,
    y: (y0 + y1) / 2 - side / 2,
    w: side,
    h: side,
  }
}

export type StrokeTiming = {
  /** Total time the pen was moving, ms. */
  drawMs: number
  /** Mean speed while drawing, px/s. */
  speed: number
}

/** How long the strokes took and how fast they went. */
export function strokeTiming(strokes: InkPoint[][]): StrokeTiming {
  let drawMs = 0
  let length = 0
  for (const s of strokes) {
    if (s.length > 1) {
      drawMs += Math.max(0, (s[s.length - 1]!.t ?? 0) - (s[0]!.t ?? 0))
      length += polylineLength(s)
    }
  }
  return { drawMs, speed: drawMs > 0 ? (length / drawMs) * 1000 : 0 }
}

/** Longest pause kept in playback; longer ones are cut to this, ms. */
const MAX_PAUSE = 700

/**
 * Playback clock for every point: real timing within strokes, with long
 * pauses (inside or between strokes) shortened.
 */
export function playbackTimes(strokes: InkPoint[][]): number[][] {
  let clock = 0
  let prev: number | null = null
  return strokes.map((s) =>
    s.map((p) => {
      const t = p.t ?? 0
      if (prev !== null) {
        clock += Math.min(Math.max(0, t - prev), MAX_PAUSE)
      }
      prev = t
      return clock
    })
  )
}
