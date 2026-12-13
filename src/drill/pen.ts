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

const PALETTE_VARS: Record<keyof Palette, [string, string]> = {
  bg: ["--canvas", "#f4f1ec"],
  ink: ["--ink", "#1c1917"],
  inkMuted: ["--ink-muted", "rgba(28,25,23,0.25)"],
  accent: ["--accent-dot", "#ea580c"],
  guide: ["--guide", "rgba(234,88,12,0.55)"],
  grid: ["--grid-line", "rgba(28,25,23,0.06)"],
  label: ["--label-muted", "#78716c"],
}

function mapPalette(fn: (name: string, fallback: string) => string): Palette {
  const out = {} as Palette
  for (const key of Object.keys(PALETTE_VARS) as (keyof Palette)[]) {
    const [name, fallback] = PALETTE_VARS[key]
    out[key] = fn(name, fallback)
  }
  return out
}

/** Resolved colours, for drawing on a canvas. */
export function readPalette(): Palette {
  const style = getComputedStyle(document.documentElement)
  return mapPalette(
    (name, fallback) => style.getPropertyValue(name).trim() || fallback
  )
}

/** `var(--x)` colours, for SVG that follows the theme on its own. */
export const CSS_PALETTE: Palette = mapPalette(
  (name, fallback) => `var(${name}, ${fallback})`
)

type LineOpts = {
  color?: string
  width?: number
  dash?: number[]
  closed?: boolean
}

export type LineStyle = Required<LineOpts>

/** Where a pen's marks end up: a canvas, or a list of SVG marks. */
export type Surface = {
  line: (points: Point[], style: LineStyle) => void
  circle: (
    p: Point,
    r: number,
    fill: string,
    stroke?: { color: string; width: number }
  ) => void
  text: (text: string, p: Point, color: string) => void
}

/**
 * A stroke point. `p` is pen pressure (0–1) when the pen reported it; `t` is
 * when it was drawn, in ms (for replays).
 */
export type InkPoint = Point & { p?: number; t?: number }

/** Small drawing helper so drills describe what to draw, not how. */
export type Pen = {
  palette: Palette
  width: number
  height: number
  polyline: (points: Point[], opts?: LineOpts) => void
  segment: (a: Point, b: Point, opts?: LineOpts) => void
  /** A drawn stroke; with `pressure`, its width follows pen pressure. */
  ink: (
    points: InkPoint[],
    opts: { color: string; width: number; pressure?: boolean }
  ) => void
  /** Target dot: filled marks the start, hollow the rest. */
  dot: (
    p: Point,
    opts?: { filled?: boolean; label?: string; radius?: number }
  ) => void
  label: (text: string, p: Point) => void
}

export type PenOptions = {
  /** Multiplies every line width. */
  lineScale?: number
  /** Multiplies every dot radius. */
  dotScale?: number
  /** Draw text labels ("1", "VP"); off for tiny icons. */
  labels?: boolean
}

export function createPen(
  surface: Surface,
  palette: Palette,
  width: number,
  height: number,
  { lineScale = 1, dotScale = 1, labels = true }: PenOptions = {}
): Pen {
  const polyline: Pen["polyline"] = (points, opts = {}) => {
    if (points.length < 2) {
      return
    }
    surface.line(points, {
      color: opts.color ?? palette.accent,
      width: (opts.width ?? 1.75) * lineScale,
      dash: opts.dash ?? [],
      closed: opts.closed ?? false,
    })
  }

  const label: Pen["label"] = (text, p) => {
    if (labels) {
      surface.text(text, p, palette.label)
    }
  }

  return {
    palette,
    width,
    height,
    polyline,
    segment: (a, b, opts) => polyline([a, b], opts),
    ink: (points, { color, width, pressure }) => {
      if (!pressure || points.every((q) => q.p === undefined)) {
        polyline(points, { color, width })
        return
      }
      // One short segment per step, each as thick as the pressure there.
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1]!
        const b = points[i]!
        const pr = ((a.p ?? 0.5) + (b.p ?? 0.5)) / 2
        polyline([a, b], { color, width: width * (0.3 + 1.4 * pr) })
      }
    },
    dot: (p, opts = {}) => {
      const r = (opts.radius ?? 7) * dotScale
      if (opts.filled) {
        surface.circle(p, r, palette.accent)
      } else {
        surface.circle(p, r, palette.bg, {
          color: palette.accent,
          width: 2.5 * lineScale,
        })
      }
      if (opts.label) {
        label(opts.label, { x: p.x, y: p.y - r - 7 })
      }
    },
    label,
  }
}

