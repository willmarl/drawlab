import {
  DEFAULT_SETTINGS,
  normalizeSettings,
  type DifficultySettings,
} from "@/lib/difficulty"

const STORAGE_KEY = "drawlab.line-trainer.v1"

export type PersistedTrainerState = {
  settings: DifficultySettings
  /** Current difficulty as fraction of short side */
  distanceFraction: number
}

type RawStored = {
  settings?: Partial<DifficultySettings>
  distanceFraction?: number
}

export function loadTrainerState(): PersistedTrainerState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      return {
        settings: DEFAULT_SETTINGS,
        distanceFraction: DEFAULT_SETTINGS.startDistance,
      }
    }
    const parsed = JSON.parse(raw) as RawStored
    const settings = normalizeSettings(parsed.settings ?? {})
    const distanceFraction =
      typeof parsed.distanceFraction === "number"
        ? Math.min(
            settings.maxDistance,
            Math.max(settings.minDistance, parsed.distanceFraction)
          )
        : settings.startDistance
    return { settings, distanceFraction }
  } catch {
    return {
      settings: DEFAULT_SETTINGS,
      distanceFraction: DEFAULT_SETTINGS.startDistance,
    }
  }
}

export function saveTrainerState(state: PersistedTrainerState): void {
  try {
    const payload: PersistedTrainerState = {
      settings: normalizeSettings(state.settings),
      distanceFraction: state.distanceFraction,
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
  } catch {
    // ignore quota / private mode errors
  }
}

export function clearTrainerProgress(
  settings: DifficultySettings
): PersistedTrainerState {
  const next = {
    settings: normalizeSettings(settings),
    distanceFraction: normalizeSettings(settings).startDistance,
  }
  saveTrainerState(next)
  return next
}
