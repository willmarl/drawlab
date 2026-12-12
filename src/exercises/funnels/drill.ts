import { closedStroke } from "@/drill/demo"
import type { DrillDefinition, StrokeRecord } from "@/drill/types"
import {
  average,
  centroid,
  isMeaningfulLoop,
  scoreLoop,
  type LoopScore,
} from "@/lib/curve-scoring"
import { distance, type Point } from "@/lib/line-geometry"
import { placeLocal, randomBetween, rotatePoint } from "@/lib/placement"

type Slot = {
  center: Point
  /** Sampled ideal ellipse. */
  curve: Point[]
  /** Ends of the ellipse's minor axis, on the central line. */
  ticks: [Point, Point]
}

type Funnel = {
  axis: [Point, Point]
  left: Point[]
  right: Point[]
  slots: Slot[]
  /** Unit vector along the axis, for drawing the ticks. */
  along: Point
}

type FunnelRecord = StrokeRecord & { slot: number; score: LoopScore }

const ARC_SAMPLES = 48

/**
 * Widest ellipse (minor axis along the funnel's axis, ratio `r`) centred at
 * `s` that stays between the walls: the walls are `±halfWidth(s)`.
 */
function fitEllipse(
  s: number,
  r: number,
  halfWidth: (s: number) => number
): number {
  let lo = 0
  let hi = halfWidth(s) * 1.5
  for (let i = 0; i < 30; i++) {
    const a = (lo + hi) / 2
    let fits = true
    for (let k = 0; k < 48 && fits; k++) {
      const th = (k / 48) * Math.PI * 2
      fits = a * Math.abs(Math.cos(th)) <= halfWidth(s + r * a * Math.sin(th))
    }
    if (fits) {
      lo = a
    } else {
      hi = a
    }
  }
  return lo
}

/** Funnels: ellipses split in half by the minor axis, touching both walls. */
export const funnelsDrill: DrillDefinition<Funnel, FunnelRecord> = {
  storageKey: "drawlab.funnels.v1",
  defaults: { attemptsPerRound: 2 },
  history: "last",
  copy: {
    sizeLabel: "length",
    newTarget: "New funnel",
    instructions:
      "Fill each slot with an ellipse that touches both walls, cut in half by the centre line. The ticks mark how tall each one should be.",
    eloMeaning: "Higher Elo means a longer funnel.",
  },
  spawn: ({ width, height, sizePx, centered }) => {
    // Local frame: the axis runs along y from 0 to L, walls at x = ±w(y).
    const L = Math.max(120, sizePx)
    const narrow = L * randomBetween(0.08, 0.14)
    const wide = L * randomBetween(0.34, 0.46)
    const halfWidth = (y: number) => {
      const t = Math.min(1, Math.max(0, y / L))
      return narrow + (wide - narrow) * t * t
    }
    const count = L > 360 ? 5 : 4
    const first = L * 0.2
    const lastS = L * 0.86
    const spacing = (lastS - first) / (count - 1)

    const localSlots = Array.from({ length: count }, (_, i) => {
      const s = first + i * spacing
      // Degree opens up toward the wide end, like a cone seen from above.
      let r = 0.22 + (0.32 * i) / (count - 1)
      let a = fitEllipse(s, r, halfWidth)
      // Keep neighbours from overlapping.
      if (r * a > spacing * 0.45) {
        r = (spacing * 0.45) / a
        a = fitEllipse(s, r, halfWidth)
      }
      return { s, a, b: r * a }
    })

    const left: Point[] = []
    const right: Point[] = []
    for (let i = 0; i <= ARC_SAMPLES; i++) {
      const y = (i / ARC_SAMPLES) * L
      left.push({ x: -halfWidth(y), y })
      right.push({ x: halfWidth(y), y })
    }

    const angle = Math.random() * Math.PI * 2
    const rot = (p: Point) => rotatePoint(p, angle)
    const placed = placeLocal([...left, ...right].map(rot), {
      width,
      height,
      padding: 36,
      centered,
    })
    if (!placed) {
      return null
    }
    const to = (p: Point) => placed.map(rot(p))

    return {
      axis: [to({ x: 0, y: -L * 0.04 }), to({ x: 0, y: L * 1.04 })],
      left: left.map(to),
      right: right.map(to),
      along: rot({ x: 0, y: 1 }),
      slots: localSlots.map(({ s, a, b }) => {
        const curve: Point[] = []
        for (let k = 0; k < 80; k++) {
          const th = (k / 80) * Math.PI * 2
          curve.push(to({ x: a * Math.cos(th), y: s + b * Math.sin(th) }))
        }
        return {
          center: to({ x: 0, y: s }),
          curve,
          ticks: [to({ x: 0, y: s - b }), to({ x: 0, y: s + b })],
        }
      }),
    }
  },
  anchors: (f) => [
    f.left[0]!,
    f.left[f.left.length - 1]!,
    f.right[0]!,
    f.right[f.right.length - 1]!,
  ],
  acceptStroke: (stroke, current, { target, shortSide }) => {
    const used = new Set(current.map((r) => r.slot))
    const c = centroid(stroke)
    let slot = -1
    let best = Infinity
    target.slots.forEach((s, i) => {
      const d = distance(c, s.center)
      if (!used.has(i) && d < best) {
        best = d
        slot = i
      }
    })
    if (slot < 0) {
      return { kind: "ignore" }
    }
    const ideal = target.slots[slot]!.curve
    if (!isMeaningfulLoop(stroke, ideal)) {
      return { kind: "smudge" }
    }
    return {
      kind: "accept",
      record: { stroke, slot, score: scoreLoop(stroke, ideal, shortSide) },
    }
  },
  isAttemptComplete: (current, target) => current.length >= target.slots.length,
  demoStroke: (target, current) => {
    const used = new Set(current.map((r) => r.slot))
    const slot = target.slots.find((_, i) => !used.has(i))
    return slot ? closedStroke(slot.curve) : null
  },
  scoreAttempt: (strokes) => {
    const scores = strokes.map((r) => r.score)
    return {
      total: average(scores.map((s) => s.total)),
      parts: [
        { label: "fit", value: average(scores.map((s) => s.contour)) },
        { label: "cover", value: average(scores.map((s) => s.coverage)) },
        { label: "close", value: average(scores.map((s) => s.closure)) },
      ],
    }
  },
  progress: (current, target) =>
    `Ellipse ${Math.min(current.length + 1, target.slots.length)} / ${target.slots.length}`,
  drawGuide: (pen, target) => {
    for (const slot of target.slots) {
      pen.polyline(slot.curve, {
        color: pen.palette.guide,
        width: 2.5,
        dash: [6, 6],
        closed: true,
      })
    }
  },
  drawTarget: (pen, { target }) => {
    pen.segment(target.axis[0], target.axis[1], { width: 1.25 })
    pen.polyline(target.left)
    pen.polyline(target.right)
    // Short ticks across the axis at each slot's minor-axis ends.
    const n = { x: -target.along.y, y: target.along.x }
    for (const slot of target.slots) {
      for (const p of slot.ticks) {
        pen.segment(
          { x: p.x - n.x * 6, y: p.y - n.y * 6 },
          { x: p.x + n.x * 6, y: p.y + n.y * 6 },
          { width: 1.5 }
        )
      }
    }
  },
}
