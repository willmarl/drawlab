import { useCallback, useEffect, useMemo, useRef, useState } from "react"

import {
  spawnUnevenQuad,
  quadEdges,
  type Quad,
} from "@/exercises/uneven-square/geometry"
import {
  matchStrokeToEdge,
  scoreEdgeStroke,
  scoreQuadAttempt,
  type EdgeAttempt,
  type QuadScore,
} from "@/exercises/uneven-square/scoring"
import {
  clearTrainerProgress,
  loadTrainerState,
  saveTrainerState,
} from "@/exercises/uneven-square/storage"
import {
  adaptDistance,
  distancePixels,
  normalizeSettings,
  type DifficultyChange,
  type DifficultySettings,
} from "@/lib/difficulty"
import { shortSide, type Point } from "@/lib/line-geometry"
import { isMeaningfulStroke } from "@/lib/stroke-validity"

export type CanvasSize = { width: number; height: number }

export type RoundAttempt = {
  edges: EdgeAttempt[]
  score: QuadScore
}

export type UnevenSquareTrainerApi = {
  settings: DifficultySettings
  distanceFraction: number
  quad: Quad | null
  attemptIndex: number
  /** Completed sides in the current attempt */
  currentEdges: EdgeAttempt[]
  attempts: RoundAttempt[]
  bestScore: number | null
  lastChange: DifficultyChange | null
  isDrawing: boolean
  liveStroke: Point[]
  lastScore: QuadScore | null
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

export function useUnevenSquareTrainer(): UnevenSquareTrainerApi {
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
  const [quad, setQuad] = useState<Quad | null>(null)
  const [attemptIndex, setAttemptIndex] = useState(0)
  const [currentEdges, setCurrentEdges] = useState<EdgeAttempt[]>([])
  const [attempts, setAttempts] = useState<RoundAttempt[]>([])
  const [bestScore, setBestScore] = useState<number | null>(null)
  const [lastChange, setLastChange] = useState<DifficultyChange | null>(null)
  const [isDrawing, setIsDrawing] = useState(false)
  const [liveStroke, setLiveStroke] = useState<Point[]>([])
  const [lastScore, setLastScore] = useState<QuadScore | null>(null)
  const [smudgeNotice, setSmudgeNotice] = useState(false)

  const settingsRef = useRef(settings)
  const distanceRef = useRef(distanceFraction)
  const quadRef = useRef(quad)
  const attemptIndexRef = useRef(attemptIndex)
  const currentEdgesRef = useRef(currentEdges)
  const attemptsRef = useRef(attempts)
  const canvasSizeRef = useRef(canvasSize)
  const strokeRef = useRef<Point[]>([])
  const drawingActiveRef = useRef(false)
  const advancingRef = useRef(false)
  const smudgeTimerRef = useRef<number | null>(null)

  useEffect(() => {
    settingsRef.current = settings
    distanceRef.current = distanceFraction
    quadRef.current = quad
    attemptIndexRef.current = attemptIndex
    currentEdgesRef.current = currentEdges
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
    }, 900)
  }, [])

  const spawnRound = useCallback((fraction: number, size: CanvasSize) => {
    if (size.width < 40 || size.height < 40) {
      setQuad(null)
      return
    }
    const side = shortSide(size.width, size.height)
    const px = distancePixels(fraction, side)
    const next = spawnUnevenQuad(size.width, size.height, px, {
      centered: settingsRef.current.centerDots,
    })
    setQuad(next)
    setAttemptIndex(0)
    setCurrentEdges([])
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

      if (becameReady && !quadRef.current) {
        spawnRound(distanceRef.current, size)
        return
      }

      if (quadRef.current && size.width >= 40 && size.height >= 40) {
        const pad = 8
        const out = quadRef.current.corners.some(
          (p) =>
            p.x < pad ||
            p.y < pad ||
            p.x > size.width - pad ||
            p.y > size.height - pad
        )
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
    settingsRef.current = cleared.settings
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
    if (!quadRef.current) {
      return
    }
    if (attemptIndexRef.current >= settingsRef.current.attemptsPerRound) {
      return
    }
    if (advancingRef.current) {
      return
    }
    if (currentEdgesRef.current.length >= 4) {
      return
    }
    drawingActiveRef.current = true
    strokeRef.current = [point]
    setIsDrawing(true)
    setLiveStroke([point])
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

    const q = quadRef.current
    if (!q) {
      strokeRef.current = []
      setLiveStroke([])
      return
    }

    const stroke = strokeRef.current
    if (stroke.length < 2) {
      strokeRef.current = []
      setLiveStroke([])
      flashSmudge()
      return
    }

    const size = canvasSizeRef.current
    const side = shortSide(size.width, size.height)
    const idealLength = distancePixels(distanceRef.current, side)
    if (!isMeaningfulStroke(stroke, idealLength, side)) {
      strokeRef.current = []
      setLiveStroke([])
      flashSmudge()
      return
    }

    const used = new Set(currentEdgesRef.current.map((e) => e.edgeIndex))
    const edgeIndex = matchStrokeToEdge(stroke, q, used)
    if (edgeIndex < 0) {
      strokeRef.current = []
      setLiveStroke([])
      return
    }

    const edges = quadEdges(q)
    const score = scoreEdgeStroke(stroke, edges[edgeIndex]!, side)
    const edgeAttempt: EdgeAttempt = { edgeIndex, stroke, score }
    const nextEdges = [...currentEdgesRef.current, edgeAttempt]

    setCurrentEdges(nextEdges)
    currentEdgesRef.current = nextEdges
    strokeRef.current = []
    setLiveStroke([])

    if (nextEdges.length < 4) {
      return
    }

    // Attempt complete
    const quadScore = scoreQuadAttempt(nextEdges)
    const record: RoundAttempt = { edges: nextEdges, score: quadScore }
    const nextAttempts = [...attemptsRef.current, record]
    const nextIndex = attemptIndexRef.current + 1
    const roundBest = Math.max(...nextAttempts.map((a) => a.score.total))

    setAttempts(nextAttempts)
    attemptsRef.current = nextAttempts
    setAttemptIndex(nextIndex)
    attemptIndexRef.current = nextIndex
    setBestScore(roundBest)
    setLastScore(quadScore)

    // Prepare for next attempt on same dots (or advance difficulty)
    setCurrentEdges([])
    currentEdgesRef.current = []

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
    quad,
    attemptIndex,
    currentEdges,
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
