import { useMemo } from "react"

import { cn } from "cn"

import { ICON_VIEW, iconMarks, type IconSpec } from "./demo"
import type { DrillDefinition, StrokeRecord } from "./types"

const points = (pts: { x: number; y: number }[]) =>
  pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ")

/** The drill's target with a perfect answer drawn in, as a tiny picture. */
export function DrillIcon<T, R extends StrokeRecord>({
  def,
  spec,
  className,
}: {
  def: DrillDefinition<T, R>
  spec?: IconSpec
  className?: string
}) {
  const marks = useMemo(() => iconMarks(def, spec), [def, spec])
  return (
    <svg
      viewBox={`0 0 ${ICON_VIEW} ${ICON_VIEW}`}
      className={cn("border border-border bg-canvas", className)}
      aria-hidden
    >
      {marks.map((m, i) => {
        if (m.kind === "line") {
          const Tag = m.closed ? "polygon" : "polyline"
          return (
            <Tag
              key={i}
              points={points(m.points)}
              fill="none"
              style={{ stroke: m.color }}
              strokeWidth={m.width}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={m.dash.length ? m.dash.join(" ") : undefined}
              vectorEffect="non-scaling-stroke"
            />
          )
        }
        if (m.kind === "circle") {
          return (
            <circle
              key={i}
              cx={m.at.x}
              cy={m.at.y}
              r={m.r}
              style={{ fill: m.fill, stroke: m.stroke?.color }}
              strokeWidth={m.stroke?.width}
              vectorEffect="non-scaling-stroke"
            />
          )
        }
        return null
      })}
    </svg>
  )
}
