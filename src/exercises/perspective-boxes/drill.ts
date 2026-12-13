import { densify, towards } from "@/drill/demo"
import type { DrillDefinition, StrokeRecord } from "@/drill/types"
import { average, scoreFromError } from "@/lib/curve-scoring"
import {
  clamp,
  distance,
  meanPerpendicularDeviation,
  type Point,
} from "@/lib/line-geometry"
import { randomBetween } from "@/lib/placement"
import { pathLength } from "@/lib/stroke-validity"

/** One receding edge to draw: from a corner toward a vanishing point. */
type Edge = { corner: number; vp: number }

type PerspectiveScene = {
  horizonY: number
  vps: Point[]
  corners: Point[]
  /** Given lines (the front face or front edge), as corner index pairs. */
  given: [number, number][]
  edges: Edge[]
}

type EdgeRecord = StrokeRecord & {
  edge: number
  /** Stroke ends, oriented so `from` is at the corner. */
  from: Point
  to: Point
  start: number
  aim: number
  straight: number
  total: number
}

function angleBetween(a: Point, b: Point): number {
  const d = Math.atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y)
  return Math.abs(d)
}

function direction(from: Point, to: Point): Point {
  return { x: to.x - from.x, y: to.y - from.y }
}

/**
 * Pick the open edge this stroke is aiming for: whichever corner one of its
 * ends sits on, then whichever vanishing point it heads toward.
 */
function matchEdge(
  stroke: Point[],
  scene: PerspectiveScene,
  used: Set<number>
): { edge: number; from: Point; to: Point } | null {
  const ends: [Point, Point][] = [
    [stroke[0]!, stroke[stroke.length - 1]!],
    [stroke[stroke.length - 1]!, stroke[0]!],
  ]
  let best: { edge: number; from: Point; to: Point } | null = null
  let bestCost = Infinity
  scene.edges.forEach((e, i) => {
    if (used.has(i)) {
      return
    }
    const corner = scene.corners[e.corner]!
    const vp = scene.vps[e.vp]!
    for (const [from, to] of ends) {
      const cost =
        distance(from, corner) +
        angleBetween(direction(from, to), direction(corner, vp)) * 200
      if (cost < bestCost) {
        bestCost = cost
        best = { edge: i, from, to }
      }
    }
  })
  return best
}

/** Extend the drawn edge until it crosses the horizon (or a fixed reach). */
function extendToHorizon(
  from: Point,
  to: Point,
  scene: PerspectiveScene,
  reach: number
): Point {
  const d = direction(from, to)
  const len = Math.hypot(d.x, d.y) || 1
  const ux = d.x / len
  const uy = d.y / len
  if (Math.abs(uy) > 1e-3) {
    const t = (scene.horizonY - from.y) / uy
    if (t > 0 && t < reach * 3) {
      return { x: from.x + ux * t, y: from.y + uy * t }
    }
  }
  return { x: from.x + ux * reach, y: from.y + uy * reach }
}

