import { useMemo } from "react"

import { cn } from "cn"

import { ICON_VIEW, iconMarks, type IconSpec } from "./demo"
import { MarksSvg } from "./MarksSvg"
import type { DrillDefinition, StrokeRecord } from "./types"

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
    <MarksSvg
      marks={marks}
      box={{ x: 0, y: 0, w: ICON_VIEW, h: ICON_VIEW }}
      className={cn("border border-border bg-canvas", className)}
    />
  )
}
