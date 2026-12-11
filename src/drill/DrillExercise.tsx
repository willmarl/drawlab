import { AppShell } from "@/app/AppShell"
import type { ExerciseId, ExerciseMeta } from "@/exercises/types"

import { DrillCanvas } from "./DrillCanvas"
import { DrillSidebarPanel } from "./DrillSidebarPanel"
import type { DrillDefinition, StrokeRecord } from "./types"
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
  const trainer = useDrillTrainer(def)
  const { elo, lastEloDelta, attemptIndex, settings } = trainer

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
      sidebarPanel={
        <DrillSidebarPanel
          id={meta.id}
          def={def}
          trainer={trainer}
          drawaboxUrl={meta.drawaboxUrl}
        />
      }
    >
      <DrillCanvas
        def={def}
        trainer={trainer}
        className="border-0 md:m-3 md:rounded-none md:border md:border-border"
      />
    </AppShell>
  )
}