function perspectiveDrill(
  kind: "plotted" | "rough"
): DrillDefinition<PerspectiveScene, EdgeRecord> {
  return {
    storageKey: `drawlab.${kind}-perspective.v1`,
    defaults: { attemptsPerRound: 2 },
    history: "last",
    copy:
      kind === "plotted"
        ? {
            sizeLabel: "box height",
            newTarget: "New box",
            instructions:
              "From the top and bottom of the front edge, draw the four box edges toward the two vanishing points on the horizon.",
            eloMeaning: "Higher Elo means a taller front edge.",
          }
        : {
            sizeLabel: "box size",
            newTarget: "New box",
            instructions:
              "From each corner of the front face, draw the box edge that recedes toward the vanishing point. The guide extends your lines so you can see where they miss.",
            eloMeaning: "Higher Elo means a larger front face.",
          },
    spawn: ({ width, height, sizePx }) => {
      const pad = 36
      if (width < 160 || height < 160) {
        return null
      }
      const horizonY = height * randomBetween(0.38, 0.62)
      const size = clamp(sizePx, 48, Math.min(width, height) * 0.45)

      if (kind === "plotted") {
        const vps = [
          { x: pad + randomBetween(0, width * 0.08), y: horizonY },
          { x: width - pad - randomBetween(0, width * 0.08), y: horizonY },
        ]
        const x = randomBetween(width * 0.35, width * 0.65)
        // Front edge straddles the horizon, or sits fully above/below it.
        const offset = randomBetween(-size * 0.9, size * 0.9)
        const top = clamp(
          horizonY - size / 2 + offset,
          pad,
          height - pad - size
        )
        const corners = [
          { x, y: top },
          { x, y: top + size },
        ]
        return {
          horizonY,
          vps,
          corners,
          given: [[0, 1]],
          edges: [
            { corner: 0, vp: 0 },
            { corner: 0, vp: 1 },
            { corner: 1, vp: 0 },
            { corner: 1, vp: 1 },
          ],
        }
      }

      const vp = { x: width * randomBetween(0.4, 0.6), y: horizonY }
      const aspectW = randomBetween(0.8, 1.2)
      const aspectH = randomBetween(0.7, 1.1)
      // Every corner needs room to recede toward the vanishing point, so the
      // face keeps its distance; shrink it if the canvas is too tight.
      for (let i = 0; i < 400; i++) {
        const shrink = 0.85 ** Math.floor(i / 80)
        const w = size * 0.8 * aspectW * shrink
        const h = size * 0.8 * aspectH * shrink
        const minGap = Math.max(60, Math.max(w, h) * 0.6)
        const left = randomBetween(pad, width - pad - w)
        const top = randomBetween(pad, height - pad - h)
        const corners = [
          { x: left, y: top },
          { x: left + w, y: top },
          { x: left + w, y: top + h },
          { x: left, y: top + h },
        ]
        const vpInside =
          vp.x > left - 20 &&
          vp.x < left + w + 20 &&
          vp.y > top - 20 &&
          vp.y < top + h + 20
        if (!vpInside && corners.every((c) => distance(c, vp) >= minGap)) {
          return {
            horizonY,
            vps: [vp],
            corners,
            given: [
              [0, 1],
              [1, 2],
              [2, 3],
              [3, 0],
            ],
            edges: [0, 1, 2, 3].map((corner) => ({ corner, vp: 0 })),
          }
        }
      }
      return null
    },
    anchors: (scene) => [...scene.corners, ...scene.vps],
    acceptStroke: (stroke, current, { target: scene, shortSide }) => {
      if (pathLength(stroke) < Math.max(16, shortSide * 0.03)) {
        return { kind: "smudge" }
      }
      const used = new Set(current.map((r) => r.edge))
      const match = matchEdge(stroke, scene, used)
      if (!match) {
        return { kind: "ignore" }
      }
      const e = scene.edges[match.edge]!
      const corner = scene.corners[e.corner]!
      const vp = scene.vps[e.vp]!
      const aimDeg =
        (angleBetween(direction(match.from, match.to), direction(corner, vp)) *
          180) /
        Math.PI
      const start = scoreFromError(
        distance(match.from, corner),
        Math.max(4, shortSide * 0.008),
        Math.max(24, shortSide * 0.06)
      )
      const aim = scoreFromError(aimDeg, 1, 8)
      const straight = scoreFromError(
        meanPerpendicularDeviation(stroke, {
          start: match.from,
          end: match.to,
        }),
        Math.max(1.5, shortSide * 0.003),
        Math.max(10, shortSide * 0.03)
      )
      return {
        kind: "accept",
        record: {
          stroke,
          edge: match.edge,
          from: match.from,
          to: match.to,
          start,
          aim,
          straight,
          total: Math.round(start * 0.2 + aim * 0.55 + straight * 0.25),
        },
      }
    },
    isAttemptComplete: (current, scene) => current.length >= scene.edges.length,
    demoStroke: (scene, current) => {
      const used = new Set(current.map((r) => r.edge))
      const edge = scene.edges.find((_, i) => !used.has(i))
      if (!edge) {
        return null
      }
      const corner = scene.corners[edge.corner]!
      // Plotted lines run all the way to the VP; rough ones just head there.
      const reach = kind === "plotted" ? 1 : 0.45
      return densify([corner, towards(corner, scene.vps[edge.vp]!, reach)])
    },
    scoreAttempt: (strokes) => ({
      total: average(strokes.map((r) => r.total)),
      parts: [
        { label: "start", value: average(strokes.map((r) => r.start)) },
        { label: "aim", value: average(strokes.map((r) => r.aim)) },
        { label: "straight", value: average(strokes.map((r) => r.straight)) },
      ],
    }),
    progress: (current, scene) =>
      `Edge ${Math.min(current.length + 1, scene.edges.length)} / ${scene.edges.length}`,
    drawGuide: (pen, scene, last) => {
      for (const r of last.strokes) {
        const e = scene.edges[r.edge]!
        const corner = scene.corners[e.corner]!
        const vp = scene.vps[e.vp]!
        pen.segment(corner, vp, {
          color: pen.palette.guide,
          width: 2,
          dash: [6, 6],
        })
        // Your line, carried on to the horizon: where it lands vs the VP.
        pen.segment(
          r.to,
          extendToHorizon(r.from, r.to, scene, distance(corner, vp)),
          {
            color: pen.palette.inkMuted,
            width: 1.25,
            dash: [2, 5],
          }
        )
      }
    },
    drawTarget: (pen, { target: scene }) => {
      // Past both edges, so it still crosses the screen in a rotated view.
      pen.segment(
        { x: -pen.width, y: scene.horizonY },
        { x: pen.width * 2, y: scene.horizonY },
        { color: pen.palette.label, width: 1 }
      )
      for (const [a, b] of scene.given) {
        pen.segment(scene.corners[a]!, scene.corners[b]!, { width: 2 })
      }
      for (const vp of scene.vps) {
        pen.dot(vp, { filled: true, radius: 5, label: "VP" })
      }
      for (const c of scene.corners) {
        pen.dot(c, { radius: 4.5 })
      }
    },
  }
}

export const plottedPerspectiveDrill = perspectiveDrill("plotted")
export const roughPerspectiveDrill = perspectiveDrill("rough")
