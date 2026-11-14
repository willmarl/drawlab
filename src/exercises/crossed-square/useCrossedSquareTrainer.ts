import { useCallback, useEffect, useMemo, useRef, useState } from "react"

import {
  matchStrokeToDiagonal,
  matchStrokeToEdge,
  scoreCrossedAttempt,
  scoreSegmentStroke,
  type CrossedScore,
  type EdgeAttempt,
} from "@/exercises/crossed-square/scoring"
import {
  clearTrainerProgress,
  loadTrainerState,
  saveTrainerState,
} from "@/exercises/crossed-square/storage"
import {
  quadDiagonals,
  quadEdges,
  spawnUnevenQuad,
  type Quad,
} from "@/exercises/uneven-square/geometry"
import {
  adaptElo,
  distancePixels,
  eloToSizeFraction,
  normalizeSettings,
  type DifficultyChange,
  type DifficultySettings,
} from "@/lib/difficulty"
import { distance, shortSide, type Point } from "@/lib/line-geometry"
import { isMeaningfulStroke } from "@/lib/stroke-validity"

export type CanvasSize = { width: number; height: number }

export type RoundAttempt = {
  edges: EdgeAttempt[]
  diagonals: EdgeAttempt[]
  score: CrossedScore
}

export type CrossedSquareTrainerApi = {
  settings: DifficultySettings
  elo: number
  distanceFraction: number
  lastEloDelta: number | null
  quad: Quad | null
  attemptIndex: number
  currentEdges: EdgeAttempt[]
  currentDiagonals: EdgeAttempt[]
  attempts: RoundAttempt[]
  bestScore: number | null
  lastChange: DifficultyChange | null
  isDrawing: boolean
  liveStroke: Point[]
  lastScore: CrossedScore | null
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

const SIDES_PER_ATTEMPT = 4
const DIAGONALS_PER_ATTEMPT = 2

export function useCrossedSquareTrainer(): CrossedSquareTrainerApi {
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
  const [quad, setQuad] = useState<Quad | null>(null)
  const [attemptIndex, setAttemptIndex] = useState(0)
  const [currentEdges, setCurrentEdges] = useState<EdgeAttempt[]>([])
  const [currentDiagonals, setCurrentDiagonals] = useState<EdgeAttempt[]>([])
  const [attempts, setAttempts] = useState<RoundAttempt[]>([])
  const [bestScore, setBestScore] = useState<number | null>(null)
  const [lastChange, setLastChange] = useState<DifficultyChange | null>(null)
  const [isDrawing, setIsDrawing] = useState(false)
  const [liveStroke, setLiveStroke] = useState<Point[]>([])
  const [lastScore, setLastScore] = useState<CrossedScore | null>(null)
  const [smudgeNotice, setSmudgeNotice] = useState(false)

  const settingsRef = useRef(settings)
  const eloRef = useRef(elo)
  const quadRef = useRef(quad)
  const attemptIndexRef = useRef(attemptIndex)
  const currentEdgesRef = useRef(currentEdges)
  const currentDiagonalsRef = useRef(currentDiagonals)
  const attemptsRef = useRef(attempts)
  const canvasSizeRef = useRef(canvasSize)
  const strokeRef = useRef<Point[]>([])
  const drawingActiveRef = useRef(false)
  const advancingRef = useRef(false)
  const smudgeTimerRef = useRef<number | null>(null)

  useEffect(() => {
    settingsRef.current = settings
    eloRef.current = elo
    quadRef.current = quad
    attemptIndexRef.current = attemptIndex
    currentEdgesRef.current = currentEdges
    currentDiagonalsRef.current = currentDiagonals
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
      setQuad(null)
      return
    }
    const side = shortSide(size.width, size.height)
    const fraction = eloToSizeFraction(nextElo, settingsRef.current)
    const px = distancePixels(fraction, side)
    const next = spawnUnevenQuad(size.width, size.height, px, {
      centered: settingsRef.current.centerDots,
    })
    setQuad(next)
    setAttemptIndex(0)
    setCurrentEdges([])
    setCurrentDiagonals([])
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
        spawnRound(eloRef.current, size)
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
    if (!quadRef.current) {
      return
    }
    if (attemptIndexRef.current >= settingsRef.current.attemptsPerRound) {
      return
    }
    if (advancingRef.current) {
      return
    }
    if (
      currentEdgesRef.current.length >= SIDES_PER_ATTEMPT &&
      currentDiagonalsRef.current.length >= DIAGONALS_PER_ATTEMPT
    ) {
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
    const inDiagonalPhase =
      currentEdgesRef.current.length >= SIDES_PER_ATTEMPT

    let idealLength = distancePixels(
      eloToSizeFraction(eloRef.current, settingsRef.current),
      side
    )
    if (inDiagonalPhase) {
      const diags = quadDiagonals(q)
      const used = new Set(currentDiagonalsRef.current.map((d) => d.edgeIndex))
      const remaining = diags.filter((_, i) => !used.has(i))
      if (remaining.length > 0) {
        idealLength =
          remaining.reduce((sum, seg) => sum + distance(seg.start, seg.end), 0) /
          remaining.length
      }
    }

    if (!isMeaningfulStroke(stroke, idealLength, side)) {
      strokeRef.current = []
      setLiveStroke([])
      flashSmudge()
      return
    }

    if (!inDiagonalPhase) {
      const used = new Set(currentEdgesRef.current.map((e) => e.edgeIndex))
      const edgeIndex = matchStrokeToEdge(stroke, q, used)
      if (edgeIndex < 0) {
        strokeRef.current = []
        setLiveStroke([])
        return
      }
      const edges = quadEdges(q)
      const score = scoreSegmentStroke(stroke, edges[edgeIndex]!, side)
      const edgeAttempt: EdgeAttempt = { edgeIndex, stroke, score }
      const nextEdges = [...currentEdgesRef.current, edgeAttempt]
      setCurrentEdges(nextEdges)
      currentEdgesRef.current = nextEdges
      strokeRef.current = []
      setLiveStroke([])
      return
    }

    const usedDiags = new Set(
      currentDiagonalsRef.current.map((d) => d.edgeIndex)
    )
    const diagIndex = matchStrokeToDiagonal(stroke, q, usedDiags)
    if (diagIndex < 0) {
      strokeRef.current = []
      setLiveStroke([])
      return
    }

    const diags = quadDiagonals(q)
    const score = scoreSegmentStroke(stroke, diags[diagIndex]!, side)
    const diagAttempt: EdgeAttempt = {
      edgeIndex: diagIndex,
      stroke,
      score,
    }
    const nextDiags = [...currentDiagonalsRef.current, diagAttempt]
    setCurrentDiagonals(nextDiags)
    currentDiagonalsRef.current = nextDiags
    strokeRef.current = []
    setLiveStroke([])

    if (nextDiags.length < DIAGONALS_PER_ATTEMPT) {
      return
    }

    const crossedScore = scoreCrossedAttempt(
      currentEdgesRef.current,
      nextDiags
    )
    const record: RoundAttempt = {
      edges: currentEdgesRef.current,
      diagonals: nextDiags,
      score: crossedScore,
    }
    const nextAttempts = [...attemptsRef.current, record]
    const nextIndex = attemptIndexRef.current + 1
    const roundBest = Math.max(...nextAttempts.map((a) => a.score.total))

    setAttempts(nextAttempts)
    attemptsRef.current = nextAttempts
    setAttemptIndex(nextIndex)
    attemptIndexRef.current = nextIndex
    setBestScore(roundBest)
    setLastScore(crossedScore)

    setCurrentEdges([])
    currentEdgesRef.current = []
    setCurrentDiagonals([])
    currentDiagonalsRef.current = []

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
    quad,
    attemptIndex,
    currentEdges,
    currentDiagonals,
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
