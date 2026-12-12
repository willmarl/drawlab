import type { DifficultySettings } from "@/lib/difficulty"
import type { Point } from "@/lib/line-geometry"

import type { Pen } from "./pen"

/** A scored attempt, shown as "total / 100 · label value · …". */
export type Score = {
  total: number
  parts: { label: string; value: number }[]
}

/** Every accepted stroke carries its points; drills add whatever they need. */
export type StrokeRecord = { stroke: Point[] }

export type AttemptRecord<R extends StrokeRecord> = {
  strokes: R[]
  score: Score
}

export type StrokeOutcome<R> =
  /** Too small to be a real attempt: flash the smudge notice. */
  | { kind: "smudge" }
  /** Not usable here (e.g. nothing left to match): drop it silently. */
  | { kind: "ignore" }
  | { kind: "accept"; record: R }

export type DrillContext<T> = {
  target: T
  /** Shorter canvas side in CSS px; scoring tolerances scale with it. */
  shortSide: number
}

export type SpawnArgs = {
  width: number
  height: number
  /** Size from Elo, in px (fraction of the short side). */
  sizePx: number
  elo: number
  centered: boolean
}

export type DrawState<T, R extends StrokeRecord> = {
  target: T
  /** Strokes of the attempt in progress. */
  current: R[]
  /** Most recent finished attempt in this round, if any. */
  last: AttemptRecord<R> | null
}

export type DrillDefinition<T, R extends StrokeRecord> = {
  storageKey: string
  defaults?: Partial<DifficultySettings>
  copy: {
    /** Word used by the min/max size sliders. */
    sizeLabel: string
    /** Label of the respawn button. */
    newTarget: string
    /** Short how-to shown in the sidebar before the first score. */
    instructions: string
    /** What Elo does in this drill, for the sidebar footnote. */
    eloMeaning: string
  }
  /** How long the smudge notice stays, ms. */
  smudgeMs?: number
  /** "all" keeps every attempt of the round on the canvas, "last" only the previous one. */
  history?: "all" | "last"
  spawn: (args: SpawnArgs) => T | null
  /** Points that must stay on the canvas; a resize that pushes one off respawns. */
  anchors: (target: T) => Point[]
  acceptStroke: (
    stroke: Point[],
    current: R[],
    ctx: DrillContext<T>
  ) => StrokeOutcome<R>
  isAttemptComplete: (current: R[], target: T) => boolean
  scoreAttempt: (strokes: R[], ctx: DrillContext<T>) => Score
  /**
   * A perfect stroke for the next step of the attempt, or null when there is
   * none. The example replays these, and the sidebar icon shows them finished.
   */
  demoStroke: (target: T, current: R[]) => Point[] | null
  /** Step readout such as "Side 2 / 4". */
  progress?: (current: R[], target: T) => string | null
  /** Drawn under the strokes (e.g. a ruler line to trace). */
  drawUnderlay?: (pen: Pen, state: DrawState<T, R>) => void
  /** Ideal answer for the last attempt, drawn above strokes when guides are on. */
  drawGuide?: (pen: Pen, target: T, last: AttemptRecord<R>) => void
  /** Target marks (dots, boxes), drawn on top. */
  drawTarget: (pen: Pen, state: DrawState<T, R>) => void
}
