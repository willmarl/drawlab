import { AppShell } from "@/app/AppShell"
import { EllipseCanvas } from "@/exercises/ellipse/EllipseCanvas"
import { EllipseSidebarPanel } from "@/exercises/ellipse/EllipseSidebarPanel"
import { useEllipseTrainer } from "@/exercises/ellipse/useEllipseTrainer"
import type { ExerciseId } from "@/exercises/types"

type EllipseExerciseProps = {
  activeId: ExerciseId
  onSelectExercise: (id: ExerciseId) => void
}

export function EllipseExercise({
  activeId,
  onSelectExercise,
}: EllipseExerciseProps) {
  const trainer = useEllipseTrainer()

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
        <EllipseSidebarPanel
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
      <EllipseCanvas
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
