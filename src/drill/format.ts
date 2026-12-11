import type { Score } from "./types"

export function formatScoreParts(score: Score): string {
  return score.parts.map((p) => `${p.label} ${p.value}`).join(" · ")
}
