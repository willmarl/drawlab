import { AppShell } from "@/app/AppShell"
import { UnevenSquareCanvas } from "@/exercises/uneven-square/UnevenSquareCanvas"
import { UnevenSquareSidebarPanel } from "@/exercises/uneven-square/UnevenSquareSidebarPanel"
import { useUnevenSquareTrainer } from "@/exercises/uneven-square/useUnevenSquareTrainer"
import type { ExerciseId } from "@/exercises/types"

type UnevenSquareExerciseProps = {
  activeId: ExerciseId
  onSelectExercise: (id: ExerciseId) => void
}

export function UnevenSquareExercise({
  activeId,
  onSelectExercise,
}: UnevenSquareExerciseProps) {
  const trainer = useUnevenSquareTrainer()

  const delta =
    trainer.lastEloDelta && trainer.lastEloDelta !== 0
      ? trainer.lastEloDelta > 0
        ? ` (+${trainer.lastEloDelta})`
        : ` (${trainer.lastEloDelta})`
      : ""
  const mobileStatus = `Elo ${trainer.elo}${delta} · attempt ${Math.min(
    trainer.attemptIndex + 1,
    trainer.settings.attemptsPerRound
  )}/${trainer.settings.attemptsPerRound} · side ${trainer.currentEdges.length}/4`

  return (
    <AppShell
      activeId={activeId}
      onSelectExercise={onSelectExercise}
      mobileStatus={mobileStatus}
      onNewPoints={trainer.newPoints}
      sidebarPanel={
        <UnevenSquareSidebarPanel
          settings={trainer.settings}
          elo={trainer.elo}
          distanceFraction={trainer.distanceFraction}
          lastEloDelta={trainer.lastEloDelta}
          attemptIndex={trainer.attemptIndex}
          sidesDone={trainer.currentEdges.length}
          bestScore={trainer.bestScore}
          lastScore={trainer.lastScore}
          lastChange={trainer.lastChange}
          onSettingsChange={trainer.setSettings}
          onNewPoints={trainer.newPoints}
          onResetProgress={trainer.resetProgress}
        />
      }
    >
      <UnevenSquareCanvas
        quad={trainer.quad}
        liveStroke={trainer.liveStroke}
        isDrawing={trainer.isDrawing}
        currentEdges={trainer.currentEdges}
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
