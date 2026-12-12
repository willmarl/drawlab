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

const SEEN_KEY = "drawlab.demo-seen.v1"

function readSeen(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]") as unknown
    return Array.isArray(raw) ? raw.filter((v) => typeof v === "string") : []
  } catch {
    return []
  }
}

/** True until the example for this exercise has been closed once. */
export function isDemoUnseen(id: string): boolean {
  return !readSeen().includes(id)
}

export function markDemoSeen(id: string): void {
  try {
    const seen = readSeen()
    if (!seen.includes(id)) {
      localStorage.setItem(SEEN_KEY, JSON.stringify([...seen, id]))
    }
  } catch {
    // storage blocked: the example just shows again next time
  }
}
