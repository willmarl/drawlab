import { closedStroke } from "@/drill/demo"
import type { DrillDefinition, StrokeRecord } from "@/drill/types"
import {
  isMeaningfulLoop,
  loopParts,
  scoreLoop,
  type LoopScore,
} from "@/lib/curve-scoring"

import {
  ellipseRectCorners,
  sampleEllipse,
  spawnEllipse,
  type EllipseTarget,
} from "./geometry"

type LoopRecord = StrokeRecord & { score: LoopScore }

/** Warmup: one oval that touches all four sides of a rotated box. */
export const ellipseDrill: DrillDefinition<EllipseTarget, LoopRecord> = {
  storageKey: "drawlab.ellipse.v1",
  copy: {
    sizeLabel: "size",
    newTarget: "New box",
    instructions:
      "Draw the oval that fills the box. Same box for every attempt; best score vs the pass bar adjusts Elo.",
    eloMeaning:
      "Higher Elo means a larger box. Boxes stay near-square, so you get circles and mild ovals.",
  },
  spawn: ({ width, height, sizePx, centered }) =>
    spawnEllipse(width, height, sizePx, { centered }),
  anchors: ellipseRectCorners,
  acceptStroke: (stroke, _current, { target, shortSide }) => {
    const ideal = sampleEllipse(target, 80)
    if (!isMeaningfulLoop(stroke, ideal)) {
      return { kind: "smudge" }
    }
    return {
      kind: "accept",
      record: { stroke, score: scoreLoop(stroke, ideal, shortSide) },
    }
  },
  isAttemptComplete: (current) => current.length >= 1,
  demoStroke: (target) => closedStroke(sampleEllipse(target, 96)),
  scoreAttempt: ([r]) => ({
    total: r!.score.total,
    parts: loopParts(r!.score),
  }),
  drawGuide: (pen, target) => {
    pen.polyline(sampleEllipse(target, 96), {
      color: pen.palette.guide,
      width: 2.5,
      dash: [6, 6],
      closed: true,
    })
  },
  drawTarget: (pen, { target }) => {
    pen.polyline(ellipseRectCorners(target), { closed: true })
  },
}
