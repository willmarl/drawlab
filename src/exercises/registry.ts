import type { ComponentType } from "react"

import { CrossedSquareExercise } from "@/exercises/crossed-square/CrossedSquareExercise"
import { EllipseExercise } from "@/exercises/ellipse/EllipseExercise"
import { PerspectiveExercise } from "@/exercises/perspective-ellipse/PerspectiveExercise"
import { LineExercise } from "@/exercises/line/LineExercise"
import { UnevenSquareExercise } from "@/exercises/uneven-square/UnevenSquareExercise"
import type { ExerciseId, ExerciseMeta } from "@/exercises/types"

export type ExerciseEntry = ExerciseMeta & {
  Component: ComponentType<{
    activeId: ExerciseId
    onSelectExercise: (id: ExerciseId) => void
  }>
}

export const EXERCISES: ExerciseEntry[] = [
  {
    id: "line",
    number: "01",
    title: "Straight line",
    shortTitle: "Line",
    Component: LineExercise,
  },
  {
    id: "uneven-square",
    number: "02",
    title: "Uneven square",
    shortTitle: "Square",
    Component: UnevenSquareExercise,
  },
  {
    id: "crossed-square",
    number: "03",
    title: "Crossed square",
    shortTitle: "Cross",
    Component: CrossedSquareExercise,
  },
  {
    id: "ellipse",
    number: "04",
    title: "Ellipse",
    shortTitle: "Ellipse",
    Component: EllipseExercise,
  },
  {
    id: "perspective-ellipse",
    number: "05",
    title: "Perspective ellipse",
    shortTitle: "3D",
    Component: PerspectiveExercise,
  },
]

export const DEFAULT_EXERCISE_ID: ExerciseId = "line"

export function isExerciseId(value: string): value is ExerciseId {
  return EXERCISES.some((e) => e.id === value)
}

export function getExerciseMeta(id: ExerciseId): ExerciseMeta {
  const found = EXERCISES.find((e) => e.id === id)
  if (!found) {
    return EXERCISES[0]!
  }
  return found
}

export function getExercise(id: ExerciseId): ExerciseEntry {
  return EXERCISES.find((e) => e.id === id) ?? EXERCISES[0]!
}
