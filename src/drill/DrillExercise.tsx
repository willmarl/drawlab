import { useEffect, useState } from "react"

import { AppShell } from "@/app/AppShell"
import type { ExerciseId, ExerciseMeta } from "@/exercises/types"
import { usePractice } from "@/practice/context"

import { DrillCanvas } from "./DrillCanvas"
import { DrillDemoDialog } from "./DrillDemoDialog"
import { DrillSidebarPanel } from "./DrillSidebarPanel"
import type { DrillDefinition, StrokeRecord } from "./types"
import { isDemoUnseen, markDemoSeen } from "./storage"
import { useDrillTrainer } from "./useDrillTrainer"
import { ROTATE_STEP, useTabletSettings } from "./view"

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

  // Krita-style keys, so tablet pad buttons can be mapped to them.
  const tablet = useTabletSettings()
  const { rotateBy, setTablet } = tablet
  const mirror = tablet.tablet.mirror
  const { newTarget } = trainer
  useEffect(() => {
    if (demoOpen) {
      return
    }
    const onKey = (event: KeyboardEvent) => {
      const el = event.target as HTMLElement | null
      if (
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        el?.closest("input, textarea, select, [contenteditable='true']")
      ) {
        return
      }
      const actions: Record<string, () => void> = {
        "4": () => rotateBy(-ROTATE_STEP),
        "6": () => rotateBy(ROTATE_STEP),
        "5": () => setTablet({ rotation: 0 }),
        m: () => setTablet({ mirror: !mirror }),
        n: newTarget,
      }
      const action = actions[event.key.toLowerCase()]
      if (action) {
        event.preventDefault()
        action()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [demoOpen, rotateBy, setTablet, mirror, newTarget])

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
          tablet={tablet}
        />
      }
    >
      <DrillCanvas
        def={def}
        trainer={trainer}
        tablet={tablet}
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
