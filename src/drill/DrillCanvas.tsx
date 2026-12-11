import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react"

import {
  BrushCursor,
  HIDDEN_CURSOR,
  pointerKindFromEvent,
  useHiddenSystemCursor,
  type PointerKind,
} from "@/components/exercise/BrushCursor"
import { SmudgeFlash } from "@/components/exercise/SmudgeFlash"
import type { Point } from "@/lib/line-geometry"
import { cn } from "cn"

import { createPen, readPalette } from "./pen"
import { formatScoreParts } from "./format"
import type { DrillDefinition, StrokeRecord } from "./types"
import type { DrillTrainer } from "./useDrillTrainer"

const GRID_STEP = 40

/** Re-render when the light/dark class on <html> flips. */
function useThemeVersion(): number {
  const [version, setVersion] = useState(0)
  useEffect(() => {
    const observer = new MutationObserver(() => setVersion((v) => v + 1))
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    })
    return () => observer.disconnect()
  }, [])
  return version
}

export function DrillCanvas<T, R extends StrokeRecord>({
  def,
  trainer,
  className,
}: {
  def: DrillDefinition<T, R>
  trainer: DrillTrainer<T, R>
  className?: string
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [surface, setSurface] = useState({ width: 0, height: 0, dpr: 0 })
  const themeVersion = useThemeVersion()
  const [pointerKind, setPointerKind] = useState<PointerKind>("mouse")
  const [cursorPoint, setCursorPoint] = useState<Point | null>(null)
  const [cursorInside, setCursorInside] = useState(false)

  const { setCanvasSize } = trainer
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
      setCanvasSize({ width, height })
      setSurface((prev) =>
        prev.width === width && prev.height === height && prev.dpr === dpr
          ? prev
          : { width, height, dpr }
      )
    }
    sync()
    const observer = new ResizeObserver(sync)
    observer.observe(el)
    return () => observer.disconnect()
  }, [setCanvasSize])

  const {
    target,
    attempts,
    current,
    liveStroke,
    isDrawing,
    settings,
    lastScore,
  } = trainer
  const lastAttempt = attempts[attempts.length - 1] ?? null
  const attemptIdle = current.length === 0 && !isDrawing
  const guiding = Boolean(
    settings.showGuide && lastAttempt && attemptIdle && def.drawGuide
  )

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx || surface.width === 0) {
      return
    }
    const { width, height, dpr } = surface
    if (canvas.width !== Math.floor(width * dpr)) {
      canvas.width = Math.floor(width * dpr)
    }
    if (canvas.height !== Math.floor(height * dpr)) {
      canvas.height = Math.floor(height * dpr)
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const pen = createPen(ctx, readPalette(), width, height)
    const { palette } = pen

    ctx.fillStyle = palette.bg
    ctx.fillRect(0, 0, width, height)
    ctx.strokeStyle = palette.grid
    ctx.lineWidth = 1
    ctx.beginPath()
    for (let x = GRID_STEP; x < width; x += GRID_STEP) {
      ctx.moveTo(x, 0)
      ctx.lineTo(x, height)
    }
    for (let y = GRID_STEP; y < height; y += GRID_STEP) {
      ctx.moveTo(0, y)
      ctx.lineTo(width, y)
    }
    ctx.stroke()

    if (!target) {
      return
    }
    const drawState = { target, current, last: lastAttempt }
    def.drawUnderlay?.(pen, drawState)

    // Earlier attempts fade; the latest stays bold until a guide covers it.
    const shown = def.history === "last" ? attempts.slice(-1) : attempts
    shown.forEach((attempt, i) => {
      const latest = i === shown.length - 1 && attemptIdle && !guiding
      for (const r of attempt.strokes) {
        pen.polyline(r.stroke, {
          color: latest ? palette.ink : palette.inkMuted,
          width: latest ? 2.5 : 1.5,
        })
      }
    })
    for (const r of current) {
      pen.polyline(r.stroke, { color: palette.ink, width: 2.5 })
    }
    pen.polyline(liveStroke, { color: palette.ink, width: 2.5 })

    if (guiding && lastAttempt) {
      def.drawGuide?.(pen, target, lastAttempt)
    }
    def.drawTarget(pen, drawState)
  }, [
    def,
    surface,
    themeVersion,
    target,
    attempts,
    current,
    liveStroke,
    lastAttempt,
    attemptIdle,
    guiding,
  ])

  const toLocal = (event: ReactPointerEvent<HTMLCanvasElement>): Point => {
    const rect = event.currentTarget.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  const syncPointer = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    setPointerKind(pointerKindFromEvent(event))
    setCursorPoint(toLocal(event))
    setCursorInside(true)
  }

  const leave = () => {
    setCursorInside(false)
    setCursorPoint(null)
  }

  const useBrushCursor = pointerKind === "pen"
  const hideSystemCursor =
    cursorInside && (useBrushCursor || pointerKind === "touch")
  useHiddenSystemCursor(hideSystemCursor)

  const attemptsPerRound = settings.attemptsPerRound
  const step = target ? def.progress?.(current, target) : null

  return (
    <div
      ref={containerRef}
      className={cn(
        "relative min-h-0 min-w-0 flex-1 overflow-hidden",
        className
      )}
      style={hideSystemCursor ? { cursor: HIDDEN_CURSOR } : undefined}
    >
      <canvas
        ref={canvasRef}
        className={cn(
          "block h-full w-full touch-none",
          hideSystemCursor ? null : "cursor-crosshair"
        )}
        style={
          hideSystemCursor
            ? {
                cursor: HIDDEN_CURSOR,
                width: surface.width,
                height: surface.height,
              }
            : { width: surface.width, height: surface.height }
        }
        onPointerEnter={syncPointer}
        onPointerDown={(event) => {
          if (event.button !== 0) {
            return
          }
          syncPointer(event)
          event.currentTarget.setPointerCapture(event.pointerId)
          trainer.beginStroke(toLocal(event))
        }}
        onPointerMove={(event) => {
          syncPointer(event)
          trainer.extendStroke(toLocal(event))
        }}
        onPointerUp={(event) => {
          syncPointer(event)
          if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId)
          }
          trainer.endStroke()
        }}
        onPointerLeave={leave}
        onPointerCancel={() => {
          leave()
          trainer.endStroke()
        }}
      />

      <BrushCursor
        point={cursorPoint}
        visible={useBrushCursor && cursorInside}
      />

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-3 text-xs">
        <div className="rounded-none border border-border/70 bg-background/85 px-2.5 py-1.5 backdrop-blur-sm">
          <span className="font-medium tabular-nums">Elo {trainer.elo}</span>
          {trainer.lastEloDelta ? (
            <span className="text-muted-foreground tabular-nums">
              {trainer.lastEloDelta > 0
                ? ` +${trainer.lastEloDelta}`
                : ` ${trainer.lastEloDelta}`}
            </span>
          ) : null}
          <span className="mx-1.5 text-muted-foreground">·</span>
          <span className="text-muted-foreground">Attempt </span>
          <span className="font-medium tabular-nums">
            {Math.min(trainer.attemptIndex + 1, attemptsPerRound)} /{" "}
            {attemptsPerRound}
          </span>
          {step ? (
            <span className="ml-2 text-muted-foreground">{step}</span>
          ) : null}
        </div>
        {lastScore && attemptIdle ? (
          <div className="rounded-none border border-border/70 bg-background/85 px-2.5 py-1.5 backdrop-blur-sm">
            <span className="font-medium tabular-nums">{lastScore.total}</span>
            <span className="text-muted-foreground"> / 100</span>
            {lastScore.parts.length ? (
              <span className="ml-2 text-muted-foreground">
                {formatScoreParts(lastScore)}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>

      {trainer.lastChange && attempts.length === 0 && attemptIdle ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center">
          <div className="rounded-none border border-border bg-background/90 px-3 py-1.5 text-xs font-medium backdrop-blur-sm">
            {trainer.lastChange === "up"
              ? "Elo ↑ — harder next round"
              : trainer.lastChange === "down"
                ? "Elo ↓ — easier next round"
                : "Elo held (at bound)"}
          </div>
        </div>
      ) : null}

      <SmudgeFlash visible={trainer.smudgeNotice} />

      {!target ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
          Preparing canvas…
        </div>
      ) : null}
    </div>
  )
}
