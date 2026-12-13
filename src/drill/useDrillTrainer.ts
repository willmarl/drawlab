import { useCallback, useEffect, useRef, useState } from "react"

import {
  ELO_DEFAULT,
  adaptElo,
  distancePixels,
  eloToSizeFraction,
  normalizeSettings,
  type DifficultyChange,
  type DifficultySettings,
} from "@/lib/difficulty"
import { shortSide, type Point } from "@/lib/line-geometry"

import { loadDrillState, saveDrillState } from "./storage"
import type {
  AttemptRecord,
  DrillDefinition,
  Score,
  StrokeRecord,
} from "./types"

export type CanvasSize = { width: number; height: number }

export type RoundResult = {
  best: number
  passed: boolean
  eloBefore: number
  eloAfter: number
  /** The round's best attempt, for the collage and replays. */
  attempt: {
    target: unknown
    strokes: Point[][]
    width: number
    height: number
  }
}

export type TrainerOptions = {
  /** Temporary settings (the placement test); never saved. */
  overrides?: Partial<Pick<DifficultySettings, "attemptsPerRound" | "eloStep">>
  onRoundEnd?: (round: RoundResult) => void
}

type TrainerState<T, R extends StrokeRecord> = {
  settings: DifficultySettings
  elo: number
  lastEloDelta: number | null
  lastChange: DifficultyChange | null
  target: T | null
  /** Finished attempts this round. */
  attempts: AttemptRecord<R>[]
  /** Strokes of the attempt in progress. */
  current: R[]
  liveStroke: Point[]
  isDrawing: boolean
  /** Round finished; waiting to spawn the next target. */
  advancing: boolean
  smudgeNotice: boolean
}

export type DrillTrainer<T, R extends StrokeRecord> = TrainerState<T, R> & {
  attemptIndex: number
  bestScore: number | null
  lastScore: Score | null
  distanceFraction: number
  setSettings: (patch: Partial<DifficultySettings>) => void
  resetProgress: () => void
  newTarget: () => void
  setCanvasSize: (size: CanvasSize) => void
  beginStroke: (point: Point) => void
  extendStroke: (point: Point) => void
  endStroke: () => void
}

/** Saved settings with any temporary overrides on top. */
function withOverrides(
  settings: DifficultySettings,
  overrides: TrainerOptions["overrides"]
): DifficultySettings {
  return { ...settings, ...overrides }
}

const MIN_CANVAS = 40
const ROUND_PAUSE_MS = 900
/** Ignore pointer jitter below this distance, px. */
const MIN_STEP = 0.75

