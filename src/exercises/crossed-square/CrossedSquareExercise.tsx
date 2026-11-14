import { AppShell } from "@/app/AppShell"
import { CrossedSquareCanvas } from "@/exercises/crossed-square/CrossedSquareCanvas"
import { CrossedSquareSidebarPanel } from "@/exercises/crossed-square/CrossedSquareSidebarPanel"
import { useCrossedSquareTrainer } from "@/exercises/crossed-square/useCrossedSquareTrainer"
import type { ExerciseId } from "@/exercises/types"

type CrossedSquareExerciseProps = {
  activeId: ExerciseId
  onSelectExercise: (id: ExerciseId) => void
}

export function CrossedSquareExercise({
  activeId,
  onSelectExercise,
}: CrossedSquareExerciseProps) {
  const trainer = useCrossedSquareTrainer()

  const delta =
    trainer.lastEloDelta && trainer.lastEloDelta !== 0
      ? trainer.lastEloDelta > 0
        ? ` (+${trainer.lastEloDelta})`
        : ` (${trainer.lastEloDelta})`
      : ""
  const inDiagonalPhase = trainer.currentEdges.length >= 4
  const phaseStatus = inDiagonalPhase
    ? `cross ${trainer.currentDiagonals.length}/2`
    : `side ${trainer.currentEdges.length}/4`
  const mobileStatus = `Elo ${trainer.elo}${delta} · attempt ${Math.min(
    trainer.attemptIndex + 1,
    trainer.settings.attemptsPerRound
  )}/${trainer.settings.attemptsPerRound} · ${phaseStatus}`

  return (
    <AppShell
      activeId={activeId}
      onSelectExercise={onSelectExercise}
      mobileStatus={mobileStatus}
      onNewPoints={trainer.newPoints}
      sidebarPanel={
        <CrossedSquareSidebarPanel
          settings={trainer.settings}
          elo={trainer.elo}
          distanceFraction={trainer.distanceFraction}
          lastEloDelta={trainer.lastEloDelta}
          attemptIndex={trainer.attemptIndex}
          sidesDone={trainer.currentEdges.length}
          diagonalsDone={trainer.currentDiagonals.length}
          bestScore={trainer.bestScore}
          lastScore={trainer.lastScore}
          lastChange={trainer.lastChange}
          onSettingsChange={trainer.setSettings}
          onNewPoints={trainer.newPoints}
          onResetProgress={trainer.resetProgress}
        />
      }
    >
      <CrossedSquareCanvas
        quad={trainer.quad}
        liveStroke={trainer.liveStroke}
        isDrawing={trainer.isDrawing}
        currentEdges={trainer.currentEdges}
        currentDiagonals={trainer.currentDiagonals}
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
