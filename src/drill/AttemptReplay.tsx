import { RiPauseLine, RiPlayLine, RiRestartLine } from "@remixicon/react"
import { useEffect, useMemo, useRef, useState } from "react"

import { Button } from "@/components/ui/button"
import { decodeStrokes, type StoredAttempt } from "@/practice/archive"
import { cn } from "cn"

import { formatScoreParts } from "./format"
import {
  canvasSurface,
  createPen,
  paintGrid,
  readPalette,
  type InkPoint,
} from "./pen"
import {
  frameAttempt,
  playbackTimes,
  rebuildAttempt,
  strokeTiming,
} from "./replay"
import type { DrillDefinition, StrokeRecord } from "./types"

const SPEEDS = [0.5, 1, 2, 4] as const
/** Time on the bare target before the first stroke, ms. */
const LEAD_MS = 400

/**
 * Plays a saved attempt back at the speed it was drawn (long pauses
 * shortened), with the ideal answer on request.
 */
export function AttemptReplay<T, R extends StrokeRecord>({
  def,
  attempt,
  className,
}: {
  def: DrillDefinition<T, R>
  attempt: StoredAttempt
  className?: string
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [playing, setPlaying] = useState(true)
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1)
  const [showIdeal, setShowIdeal] = useState(false)
  const [restartKey, setRestartKey] = useState(0)

  const scene = useMemo(() => {
    try {
      return build()
    } catch {
      return null
    }
    function build() {
      const target = attempt.target as T
      const strokes = decodeStrokes(attempt.strokes)
      const shortSide = Math.min(attempt.width, attempt.height)
      const { records, score } = rebuildAttempt(def, target, strokes, shortSide)
      const times = playbackTimes(strokes)
      const lastStroke = times[times.length - 1]
      const total = LEAD_MS + (lastStroke?.[lastStroke.length - 1] ?? 0)
      return {
        target,
        strokes,
        records,
        score,
        times,
        total,
        box: frameAttempt([...def.anchors(target), ...strokes.flat()], 0.08),
        timing: strokeTiming(strokes),
      }
    }
  }, [def, attempt])

  // Playback position survives pause and speed changes.
  const clock = useRef(0)
  const settings = useRef({ playing, speed, showIdeal })
  useEffect(() => {
    settings.current = { playing, speed, showIdeal }
  })
  useEffect(() => {
    clock.current = 0
  }, [scene, restartKey])

  useEffect(() => {
    const container = containerRef.current
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!container || !canvas || !ctx || !scene) {
      return
    }
    let raf = 0
    let last = performance.now()

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const { playing: on, speed: rate, showIdeal: ideal } = settings.current
      if (on) {
        clock.current = Math.min(
          scene.total,
          clock.current + (now - last) * rate
        )
        if (clock.current >= scene.total) {
          setPlaying(false)
        }
      }
      last = now

      const rect = container.getBoundingClientRect()
      const width = Math.floor(rect.width)
      const height = Math.floor(rect.height)
      const dpr = window.devicePixelRatio || 1
      if (width < 10 || height < 10) {
        return
      }
      if (canvas.width !== Math.floor(width * dpr)) {
        canvas.width = Math.floor(width * dpr)
      }
      if (canvas.height !== Math.floor(height * dpr)) {
        canvas.height = Math.floor(height * dpr)
      }

      const palette = readPalette()
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.fillStyle = palette.bg
      ctx.fillRect(0, 0, width, height)

      // Fit the framed attempt into the canvas.
      const { box } = scene
      const k = Math.min(width / box.w, height / box.h)
      const ox = (width - box.w * k) / 2 - box.x * k
      const oy = (height - box.h * k) / 2 - box.y * k
      ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * ox, dpr * oy)
      paintGrid(ctx, palette, {
        x0: -ox / k,
        y0: -oy / k,
        x1: (width - ox) / k,
        y1: (height - oy) / k,
      })
      const pen = createPen(
        canvasSurface(ctx),
        palette,
        attempt.width,
        attempt.height,
        {
          lineScale: 1 / k,
          dotScale: 1 / k,
        }
      )

      const t = clock.current - LEAD_MS
      const finished: R[] = []
      let live: InkPoint[] = []
      scene.strokes.forEach((s, i) => {
        const times = scene.times[i]!
        if (times[times.length - 1]! <= t && scene.records[i]) {
          finished.push(scene.records[i]!)
        } else if (times[0]! <= t) {
          live = s.filter((_, j) => times[j]! <= t)
        }
      })
      const state = { target: scene.target, current: finished, last: null }
      def.drawUnderlay?.(pen, state)
      const ink = { color: palette.ink, width: 2.5, pressure: true }
      for (const r of finished) {
        pen.ink(r.stroke, ink)
      }
      pen.ink(live, ink)
      if (ideal && scene.score && def.drawGuide) {
        def.drawGuide(pen, scene.target, {
          strokes: scene.records,
          score: scene.score,
        })
      }
      def.drawTarget(pen, state)
      const tip = live[live.length - 1]
      if (tip) {
        ctx.beginPath()
        ctx.arc(tip.x, tip.y, 4 / k, 0, Math.PI * 2)
        ctx.fillStyle = palette.ink
        ctx.fill()
      }
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [def, scene, attempt.width, attempt.height])

  if (!scene) {
    return (
      <p className={cn("text-sm text-muted-foreground", className)}>
        This attempt can't be played back; its saved data looks damaged.
      </p>
    )
  }

  const restart = () => {
    setRestartKey((k) => k + 1)
    setPlaying(true)
  }
  const score = scene.score

  return (
    <div className={cn("flex min-h-0 flex-col gap-2", className)}>
      <div
        ref={containerRef}
        className="relative min-h-0 flex-1 overflow-hidden border border-border"
      >
        <canvas ref={canvasRef} className="block h-full w-full" />
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <Button
          type="button"
          size="icon-sm"
          variant="outline"
          onClick={() =>
            clock.current >= scene.total ? restart() : setPlaying((p) => !p)
          }
          aria-label={playing ? "Pause" : "Play"}
        >
          {playing ? <RiPauseLine /> : <RiPlayLine />}
        </Button>
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          onClick={restart}
          aria-label="Replay from the start"
        >
          <RiRestartLine />
        </Button>
        <div className="flex gap-0.5" role="group" aria-label="Speed">
          {SPEEDS.map((s) => (
            <Button
              key={s}
              type="button"
              size="xs"
              variant={speed === s ? "secondary" : "ghost"}
              aria-pressed={speed === s}
              onClick={() => setSpeed(s)}
            >
              {s}×
            </Button>
          ))}
        </div>
        <Button
          type="button"
          size="xs"
          variant={showIdeal ? "secondary" : "ghost"}
          aria-pressed={showIdeal}
          onClick={() => setShowIdeal((v) => !v)}
          disabled={!def.drawGuide}
        >
          Show ideal
        </Button>
        <span className="ml-auto text-muted-foreground tabular-nums">
          {score ? (
            <>
              <span className="font-medium text-foreground">{score.total}</span>
              {score.parts.length ? ` · ${formatScoreParts(score)}` : ""} ·{" "}
            </>
          ) : null}
          drawn in {(scene.timing.drawMs / 1000).toFixed(1)} s ·{" "}
          {Math.round(scene.timing.speed)} px/s
        </span>
      </div>
    </div>
  )
}
