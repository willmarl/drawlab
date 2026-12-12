import { closedStroke } from "@/drill/demo"
import type { DrillDefinition, StrokeRecord } from "@/drill/types"
import {
  isMeaningfulLoop,
  loopParts,
  scoreLoop,
  type LoopScore,
} from "@/lib/curve-scoring"

import { spawnPerspectiveEllipse, type PerspectiveEllipse } from "./geometry"

type LoopRecord = StrokeRecord & { score: LoopScore }

/** Ellipses in planes: the circle inscribed in a square seen in perspective. */
export const perspectiveEllipseDrill: DrillDefinition<
  PerspectiveEllipse,
  LoopRecord
> = {
  storageKey: "drawlab.perspective-ellipse.v1",
  copy: {
    sizeLabel: "size",
    newTarget: "New plane",
    instructions:
      "Draw the ellipse that touches all four edges of the plane. Same plane for every attempt; best score vs the pass bar adjusts Elo.",
    eloMeaning:
      "Higher Elo means a larger plane. The plane is a square seen at an angle, so its circle lands as a perspective ellipse.",
  },
  spawn: ({ width, height, sizePx, centered }) =>
    spawnPerspectiveEllipse(width, height, sizePx, { centered }),
  anchors: (t) => t.corners,
  acceptStroke: (stroke, _current, { target, shortSide }) => {
    if (!isMeaningfulLoop(stroke, target.curve)) {
      return { kind: "smudge" }
    }
    return {
      kind: "accept",
      record: { stroke, score: scoreLoop(stroke, target.curve, shortSide) },
    }
  },
  isAttemptComplete: (current) => current.length >= 1,
  demoStroke: (target) => closedStroke(target.curve),
  scoreAttempt: ([r]) => ({
    total: r!.score.total,
    parts: loopParts(r!.score),
  }),
  drawGuide: (pen, target) => {
    pen.polyline(target.curve, {
      color: pen.palette.guide,
      width: 2.5,
      dash: [6, 6],
      closed: true,
    })
  },
  drawTarget: (pen, { target }) => {
    pen.polyline(target.corners, { closed: true })
  },
}
