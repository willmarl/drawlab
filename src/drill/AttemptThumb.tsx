import { useMemo } from "react"

import type { StoredAttempt } from "@/practice/archive"
import { decodeStrokes } from "@/practice/archive"
import { cn } from "cn"

import { paintDemo } from "./demo"
import { MarksSvg } from "./MarksSvg"
import { CSS_PALETTE, createPen, recordingSurface } from "./pen"
import { frameAttempt, rebuildAttempt } from "./replay"
import type { DrillDefinition, StrokeRecord } from "./types"

/** A saved attempt as a small picture: its target with your strokes in. */
export function AttemptThumb<T, R extends StrokeRecord>({
  def,
  attempt,
  className,
}: {
  def: DrillDefinition<T, R>
  attempt: StoredAttempt
  className?: string
}) {
  const view = useMemo(() => {
    try {
      return draw()
    } catch {
      // A damaged or hand-edited attempt (e.g. from an import): show blank.
      return { marks: [], box: { x: 0, y: 0, w: 100, h: 100 } }
    }
    function draw() {
      const target = attempt.target as T
      const strokes = decodeStrokes(attempt.strokes)
      const shortSide = Math.min(attempt.width, attempt.height)
      const { records } = rebuildAttempt(def, target, strokes, shortSide)
      const box = frameAttempt([...def.anchors(target), ...strokes.flat()])
      const { surface, marks } = recordingSurface()
      const pen = createPen(
        surface,
        CSS_PALETTE,
        attempt.width,
        attempt.height,
        {
          lineScale: 0.55,
          dotScale: Math.min(3, Math.max(1, box.w / 260)),
          labels: false,
        }
      )
      paintDemo(pen, def, { target, current: records, last: null }, [], {
        pressure: false,
      })
      return { marks, box }
    }
  }, [def, attempt])

  return (
    <MarksSvg
      marks={view.marks}
      box={view.box}
      className={cn("bg-canvas", className)}
    />
  )
}
