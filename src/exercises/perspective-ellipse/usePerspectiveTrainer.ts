import { useCallback, useEffect, useMemo, useRef, useState } from "react"

import {
  spawnPerspectiveEllipse,
  type PerspectiveEllipse,
} from "@/exercises/perspective-ellipse/geometry"
import {
  isMeaningfulLoop,
  scorePerspectiveStroke,
  type PerspectiveScore,
} from "@/exercises/perspective-ellipse/scoring"
import {
  clearTrainerProgress,
  loadTrainerState,
  saveTrainerState,
} from "@/exercises/perspective-ellipse/storage"
import {
  adaptElo,
  distancePixels,
  eloToSizeFraction,
  normalizeSettings,
  type DifficultyChange,
  type DifficultySettings,
} from "@/lib/difficulty"
import { shortSide, type Point } from "@/lib/line-geometry"
import { pathLength } from "@/lib/stroke-validity"

export type CanvasSize = { width: number; height: number }

export type AttemptRecord = {
  stroke: Point[]
  score: PerspectiveScore
}

export type PerspectiveTrainerApi = {
  settings: DifficultySettings
  elo: number
  distanceFraction: number
  lastEloDelta: number | null
  target: PerspectiveEllipse | null
  attemptIndex: number
  attempts: AttemptRecord[]
  bestScore: number | null
  lastChange: DifficultyChange | null
  isDrawing: boolean
  liveStroke: Point[]
  lastScore: PerspectiveScore | null
  smudgeNotice: boolean
  showGuide: boolean
  setSettings: (patch: Partial<DifficultySettings>) => void
  resetProgress: () => void
  newPoints: () => void
  setCanvasSize: (size: CanvasSize) => void
  beginStroke: (point: Point) => void
  extendStroke: (point: Point) => void
  endStroke: () => void
}

