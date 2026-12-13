import { distance, type Point } from "@/lib/line-geometry"

import {
  CSS_PALETTE,
  createPen,
  recordingSurface,
  type Mark,
  type Pen,
} from "./pen"
import type { DrawState, DrillDefinition, Score, StrokeRecord } from "./types"

/** Points every `step` px along a path, so a demo stroke looks hand-sampled. */
export function densify(points: Point[], step = 3): Point[] {
  const out: Point[] = []
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i]!
    const b = points[i + 1]!
    const n = Math.max(1, Math.ceil(distance(a, b) / step))
    for (let k = 0; k < n; k++) {
      const t = k / n
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
    }
  }
  const last = points[points.length - 1]
  if (last) {
    out.push(last)
  }
  return out
}

/** A sampled closed curve as one stroke that ends where it started. */
export function closedStroke(curve: Point[]): Point[] {
  return densify([...curve, curve[0]!])
}

export function towards(a: Point, b: Point, t: number): Point {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
}

export type DemoRun<R> = { records: R[]; score: Score | null }

/** Play a perfect attempt through the drill's own rules. */
export function runDemo<T, R extends StrokeRecord>(
  def: DrillDefinition<T, R>,
  target: T,
  shortSide: number
): DemoRun<R> {
  const records: R[] = []
  const ctx = { target, shortSide }
  for (let guard = 0; guard < 24; guard++) {
    if (def.isAttemptComplete(records, target)) {
      return { records, score: def.scoreAttempt(records, ctx) }
    }
    const stroke = def.demoStroke(target, records)
    if (!stroke) {
      break
    }
    const outcome = def.acceptStroke(stroke, records, ctx)
    if (outcome.kind !== "accept") {
      break
    }
    records.push(outcome.record)
  }
  return { records, score: null }
}

/** Run `fn` with a repeatable Math.random, so icons look the same every load. */
export function withSeed<V>(seed: number, fn: () => V): V {
  let a = seed >>> 0
  const seeded = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const original = Math.random
  Math.random = seeded
  try {
    return fn()
  } finally {
    Math.random = original
  }
}

/** The target with `records` drawn in, in the drill's own layer order. */
export function paintDemo<T, R extends StrokeRecord>(
  pen: Pen,
  def: DrillDefinition<T, R>,
  state: DrawState<T, R>,
  live: Point[] = [],
  { width = 2.5, pressure = true }: { width?: number; pressure?: boolean } = {}
): void {
  def.drawUnderlay?.(pen, state)
  // Saved attempts carry pen pressure; demo strokes don't, so stay even.
  const ink = { color: pen.palette.ink, width, pressure }
  for (const r of state.current) {
    pen.ink(r.stroke, ink)
  }
  pen.ink(live, ink)
  def.drawTarget(pen, state)
}

export const ICON_VIEW = 240

export type IconSpec = { seed?: number; elo?: number }

/** SVG marks for the finished example, as a small sidebar picture. */
export function iconMarks<T, R extends StrokeRecord>(
  def: DrillDefinition<T, R>,
  { seed = 1, elo = 1000 }: IconSpec = {}
): Mark[] {
  const size = ICON_VIEW
  // A few spawns fail on a canvas this small: move on to the next seed.
  for (let s = seed; s < seed + 8; s++) {
    const target = withSeed(s, () =>
      def.spawn({
        width: size,
        height: size,
        sizePx: size * 0.72,
        elo,
        centered: true,
      })
    )
    if (!target) {
      continue
    }
    const { records } = runDemo(def, target, size)
    const { surface, marks } = recordingSurface()
    const pen = createPen(surface, CSS_PALETTE, size, size, {
      lineScale: 0.6,
      dotScale: 2,
      labels: false,
    })
    paintDemo(pen, def, { target, current: records, last: null })
    return marks
  }
  return []
}