export function canvasSurface(ctx: CanvasRenderingContext2D): Surface {
  return {
    line: (points, { color, width, dash, closed }) => {
      ctx.save()
      ctx.strokeStyle = color
      ctx.lineWidth = width
      ctx.lineCap = "round"
      ctx.lineJoin = "round"
      ctx.setLineDash(dash)
      ctx.beginPath()
      ctx.moveTo(points[0]!.x, points[0]!.y)
      for (let i = 1; i < points.length; i++) {
        ctx.lineTo(points[i]!.x, points[i]!.y)
      }
      if (closed) {
        ctx.closePath()
      }
      ctx.stroke()
      ctx.restore()
    },
    circle: (p, r, fill, stroke) => {
      ctx.save()
      ctx.beginPath()
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2)
      ctx.fillStyle = fill
      ctx.fill()
      if (stroke) {
        ctx.strokeStyle = stroke.color
        ctx.lineWidth = stroke.width
        ctx.stroke()
      }
      ctx.restore()
    },
    text: (text, p, color) => {
      ctx.save()
      ctx.fillStyle = color
      ctx.font = "600 12px Geist Variable, sans-serif"
      ctx.textAlign = "center"
      ctx.fillText(text, p.x, p.y)
      ctx.restore()
    },
  }
}

const GRID_STEP = 40

/** Canvas background with the faint drafting grid. */
export function paintPaper(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  width: number,
  height: number
): void {
  ctx.fillStyle = palette.bg
  ctx.fillRect(0, 0, width, height)
  paintGrid(ctx, palette, { x0: 0, y0: 0, x1: width, y1: height })
}

/**
 * Grid lines every GRID_STEP over a box, in whatever space the context is in
 * (a rotated view passes the drill-space box that covers the screen).
 */
export function paintGrid(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  { x0, y0, x1, y1 }: { x0: number; y0: number; x1: number; y1: number }
): void {
  ctx.strokeStyle = palette.grid
  ctx.lineWidth = 1
  ctx.beginPath()
  for (let x = Math.ceil(x0 / GRID_STEP) * GRID_STEP; x < x1; x += GRID_STEP) {
    ctx.moveTo(x, y0)
    ctx.lineTo(x, y1)
  }
  for (let y = Math.ceil(y0 / GRID_STEP) * GRID_STEP; y < y1; y += GRID_STEP) {
    ctx.moveTo(x0, y)
    ctx.lineTo(x1, y)
  }
  ctx.stroke()
}

/** A mark recorded for SVG output. */
export type Mark =
  | ({ kind: "line"; points: Point[] } & LineStyle)
  | {
      kind: "circle"
      at: Point
      r: number
      fill: string
      stroke?: { color: string; width: number }
    }
  | { kind: "text"; text: string; at: Point; color: string }

export function recordingSurface(): { surface: Surface; marks: Mark[] } {
  const marks: Mark[] = []
  return {
    marks,
    surface: {
      line: (points, style) => marks.push({ kind: "line", points, ...style }),
      circle: (at, r, fill, stroke) =>
        marks.push({ kind: "circle", at, r, fill, stroke }),
      text: (text, at, color) => marks.push({ kind: "text", text, at, color }),
    },
  }
}
