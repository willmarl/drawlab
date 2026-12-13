import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react"

import { cn } from "cn"

/** Width of an element, kept up to date. */
function useWidth<E extends HTMLElement>() {
  const ref = useRef<E>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) {
      return
    }
    const sync = () => setWidth(Math.floor(el.getBoundingClientRect().width))
    sync()
    const observer = new ResizeObserver(sync)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return [ref, width] as const
}

/** Round, evenly spaced tick values covering [min, max]. */
export function niceTicks(min: number, max: number, count = 4): number[] {
  if (max <= min) {
    return [min]
  }
  const raw = (max - min) / count
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step =
    [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw
  const out: number[] = []
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) {
    out.push(Math.round(v * 1000) / 1000)
  }
  return out
}

const fmt = (v: number) => Math.round(v).toLocaleString()

// Chart chrome
const M = { top: 12, right: 48, bottom: 24, left: 44 }
const GRID = "var(--border)"
const INK_2 = "var(--muted-foreground)"
const SURFACE = "var(--background)"

export type Series = {
  key: string
  label: string
  /** A CSS colour (use the --series-N tokens). */
  color: string
  kind: "line" | "dots"
  values: (number | null)[]
  /** Print the last value at the line's end. */
  endLabel?: boolean
}

function Tooltip({
  x,
  width,
  children,
}: {
  x: number
  width: number
  children: ReactNode
}) {
  const flip = x > width - 180
  return (
    <div
      className="pointer-events-none absolute top-1 z-10 min-w-32 border border-border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-md"
      style={flip ? { right: width - x + 10 } : { left: x + 10 }}
    >
      {children}
    </div>
  )
}

/**
 * One value per round along x, one y-axis. Hover or arrow keys move a
 * crosshair that reads out every series at that round.
 */
