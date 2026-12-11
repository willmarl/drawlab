import type { Point } from "@/lib/line-geometry"

export type Palette = {
  bg: string
  ink: string
  inkMuted: string
  accent: string
  guide: string
  grid: string
  label: string
}

type LineOpts = {
  color?: string
  width?: number
  dash?: number[]
  closed?: boolean
}

/** Small canvas helper so drills describe what to draw, not how. */
export type Pen = {
  ctx: CanvasRenderingContext2D
  palette: Palette
  width: number
  height: number
  polyline: (points: Point[], opts?: LineOpts) => void
  segment: (a: Point, b: Point, opts?: LineOpts) => void
  /** Target dot: filled marks the start, hollow the rest. */
  dot: (
    p: Point,
    opts?: { filled?: boolean; label?: string; radius?: number }
  ) => void
  label: (text: string, p: Point) => void
}

function cssVar(name: string, fallback: string): string {
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim()
  return value || fallback
}

export function readPalette(): Palette {
  return {
    bg: cssVar("--canvas", "#f4f1ec"),
    ink: cssVar("--ink", "#1c1917"),
    inkMuted: cssVar("--ink-muted", "rgba(28,25,23,0.25)"),
    accent: cssVar("--accent-dot", "#ea580c"),
    guide: cssVar("--guide", "rgba(234,88,12,0.55)"),
    grid: cssVar("--grid-line", "rgba(28,25,23,0.06)"),
    label: cssVar("--label-muted", "#78716c"),
  }
}

export function createPen(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  width: number,
  height: number
): Pen {
  const polyline: Pen["polyline"] = (points, opts = {}) => {
    if (points.length < 2) {
      return
    }
    ctx.save()
    ctx.strokeStyle = opts.color ?? palette.accent
    ctx.lineWidth = opts.width ?? 1.75
    ctx.lineCap = "round"
    ctx.lineJoin = "round"
    ctx.setLineDash(opts.dash ?? [])
    ctx.beginPath()
    ctx.moveTo(points[0]!.x, points[0]!.y)
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i]!.x, points[i]!.y)
    }
    if (opts.closed) {
      ctx.closePath()
    }
    ctx.stroke()
    ctx.restore()
  }

  const label: Pen["label"] = (text, p) => {
    ctx.save()
    ctx.fillStyle = palette.label
    ctx.font = "600 12px Geist Variable, sans-serif"
    ctx.textAlign = "center"
    ctx.fillText(text, p.x, p.y)
    ctx.restore()
  }

  return {
    ctx,
    palette,
    width,
    height,
    polyline,
    segment: (a, b, opts) => polyline([a, b], opts),
    dot: (p, opts = {}) => {
      const r = opts.radius ?? 7
      ctx.save()
      ctx.beginPath()
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2)
      if (opts.filled) {
        ctx.fillStyle = palette.accent
        ctx.fill()
      } else {
        ctx.fillStyle = palette.bg
        ctx.fill()
        ctx.strokeStyle = palette.accent
        ctx.lineWidth = 2.5
        ctx.stroke()
      }
      ctx.restore()
      if (opts.label) {
        label(opts.label, { x: p.x, y: p.y - r - 7 })
      }
    },
    label,
  }
}
