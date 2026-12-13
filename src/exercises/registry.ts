import { createElement, type ComponentType } from "react"

import { AttemptReplay } from "@/drill/AttemptReplay"
import { AttemptThumb } from "@/drill/AttemptThumb"
import type { IconSpec } from "@/drill/demo"
import { DrillExercise, type ExerciseProps } from "@/drill/DrillExercise"
import { DrillIcon } from "@/drill/DrillIcon"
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
import type { StoredAttempt } from "@/practice/archive"

export type ExerciseEntry = ExerciseMeta & {
  Component: ComponentType<ExerciseProps>
  /** Finished example, for the exercise list. */
  Icon: ComponentType<{ className?: string }>
  /** A saved attempt as a small picture. */
  Thumb: ComponentType<AttemptProps>
  /** A saved attempt played back. */
  Replay: ComponentType<AttemptProps>
}

type AttemptProps = { attempt: StoredAttempt; className?: string }

const LESSON_1 = "https://drawabox.com/lesson/1"

/**
 * Bind a drill definition to its metadata as plain components. `icon` picks
 * the seed (and Elo) of the target drawn in the list icon.
 */
function drill<T, R extends StrokeRecord>(
  meta: Omit<ExerciseMeta, "number">,
  def: DrillDefinition<T, R>,
  icon: IconSpec = {}
): Omit<ExerciseEntry, "number"> {
  const Component = (props: ExerciseProps) =>
    createElement(DrillExercise<T, R>, {
      ...props,
      meta: getExerciseMeta(meta.id),
      def,
    })
  const Icon = ({ className }: { className?: string }) =>
    createElement(DrillIcon<T, R>, { def, spec: icon, className })
  const Thumb = (props: AttemptProps) =>
    createElement(AttemptThumb<T, R>, { def, ...props })
  const Replay = (props: AttemptProps) =>
    createElement(AttemptReplay<T, R>, { def, ...props })
  return { ...meta, Component, Icon, Thumb, Replay }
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
    superimposedLinesDrill,
    { seed: 1, elo: 4000 }
  ),
  drill(
    {
      id: "line",
      title: "Ghosted lines",
      shortTitle: "Line",
      group: "Lines",
      drawaboxUrl: `${LESSON_1}/ghostedlines`,
    },
    lineDrill,
    { seed: 4 }
  ),
  drill(
    {
      id: "uneven-square",
      title: "Ghosted planes",
      shortTitle: "Plane",
      group: "Lines",
      drawaboxUrl: `${LESSON_1}/ghostedplanes`,
    },
    unevenSquareDrill,
    { seed: 1 }
  ),
  drill(
    {
      id: "crossed-square",
      title: "Ghosted planes + diagonals",
      shortTitle: "Cross",
      group: "Lines",
      drawaboxUrl: `${LESSON_1}/ghostedplanes`,
    },
    crossedSquareDrill,
    { seed: 1 }
  ),
  drill(
    {
      id: "tables-of-ellipses",
      title: "Tables of ellipses",
      shortTitle: "Table",
      group: "Ellipses",
      drawaboxUrl: `${LESSON_1}/tablesofellipses`,
    },
    tablesOfEllipsesDrill,
    { seed: 3 }
  ),
  drill(
    {
      id: "ellipse",
      title: "Ellipse in a box (warmup)",
      shortTitle: "Ellipse",
      group: "Ellipses",
      drawaboxUrl: `${LESSON_1}/tablesofellipses`,
    },
    ellipseDrill,
    { seed: 2 }
  ),
  drill(
    {
      id: "perspective-ellipse",
      title: "Ellipses in planes",
      shortTitle: "In plane",
      group: "Ellipses",
      drawaboxUrl: `${LESSON_1}/ellipsesinplanes`,
    },
    perspectiveEllipseDrill,
    { seed: 4 }
  ),
  drill(
    {
      id: "funnels",
      title: "Funnels",
      shortTitle: "Funnel",
      group: "Ellipses",
      drawaboxUrl: `${LESSON_1}/funnels`,
    },
    funnelsDrill,
    { seed: 4 }
  ),
  drill(
    {
      id: "plotted-perspective",
      title: "Plotted perspective",
      shortTitle: "2-point",
      group: "Boxes",
      drawaboxUrl: `${LESSON_1}/plottedperspective`,
    },
    plottedPerspectiveDrill,
    { seed: 2 }
  ),
  drill(
    {
      id: "rough-perspective",
      title: "Rough perspective",
      shortTitle: "1-point",
      group: "Boxes",
      drawaboxUrl: `${LESSON_1}/roughperspective`,
    },
    roughPerspectiveDrill,
    { seed: 19 }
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
