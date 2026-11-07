import { useCallback, useEffect, useState } from "react"

import type { ExerciseId } from "@/exercises/types"
import { DEFAULT_EXERCISE_ID, isExerciseId } from "@/exercises/registry"

function readHash(): ExerciseId {
  const raw = window.location.hash.replace(/^#/, "")
  if (isExerciseId(raw)) {
    return raw
  }
  return DEFAULT_EXERCISE_ID
}

export function useHashExercise() {
  const [exerciseId, setExerciseIdState] = useState<ExerciseId>(() =>
    typeof window === "undefined" ? DEFAULT_EXERCISE_ID : readHash()
  )

  useEffect(() => {
    const onHash = () => {
      setExerciseIdState(readHash())
    }
    window.addEventListener("hashchange", onHash)
    // Normalize empty/invalid hash
    if (!isExerciseId(window.location.hash.replace(/^#/, ""))) {
      const url = new URL(window.location.href)
      url.hash = DEFAULT_EXERCISE_ID
      window.history.replaceState(null, "", url)
    }
    return () => window.removeEventListener("hashchange", onHash)
  }, [])

  const setExerciseId = useCallback((id: ExerciseId) => {
    const url = new URL(window.location.href)
    url.hash = id
    window.history.pushState(null, "", url)
    setExerciseIdState(id)
  }, [])

  return { exerciseId, setExerciseId }
}
