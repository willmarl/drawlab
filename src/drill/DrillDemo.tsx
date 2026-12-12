import { useEffect, useRef, useState } from "react"

import { distance, type Point } from "@/lib/line-geometry"
import { cn } from "cn"

import { paintDemo, runDemo } from "./demo"
import { canvasSurface, createPen, paintPaper, readPalette } from "./pen"
import type { DrillDefinition, StrokeRecord } from "./types"

/** Pause on the bare target before the first stroke, ms. */
const LEAD_MS = 600
/** Pause between strokes, ms. */
const GAP_MS = 260
/** Time to look at the finished attempt before the next one, ms. */
const HOLD_MS = 1800
/** Drawing speed, px per ms. */
const SPEED = 0.6

type Scene<T, R> = {
  target: T
  records: R[]
  /** Cumulative length along each stroke, for cutting it part-way. */
  lengths: number[][]
  starts: number[]
  durations: number[]
  total: number
}

function cumulative(stroke: Point[]): number[] {
  const out = [0]
  for (let i = 1; i < stroke.length; i++) {
    out.push(out[i - 1]! + distance(stroke[i - 1]!, stroke[i]!))
  }
  return out
}

/** The first `f` (0–1) of a stroke by length. */
function partial(stroke: Point[], lengths: number[], f: number): Point[] {
  const goal = f * lengths[lengths.length - 1]!
  const out: Point[] = [stroke[0]!]
  for (let i = 1; i < stroke.length; i++) {
    if (lengths[i]! <= goal) {
      out.push(stroke[i]!)
      continue
    }
    const seg = lengths[i]! - lengths[i - 1]!
    const t = seg > 0 ? (goal - lengths[i - 1]!) / seg : 0
    const a = stroke[i - 1]!
    const b = stroke[i]!
    out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
    break
  }
  return out
}

const easeInOut = (t: number) =>
  t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2

/**
 * Loops a perfect attempt on a fresh target: the computer draws each stroke
 * in order, holds the finished result, then starts over on a new one.
 */
export function DrillDemo<T, R extends StrokeRecord>({
  def,
  elo,
  className,
}: {
  def: DrillDefinition<T, R>
  elo: number
  className?: string
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [caption, setCaption] = useState("")

  useEffect(() => {
    const container = containerRef.current
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!container || !canvas || !ctx) {
      return
    }
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches

    let raf = 0
    let scene: Scene<T, R> | null = null
    let startedAt = 0
    let size = { width: 0, height: 0, dpr: 0 }
    let shownCaption = ""

    const build = (width: number, height: number): Scene<T, R> | null => {
      const side = Math.min(width, height)
      const target = def.spawn({
        width,
        height,
        sizePx: side * 0.62,
        elo,
        centered: true,
      })
      if (!target) {
        return null
      }
      const { records } = runDemo(def, target, side)
      const lengths = records.map((r) => cumulative(r.stroke))
      const starts: number[] = []
      const durations: number[] = []
      let t = LEAD_MS
      for (const l of lengths) {
        const d = 180 + l[l.length - 1]! / SPEED
        starts.push(t)
        durations.push(d)
        t += d + GAP_MS
      }
      return { target, records, lengths, starts, durations, total: t + HOLD_MS }
    }

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const rect = container.getBoundingClientRect()
      const width = Math.floor(rect.width)
      const height = Math.floor(rect.height)
      const dpr = window.devicePixelRatio || 1
      if (width < 40 || height < 40) {
        return
      }
      if (width !== size.width || height !== size.height || dpr !== size.dpr) {
        size = { width, height, dpr }
        canvas.width = Math.floor(width * dpr)
        canvas.height = Math.floor(height * dpr)
        scene = null
      }
      const elapsed = now - startedAt
      if (!scene || (!reduceMotion && elapsed > scene.total)) {
        scene = build(width, height)
        startedAt = now
        if (!scene) {
          return
        }
      }
      const t = reduceMotion ? scene.total : now - startedAt

      // How far the playback has got: finished strokes, plus one in progress.
      let done = 0
      let live: Point[] = []
      scene.records.forEach((r, i) => {
        const local = (t - scene!.starts[i]!) / scene!.durations[i]!
        if (local >= 1) {
          done = i + 1
        } else if (local > 0) {
          live = partial(r.stroke, scene!.lengths[i]!, easeInOut(local))
        }
      })

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const palette = readPalette()
      paintPaper(ctx, palette, width, height)
      const pen = createPen(canvasSurface(ctx), palette, width, height)
      const current = scene.records.slice(0, done)
      paintDemo(pen, def, { target: scene.target, current, last: null }, live)
      const tip = live[live.length - 1]
      if (tip) {
        ctx.beginPath()
        ctx.arc(tip.x, tip.y, 4, 0, Math.PI * 2)
        ctx.fillStyle = palette.ink
        ctx.fill()
      }

      const finished = done === scene.records.length
      const next = finished
        ? "Done — now it's your turn"
        : (def.progress?.(current, scene.target) ?? "")
      if (next !== shownCaption) {
        shownCaption = next
        setCaption(next)
      }
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [def, elo])

  return (
    <div
      ref={containerRef}
      className={cn("relative min-h-0 overflow-hidden", className)}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
      {caption ? (
        <div className="pointer-events-none absolute top-2 left-2 border border-border/70 bg-background/85 px-2 py-1 text-xs backdrop-blur-sm">
          {caption}
        </div>
      ) : null}
    </div>
  )
}
