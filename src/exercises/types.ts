export type ExerciseId =
  | "line"
  | "uneven-square"
  | "crossed-square"
  | "ellipse"
  | "perspective-ellipse"

export type ExerciseMeta = {
  id: ExerciseId
  number: string
  title: string
  shortTitle: string
}
