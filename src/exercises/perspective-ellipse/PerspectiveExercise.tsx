import { AppShell } from "@/app/AppShell"
import { PerspectiveCanvas } from "@/exercises/perspective-ellipse/PerspectiveCanvas"
import { PerspectiveSidebarPanel } from "@/exercises/perspective-ellipse/PerspectiveSidebarPanel"
import { usePerspectiveTrainer } from "@/exercises/perspective-ellipse/usePerspectiveTrainer"
import type { ExerciseId } from "@/exercises/types"

type PerspectiveExerciseProps = {
  activeId: ExerciseId
  onSelectExercise: (id: ExerciseId) => void
}

export function PerspectiveExercise({
  activeId,
  onSelectExercise,
}: PerspectiveExerciseProps) {
  const trainer = usePerspectiveTrainer()

  const delta =
    trainer.lastEloDelta && trainer.lastEloDelta !== 0
      ? trainer.lastEloDelta > 0
        ? ` (+${trainer.lastEloDelta})`
        : ` (${trainer.lastEloDelta})`
      : ""
  const mobileStatus = `Elo ${trainer.elo}${delta} · attempt ${Math.min(
    trainer.attemptIndex + 1,
    trainer.settings.attemptsPerRound
  )}/${trainer.settings.attemptsPerRound}`

  return (
    <AppShell
      activeId={activeId}
      onSelectExercise={onSelectExercise}
      mobileStatus={mobileStatus}
      onNewPoints={trainer.newPoints}
      sidebarPanel={
        <PerspectiveSidebarPanel
          settings={trainer.settings}
          elo={trainer.elo}
          distanceFraction={trainer.distanceFraction}
          lastEloDelta={trainer.lastEloDelta}
          attemptIndex={trainer.attemptIndex}
          bestScore={trainer.bestScore}
          lastScore={trainer.lastScore}
          lastChange={trainer.lastChange}
          onSettingsChange={trainer.setSettings}
          onNewPoints={trainer.newPoints}
          onResetProgress={trainer.resetProgress}
        />
      }
    >
      <PerspectiveCanvas
        target={trainer.target}
        liveStroke={trainer.liveStroke}
        isDrawing={trainer.isDrawing}
        attempts={trainer.attempts}
        lastScore={trainer.lastScore}
        showGuide={trainer.showGuide}
        attemptIndex={trainer.attemptIndex}
        attemptsPerRound={trainer.settings.attemptsPerRound}
        lastChange={trainer.lastChange}
        elo={trainer.elo}
        lastEloDelta={trainer.lastEloDelta}
        smudgeNotice={trainer.smudgeNotice}
        onResize={trainer.setCanvasSize}
        onPointerDown={trainer.beginStroke}
        onPointerMove={trainer.extendStroke}
        onPointerUp={trainer.endStroke}
        className="border-0 md:m-3 md:rounded-none md:border md:border-border"
      />
    </AppShell>
  )
}
