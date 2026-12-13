import { RiPlayCircleLine } from "@remixicon/react"
import type { ReactNode } from "react"

import { TabletControls } from "@/components/exercise/TabletControls"
import { TrainingControls, pct } from "@/components/exercise/TrainingControls"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"

import { formatScoreParts } from "./format"
import type { DrillDefinition, StrokeRecord } from "./types"
import type { DrillTrainer } from "./useDrillTrainer"
import type { TabletControls as Tablet } from "./view"

function formatDelta(delta: number | null): string {
  if (!delta) {
    return ""
  }
  return delta > 0 ? ` (+${delta})` : ` (${delta})`
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mt-1.5 flex justify-between gap-2 first:mt-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-mono tabular-nums">{children}</span>
    </div>
  )
}

export function DrillSidebarPanel<T, R extends StrokeRecord>({
  id,
  def,
  trainer,
  drawaboxUrl,
  onShowExample,
  inPlacement = false,
  tablet,
}: {
  id: string
  def: DrillDefinition<T, R>
  trainer: DrillTrainer<T, R>
  drawaboxUrl?: string
  onShowExample: () => void
  /** Placement test runs on fixed rules: hide the knobs. */
  inPlacement?: boolean
  tablet: Tablet
}) {
  const { settings, lastScore, lastChange } = trainer
  return (
    <>
      <Button type="button" variant="secondary" onClick={onShowExample}>
        <RiPlayCircleLine data-icon="inline-start" />
        Watch an example
      </Button>

      <div className="rounded-none border border-sidebar-border bg-background/40 p-3 text-xs">
        <Row label="Elo">
          <span className="text-sm font-semibold">{trainer.elo}</span>
          <span className="text-muted-foreground">
            {formatDelta(trainer.lastEloDelta)}
          </span>
        </Row>
        <Row label="Match size">
          <span className="text-muted-foreground">
            {pct(trainer.distanceFraction)}
          </span>
        </Row>
        <Row label="Attempt">
          {Math.min(trainer.attemptIndex + 1, settings.attemptsPerRound)} /{" "}
          {settings.attemptsPerRound}
        </Row>
        <Row label="Best this round">{trainer.bestScore ?? "—"}</Row>
        {lastScore ? (
          <div className="mt-2 border-t border-sidebar-border pt-2 text-muted-foreground">
            Last: {lastScore.total}
            {lastScore.parts.length ? ` · ${formatScoreParts(lastScore)}` : ""}
          </div>
        ) : (
          <p className="mt-2 text-muted-foreground">{def.copy.instructions}</p>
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
          onClick={trainer.newTarget}
        >
          {def.copy.newTarget}
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="flex-1"
          onClick={trainer.resetProgress}
        >
          Reset progress
        </Button>
      </div>

      <Separator />

      {inPlacement ? (
        <p className="text-xs text-muted-foreground">
          Placement test: one attempt per round and bigger Elo jumps, so this
          drill finds your level quickly. Your own settings come back
          afterwards.
        </p>
      ) : (
        <TrainingControls
          settings={settings}
          onSettingsChange={trainer.setSettings}
          sizeLabel={def.copy.sizeLabel}
          idPrefix={id}
        />
      )}

      <Separator />

      <TabletControls tablet={tablet} />

      <div className="mt-auto space-y-2 pt-4 text-[11px] leading-relaxed text-muted-foreground">
        <p>
          Best of {settings.attemptsPerRound}. Score ≥ {settings.passThreshold}{" "}
          raises Elo by {settings.eloStep}; below that lowers it.{" "}
          {def.copy.eloMeaning} Saved per exercise locally.
        </p>
        {drawaboxUrl ? (
          <p>
            <a
              href={drawaboxUrl}
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-2 hover:text-foreground"
            >
              Read the drawabox lesson ↗
            </a>
          </p>
        ) : null}
      </div>
    </>
  )
}
