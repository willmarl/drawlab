import {
  ELO_DEFAULT,
  clampElo,
  normalizeSettings,
  sizeFractionToElo,
  type DifficultySettings,
} from "@/lib/difficulty"

export type PersistedState = {
  settings: DifficultySettings
  elo: number
}

type RawStored = {
  settings?: Partial<DifficultySettings>
  elo?: number
  /** Pre-Elo saves stored the size directly. */
  distanceFraction?: number
}

export function loadDrillState(
  key: string,
  defaults: Partial<DifficultySettings> = {}
): PersistedState {
  const fresh = (): PersistedState => ({
    settings: normalizeSettings(defaults),
    elo: ELO_DEFAULT,
  })
  try {
    const raw = localStorage.getItem(key)
    if (!raw) {
      return fresh()
    }
    const parsed = JSON.parse(raw) as RawStored
    const settings = normalizeSettings({ ...defaults, ...parsed.settings })
    let elo = ELO_DEFAULT
    if (typeof parsed.elo === "number") {
      elo = clampElo(parsed.elo)
    } else if (typeof parsed.distanceFraction === "number") {
      elo = sizeFractionToElo(parsed.distanceFraction, settings)
    }
    return { settings, elo }
  } catch {
    return fresh()
  }
}

export function saveDrillState(key: string, state: PersistedState): void {
  try {
    localStorage.setItem(
      key,
      JSON.stringify({
        settings: normalizeSettings(state.settings),
        elo: clampElo(state.elo),
      })
    )
  } catch {
    // storage full or blocked: progress just won't persist
  }
}
