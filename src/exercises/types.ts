export type ExerciseId =
  | "superimposed-lines"
  | "line"
  | "uneven-square"
  | "crossed-square"
  | "tables-of-ellipses"
  | "ellipse"
  | "perspective-ellipse"
  | "funnels"
  | "plotted-perspective"
  | "rough-perspective"

/** Drawabox lesson section the drill belongs to. */
export type ExerciseGroup = "Lines" | "Ellipses" | "Boxes"

export type ExerciseMeta = {
  id: ExerciseId
  number: string
  title: string
  shortTitle: string
  group: ExerciseGroup
  /** The drawabox page this drill practises. */
  drawaboxUrl?: string
}