export function usePerspectiveTrainer(): PerspectiveTrainerApi {
  const initial = useMemo(() => loadTrainerState(), [])
  const [settings, setSettingsState] = useState<DifficultySettings>(
    initial.settings
  )
  const [elo, setElo] = useState(initial.elo)
  const [lastEloDelta, setLastEloDelta] = useState<number | null>(null)
  const [canvasSize, setCanvasSizeState] = useState<CanvasSize>({
    width: 0,
    height: 0,
  })
  const [target, setTarget] = useState<PerspectiveEllipse | null>(null)
  const [attemptIndex, setAttemptIndex] = useState(0)
  const [attempts, setAttempts] = useState<AttemptRecord[]>([])
  const [bestScore, setBestScore] = useState<number | null>(null)
  const [lastChange, setLastChange] = useState<DifficultyChange | null>(null)
  const [isDrawing, setIsDrawing] = useState(false)
  const [liveStroke, setLiveStroke] = useState<Point[]>([])
  const [lastScore, setLastScore] = useState<PerspectiveScore | null>(null)
  const [smudgeNotice, setSmudgeNotice] = useState(false)

  const settingsRef = useRef(settings)
  const eloRef = useRef(elo)
  const targetRef = useRef(target)
  const attemptIndexRef = useRef(attemptIndex)
  const attemptsRef = useRef(attempts)
  const canvasSizeRef = useRef(canvasSize)
  const strokeRef = useRef<Point[]>([])
  const drawingActiveRef = useRef(false)
  const advancingRef = useRef(false)
  const smudgeTimerRef = useRef<number | null>(null)

  useEffect(() => {
    settingsRef.current = settings
    eloRef.current = elo
    targetRef.current = target
    attemptIndexRef.current = attemptIndex
    attemptsRef.current = attempts
    canvasSizeRef.current = canvasSize
  })

  const persist = useCallback(
    (nextSettings: DifficultySettings, nextElo: number) => {
      saveTrainerState({
        settings: nextSettings,
        elo: nextElo,
      })
    },
    []
  )

  const flashSmudge = useCallback(() => {
    setSmudgeNotice(true)
    if (smudgeTimerRef.current !== null) {
      window.clearTimeout(smudgeTimerRef.current)
    }
    smudgeTimerRef.current = window.setTimeout(() => {
      setSmudgeNotice(false)
      smudgeTimerRef.current = null
    }, 900)
  }, [])

  const spawnRound = useCallback((nextElo: number, size: CanvasSize) => {
    if (size.width < 40 || size.height < 40) {
      setTarget(null)
      return
    }
    const side = shortSide(size.width, size.height)
    const fraction = eloToSizeFraction(nextElo, settingsRef.current)
    const px = distancePixels(fraction, side)
    const next = spawnPerspectiveEllipse(size.width, size.height, px, {
      centered: settingsRef.current.centerDots,
    })
    setTarget(next)
    setAttemptIndex(0)
    setAttempts([])
    setBestScore(null)
    setLastScore(null)
    strokeRef.current = []
    setLiveStroke([])
    setIsDrawing(false)
    drawingActiveRef.current = false
  }, [])

  const setCanvasSize = useCallback(
    (size: CanvasSize) => {
      const prev = canvasSizeRef.current
      if (prev.width === size.width && prev.height === size.height) {
        return
      }
      canvasSizeRef.current = size
      setCanvasSizeState(size)

      const becameReady =
        (prev.width < 40 || prev.height < 40) &&
        size.width >= 40 &&
        size.height >= 40

      if (becameReady && !targetRef.current) {
        spawnRound(eloRef.current, size)
        return
      }

      if (targetRef.current && size.width >= 40 && size.height >= 40) {
        const pad = 8
        const out = targetRef.current.corners.some(
          (p) =>
            p.x < pad ||
            p.y < pad ||
            p.x > size.width - pad ||
            p.y > size.height - pad
        )
        if (out) {
          spawnRound(eloRef.current, size)
        }
      }
    },
    [spawnRound]
  )

  const setSettings = useCallback(
    (patch: Partial<DifficultySettings>) => {
      const prev = settingsRef.current
      const next = normalizeSettings({ ...prev, ...patch })
      settingsRef.current = next
      setSettingsState(next)
      persist(next, eloRef.current)

      if (prev.centerDots !== next.centerDots) {
        setLastChange(null)
        setLastEloDelta(null)
        spawnRound(eloRef.current, canvasSizeRef.current)
      }
    },
    [persist, spawnRound]
  )

  const resetProgress = useCallback(() => {
    const cleared = clearTrainerProgress(settingsRef.current)
    settingsRef.current = cleared.settings
    setSettingsState(cleared.settings)
    setElo(cleared.elo)
    eloRef.current = cleared.elo
    setLastChange(null)
    setLastEloDelta(null)
    spawnRound(cleared.elo, canvasSizeRef.current)
  }, [spawnRound])

  const newPoints = useCallback(() => {
    setLastChange(null)
    setLastEloDelta(null)
    spawnRound(eloRef.current, canvasSizeRef.current)
  }, [spawnRound])

  const beginStroke = useCallback((point: Point) => {
    if (!targetRef.current) {
      return
    }
    if (attemptIndexRef.current >= settingsRef.current.attemptsPerRound) {
      return
    }
    if (advancingRef.current) {
      return
    }
    drawingActiveRef.current = true
    strokeRef.current = [point]
    setIsDrawing(true)
    setLiveStroke([point])
    setLastScore(null)
  }, [])

  const extendStroke = useCallback((point: Point) => {
    if (!drawingActiveRef.current) {
      return
    }
    const prev = strokeRef.current
    const last = prev[prev.length - 1]
    if (!last) {
      strokeRef.current = [point]
      setLiveStroke([point])
      return
    }
    if (Math.hypot(point.x - last.x, point.y - last.y) < 0.75) {
      return
    }
    const next = [...prev, point]
    strokeRef.current = next
    setLiveStroke(next)
  }, [])

  const endStroke = useCallback(() => {
    if (!drawingActiveRef.current) {
      return
    }
    drawingActiveRef.current = false
    setIsDrawing(false)

    const current = targetRef.current
    if (!current) {
      strokeRef.current = []
      setLiveStroke([])
      return
    }

    const stroke = strokeRef.current
    if (!isMeaningfulLoop(stroke, current, pathLength(stroke))) {
      strokeRef.current = []
      setLiveStroke([])
      flashSmudge()
      return
    }

    const size = canvasSizeRef.current
    const side = shortSide(size.width, size.height)
    const score = scorePerspectiveStroke(stroke, current, side)
    const record: AttemptRecord = { stroke, score }
    const nextAttempts = [...attemptsRef.current, record]
    const nextIndex = attemptIndexRef.current + 1
    const roundBest = Math.max(...nextAttempts.map((a) => a.score.total))

    setAttempts(nextAttempts)
    setAttemptIndex(nextIndex)
    setBestScore(roundBest)
    setLastScore(score)
    setLiveStroke(stroke)

    if (nextIndex >= settingsRef.current.attemptsPerRound) {
      advancingRef.current = true
      const { nextElo, change, delta } = adaptElo(
        eloRef.current,
        roundBest,
        settingsRef.current
      )
      setLastChange(change)
      setLastEloDelta(delta)
      setElo(nextElo)
      eloRef.current = nextElo
      persist(settingsRef.current, nextElo)

      window.setTimeout(() => {
        spawnRound(nextElo, canvasSizeRef.current)
        advancingRef.current = false
      }, 900)
    }
  }, [flashSmudge, persist, spawnRound])

  useEffect(() => {
    return () => {
      if (smudgeTimerRef.current !== null) {
        window.clearTimeout(smudgeTimerRef.current)
      }
    }
  }, [])

  useEffect(() => {
    persist(settings, elo)
  }, [settings, elo, persist])

  return {
    settings,
    elo,
    distanceFraction: eloToSizeFraction(elo, settings),
    lastEloDelta,
    target,
    attemptIndex,
    attempts,
    bestScore,
    lastChange,
    isDrawing,
    liveStroke,
    lastScore,
    smudgeNotice,
    showGuide: settings.showGuide,
    setSettings,
    resetProgress,
    newPoints,
    setCanvasSize,
    beginStroke,
    extendStroke,
    endStroke,
  }
}
