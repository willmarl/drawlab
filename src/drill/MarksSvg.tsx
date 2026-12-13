import type { Mark } from "./pen"
import type { Box } from "./replay"

const points = (pts: { x: number; y: number }[]) =>
  pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ")

/**
 * Recorded pen marks as an SVG. Line widths stay in screen pixels whatever
 * the zoom, so small pictures stay crisp.
 */
export function MarksSvg({
  marks,
  box,
  className,
}: {
  marks: Mark[]
  box: Box
  className?: string
}) {
  return (
    <svg
      viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
      className={className}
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
