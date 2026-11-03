import { DrawingCanvas } from "@/components/line-trainer/DrawingCanvas"
import { TrainerSidebar } from "@/components/line-trainer/TrainerSidebar"
import { useLineTrainer } from "@/hooks/useLineTrainer"

export function App() {
  const trainer = useLineTrainer()

  return (
    <div className="flex h-svh min-h-0 w-full overflow-hidden bg-background text-foreground">
      <TrainerSidebar
        settings={trainer.settings}
        distanceFraction={trainer.distanceFraction}
        attemptIndex={trainer.attemptIndex}
        bestScore={trainer.bestScore}
        lastScore={trainer.lastScore}
        lastChange={trainer.lastChange}
        onSettingsChange={trainer.setSettings}
        onNewPoints={trainer.newPoints}
        onResetProgress={trainer.resetProgress}
        className="hidden md:flex"
      />

      <main className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex items-center justify-between gap-3 border-b border-border px-3 py-2 md:hidden">
          <div>
            <p className="font-heading text-sm font-semibold">Drawlab</p>
            <p className="text-[11px] text-muted-foreground">
              Distance {Math.round(trainer.distanceFraction * 100)}% · attempt{" "}
              {Math.min(
                trainer.attemptIndex + 1,
                trainer.settings.attemptsPerRound
              )}
              /{trainer.settings.attemptsPerRound}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              className="border border-border px-2 py-1 text-xs"
              onClick={trainer.newPoints}
            >
              New points
            </button>
          </div>
        </div>

        <DrawingCanvas
          points={trainer.points}
          liveStroke={trainer.liveStroke}
          isDrawing={trainer.isDrawing}
          attempts={trainer.attempts}
          lastScore={trainer.lastScore}
          showGuide={trainer.showGuide}
          attemptIndex={trainer.attemptIndex}
          attemptsPerRound={trainer.settings.attemptsPerRound}
          lastChange={trainer.lastChange}
          onResize={trainer.setCanvasSize}
          onPointerDown={trainer.beginStroke}
          onPointerMove={trainer.extendStroke}
          onPointerUp={trainer.endStroke}
          className="border-0 md:m-3 md:rounded-none md:border md:border-border"
        />
      </main>
    </div>
  )
}

export default App
