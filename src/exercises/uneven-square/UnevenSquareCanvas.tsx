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
import { type Quad } from "@/exercises/uneven-square/geometry"
import type {
  EdgeAttempt,
  QuadScore,
} from "@/exercises/uneven-square/scoring"
import type { RoundAttempt } from "@/exercises/uneven-square/useUnevenSquareTrainer"
import type { Point } from "@/lib/line-geometry"
import { cn } from "cn"

type UnevenSquareCanvasProps = {
  quad: Quad | null
  liveStroke: Point[]
  isDrawing: boolean
  currentEdges: EdgeAttempt[]
  attempts: RoundAttempt[]
  lastScore: QuadScore | null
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

export function UnevenSquareCanvas({
  quad,
  liveStroke,
  isDrawing,
  currentEdges,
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
}: UnevenSquareCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawingRef = useRef(false)
  const onResizeRef = useRef(onResize)
  const { theme } = useTheme()
  const [pointerKind, setPointerKind] = useState<PointerKind>("mouse")
  const [cursorPoint, setCursorPoint] = useState<Point | null>(null)
  const [cursorInside, setCursorInside] = useState(false)
  const [resolvedTheme, setResolvedTheme] = useState(() =>
    typeof document !== "undefined" &&
    document.documentElement.classList.contains("dark")
      ? "dark"
      : "light"
  )
  const [surfaceVersion, setSurfaceVersion] = useState(0)
  const surfaceRef = useRef({ width: 0, height: 0, dpr: 0 })

  useEffect(() => {
    onResizeRef.current = onResize
  })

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
      if (prev.width === width && prev.height === height && prev.dpr === dpr) {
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

    const guiding = Boolean(
      showGuide && lastScore && quad && currentEdges.length === 0
    )

    // Faint previous attempt strokes (muted further while the ideal guide is up)
    const prev = attempts[attempts.length - 1]
    if (prev && currentEdges.length === 0 && (!liveStroke.length || guiding)) {
      for (const edge of prev.edges) {
        drawStroke(edge.stroke, mutedStroke, 1.5)
      }
    }

    for (const edge of currentEdges) {
      drawStroke(edge.stroke, strokeColor, 2.5)
    }

    if (liveStroke.length) {
      drawStroke(liveStroke, strokeColor, 2.5)
    }

    if (guiding && lastScore) {
      ctx.setLineDash([6, 6])
      ctx.strokeStyle = guide
      ctx.lineWidth = 2.5
      for (const edge of lastScore.edges) {
        ctx.beginPath()
        ctx.moveTo(edge.oriented.start.x, edge.oriented.start.y)
        ctx.lineTo(edge.oriented.end.x, edge.oriented.end.y)
        ctx.stroke()
      }
      ctx.setLineDash([])
    }

    if (quad) {
      quad.corners.forEach((p, i) => {
        ctx.beginPath()
        ctx.arc(p.x, p.y, 7, 0, Math.PI * 2)
        if (i === 0) {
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
        ctx.fillText(String(i + 1), p.x, p.y - 14)
      })
    }
  }, [
    quad,
    liveStroke,
    currentEdges,
    attempts,
    lastScore,
    showGuide,
    isDrawing,
    surfaceVersion,
    resolvedTheme,
  ])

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
  const sidesDone = currentEdges.length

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
          <span className="ml-2 text-muted-foreground">
            Side {Math.min(sidesDone + 1, 4)} / 4
          </span>
        </div>
        {lastScore && sidesDone === 0 ? (
          <div className="rounded-none border border-border/70 bg-background/85 px-2.5 py-1.5 backdrop-blur-sm">
            <span className="font-medium tabular-nums">{lastScore.total}</span>
            <span className="text-muted-foreground"> / 100</span>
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

      {!quad ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
          Preparing canvas…
        </div>
      ) : null}
    </div>
  )
}
