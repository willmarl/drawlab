import {
  DEFAULT_SETTINGS,
  ELO_DEFAULT,
  clampElo,
  eloToSizeFraction,
  normalizeSettings,
  sizeFractionToElo,
  type DifficultySettings,
} from "@/lib/difficulty"

const STORAGE_KEY = "drawlab.uneven-square.v1"

export type PersistedTrainerState = {
  settings: DifficultySettings
  elo: number
}

type RawStored = {
  settings?: Partial<DifficultySettings> & {
    startDistance?: number
    goodThreshold?: number
    badThreshold?: number
    stepSize?: number
  }
  elo?: number
  distanceFraction?: number
}

export function loadTrainerState(): PersistedTrainerState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      return {
        settings: DEFAULT_SETTINGS,
        elo: ELO_DEFAULT,
      }
    }
    const parsed = JSON.parse(raw) as RawStored
    const settings = normalizeSettings(parsed.settings ?? {})
    let elo: number
    if (typeof parsed.elo === "number") {
      elo = clampElo(parsed.elo)
    } else if (typeof parsed.distanceFraction === "number") {
      elo = sizeFractionToElo(parsed.distanceFraction, settings)
    } else {
      elo = ELO_DEFAULT
    }
    return { settings, elo }
  } catch {
    return {
      settings: DEFAULT_SETTINGS,
      elo: ELO_DEFAULT,
    }
  }
}

export function saveTrainerState(state: PersistedTrainerState): void {
  try {
    const payload: PersistedTrainerState = {
      settings: normalizeSettings(state.settings),
      elo: clampElo(state.elo),
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
  } catch {
    // ignore
  }
}

export function clearTrainerProgress(
  settings: DifficultySettings
): PersistedTrainerState {
  const next = {
    settings: normalizeSettings(settings),
    elo: ELO_DEFAULT,
  }
  saveTrainerState(next)
  return next
}

// re-export helper for trainers that want derived size without importing difficulty
export { eloToSizeFraction }
