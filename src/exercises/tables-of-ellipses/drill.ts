import { closedStroke } from "@/drill/demo"
import type { DrillDefinition, StrokeRecord } from "@/drill/types"
import {
  average,
  isMeaningfulLoop,
  scoreLoop,
  type LoopScore,
} from "@/lib/curve-scoring"
import type { Point } from "@/lib/line-geometry"
import { placeLocal, randomBetween, rotatePoint } from "@/lib/placement"

/** One row of the table, in its own frame: x along the row, y across it. */
type Row = {
  /** Row frame → canvas. */
  origin: Point
  angle: number
  scale: number
  length: number
  height: number
  /** Ellipse shape, in row units. */
  a: number
  b: number
  tilt: number
  /** Half the ellipse's extent along the row. */
  halfExtent: number
  count: number
}

type TableRecord = StrokeRecord & {
  ideal: Point[]
  /** How far along the row this ellipse reaches, row units. */
  reach: number
  score: LoopScore
}

const SAMPLES = 80

function toCanvas(row: Row, p: Point): Point {
  const r = rotatePoint({ x: p.x * row.scale, y: p.y * row.scale }, row.angle)
  return { x: r.x + row.origin.x, y: r.y + row.origin.y }
}

function toRow(row: Row, p: Point): Point {
  const r = rotatePoint(
    { x: p.x - row.origin.x, y: p.y - row.origin.y },
    -row.angle
  )
  return { x: r.x / row.scale, y: r.y / row.scale }
}

function ellipseAt(row: Row, cx: number, cy: number, scale = 1): Point[] {
  const c = Math.cos(row.tilt)
  const s = Math.sin(row.tilt)
  const out: Point[] = []
  for (let i = 0; i < SAMPLES; i++) {
    const t = (i / SAMPLES) * Math.PI * 2
    const x = row.a * scale * Math.cos(t)
    const y = row.b * scale * Math.sin(t)
    out.push(toCanvas(row, { x: cx + x * c - y * s, y: cy + x * s + y * c }))
  }
  return out
}

function corners(row: Row): Point[] {
  const h = row.height / 2
  return [
    { x: 0, y: -h },
    { x: row.length, y: -h },
    { x: row.length, y: h },
    { x: 0, y: h },
  ].map((p) => toCanvas(row, p))
}

/** Small sample of the shape to repeat, drawn just above the row. */
function sampleSpot(row: Row): { x: number; y: number } {
  return { x: row.halfExtent * 0.6, y: -row.height * 1.05 }
}

/** Where the next ellipse should sit: touching the previous one, or the left edge. */
function nextCenter(row: Row, current: TableRecord[]): number {
  const prev = current[current.length - 1]
  return (prev ? prev.reach : 0) + row.halfExtent
}

/**
 * Tables of ellipses: a row filled left to right with ellipses of one shape,
 * each touching the top, the bottom and the one before it.
 */
export const tablesOfEllipsesDrill: DrillDefinition<Row, TableRecord> = {
  storageKey: "drawlab.tables-of-ellipses.v1",
  defaults: { attemptsPerRound: 2 },
  history: "last",
  copy: {
    sizeLabel: "row length",
    newTarget: "New row",
    instructions:
      "Fill the row from the left with ellipses shaped like the sample: each touches the top, the bottom and the previous one. Keep the degree and tilt the same.",
    eloMeaning: "Higher Elo means a longer row.",
  },
  spawn: ({ width, height, sizePx, centered }) => {
    // Shape in units of a row 1 tall.
    const circle = Math.random() < 0.4
    const ratio = circle ? 1 : randomBetween(0.4, 0.75)
    const tilt = circle ? 0 : (randomBetween(-40, 40) * Math.PI) / 180
    const sin = Math.sin(tilt)
    const cos = Math.cos(tilt)
    // Touch top and bottom: the ellipse's half-height across the row is 0.5.
    const a = 0.5 / Math.sqrt(sin * sin + ratio * ratio * cos * cos)
    const b = ratio * a
    const halfExtent = Math.sqrt(a * a * cos * cos + b * b * sin * sin)
    const count = Math.round(randomBetween(4, 6))
    const length = count * 2 * halfExtent

    const angle = (randomBetween(-15, 15) * Math.PI) / 180
    const scale = Math.max(80, sizePx) / length
    const row: Row = {
      origin: { x: 0, y: 0 },
      angle,
      scale,
      length,
      height: 1,
      a,
      b,
      tilt,
      halfExtent,
      count,
    }
    const outline = [...corners(row), toCanvas(row, sampleSpot(row))]
    const placed = placeLocal(outline, { width, height, padding: 40, centered })
    if (!placed) {
      return null
    }
    return {
      ...row,
      scale: scale * placed.scale,
      origin: placed.map({ x: 0, y: 0 }),
    }
  },
  anchors: (row) => corners(row),
  acceptStroke: (stroke, current, { target: row, shortSide }) => {
    const ideal = ellipseAt(row, nextCenter(row, current), 0)
    if (!isMeaningfulLoop(stroke, ideal)) {
      return { kind: "smudge" }
    }
    const reach = Math.max(...stroke.map((p) => toRow(row, p).x))
    return {
      kind: "accept",
      record: {
        stroke,
        ideal,
        reach,
        score: scoreLoop(stroke, ideal, shortSide),
      },
    }
  },
  isAttemptComplete: (current, row) =>
    current.length >= row.count + 2 ||
    row.length - nextCenter(row, current) < row.halfExtent * 0.5,
  demoStroke: (row, current) =>
    closedStroke(ellipseAt(row, nextCenter(row, current), 0)),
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
  progress: (current, row) => `Ellipse ${current.length + 1} of ~${row.count}`,
  drawGuide: (pen, _row, last) => {
    for (const r of last.strokes) {
      pen.polyline(r.ideal, {
        color: pen.palette.guide,
        width: 2.5,
        dash: [6, 6],
        closed: true,
      })
    }
  },
  drawTarget: (pen, { target: row }) => {
    pen.polyline(corners(row), { closed: true })
    const spot = sampleSpot(row)
    pen.polyline(ellipseAt(row, spot.x, spot.y, 0.55), {
      color: pen.palette.label,
      width: 1.5,
      closed: true,
    })
  },
}
