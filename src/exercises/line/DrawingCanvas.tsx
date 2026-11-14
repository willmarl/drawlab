import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react"

import {
  BrushCursor,
  HIDDEN_CURSOR,
  pointerKindFromEvent,
  useHiddenSystemCursor,
  type PointerKind,
} from "@/components/exercise/BrushCursor"
import { SmudgeFlash } from "@/components/exercise/SmudgeFlash"
import { useTheme } from "@/components/theme-provider"
import type { AttemptRecord } from "@/exercises/line/useLineTrainer"
import type { LineSegment, Point } from "@/lib/line-geometry"
import type { ScoreBreakdown } from "@/lib/scoring"
import { cn } from "cn"

type DrawingCanvasProps = {
  points: LineSegment | null
  liveStroke: Point[]
  isDrawing: boolean
  attempts: AttemptRecord[]
  lastScore: ScoreBreakdown | null
  showGuide: boolean
  attemptIndex: number
  attemptsPerRound: number
  lastChange: "up" | "down" | "same" | null
  elo: number
  lastEloDelta: number | null
  smudgeNotice: boolean
  onResize: (size: { width: number; height: number }) => void
  onPointerDown: (point: Point) => void
  onPointerMove: (point: Point) => void
  onPointerUp: () => void
  className?: string
}

function cssVar(name: string, fallback: string): string {
  if (typeof window === "undefined") {
    return fallback
  }
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim()
  return value || fallback
}

