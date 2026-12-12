import { densify } from "@/drill/demo"
import type { DrillDefinition, StrokeRecord } from "@/drill/types"
import { distance, spawnPoints, type LineSegment } from "@/lib/line-geometry"
import { scoreStroke, type ScoreBreakdown } from "@/lib/scoring"
import { isMeaningfulStroke } from "@/lib/stroke-validity"

type LineRecord = StrokeRecord & { score: ScoreBreakdown }

/** Ghosted lines: one confident stroke from dot 1 to dot 2. */
export const lineDrill: DrillDefinition<LineSegment, LineRecord> = {
  storageKey: "drawlab.line-trainer.v1",
  smudgeMs: 300,
  copy: {
    sizeLabel: "distance",
    newTarget: "New points",
    instructions:
      "Draw from 1 → 2. Same dots for all attempts; best score vs pass bar adjusts Elo.",
    eloMeaning: "Higher Elo means longer lines.",
  },
  spawn: ({ width, height, sizePx, centered }) =>
    spawnPoints(width, height, sizePx, { centered }),
  anchors: (t) => [t.start, t.end],
  acceptStroke: (stroke, _current, { target, shortSide }) => {
    if (
      !isMeaningfulStroke(stroke, distance(target.start, target.end), shortSide)
    ) {
      return { kind: "smudge" }
    }
    return {
      kind: "accept",
      record: { stroke, score: scoreStroke(stroke, target, shortSide) },
    }
  },
  isAttemptComplete: (current) => current.length >= 1,
  demoStroke: (t) => densify([t.start, t.end]),
  scoreAttempt: ([r]) => ({
    total: r!.score.total,
    parts: [
      { label: "start", value: r!.score.start },
      { label: "end", value: r!.score.end },
      { label: "straight", value: r!.score.straightness },
    ],
  }),
  drawGuide: (pen, _target, last) => {
    const ideal = last.strokes[0]!.score.oriented
    pen.segment(ideal.start, ideal.end, {
      color: pen.palette.guide,
      width: 2.5,
      dash: [6, 6],
    })
  },
  drawTarget: (pen, { target }) => {
    pen.dot(target.start, { filled: true, label: "1" })
    pen.dot(target.end, { label: "2" })
  },
}
