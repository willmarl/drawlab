import { TrainingControls, pct } from "@/components/exercise/TrainingControls"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import type { CrossedScore } from "@/exercises/crossed-square/scoring"
import type { DifficultyChange, DifficultySettings } from "@/lib/difficulty"

type CrossedSquareSidebarPanelProps = {
  settings: DifficultySettings
  elo: number
  distanceFraction: number
  lastEloDelta: number | null
  attemptIndex: number
  sidesDone: number
  diagonalsDone: number
  bestScore: number | null
  lastScore: CrossedScore | null
  lastChange: DifficultyChange | null
  onSettingsChange: (patch: Partial<DifficultySettings>) => void
  onNewPoints: () => void
  onResetProgress: () => void
}

function formatDelta(delta: number | null): string {
  if (delta == null || delta === 0) {
    return ""
  }
  return delta > 0 ? ` (+${delta})` : ` (${delta})`
}

export function CrossedSquareSidebarPanel({
  settings,
  elo,
  distanceFraction,
  lastEloDelta,
  attemptIndex,
  sidesDone,
  diagonalsDone,
  bestScore,
  lastScore,
  lastChange,
  onSettingsChange,
  onNewPoints,
  onResetProgress,
}: CrossedSquareSidebarPanelProps) {
  return (
    <>
      <div className="rounded-none border border-sidebar-border bg-background/40 p-3 text-xs">
        <div className="flex justify-between gap-2">
          <span className="text-muted-foreground">Elo</span>
          <span className="font-mono text-sm font-semibold tabular-nums">
            {elo}
            <span className="text-muted-foreground font-normal">
              {formatDelta(lastEloDelta)}
            </span>
          </span>
        </div>
        <div className="mt-1.5 flex justify-between gap-2">
          <span className="text-muted-foreground">Match size</span>
          <span className="font-mono tabular-nums text-muted-foreground">
            {pct(distanceFraction)}
          </span>
        </div>
        <div className="mt-1.5 flex justify-between gap-2">
          <span className="text-muted-foreground">Attempt</span>
          <span className="font-mono tabular-nums">
            {Math.min(attemptIndex + 1, settings.attemptsPerRound)} /{" "}
            {settings.attemptsPerRound}
          </span>
        </div>
        <div className="mt-1.5 flex justify-between gap-2">
          <span className="text-muted-foreground">Sides this attempt</span>
          <span className="font-mono tabular-nums">{sidesDone} / 4</span>
        </div>
        <div className="mt-1.5 flex justify-between gap-2">
          <span className="text-muted-foreground">Cross this attempt</span>
          <span className="font-mono tabular-nums">{diagonalsDone} / 2</span>
        </div>
        <div className="mt-1.5 flex justify-between gap-2">
          <span className="text-muted-foreground">Best this round</span>
          <span className="font-mono tabular-nums">
            {bestScore == null ? "—" : bestScore}
          </span>
        </div>
        {lastScore ? (
          <div className="mt-2 border-t border-sidebar-border pt-2 text-muted-foreground">
            Last: {lastScore.total}
            {lastScore.edges.length
              ? ` · sides ${lastScore.edges.map((e) => e.total).join("/")}`
              : ""}
            {lastScore.diagonals.length
              ? ` · cross ${lastScore.diagonals.map((d) => d.total).join("/")}`
              : ""}
          </div>
        ) : (
          <p className="mt-2 text-muted-foreground">
            Draw four sides, then both diagonals (any order within each step).
            Best of {settings.attemptsPerRound} vs the pass bar adjusts Elo.
          </p>
        )}
        {lastChange ? (
          <p className="mt-2 font-medium">
            {lastChange === "up"
              ? "Elo increased — harder match"
              : lastChange === "down"
                ? "Elo decreased — easier match"
                : "Elo unchanged (at bound)"}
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
        sizeLabel="size"
        idPrefix="crossed"
      />

      <p className="mt-auto pt-4 text-[11px] leading-relaxed text-muted-foreground">
        Best of {settings.attemptsPerRound}. Score ≥ {settings.passThreshold}{" "}
        raises Elo by {settings.eloStep}; below that lowers it. Higher Elo means
        a larger figure. Saved per exercise locally.
      </p>
    </>
  )
}
