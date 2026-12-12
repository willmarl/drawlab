import { createContext, useContext } from "react"

import type { TrainerOptions } from "@/drill/useDrillTrainer"
import type { ExerciseId } from "@/exercises/types"

import type { PracticeLog } from "./log"
import type { Block, Session } from "./plan"

export type PracticeApi = {
  session: Session | null
  block: Block | null
  /** True when the drill on screen is the one the session wants. */
  onBlock: boolean
  log: PracticeLog
  minutes: number
  setMinutes: (minutes: number) => void
  startPlacement: () => void
  startDaily: () => void
  skip: () => void
  end: () => void
  goToBlock: () => void
  /** Trainer options for a drill: placement overrides and round logging. */
  trainerOptions: (id: ExerciseId) => TrainerOptions
}

export const PracticeContext = createContext<PracticeApi | null>(null)

export function usePractice(): PracticeApi {
  const api = useContext(PracticeContext)
  if (!api) {
    throw new Error("usePractice needs a PracticeProvider")
  }
  return api
}
