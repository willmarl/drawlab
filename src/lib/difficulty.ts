import { clamp } from "./line-geometry"

export const ELO_MIN = 0
export const ELO_MAX = 5000
export const ELO_DEFAULT = 1000

export type DifficultySettings = {
  attemptsPerRound: number
  /** Size fraction clamps mapped from Elo */
  minDistance: number
  maxDistance: number
  /** Score 0–100 required to raise Elo */
  passThreshold: number
  /** Elo gained/lost after a round */
  eloStep: number
  showGuide: boolean
  /** Keep dots centered; only randomize angle */
  centerDots: boolean
}

export type DifficultyChange = "up" | "down" | "same"

export const DEFAULT_SETTINGS: DifficultySettings = {
  attemptsPerRound: 3,
  minDistance: 0.12,
  maxDistance: 0.75,
  passThreshold: 90,
  eloStep: 25,
  showGuide: true,
  centerDots: true,
}

type LegacySettings = Partial<DifficultySettings> & {
  startDistance?: number
  stepSize?: number
  goodThreshold?: number
  badThreshold?: number
}

function stripUndefined<T extends object>(value: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(value).filter(([, v]) => v !== undefined)
  ) as Partial<T>
}

export function normalizeSettings(partial: LegacySettings): DifficultySettings {
  const merged = { ...DEFAULT_SETTINGS, ...stripUndefined(partial) }
  let minDistance = clamp(merged.minDistance, 0.05, 0.9)
  let maxDistance = clamp(merged.maxDistance, 0.1, 0.95)
  if (minDistance > maxDistance) {
    ;[minDistance, maxDistance] = [maxDistance, minDistance]
  }
  const passThreshold = clamp(Math.round(merged.passThreshold), 1, 100)
  const eloStep = clamp(Math.round(merged.eloStep), 1, 500)
  const attemptsPerRound = clamp(Math.round(merged.attemptsPerRound), 1, 10)

  return {
    attemptsPerRound,
    minDistance,
    maxDistance,
    passThreshold,
    eloStep,
    showGuide: Boolean(merged.showGuide),
    centerDots: Boolean(merged.centerDots),
  }
}

export function clampElo(elo: number): number {
  return clamp(Math.round(elo), ELO_MIN, ELO_MAX)
}

/** Map Elo → size fraction across min/max distance. */
export function eloToSizeFraction(
  elo: number,
  settings: DifficultySettings
): number {
  const t = (clampElo(elo) - ELO_MIN) / (ELO_MAX - ELO_MIN || 1)
  return (
    settings.minDistance + t * (settings.maxDistance - settings.minDistance)
  )
}

/** Inverse map for migrating old distanceFraction → Elo. */
export function sizeFractionToElo(
  fraction: number,
  settings: DifficultySettings
): number {
  const span = settings.maxDistance - settings.minDistance
  if (span <= 1e-9) {
    return ELO_DEFAULT
  }
  const t = clamp((fraction - settings.minDistance) / span, 0, 1)
  return clampElo(ELO_MIN + t * (ELO_MAX - ELO_MIN))
}

export function adaptElo(
  currentElo: number,
  bestScore: number,
  settings: DifficultySettings
): { nextElo: number; change: DifficultyChange; delta: number } {
  const { passThreshold, eloStep } = settings
  const current = clampElo(currentElo)
  const proposedDelta = bestScore >= passThreshold ? eloStep : -eloStep
  const nextElo = clampElo(current + proposedDelta)
  const delta = nextElo - current
  const change: DifficultyChange =
    delta > 0 ? "up" : delta < 0 ? "down" : "same"

  return { nextElo, change, delta }
}

export function distancePixels(fraction: number, shortSidePx: number): number {
  return fraction * shortSidePx
}
