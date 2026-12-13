import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"

import type { RoundResult } from "@/drill/useDrillTrainer"
import { EXERCISES } from "@/exercises/registry"
import type { ExerciseId } from "@/exercises/types"

import { addAttempt, encodeStrokes } from "./archive"
import { PracticeContext, type PracticeApi } from "./context"
import {
  addPracticeSeconds,
  dayKey,
  loadLog,
  recordRound,
  updateLog,
  type PracticeLog,
} from "./log"
import {
  PLACEMENT_ELO_STEP,
  advance,
  dailySession,
  loadSession,
  onRoundEnd,
  placementSession,
  planDaily,
  saveSession,
  type Session,
} from "./plan"

const PREFS_KEY = "drawlab.practice-prefs.v1"
/** No pointer or key input for this long pauses the clock, ms. */
const IDLE_MS = 60_000
/** Let the round-end banner show before switching drills, ms. */
const SWITCH_DELAY_MS = 1100

function loadMinutes(): number {
  try {
    const raw = JSON.parse(localStorage.getItem(PREFS_KEY) ?? "{}") as {
      minutes?: number
    }
    return typeof raw.minutes === "number" ? raw.minutes : 10
  } catch {
    return 10
  }
}

/** Lesson order; read lazily so the registry can import drills first. */
const ids = () => EXERCISES.map((e) => e.id)

export function PracticeProvider({
  exerciseId,
  onNavigate,
  children,
}: {
  exerciseId: ExerciseId
  onNavigate: (id: ExerciseId) => void
  children: ReactNode
}) {
  const [session, setSessionState] = useState<Session | null>(loadSession)
  const [log, setLog] = useState<PracticeLog>(loadLog)
  const [minutes, setMinutesState] = useState(loadMinutes)

  const sessionRef = useRef(session)
  const exerciseRef = useRef(exerciseId)
  const navigateRef = useRef(onNavigate)
  useEffect(() => {
    exerciseRef.current = exerciseId
    navigateRef.current = onNavigate
  })

  const switchTimer = useRef<number | null>(null)
  const goTo = useCallback((id: ExerciseId, delay = 0) => {
    if (switchTimer.current !== null) {
      window.clearTimeout(switchTimer.current)
    }
    switchTimer.current = window.setTimeout(() => {
      switchTimer.current = null
      if (exerciseRef.current !== id) {
        navigateRef.current(id)
      }
    }, delay)
  }, [])

  /** Change the session; follow it to its next drill when the block moves. */
  const update = useCallback(
    (fn: (s: Session | null) => Session | null, delay = 0) => {
      const prev = sessionRef.current
      const next = fn(prev)
      if (next === prev) {
        return
      }
      sessionRef.current = next
      setSessionState(next)
      saveSession(next)
      if (next && !next.done && (!prev || next.index !== prev.index)) {
        goTo(next.blocks[next.index]!.id, delay)
      }
      if (next?.done && !prev?.done && next.kind === "placement") {
        setLog(updateLog((l) => ({ ...l, placedAt: Date.now() })))
      }
    },
    [goTo]
  )

  // Practice clock: counts while this tab is visible, you're on the planned
  // drill, and you've touched the page in the last minute.
  const lastActivity = useRef(0)
  const pendingSeconds = useRef(0)
  const running = Boolean(session && !session.done)
  useEffect(() => {
    if (!running) {
      return
    }
    lastActivity.current = Date.now()
    const touch = () => {
      lastActivity.current = Date.now()
    }
    const flush = () => {
      if (pendingSeconds.current > 0) {
        addPracticeSeconds(dayKey(), pendingSeconds.current)
        pendingSeconds.current = 0
        setLog(loadLog())
      }
    }
    const tick = window.setInterval(() => {
      const s = sessionRef.current
      if (
        !s ||
        s.done ||
        document.visibilityState !== "visible" ||
        Date.now() - lastActivity.current > IDLE_MS ||
        s.blocks[s.index]?.id !== exerciseRef.current
      ) {
        return
      }
      pendingSeconds.current++
      if (pendingSeconds.current >= 15) {
        flush()
      }
      update((cur) => (cur ? { ...cur, spent: cur.spent + 1 } : cur))
    }, 1000)
    window.addEventListener("pointerdown", touch)
    window.addEventListener("keydown", touch)
    document.addEventListener("visibilitychange", flush)
    return () => {
      window.clearInterval(tick)
      window.removeEventListener("pointerdown", touch)
      window.removeEventListener("keydown", touch)
      document.removeEventListener("visibilitychange", flush)
      flush()
    }
  }, [running, update])

  useEffect(
    () => () => {
      if (switchTimer.current !== null) {
        window.clearTimeout(switchTimer.current)
      }
    },
    []
  )

  const reportRound = useCallback(
    (id: ExerciseId, round: RoundResult) => {
      const s = sessionRef.current
      const placement =
        s?.kind === "placement" && !s.done && s.blocks[s.index]?.id === id
      const { attempt, ...result } = round
      const t = Date.now()
      recordRound(id, {
        t,
        ...result,
        ...(placement ? { placement: true } : {}),
      })
      setLog(loadLog())
      void addAttempt({
        drill: id,
        t,
        score: result.best,
        passed: result.passed,
        elo: result.eloBefore,
        width: attempt.width,
        height: attempt.height,
        target: attempt.target,
        strokes: encodeStrokes(attempt.strokes),
      }).catch(() => {
        // no IndexedDB (private mode etc.): charts still work, replays don't
      })
      update((cur) => (cur ? onRoundEnd(cur, id) : cur), SWITCH_DELAY_MS)
    },
    [update]
  )

  const api = useMemo((): PracticeApi => {
    const block =
      session && !session.done ? session.blocks[session.index]! : null
    return {
      session,
      block,
      onBlock: block?.id === exerciseId,
      log,
      minutes,
      setMinutes: (m) => {
        setMinutesState(m)
        try {
          localStorage.setItem(PREFS_KEY, JSON.stringify({ minutes: m }))
        } catch {
          // preference just won't stick
        }
      },
      startPlacement: () => update(() => placementSession(ids())),
      startDaily: () =>
        update(() =>
          dailySession(planDaily(loadLog(), ids(), dayKey(), minutes), minutes)
        ),
      skip: () => update((cur) => (cur ? advance(cur) : cur)),
      end: () => update(() => null),
      goToBlock: () => {
        if (block) {
          goTo(block.id)
        }
      },
      trainerOptions: (id) => ({
        overrides:
          session?.kind === "placement" && block?.id === id
            ? { attemptsPerRound: 1, eloStep: PLACEMENT_ELO_STEP }
            : undefined,
        onRoundEnd: (round) => reportRound(id, round),
      }),
    }
  }, [session, exerciseId, log, minutes, update, goTo, reportRound])

  return (
    <PracticeContext.Provider value={api}>{children}</PracticeContext.Provider>
  )
}