export function useDrillTrainer<T, R extends StrokeRecord>(
  def: DrillDefinition<T, R>,
  options: TrainerOptions = {}
): DrillTrainer<T, R> {
  const [state, setState] = useState<TrainerState<T, R>>(() => {
    const saved = loadDrillState(def.storageKey, def.defaults)
    return {
      settings: saved.settings,
      elo: saved.elo,
      lastEloDelta: null,
      lastChange: null,
      target: null,
      attempts: [],
      current: [],
      liveStroke: [],
      isDrawing: false,
      advancing: false,
      smudgeNotice: false,
    }
  })

  // Pointer handlers fire faster than React re-renders, so they read and write
  // through this ref; `update` keeps it and React state in step.
  const stateRef = useRef(state)
  const sizeRef = useRef<CanvasSize>({ width: 0, height: 0 })
  const smudgeTimer = useRef<number | null>(null)
  const advanceTimer = useRef<number | null>(null)
  const optionsRef = useRef(options)
  useEffect(() => {
    optionsRef.current = options
  })

  const update = useCallback(
    (fn: (s: TrainerState<T, R>) => TrainerState<T, R>) => {
      const next = fn(stateRef.current)
      stateRef.current = next
      setState(next)
    },
    []
  )

  const clearTimer = (ref: { current: number | null }) => {
    if (ref.current !== null) {
      window.clearTimeout(ref.current)
      ref.current = null
    }
  }

  const spawn = useCallback(
    (s: TrainerState<T, R>): TrainerState<T, R> => {
      clearTimer(advanceTimer)
      const { width, height } = sizeRef.current
      const fresh = {
        attempts: [],
        current: [],
        liveStroke: [],
        isDrawing: false,
        advancing: false,
      }
      if (width < MIN_CANVAS || height < MIN_CANVAS) {
        return { ...s, ...fresh, target: null }
      }
      const fraction = eloToSizeFraction(s.elo, s.settings)
      const target = def.spawn({
        width,
        height,
        sizePx: distancePixels(fraction, shortSide(width, height)),
        elo: s.elo,
        centered: s.settings.centerDots,
      })
      return { ...s, ...fresh, target }
    },
    [def]
  )

  useEffect(() => {
    saveDrillState(def.storageKey, {
      settings: state.settings,
      elo: state.elo,
    })
  }, [def.storageKey, state.settings, state.elo])

  useEffect(
    () => () => {
      clearTimer(smudgeTimer)
      clearTimer(advanceTimer)
    },
    []
  )

  const flashSmudge = useCallback(() => {
    clearTimer(smudgeTimer)
    update((s) => ({ ...s, smudgeNotice: true }))
    smudgeTimer.current = window.setTimeout(() => {
      smudgeTimer.current = null
      update((s) => ({ ...s, smudgeNotice: false }))
    }, def.smudgeMs ?? 900)
  }, [def.smudgeMs, update])

  const setCanvasSize = useCallback(
    (size: CanvasSize) => {
      const prev = sizeRef.current
      if (prev.width === size.width && prev.height === size.height) {
        return
      }
      sizeRef.current = size
      if (size.width < MIN_CANVAS || size.height < MIN_CANVAS) {
        return
      }
      const target = stateRef.current.target
      const pad = 8
      const offCanvas =
        target !== null &&
        def
          .anchors(target)
          .some(
            (p) =>
              p.x < pad ||
              p.y < pad ||
              p.x > size.width - pad ||
              p.y > size.height - pad
          )
      if (target === null || offCanvas) {
        update(spawn)
      }
    },
    [def, spawn, update]
  )

  const setSettings = useCallback(
    (patch: Partial<DifficultySettings>) => {
      update((s) => {
        const settings = normalizeSettings({ ...s.settings, ...patch })
        const next = { ...s, settings }
        const placementChanged = settings.centerDots !== s.settings.centerDots
        // Lowering attempts below what this round already used would lock input.
        const roundOverflow =
          !s.advancing &&
          s.attempts.length >=
            withOverrides(settings, optionsRef.current.overrides)
              .attemptsPerRound
        if (!placementChanged && !roundOverflow) {
          return next
        }
        return spawn({ ...next, lastChange: null, lastEloDelta: null })
      })
    },
    [spawn, update]
  )

  const resetProgress = useCallback(() => {
    update((s) =>
      spawn({ ...s, elo: ELO_DEFAULT, lastChange: null, lastEloDelta: null })
    )
  }, [spawn, update])

  const newTarget = useCallback(() => {
    update((s) => spawn({ ...s, lastChange: null, lastEloDelta: null }))
  }, [spawn, update])

  const beginStroke = useCallback(
    (point: Point) => {
      const s = stateRef.current
      if (
        !s.target ||
        s.advancing ||
        s.attempts.length >=
          withOverrides(s.settings, optionsRef.current.overrides)
            .attemptsPerRound
      ) {
        return
      }
      update((prev) => ({ ...prev, isDrawing: true, liveStroke: [point] }))
    },
    [update]
  )

  const extendStroke = useCallback(
    (point: Point) => {
      const s = stateRef.current
      if (!s.isDrawing) {
        return
      }
      const last = s.liveStroke[s.liveStroke.length - 1]
      if (last && Math.hypot(point.x - last.x, point.y - last.y) < MIN_STEP) {
        return
      }
      update((prev) => ({ ...prev, liveStroke: [...prev.liveStroke, point] }))
    },
    [update]
  )

  const endStroke = useCallback(() => {
    const s = stateRef.current
    if (!s.isDrawing) {
      return
    }
    const stroke = s.liveStroke
    const idle = { ...s, isDrawing: false, liveStroke: [] }
    if (!s.target) {
      update(() => idle)
      return
    }

    const ctx = {
      target: s.target,
      shortSide: shortSide(sizeRef.current.width, sizeRef.current.height),
    }
    const outcome =
      stroke.length < 2
        ? ({ kind: "smudge" } as const)
        : def.acceptStroke(stroke, s.current, ctx)

    if (outcome.kind !== "accept") {
      update(() => idle)
      if (outcome.kind === "smudge") {
        flashSmudge()
      }
      return
    }

    const current = [...s.current, outcome.record]
    if (!def.isAttemptComplete(current, s.target)) {
      update(() => ({ ...idle, current }))
      return
    }

    const attempts = [
      ...s.attempts,
      { strokes: current, score: def.scoreAttempt(current, ctx) },
    ]
    const settings = withOverrides(s.settings, optionsRef.current.overrides)
    const roundDone = attempts.length >= settings.attemptsPerRound
    if (!roundDone) {
      update(() => ({ ...idle, current: [], attempts }))
      return
    }

    const bestAttempt = attempts.reduce((a, b) =>
      b.score.total > a.score.total ? b : a
    )
    const best = bestAttempt.score.total
    const { nextElo, change, delta } = adaptElo(s.elo, best, settings)
    update(() => ({
      ...idle,
      current: [],
      attempts,
      advancing: true,
      elo: nextElo,
      lastChange: change,
      lastEloDelta: delta,
    }))
    advanceTimer.current = window.setTimeout(() => {
      advanceTimer.current = null
      update(spawn)
    }, ROUND_PAUSE_MS)
    optionsRef.current.onRoundEnd?.({
      best,
      passed: best >= settings.passThreshold,
      eloBefore: s.elo,
      eloAfter: nextElo,
      attempt: {
        target: s.target,
        strokes: bestAttempt.strokes.map((r) => r.stroke),
        width: sizeRef.current.width,
        height: sizeRef.current.height,
      },
    })
  }, [def, flashSmudge, spawn, update])

  // Overrides switching on or off mid-round would break the round's count.
  const overridesKey = JSON.stringify(options.overrides ?? null)
  const lastOverrides = useRef(overridesKey)
  useEffect(() => {
    if (lastOverrides.current === overridesKey) {
      return
    }
    lastOverrides.current = overridesKey
    update((s) => spawn({ ...s, lastChange: null, lastEloDelta: null }))
  }, [overridesKey, spawn, update])

  const lastAttempt = state.attempts[state.attempts.length - 1] ?? null

  return {
    ...state,
    settings: withOverrides(state.settings, options.overrides),
    attemptIndex: state.attempts.length,
    bestScore: state.attempts.length
      ? Math.max(...state.attempts.map((a) => a.score.total))
      : null,
    lastScore: lastAttempt?.score ?? null,
    distanceFraction: eloToSizeFraction(state.elo, state.settings),
    setSettings,
    resetProgress,
    newTarget,
    setCanvasSize,
    beginStroke,
    extendStroke,
    endStroke,
  }
}
