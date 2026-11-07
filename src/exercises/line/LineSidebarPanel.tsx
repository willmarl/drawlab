import { TrainingControls, pct } from "@/components/exercise/TrainingControls"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import type { DifficultyChange, DifficultySettings } from "@/lib/difficulty"
import type { ScoreBreakdown } from "@/lib/scoring"

type LineSidebarPanelProps = {
  settings: DifficultySettings
  distanceFraction: number
  attemptIndex: number
  bestScore: number | null
  lastScore: ScoreBreakdown | null
  lastChange: DifficultyChange | null
  onSettingsChange: (patch: Partial<DifficultySettings>) => void
  onNewPoints: () => void
  onResetProgress: () => void
}

export function LineSidebarPanel({
  settings,
  distanceFraction,
  attemptIndex,
  bestScore,
  lastScore,
  lastChange,
  onSettingsChange,
  onNewPoints,
  onResetProgress,
}: LineSidebarPanelProps) {
  return (
    <>
      <div className="rounded-none border border-sidebar-border bg-background/40 p-3 text-xs">
        <div className="flex justify-between gap-2">
          <span className="text-muted-foreground">Distance</span>
          <span className="font-mono tabular-nums">{pct(distanceFraction)}</span>
        </div>
        <div className="mt-1.5 flex justify-between gap-2">
          <span className="text-muted-foreground">Attempt</span>
          <span className="font-mono tabular-nums">
            {Math.min(attemptIndex + 1, settings.attemptsPerRound)} /{" "}
            {settings.attemptsPerRound}
          </span>
        </div>
        <div className="mt-1.5 flex justify-between gap-2">
          <span className="text-muted-foreground">Best this round</span>
          <span className="font-mono tabular-nums">
            {bestScore == null ? "—" : bestScore}
          </span>
        </div>
        {lastScore ? (
          <div className="mt-2 border-t border-sidebar-border pt-2 text-muted-foreground">
            Last: {lastScore.total} · start {lastScore.start} · end{" "}
            {lastScore.end} · straight {lastScore.straightness}
          </div>
        ) : (
          <p className="mt-2 text-muted-foreground">
            Draw from 1 → 2. Same dots for all attempts; best score adjusts
            distance.
          </p>
        )}
        {lastChange ? (
          <p className="mt-2 font-medium">
            {lastChange === "up"
              ? "Difficulty increased"
              : lastChange === "down"
                ? "Difficulty decreased"
                : "Difficulty held"}
          </p>
        ) : null}
      </div>

      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          className="flex-1"
          onClick={onNewPoints}
        >
          New points
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="flex-1"
          onClick={onResetProgress}
        >
          Reset progress
        </Button>
      </div>

      <Separator />

      <TrainingControls
        settings={settings}
        onSettingsChange={onSettingsChange}
        sizeLabel="distance"
        idPrefix="line"
      />

      <p className="mt-auto pt-4 text-[11px] leading-relaxed text-muted-foreground">
        Best of {settings.attemptsPerRound} on the same dots. Score ≥{" "}
        {settings.goodThreshold} lengthens the gap; ≤ {settings.badThreshold}{" "}
        shortens it. Settings and difficulty stay in local storage.
      </p>
    </>
  )
}
