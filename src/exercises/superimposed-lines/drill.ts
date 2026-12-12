import { densify } from "@/drill/demo"
import type { DrillDefinition, StrokeRecord } from "@/drill/types"
import {
  distPointToSeg,
  distToPolyline,
  polylineLength,
  scoreFromError,
} from "@/lib/curve-scoring"
import { clamp, distance, type Point } from "@/lib/line-geometry"
import { placeLocal, randomBetween, rotatePoint } from "@/lib/placement"
import { isMeaningfulStroke } from "@/lib/stroke-validity"

type PathKind = "line" | "arc" | "wave"

type GuidePath = {
  kind: PathKind
  /** Sampled from start to end. */
  points: Point[]
}

type TraceRecord = StrokeRecord & {
  start: number
  path: number
  reach: number
  total: number
}

const SAMPLES = 64

/** Arcs show up as Elo climbs, then waves — the drawabox progression. */
function pickKind(elo: number): PathKind {
  const arc = clamp((elo - 800) / 2000, 0, 0.45)
  const wave = clamp((elo - 2000) / 2000, 0, 0.3)
  const r = Math.random()
  if (r < wave) {
    return "wave"
  }
  if (r < wave + arc) {
    return "arc"
  }
  return "line"
}

function localPath(kind: PathKind, length: number): Point[] {
  const half = length / 2
  const sag = length * randomBetween(0.1, 0.22) * (Math.random() < 0.5 ? 1 : -1)
  const amp = length * randomBetween(0.05, 0.09)
  const cycles = randomBetween(1, 1.5)
  const phase = Math.random() * Math.PI * 2
  const points: Point[] = []
  for (let i = 0; i <= SAMPLES; i++) {
    const t = i / SAMPLES
    const x = -half + t * length
    let y = 0
    if (kind === "arc") {
      y = sag * (1 - (2 * t - 1) ** 2)
    } else if (kind === "wave") {
      y = amp * Math.sin(phase + t * cycles * Math.PI * 2)
    }
    points.push({ x, y })
  }
  return points
}

/**
 * Distance from each stroke point to the path, skipping points that run past
 * the end: drawabox lets superimposed lines overshoot, never undershoot.
 */
function meanPathError(stroke: Point[], path: Point[]): number {
  const a = path[path.length - 2]!
  const b = path[path.length - 1]!
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len2 = dx * dx + dy * dy || 1
  let sum = 0
  let n = 0
  for (const p of stroke) {
    const d = distToPolyline(p, path, false)
    const pastEnd = ((p.x - b.x) * dx + (p.y - b.y) * dy) / len2 > 0
    // Only an overshoot if the end is also the nearest part of the path.
    if (pastEnd && distPointToSeg(p, a, b) <= d + 1e-6) {
      continue
    }
    sum += d
    n++
  }
  return n ? sum / n : Infinity
}

/** Superimposed lines: trace the same ruler line again and again. */
export const superimposedLinesDrill: DrillDefinition<GuidePath, TraceRecord> = {
  storageKey: "drawlab.superimposed-lines.v1",
  defaults: { attemptsPerRound: 8 },
  copy: {
    sizeLabel: "length",
    newTarget: "New line",
    instructions:
      "Trace the guide from the dot, right on top of it, every time. Overshooting the end is fine; stopping short is not.",
    eloMeaning: "Higher Elo means longer guides, then arcs, then waves.",
  },
  spawn: ({ width, height, sizePx, elo, centered }) => {
    const kind = pickKind(elo)
    const angle = Math.random() * Math.PI * 2
    const local = localPath(kind, Math.max(48, sizePx)).map((p) =>
      rotatePoint(p, angle)
    )
    const placed = placeLocal(local, { width, height, padding: 32, centered })
    if (!placed) {
      return null
    }
    return { kind, points: local.map(placed.map) }
  },
  anchors: (t) => [t.points[0]!, t.points[t.points.length - 1]!],
  acceptStroke: (stroke, _current, { target, shortSide }) => {
    const length = polylineLength(target.points)
    if (!isMeaningfulStroke(stroke, length, shortSide)) {
      return { kind: "smudge" }
    }
    // Score in the direction the stroke was drawn.
    const first = target.points[0]!
    const last = target.points[target.points.length - 1]!
    const path =
      distance(stroke[0]!, first) <= distance(stroke[0]!, last)
        ? target.points
        : [...target.points].reverse()

    let reachSum = 0
    for (const p of path) {
      reachSum += distToPolyline(p, stroke, false)
    }

    const start = scoreFromError(
      distance(stroke[0]!, path[0]!),
      Math.max(4, shortSide * 0.008),
      Math.max(24, shortSide * 0.08)
    )
    const onPath = scoreFromError(
      meanPathError(stroke, path),
      Math.max(1.5, shortSide * 0.003),
      Math.max(10, shortSide * 0.03)
    )
    const reach = scoreFromError(
      reachSum / path.length,
      Math.max(3, shortSide * 0.006),
      Math.max(20, length * 0.12)
    )
    const total = Math.round(start * 0.2 + onPath * 0.5 + reach * 0.3)
    return {
      kind: "accept",
      record: { stroke, start, path: onPath, reach, total },
    }
  },
  isAttemptComplete: (current) => current.length >= 1,
  demoStroke: (target) => densify(target.points),
  scoreAttempt: ([r]) => ({
    total: r!.total,
    parts: [
      { label: "start", value: r!.start },
      { label: "on line", value: r!.path },
      { label: "reach", value: r!.reach },
    ],
  }),
  drawUnderlay: (pen, { target }) => {
    pen.polyline(target.points, { color: pen.palette.guide, width: 2 })
  },
  drawTarget: (pen, { target }) => {
    pen.dot(target.points[0]!, { filled: true, radius: 5 })
  },
}
