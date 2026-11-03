import { clamp } from "./line-geometry"

export type DifficultySettings = {
  attemptsPerRound: number
  /** Fraction of canvas short side */
  startDistance: number
  minDistance: number
  maxDistance: number
  stepSize: number
  goodThreshold: number
  badThreshold: number
  showGuide: boolean
  /** Keep dots centered; only randomize angle */
  centerDots: boolean
}

export type DifficultyChange = "up" | "down" | "same"

export const DEFAULT_SETTINGS: DifficultySettings = {
  attemptsPerRound: 3,
  startDistance: 0.28,
  minDistance: 0.12,
  maxDistance: 0.75,
  stepSize: 0.04,
  goodThreshold: 80,
  badThreshold: 55,
  showGuide: true,
  centerDots: false,
}

export function normalizeSettings(
  partial: Partial<DifficultySettings>
): DifficultySettings {
  const merged = { ...DEFAULT_SETTINGS, ...partial }
  let minDistance = clamp(merged.minDistance, 0.05, 0.9)
  let maxDistance = clamp(merged.maxDistance, 0.1, 0.95)
  if (minDistance > maxDistance) {
    ;[minDistance, maxDistance] = [maxDistance, minDistance]
  }
  const startDistance = clamp(merged.startDistance, minDistance, maxDistance)
  const stepSize = clamp(merged.stepSize, 0.01, 0.25)
  const goodThreshold = clamp(Math.round(merged.goodThreshold), 1, 100)
  let badThreshold = clamp(Math.round(merged.badThreshold), 0, 99)
  if (badThreshold >= goodThreshold) {
    badThreshold = Math.max(0, goodThreshold - 1)
  }
  const attemptsPerRound = clamp(Math.round(merged.attemptsPerRound), 1, 10)

  return {
    attemptsPerRound,
    startDistance,
    minDistance,
    maxDistance,
    stepSize,
    goodThreshold,
    badThreshold,
    showGuide: Boolean(merged.showGuide),
    centerDots: Boolean(merged.centerDots),
  }
}

export function adaptDistance(
  current: number,
  bestScore: number,
  settings: DifficultySettings
): { next: number; change: DifficultyChange } {
  const { minDistance, maxDistance, stepSize, goodThreshold, badThreshold } =
    settings

  let next = current
  let change: DifficultyChange = "same"

  if (bestScore >= goodThreshold) {
    next = current + stepSize
    change = "up"
  } else if (bestScore <= badThreshold) {
    next = current - stepSize
    change = "down"
  }

  next = clamp(next, minDistance, maxDistance)
  if (next === current) {
    change = "same"
  }

  return { next, change }
}

export function distancePixels(
  fraction: number,
  shortSidePx: number
): number {
  return fraction * shortSidePx
}