export function RoundChart({
  series,
  xLabel,
  dayTicks,
  yDomain,
  height = 190,
  ariaLabel,
}: {
  series: Series[]
  /** Date (and anything else) for the tooltip header. */
  xLabel: (i: number) => string
  /** Where a new day starts, with its axis label. */
  dayTicks: { i: number; label: string }[]
  yDomain: [number, number]
  height?: number
  ariaLabel: string
}) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const n = Math.max(...series.map((s) => s.values.length), 0)
  const plotW = Math.max(10, width - M.left - M.right)
  const plotH = height - M.top - M.bottom
  const [y0, y1] = yDomain
  const x = (i: number) => M.left + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW)
  const y = (v: number) => M.top + plotH - ((v - y0) / (y1 - y0 || 1)) * plotH
  const ticks = niceTicks(y0, y1, 4)

  // Up to ~6 date labels, spread along the axis.
  const room = Math.max(1, Math.floor(plotW / 70))
  const shownDays = dayTicks.filter(
    (_, k) => k % Math.ceil(dayTicks.length / room) === 0
  )

  const pick = (e: PointerEvent<SVGRectElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const fx = (e.clientX - rect.left) / rect.width
    setHover(Math.max(0, Math.min(n - 1, Math.round(fx * (n - 1)))))
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") {
      return
    }
    e.preventDefault()
    const step = e.key === "ArrowLeft" ? -1 : 1
    setHover((h) => Math.max(0, Math.min(n - 1, (h ?? n - 1) + step)))
  }

  return (
    <div
      ref={ref}
      className="relative outline-none focus-visible:ring-1 focus-visible:ring-ring"
      tabIndex={0}
      role="img"
      aria-label={ariaLabel}
      onKeyDown={onKey}
      onFocus={() => setHover((h) => h ?? n - 1)}
      onBlur={() => setHover(null)}
    >
      {width > 0 && n > 0 ? (
        <svg width={width} height={height} className="block">
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={M.left}
                x2={M.left + plotW}
                y1={y(t)}
                y2={y(t)}
                stroke={GRID}
                strokeWidth={1}
              />
              <text
                x={M.left - 6}
                y={y(t)}
                dy="0.32em"
                textAnchor="end"
                fontSize={11}
                fill={INK_2}
                className="tabular-nums"
              >
                {fmt(t)}
              </text>
            </g>
          ))}
          {shownDays.map((d) => (
            <text
              key={d.i}
              x={x(d.i)}
              y={height - 6}
              textAnchor="middle"
              fontSize={11}
              fill={INK_2}
            >
              {d.label}
            </text>
          ))}

          {series.map((s) => {
            const pts = s.values
              .map((v, i) => (v === null ? null : ([x(i), y(v)] as const)))
              .filter((p): p is readonly [number, number] => p !== null)
            if (s.kind === "line") {
              const last = pts[pts.length - 1]
              const lastValue = [...s.values].reverse().find((v) => v !== null)
              return (
                <g key={s.key}>
                  <polyline
                    points={pts.map((p) => p.join(",")).join(" ")}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={2}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                  {last ? (
                    <circle
                      cx={last[0]}
                      cy={last[1]}
                      r={4}
                      fill={s.color}
                      stroke={SURFACE}
                      strokeWidth={2}
                    />
                  ) : null}
                  {s.endLabel && last && lastValue != null ? (
                    <text
                      x={last[0] + 8}
                      y={last[1]}
                      dy="0.32em"
                      fontSize={11}
                      fontWeight={600}
                      fill="currentColor"
                      className="tabular-nums"
                    >
                      {fmt(lastValue)}
                    </text>
                  ) : null}
                </g>
              )
            }
            return (
              <g key={s.key}>
                {pts.map(([cx, cy], k) => (
                  <circle
                    key={k}
                    cx={cx}
                    cy={cy}
                    r={4}
                    fill={s.color}
                    stroke={SURFACE}
                    strokeWidth={2}
                  />
                ))}
              </g>
            )
          })}

          {hover !== null ? (
            <g pointerEvents="none">
              <line
                x1={x(hover)}
                x2={x(hover)}
                y1={M.top}
                y2={M.top + plotH}
                stroke={INK_2}
                strokeWidth={1}
              />
              {series.map((s) => {
                const v = s.values[hover]
                return v == null ? null : (
                  <circle
                    key={s.key}
                    cx={x(hover)}
                    cy={y(v)}
                    r={5}
                    fill={s.color}
                    stroke={SURFACE}
                    strokeWidth={2}
                  />
                )
              })}
            </g>
          ) : null}

          <rect
            x={M.left}
            y={M.top}
            width={plotW}
            height={plotH}
            fill="transparent"
            onPointerMove={pick}
            onPointerDown={pick}
            onPointerLeave={() => setHover(null)}
          />
        </svg>
      ) : (
        <div style={{ height }} />
      )}

      {hover !== null ? (
        <Tooltip x={x(hover)} width={width}>
          <p className="mb-1 text-muted-foreground">{xLabel(hover)}</p>
          {series.map((s) => {
            const v = s.values[hover]
            return (
              <p key={s.key} className="flex items-center gap-2">
                <svg width="12" height="4" aria-hidden>
                  <line
                    x1="0"
                    x2="12"
                    y1="2"
                    y2="2"
                    stroke={s.color}
                    strokeWidth="2"
                  />
                </svg>
                <span className="font-semibold tabular-nums">
                  {v == null ? "—" : fmt(v)}
                </span>
                <span className="text-muted-foreground">{s.label}</span>
              </p>
            )
          })}
        </Tooltip>
      ) : null}
    </div>
  )
}

/** Legend for charts with two or more series. */
export function Legend({ series }: { series: Series[] }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {series.map((s) => (
        <span key={s.key} className="flex items-center gap-1.5">
          <svg width="14" height="10" aria-hidden>
            {s.kind === "dots" ? (
              <circle cx="7" cy="5" r="4" fill={s.color} />
            ) : (
              <line
                x1="0"
                x2="14"
                y1="5"
                y2="5"
                stroke={s.color}
                strokeWidth="2"
              />
            )}
          </svg>
          {s.label}
        </span>
      ))}
    </div>
  )
}