export function DrawingCanvas({
  points,
  liveStroke,
  isDrawing,
  attempts,
  lastScore,
  showGuide,
  attemptIndex,
  attemptsPerRound,
  lastChange,
  elo,
  lastEloDelta,
  smudgeNotice,
  onResize,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  className,
}: DrawingCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawingRef = useRef(false)
  const { theme } = useTheme()
  const [pointerKind, setPointerKind] = useState<PointerKind>("mouse")
  const [cursorPoint, setCursorPoint] = useState<Point | null>(null)
  const [cursorInside, setCursorInside] = useState(false)
  const [resolvedTheme, setResolvedTheme] = useState(
    () =>
      typeof document !== "undefined" &&
      document.documentElement.classList.contains("dark")
        ? "dark"
        : "light"
  )

  useEffect(() => {
    const syncTheme = () => {
      setResolvedTheme(
        document.documentElement.classList.contains("dark") ? "dark" : "light"
      )
    }
    syncTheme()
    const observer = new MutationObserver(syncTheme)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    })
    return () => observer.disconnect()
  }, [theme])
  const onResizeRef = useRef(onResize)

  useEffect(() => {
    onResizeRef.current = onResize
  })

  const [surfaceVersion, setSurfaceVersion] = useState(0)
  const surfaceRef = useRef({ width: 0, height: 0, dpr: 0 })

  useEffect(() => {
    const el = containerRef.current
    if (!el) {
      return
    }

    const sync = () => {
      const rect = el.getBoundingClientRect()
      const width = Math.max(1, Math.floor(rect.width))
      const height = Math.max(1, Math.floor(rect.height))
      const dpr = window.devicePixelRatio || 1
      onResizeRef.current({ width, height })

      const canvas = canvasRef.current
      if (!canvas) {
        return
      }

      const prev = surfaceRef.current
      if (
        prev.width === width &&
        prev.height === height &&
        prev.dpr === dpr
      ) {
        return
      }

      surfaceRef.current = { width, height, dpr }
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      const ctx = canvas.getContext("2d")
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      }
      setSurfaceVersion((v) => v + 1)
    }

    sync()
    const observer = new ResizeObserver(sync)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) {
      return
    }
    const ctx = canvas.getContext("2d")
    if (!ctx) {
      return
    }

    const width = canvas.clientWidth
    const height = canvas.clientHeight
    const bg = cssVar("--canvas", "#f4f1ec")
    const strokeColor = cssVar("--ink", "#1c1917")
    const mutedStroke = cssVar("--ink-muted", "rgba(28,25,23,0.25)")
    const accent = cssVar("--accent-dot", "#ea580c")
    const guide = cssVar("--guide", "rgba(234,88,12,0.55)")
    const grid = cssVar("--grid-line", "rgba(28,25,23,0.06)")

    ctx.clearRect(0, 0, width, height)
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, width, height)

    // subtle grid
    ctx.strokeStyle = grid
    ctx.lineWidth = 1
    const step = 40
    ctx.beginPath()
    for (let x = step; x < width; x += step) {
      ctx.moveTo(x, 0)
      ctx.lineTo(x, height)
    }
    for (let y = step; y < height; y += step) {
      ctx.moveTo(0, y)
      ctx.lineTo(width, y)
    }
    ctx.stroke()

    const drawStroke = (stroke: Point[], color: string, widthPx: number) => {
      if (stroke.length < 2) {
        return
      }
      ctx.strokeStyle = color
      ctx.lineWidth = widthPx
      ctx.lineCap = "round"
      ctx.lineJoin = "round"
      ctx.beginPath()
      ctx.moveTo(stroke[0]!.x, stroke[0]!.y)
      for (let i = 1; i < stroke.length; i++) {
        ctx.lineTo(stroke[i]!.x, stroke[i]!.y)
      }
      ctx.stroke()
    }

    const guiding = Boolean(showGuide && lastScore && points)

    for (let i = 0; i < attempts.length; i++) {
      const attempt = attempts[i]!
      const isLatest =
        i === attempts.length - 1 && liveStroke.length === 0 && !guiding
      drawStroke(
        attempt.stroke,
        isLatest ? strokeColor : mutedStroke,
        isLatest ? 2.5 : 1.5
      )
    }

    if (liveStroke.length) {
      // Mute the scored stroke so the ideal guide can sit clearly on top.
      drawStroke(liveStroke, guiding ? mutedStroke : strokeColor, guiding ? 1.5 : 2.5)
    }

    if (guiding && points) {
      const ideal = lastScore!.oriented
      ctx.setLineDash([6, 6])
      ctx.strokeStyle = guide
      ctx.lineWidth = 2.5
      ctx.beginPath()
      ctx.moveTo(ideal.start.x, ideal.start.y)
      ctx.lineTo(ideal.end.x, ideal.end.y)
      ctx.stroke()
      ctx.setLineDash([])
    }

    if (points) {
      const drawDot = (
        p: Point,
        filled: boolean,
        label: string
      ) => {
        ctx.beginPath()
        ctx.arc(p.x, p.y, 7, 0, Math.PI * 2)
        if (filled) {
          ctx.fillStyle = accent
          ctx.fill()
        } else {
          ctx.fillStyle = bg
          ctx.fill()
          ctx.strokeStyle = accent
          ctx.lineWidth = 2.5
          ctx.stroke()
        }
        ctx.fillStyle = cssVar("--label-muted", "#78716c")
        ctx.font = "600 12px Geist Variable, sans-serif"
        ctx.textAlign = "center"
        ctx.fillText(label, p.x, p.y - 14)
      }
      drawDot(points.start, true, "1")
      drawDot(points.end, false, "2")
    }
  }, [points, liveStroke, attempts, lastScore, showGuide, isDrawing, surfaceVersion, resolvedTheme])

  const toLocal = (event: ReactPointerEvent<HTMLCanvasElement>): Point => {
    const rect = event.currentTarget.getBoundingClientRect()
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    }
  }

  const syncPointer = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    setPointerKind(pointerKindFromEvent(event))
    setCursorPoint(toLocal(event))
    setCursorInside(true)
  }

  const useBrushCursor = pointerKind === "pen"
  const hideSystemCursor =
    cursorInside && (useBrushCursor || pointerKind === "touch")
  useHiddenSystemCursor(hideSystemCursor)

  return (
    <div
      ref={containerRef}
      className={cn("relative min-h-0 min-w-0 flex-1 overflow-hidden", className)}
      style={hideSystemCursor ? { cursor: HIDDEN_CURSOR } : undefined}
    >
      <canvas
        ref={canvasRef}
        className={cn(
          "block h-full w-full touch-none",
          hideSystemCursor ? null : "cursor-crosshair"
        )}
        style={hideSystemCursor ? { cursor: HIDDEN_CURSOR } : undefined}
        onPointerEnter={syncPointer}
        onPointerDown={(event) => {
          if (event.button !== 0) {
            return
          }
          syncPointer(event)
          event.currentTarget.setPointerCapture(event.pointerId)
          drawingRef.current = true
          onPointerDown(toLocal(event))
        }}
        onPointerMove={(event) => {
          syncPointer(event)
          if (!drawingRef.current) {
            return
          }
          onPointerMove(toLocal(event))
        }}
        onPointerUp={(event) => {
          syncPointer(event)
          if (!drawingRef.current) {
            return
          }
          drawingRef.current = false
          if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId)
          }
          onPointerUp()
        }}
        onPointerLeave={() => {
          setCursorInside(false)
          setCursorPoint(null)
        }}
        onPointerCancel={() => {
          setCursorInside(false)
          setCursorPoint(null)
          if (!drawingRef.current) {
            return
          }
          drawingRef.current = false
          onPointerUp()
        }}
      />

      <BrushCursor point={cursorPoint} visible={useBrushCursor && cursorInside} />

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-3 text-xs">
        <div className="rounded-none border border-border/70 bg-background/85 px-2.5 py-1.5 backdrop-blur-sm">
          <span className="font-medium tabular-nums">Elo {elo}</span>
          {lastEloDelta && lastEloDelta !== 0 ? (
            <span className="text-muted-foreground tabular-nums">
              {lastEloDelta > 0 ? ` +${lastEloDelta}` : ` ${lastEloDelta}`}
            </span>
          ) : null}
          <span className="mx-1.5 text-muted-foreground">·</span>
          <span className="text-muted-foreground">Attempt </span>
          <span className="font-medium tabular-nums">
            {Math.min(attemptIndex + 1, attemptsPerRound)} / {attemptsPerRound}
          </span>
        </div>
        {lastScore ? (
          <div className="rounded-none border border-border/70 bg-background/85 px-2.5 py-1.5 backdrop-blur-sm">
            <span className="font-medium tabular-nums">{lastScore.total}</span>
            <span className="text-muted-foreground"> / 100</span>
            <span className="ml-2 text-muted-foreground">
              S {lastScore.start} · E {lastScore.end} · ↔ {lastScore.straightness}
            </span>
          </div>
        ) : null}
      </div>

      {lastChange && attemptIndex === 0 && attempts.length === 0 ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center">
          <div className="rounded-none border border-border bg-background/90 px-3 py-1.5 text-xs font-medium backdrop-blur-sm">
            {lastChange === "up"
              ? "Elo ↑ — harder next round"
              : lastChange === "down"
                ? "Elo ↓ — easier next round"
                : "Elo held (at bound)"}
          </div>
        </div>
      ) : null}

      <SmudgeFlash visible={smudgeNotice} />

      {!points ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
          Preparing canvas…
        </div>
      ) : null}
    </div>
  )
}
