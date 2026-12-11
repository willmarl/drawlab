import { createElement, type ComponentType } from "react"

import { DrillExercise, type ExerciseProps } from "@/drill/DrillExercise"
import type { DrillDefinition, StrokeRecord } from "@/drill/types"
import { ellipseDrill } from "@/exercises/ellipse/drill"
import { funnelsDrill } from "@/exercises/funnels/drill"
import {
  crossedSquareDrill,
  unevenSquareDrill,
} from "@/exercises/ghosted-planes/drill"
import { lineDrill } from "@/exercises/line/drill"
import {
  plottedPerspectiveDrill,
  roughPerspectiveDrill,
} from "@/exercises/perspective-boxes/drill"
import { perspectiveEllipseDrill } from "@/exercises/perspective-ellipse/drill"
import { superimposedLinesDrill } from "@/exercises/superimposed-lines/drill"
import { tablesOfEllipsesDrill } from "@/exercises/tables-of-ellipses/drill"
import type { ExerciseGroup, ExerciseId, ExerciseMeta } from "@/exercises/types"

export type ExerciseEntry = ExerciseMeta & {
  Component: ComponentType<ExerciseProps>
}

const LESSON_1 = "https://drawabox.com/lesson/1"

/** Bind a drill definition to its metadata as a plain exercise component. */
function drill<T, R extends StrokeRecord>(
  meta: Omit<ExerciseMeta, "number">,
  def: DrillDefinition<T, R>
): Omit<ExerciseEntry, "number"> {
  const Component = (props: ExerciseProps) =>
    createElement(DrillExercise<T, R>, {
      ...props,
      meta: { ...meta, number: "" },
      def,
    })
  return { ...meta, Component }
}

/** In drawabox order. */
const ENTRIES = [
  drill(
    {
      id: "superimposed-lines",
      title: "Superimposed lines",
      shortTitle: "Trace",
      group: "Lines",
      drawaboxUrl: `${LESSON_1}/superimposedlines`,
    },
    superimposedLinesDrill
  ),
  drill(
    {
      id: "line",
      title: "Ghosted lines",
      shortTitle: "Line",
      group: "Lines",
      drawaboxUrl: `${LESSON_1}/ghostedlines`,
    },
    lineDrill
  ),
  drill(
    {
      id: "uneven-square",
      title: "Ghosted planes",
      shortTitle: "Plane",
      group: "Lines",
      drawaboxUrl: `${LESSON_1}/ghostedplanes`,
    },
    unevenSquareDrill
  ),
  drill(
    {
      id: "crossed-square",
      title: "Ghosted planes + diagonals",
      shortTitle: "Cross",
      group: "Lines",
      drawaboxUrl: `${LESSON_1}/ghostedplanes`,
    },
    crossedSquareDrill
  ),
  drill(
    {
      id: "tables-of-ellipses",
      title: "Tables of ellipses",
      shortTitle: "Table",
      group: "Ellipses",
      drawaboxUrl: `${LESSON_1}/tablesofellipses`,
    },
    tablesOfEllipsesDrill
  ),
  drill(
    {
      id: "ellipse",
      title: "Ellipse in a box (warmup)",
      shortTitle: "Ellipse",
      group: "Ellipses",
      drawaboxUrl: `${LESSON_1}/tablesofellipses`,
    },
    ellipseDrill
  ),
  drill(
    {
      id: "perspective-ellipse",
      title: "Ellipses in planes",
      shortTitle: "In plane",
      group: "Ellipses",
      drawaboxUrl: `${LESSON_1}/ellipsesinplanes`,
    },
    perspectiveEllipseDrill
  ),
  drill(
    {
      id: "funnels",
      title: "Funnels",
      shortTitle: "Funnel",
      group: "Ellipses",
      drawaboxUrl: `${LESSON_1}/funnels`,
    },
    funnelsDrill
  ),
  drill(
    {
      id: "plotted-perspective",
      title: "Plotted perspective",
      shortTitle: "2-point",
      group: "Boxes",
      drawaboxUrl: `${LESSON_1}/plottedperspective`,
    },
    plottedPerspectiveDrill
  ),
  drill(
    {
      id: "rough-perspective",
      title: "Rough perspective",
      shortTitle: "1-point",
      group: "Boxes",
      drawaboxUrl: `${LESSON_1}/roughperspective`,
    },
    roughPerspectiveDrill
  ),
]

export const EXERCISES: ExerciseEntry[] = ENTRIES.map((e, i) => ({
  ...e,
  number: String(i + 1).padStart(2, "0"),
}))

export const EXERCISE_GROUPS: ExerciseGroup[] = ["Lines", "Ellipses", "Boxes"]

export const DEFAULT_EXERCISE_ID: ExerciseId = "line"

export function isExerciseId(value: string): value is ExerciseId {
  return EXERCISES.some((e) => e.id === value)
}

export function getExercise(id: ExerciseId): ExerciseEntry {
  return EXERCISES.find((e) => e.id === id) ?? EXERCISES[0]!
}

export function getExerciseMeta(id: ExerciseId): ExerciseMeta {
  return getExercise(id)
}
