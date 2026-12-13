import type { StoredAttempt } from "@/practice/archive"
import {
  addDays,
  dayKey,
  type PracticeLog,
  type RoundEntry,
} from "@/practice/log"

export type Range = "all" | "30d" | "7d"

export const RANGES: { id: Range; label: string }[] = [
  { id: "7d", label: "7 days" },
  { id: "30d", label: "30 days" },
  { id: "all", label: "All time" },
]

const DAY = 86_400_000

export function since(range: Range, now = Date.now()): number {
  return range === "7d" ? now - 7 * DAY : range === "30d" ? now - 30 * DAY : 0
}

export function shortDate(t: number | string): string {
  const d = typeof t === "string" ? new Date(`${t}T12:00:00`) : new Date(t)
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" })
}

export function dateTime(t: number): string {
  return new Date(t).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  })
}

/** Mean of the last `k` values up to each point. */
export function rollingAverage(values: number[], k = 10): number[] {
  let sum = 0
  return values.map((v, i) => {
    sum += v
    if (i >= k) {
      sum -= values[i - k]!
    }
    return sum / Math.min(i + 1, k)
  })
}

/** Index of the first round of each day, labelled with the date. */
export function dayTicks(rounds: { t: number }[]) {
  const out: { i: number; label: string }[] = []
  let prev = ""
  rounds.forEach((r, i) => {
    const k = dayKey(r.t)
    if (k !== prev) {
      out.push({ i, label: shortDate(r.t) })
      prev = k
    }
  })
  return out
}

/** Minutes practised each of the last `count` days, oldest first. */
export function dailyMinutes(log: PracticeLog, today: string, count = 30) {
  return Array.from({ length: count }, (_, k) => {
    const day = addDays(today, k - count + 1)
    return {
      day,
      label: shortDate(day),
      minutes: Math.round((log.seconds[day] ?? 0) / 60),
    }
  })
}

export type DrillSummary = {
  rounds: number
  elo: number | null
  /** Elo change since the start of the range. */
  delta: number | null
  bestElo: number | null
  /** Share of rounds in range that passed, 0–1. */
  passRate: number | null
  trend: number[]
}

export function summarize(rounds: RoundEntry[], from: number): DrillSummary {
  const inRange = rounds.filter((r) => r.t >= from)
  if (inRange.length === 0) {
    const last = rounds[rounds.length - 1]
    return {
      rounds: 0,
      elo: last?.eloAfter ?? null,
      delta: null,
      bestElo: null,
      passRate: null,
      trend: [],
    }
  }
  const first = inRange[0]!
  const last = inRange[inRange.length - 1]!
  return {
    rounds: inRange.length,
    elo: last.eloAfter,
    delta: last.eloAfter - first.eloBefore,
    bestElo: Math.max(...inRange.map((r) => r.eloAfter)),
    passRate: inRange.filter((r) => r.passed).length / inRange.length,
    trend: [first.eloBefore, ...inRange.map((r) => r.eloAfter)].slice(-60),
  }
}

/** Highest-scoring attempt of each day, oldest first. */
export function bestPerDay(attempts: StoredAttempt[]): StoredAttempt[] {
  const byDay = new Map<string, StoredAttempt>()
  for (const a of attempts) {
    const k = dayKey(a.t)
    const cur = byDay.get(k)
    if (!cur || a.score > cur.score) {
      byDay.set(k, a)
    }
  }
  return [...byDay.values()].sort((a, b) => a.t - b.t)
}

export function signed(n: number): string {
  return n > 0 ? `+${n}` : String(n)
}
