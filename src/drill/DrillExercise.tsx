import { useState } from "react"

import { AppShell } from "@/app/AppShell"
import type { ExerciseId, ExerciseMeta } from "@/exercises/types"
import { usePractice } from "@/practice/context"

import { DrillCanvas } from "./DrillCanvas"
import { DrillDemoDialog } from "./DrillDemoDialog"
import { DrillSidebarPanel } from "./DrillSidebarPanel"
import type { DrillDefinition, StrokeRecord } from "./types"
import { isDemoUnseen, markDemoSeen } from "./storage"
import { useDrillTrainer } from "./useDrillTrainer"

export type ExerciseProps = {
  activeId: ExerciseId
  onSelectExercise: (id: ExerciseId) => void
}

export function DrillExercise<T, R extends StrokeRecord>({
  meta,
  def,
  activeId,
  onSelectExercise,
}: ExerciseProps & {
  meta: ExerciseMeta
  def: DrillDefinition<T, R>
}) {
  const practice = usePractice()
  const trainer = useDrillTrainer(def, practice.trainerOptions(meta.id))
  const inPlacement =
    practice.session?.kind === "placement" &&
    !practice.session.done &&
    practice.onBlock
  const { elo, lastEloDelta, attemptIndex, settings } = trainer
  // First visit to an exercise opens its example; after that it's a button.
  const [demoOpen, setDemoOpen] = useState(() => isDemoUnseen(meta.id))
  const setDemo = (open: boolean) => {
    setDemoOpen(open)
    if (!open) {
      markDemoSeen(meta.id)
    }
  }
  const showExample = () => setDemo(true)

  const delta = lastEloDelta
    ? lastEloDelta > 0
      ? ` (+${lastEloDelta})`
      : ` (${lastEloDelta})`
    : ""
  const mobileStatus = `Elo ${elo}${delta} · attempt ${Math.min(
    attemptIndex + 1,
    settings.attemptsPerRound
  )}/${settings.attemptsPerRound}`

  return (
    <AppShell
      activeId={activeId}
      onSelectExercise={onSelectExercise}
      mobileStatus={mobileStatus}
      onNewPoints={trainer.newTarget}
      onShowExample={showExample}
      sidebarPanel={
        <DrillSidebarPanel
          id={meta.id}
          def={def}
          trainer={trainer}
          drawaboxUrl={meta.drawaboxUrl}
          onShowExample={showExample}
          inPlacement={inPlacement}
        />
      }
    >
      <DrillCanvas
        def={def}
        trainer={trainer}
        className="border-0 md:m-3 md:rounded-none md:border md:border-border"
      />
      <DrillDemoDialog
        open={demoOpen}
        onOpenChange={setDemo}
        meta={meta}
        def={def}
        elo={elo}
      />
    </AppShell>
  )
}
