import { useCallback, useEffect, useMemo, useRef, useState } from "react"

import {
  adaptDistance,
  distancePixels,
  normalizeSettings,
  type DifficultyChange,
  type DifficultySettings,
} from "@/lib/difficulty"
import {
  distance,
  shortSide,
  spawnPoints,
  type LineSegment,
  type Point,
} from "@/lib/line-geometry"
import { scoreStroke, type ScoreBreakdown } from "@/lib/scoring"
import { isMeaningfulStroke } from "@/lib/stroke-validity"
import {
  clearTrainerProgress,
  loadTrainerState,
  saveTrainerState,
} from "./storage"

export type AttemptRecord = {
  stroke: Point[]
  score: ScoreBreakdown
}

export type CanvasSize = { width: number; height: number }

export type LineTrainerApi = {
  settings: DifficultySettings
  distanceFraction: number
  points: LineSegment | null
  attemptIndex: number
  attempts: AttemptRecord[]
  bestScore: number | null
  lastChange: DifficultyChange | null
  isDrawing: boolean
  liveStroke: Point[]
  lastScore: ScoreBreakdown | null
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

export function useLineTrainer(): LineTrainerApi {
  const initial = useMemo(() => loadTrainerState(), [])
  const [settings, setSettingsState] = useState<DifficultySettings>(
    initial.settings
  )
  const [distanceFraction, setDistanceFraction] = useState(
    initial.distanceFraction
  )
  const [canvasSize, setCanvasSizeState] = useState<CanvasSize>({
    width: 0,
    height: 0,
  })
  const [points, setPoints] = useState<LineSegment | null>(null)
  const [attemptIndex, setAttemptIndex] = useState(0)
  const [attempts, setAttempts] = useState<AttemptRecord[]>([])
  const [bestScore, setBestScore] = useState<number | null>(null)
  const [lastChange, setLastChange] = useState<DifficultyChange | null>(null)
  const [isDrawing, setIsDrawing] = useState(false)
  const [liveStroke, setLiveStroke] = useState<Point[]>([])
  const [lastScore, setLastScore] = useState<ScoreBreakdown | null>(null)
  const [smudgeNotice, setSmudgeNotice] = useState(false)

  const settingsRef = useRef(settings)
  const distanceRef = useRef(distanceFraction)
  const pointsRef = useRef(points)
  const attemptIndexRef = useRef(attemptIndex)
  const attemptsRef = useRef(attempts)
  const canvasSizeRef = useRef(canvasSize)
  const strokeRef = useRef<Point[]>([])
  const drawingActiveRef = useRef(false)
  const advancingRef = useRef(false)
  const smudgeTimerRef = useRef<number | null>(null)

  useEffect(() => {
    settingsRef.current = settings
    distanceRef.current = distanceFraction
    pointsRef.current = points
    attemptIndexRef.current = attemptIndex
    attemptsRef.current = attempts
    canvasSizeRef.current = canvasSize
  })

  const persist = useCallback(
    (nextSettings: DifficultySettings, nextDistance: number) => {
      saveTrainerState({
        settings: nextSettings,
        distanceFraction: nextDistance,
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
    }, 300)
  }, [])

  const spawnRound = useCallback((fraction: number, size: CanvasSize) => {
    if (size.width < 40 || size.height < 40) {
      setPoints(null)
      return
    }
    const side = shortSide(size.width, size.height)
    const px = distancePixels(fraction, side)
    const next = spawnPoints(size.width, size.height, px, {
      centered: settingsRef.current.centerDots,
    })
    setPoints(next)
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

      if (becameReady && !pointsRef.current) {
        spawnRound(distanceRef.current, size)
        return
      }

      if (pointsRef.current && size.width >= 40 && size.height >= 40) {
        const pad = 8
        const { start, end } = pointsRef.current
        const out =
          start.x < pad ||
          start.y < pad ||
          end.x < pad ||
          end.y < pad ||
          start.x > size.width - pad ||
          start.y > size.height - pad ||
          end.x > size.width - pad ||
          end.y > size.height - pad
        if (out) {
          spawnRound(distanceRef.current, size)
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
      let nextDistance = distanceRef.current
      nextDistance = Math.min(
        next.maxDistance,
        Math.max(next.minDistance, nextDistance)
      )
      setDistanceFraction(nextDistance)
      distanceRef.current = nextDistance
      persist(next, nextDistance)

      if (prev.centerDots !== next.centerDots) {
        setLastChange(null)
        spawnRound(nextDistance, canvasSizeRef.current)
      }
    },
    [persist, spawnRound]
  )

  const resetProgress = useCallback(() => {
    const cleared = clearTrainerProgress(settingsRef.current)
    setSettingsState(cleared.settings)
    setDistanceFraction(cleared.distanceFraction)
    distanceRef.current = cleared.distanceFraction
    setLastChange(null)
    spawnRound(cleared.distanceFraction, canvasSizeRef.current)
  }, [spawnRound])

  const newPoints = useCallback(() => {
    setLastChange(null)
    spawnRound(distanceRef.current, canvasSizeRef.current)
  }, [spawnRound])

  const beginStroke = useCallback((point: Point) => {
    if (!pointsRef.current) {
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

    if (!pointsRef.current) {
      setIsDrawing(false)
      strokeRef.current = []
      setLiveStroke([])
      return
    }

    const stroke = strokeRef.current
    setIsDrawing(false)

    if (stroke.length < 2) {
      strokeRef.current = []
      setLiveStroke([])
      flashSmudge()
      return
    }

    const size = canvasSizeRef.current
    const side = shortSide(size.width, size.height)
    const idealLength = distance(pointsRef.current.start, pointsRef.current.end)
    if (!isMeaningfulStroke(stroke, idealLength, side)) {
      strokeRef.current = []
      setLiveStroke([])
      flashSmudge()
      return
    }

    const score = scoreStroke(stroke, pointsRef.current, side)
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
      const { next, change } = adaptDistance(
        distanceRef.current,
        roundBest,
        settingsRef.current
      )
      setLastChange(change)
      setDistanceFraction(next)
      distanceRef.current = next
      persist(settingsRef.current, next)

      window.setTimeout(() => {
        spawnRound(next, canvasSizeRef.current)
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
    persist(settings, distanceFraction)
  }, [settings, distanceFraction, persist])

  return {
    settings,
    distanceFraction,
    points,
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
