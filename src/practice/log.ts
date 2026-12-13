import type { ExerciseId } from "@/exercises/types"

/** One finished round of a drill. */
export type RoundEntry = {
  /** Epoch ms. */
  t: number
  best: number
  passed: boolean
  eloBefore: number
  eloAfter: number
  placement?: boolean
}

export type PracticeLog = {
  v: 1
  rounds: Partial<Record<ExerciseId, RoundEntry[]>>
  /** Seconds spent in practice sessions, by local day (YYYY-MM-DD). */
  seconds: Record<string, number>
  /** When the placement test was finished. */
  placedAt?: number
}

const KEY = "drawlab.practice-log.v1"
/** Rounds kept per drill; scheduling only looks at the recent ones. */
const KEEP = 1000

export function emptyLog(): PracticeLog {
  return { v: 1, rounds: {}, seconds: {} }
}

export function loadLog(): PracticeLog {
  try {
    const raw = JSON.parse(
      localStorage.getItem(KEY) ?? "null"
    ) as Partial<PracticeLog> | null
    if (!raw || raw.v !== 1) {
      return emptyLog()
    }
    return {
      v: 1,
      rounds: raw.rounds ?? {},
      seconds: raw.seconds ?? {},
      placedAt: raw.placedAt,
    }
  } catch {
    return emptyLog()
  }
}

function saveLog(log: PracticeLog): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(log))
  } catch {
    // storage full or blocked
  }
}

export function updateLog(fn: (log: PracticeLog) => PracticeLog): PracticeLog {
  const next = fn(loadLog())
  saveLog(next)
  return next
}

export function recordRound(id: ExerciseId, entry: RoundEntry): void {
  updateLog((log) => ({
    ...log,
    rounds: {
      ...log.rounds,
      [id]: [...(log.rounds[id] ?? []), entry].slice(-KEEP),
    },
  }))
}

export function addPracticeSeconds(day: string, seconds: number): void {
  updateLog((log) => ({
    ...log,
    seconds: { ...log.seconds, [day]: (log.seconds[day] ?? 0) + seconds },
  }))
}

// ── Days ────────────────────────────────────────────────────────────────

/** Local calendar day, YYYY-MM-DD. */
export function dayKey(time: number | Date = Date.now()): string {
  const d = new Date(time)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Whole days from `a` to `b` (both YYYY-MM-DD). */
export function daysBetween(a: string, b: string): number {
  const ms = (k: string) => {
    const [y, m, d] = k.split("-").map(Number)
    return Date.UTC(y!, m! - 1, d!)
  }
  return Math.round((ms(b) - ms(a)) / 86_400_000)
}

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number)
  return dayKey(new Date(y!, m! - 1, d! + n))
}

// ── Scheduling ──────────────────────────────────────────────────────────

/** Longest gap between reviews of a drill you keep holding, days. */
export const MAX_INTERVAL = 14

export type DrillStats = {
  rounds: number
  /** Latest Elo, if practised. */
  elo: number | null
  lastDay: string | null
  /** Next day this drill should come back. */
  dueDay: string | null
  /** Days past due (negative: not due yet). */
  overdue: number
  intervalDays: number
  /** Share of the last few rounds below the pass bar, 0–1. */
  failRate: number
}

/**
 * Anki-style spacing derived from the log alone: each practised day where
 * Elo held or rose doubles the gap (1, 2, 4… up to two weeks); a day where it
 * fell resets it to tomorrow.
 */
export function drillStats(
  entries: RoundEntry[] | undefined,
  today: string
): DrillStats {
  const list = entries ?? []
  if (list.length === 0) {
    return {
      rounds: 0,
      elo: null,
      lastDay: null,
      dueDay: null,
      overdue: 0,
      intervalDays: 0,
      failRate: 0,
    }
  }
  const byDay = new Map<string, RoundEntry[]>()
  for (const e of list) {
    const k = dayKey(e.t)
    byDay.set(k, [...(byDay.get(k) ?? []), e])
  }
  let streak = 0
  let lastDay = ""
  for (const [day, rounds] of [...byDay].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const held = rounds[rounds.length - 1]!.eloAfter >= rounds[0]!.eloBefore
    streak = held ? streak + 1 : 0
    lastDay = day
  }
  const intervalDays =
    streak === 0 ? 1 : Math.min(MAX_INTERVAL, 2 ** (streak - 1))
  const dueDay = addDays(lastDay, intervalDays)
  const recent = list.slice(-8)
  return {
    rounds: list.length,
    elo: list[list.length - 1]!.eloAfter,
    lastDay,
    dueDay,
    overdue: daysBetween(dueDay, today),
    intervalDays,
    failRate: recent.filter((e) => !e.passed).length / recent.length,
  }
}

/** Consecutive days, ending today or yesterday, with at least a minute of practice. */
export function practiceStreak(log: PracticeLog, today: string): number {
  let day = (log.seconds[today] ?? 0) >= 60 ? today : addDays(today, -1)
  let streak = 0
  while ((log.seconds[day] ?? 0) >= 60) {
    streak++
    day = addDays(day, -1)
  }
  return streak
}