/** One column per day; hover a column for its value. */
export function DayBars({
  days,
  height = 150,
  ariaLabel,
}: {
  days: { day: string; label: string; minutes: number }[]
  height?: number
  ariaLabel: string
}) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const plotW = Math.max(10, width - M.left - 12)
  const plotH = height - M.top - M.bottom
  const max = Math.max(5, ...days.map((d) => d.minutes))
  const ticks = niceTicks(0, max, 3)
  const top = ticks[ticks.length - 1]!
  const band = plotW / Math.max(1, days.length)
  const barW = Math.max(2, Math.min(24, band - 2))
  const y = (v: number) => M.top + plotH - (v / top) * plotH
  const cx = (i: number) => M.left + band * i + band / 2

  return (
    <div ref={ref} className="relative" role="img" aria-label={ariaLabel}>
      {width > 0 ? (
        <svg width={width} height={height} className="block">
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={M.left}
                x2={M.left + plotW}
                y1={y(t)}
                y2={y(t)}
                stroke={GRID}
                strokeWidth={1}
              />
              <text
                x={M.left - 6}
                y={y(t)}
                dy="0.32em"
                textAnchor="end"
                fontSize={11}
                fill={INK_2}
              >
                {t}
              </text>
            </g>
          ))}
          {days.map((d, i) => {
            const h = Math.max(0, y(0) - y(d.minutes))
            const x0 = cx(i) - barW / 2
            const r = Math.min(4, h, barW / 2)
            return (
              <g key={d.day}>
                {h > 0 ? (
                  <path
                    d={`M${x0},${y(0)} V${y(0) - h + r} Q${x0},${y(0) - h} ${x0 + r},${y(0) - h} H${x0 + barW - r} Q${x0 + barW},${y(0) - h} ${x0 + barW},${y(0) - h + r} V${y(0)} Z`}
                    fill="var(--series-1)"
                    opacity={hover === null || hover === i ? 1 : 0.55}
                  />
                ) : null}
                {i % 7 === days.length % 7 || i === days.length - 1 ? (
                  <text
                    x={cx(i)}
                    y={height - 6}
                    textAnchor="middle"
                    fontSize={11}
                    fill={INK_2}
                  >
                    {d.label}
                  </text>
                ) : null}
                <rect
                  x={cx(i) - band / 2}
                  y={M.top}
                  width={band}
                  height={plotH}
                  fill="transparent"
                  onPointerEnter={() => setHover(i)}
                  onPointerLeave={() => setHover(null)}
                />
              </g>
            )
          })}
        </svg>
      ) : (
        <div style={{ height }} />
      )}
      {hover !== null ? (
        <Tooltip x={cx(hover)} width={width}>
          <p className="font-semibold tabular-nums">
            {days[hover]!.minutes} min
          </p>
          <p className="text-muted-foreground">{days[hover]!.label}</p>
        </Tooltip>
      ) : null}
    </div>
  )
}

/** Tiny trend line in the de-emphasis ink, for tables. */
export function Sparkline({
  values,
  className,
}: {
  values: number[]
  className?: string
}) {
  const w = 96
  const h = 24
  if (values.length < 2) {
    return <svg width={w} height={h} className={className} aria-hidden />
  }
  const lo = Math.min(...values)
  const hi = Math.max(...values)
  const px = (i: number) => 2 + (i / (values.length - 1)) * (w - 6)
  const py = (v: number) => h - 3 - ((v - lo) / (hi - lo || 1)) * (h - 6)
  const last = values.length - 1
  return (
    <svg width={w} height={h} className={cn("block", className)} aria-hidden>
      <polyline
        points={values.map((v, i) => `${px(i)},${py(v)}`).join(" ")}
        fill="none"
        stroke={INK_2}
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
      <circle cx={px(last)} cy={py(values[last]!)} r={2.5} fill={INK_2} />
    </svg>
  )
}
