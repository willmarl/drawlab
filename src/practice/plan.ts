import type { ExerciseId } from "@/exercises/types"

import { drillStats, type PracticeLog } from "./log"

export type Block = {
  id: ExerciseId
  /** Daily practice: time on this drill before moving on, seconds. */
  seconds?: number
  /** Placement: rounds to play before moving on. */
  rounds?: number
}

export type SessionKind = "placement" | "daily"

export type Session = {
  kind: SessionKind
  blocks: Block[]
  index: number
  /** Seconds spent on the current block. */
  spent: number
  /** Rounds finished on the current block. */
  roundsDone: number
  startedAt: number
  done: boolean
}

/** Time given to each drill in daily practice, seconds. */
export const BLOCK_SECONDS = 150
export const DAILY_MINUTES = [5, 10, 15, 20, 30] as const

/** Placement plays this many one-attempt rounds per drill… */
export const PLACEMENT_ROUNDS = 2
/** …with Elo moving this far per round, to land near your level fast. */
export const PLACEMENT_ELO_STEP = 300

export function placementSession(ids: ExerciseId[]): Session {
  return {
    kind: "placement",
    blocks: ids.map((id) => ({ id, rounds: PLACEMENT_ROUNDS })),
    index: 0,
    spent: 0,
    roundsDone: 0,
    startedAt: Date.now(),
    done: false,
  }
}

export type PlannedDrill = {
  id: ExerciseId
  priority: number
  reason: "new" | "overdue" | "due" | "struggling" | "review"
}

/**
 * Rank drills for today: never-practised first (in lesson order), then by how
 * overdue they are, nudged up by recent failures.
 */
export function rankDrills(
  log: PracticeLog,
  ids: ExerciseId[],
  today: string
): PlannedDrill[] {
  return ids
    .map((id, order): PlannedDrill => {
      const s = drillStats(log.rounds[id], today)
      if (s.rounds === 0) {
        return { id, priority: 100 - order, reason: "new" }
      }
      const priority = s.overdue + s.failRate * 1.5
      const reason =
        s.overdue > 0
          ? "overdue"
          : s.overdue === 0
            ? "due"
            : s.failRate >= 0.6
              ? "struggling"
              : "review"
      return { id, priority, reason }
    })
    .sort((a, b) => b.priority - a.priority)
}

/** Pick today's drills for `minutes`, played in lesson order. */
export function planDaily(
  log: PracticeLog,
  ids: ExerciseId[],
  today: string,
  minutes: number
): PlannedDrill[] {
  const count = Math.max(
    1,
    Math.min(ids.length, Math.round((minutes * 60) / BLOCK_SECONDS))
  )
  const picked = rankDrills(log, ids, today).slice(0, count)
  return picked.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))
}

export function dailySession(plan: PlannedDrill[], minutes: number): Session {
  const seconds = Math.round((minutes * 60) / Math.max(1, plan.length))
  return {
    kind: "daily",
    blocks: plan.map((p) => ({ id: p.id, seconds })),
    index: 0,
    spent: 0,
    roundsDone: 0,
    startedAt: Date.now(),
    done: false,
  }
}

/** Move to the next block, or finish. */
export function advance(s: Session): Session {
  const index = s.index + 1
  if (index >= s.blocks.length) {
    return { ...s, done: true }
  }
  return { ...s, index, spent: 0, roundsDone: 0 }
}

/** A round just ended on `id`: count it, and move on if the block is over. */
export function onRoundEnd(s: Session, id: ExerciseId): Session {
  const block = s.blocks[s.index]
  if (s.done || !block || block.id !== id) {
    return s
  }
  const next = { ...s, roundsDone: s.roundsDone + 1 }
  const finished =
    block.rounds !== undefined
      ? next.roundsDone >= block.rounds
      : next.spent >= (block.seconds ?? 0)
  return finished ? advance(next) : next
}

const SESSION_KEY = "drawlab.practice-session.v1"

export function loadSession(): Session | null {
  try {
    const raw = JSON.parse(
      localStorage.getItem(SESSION_KEY) ?? "null"
    ) as Session | null
    if (!raw || !Array.isArray(raw.blocks) || raw.blocks.length === 0) {
      return null
    }
    // A daily session belongs to the day it started.
    const age = Date.now() - raw.startedAt
    if (raw.kind === "daily" && age > 18 * 3_600_000) {
      return null
    }
    return raw
  } catch {
    return null
  }
}

export function saveSession(s: Session | null): void {
  try {
    if (s) {
      localStorage.setItem(SESSION_KEY, JSON.stringify(s))
    } else {
      localStorage.removeItem(SESSION_KEY)
    }
  } catch {
    // storage blocked: the session just won't survive a reload
  }
}
