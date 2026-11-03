import type { ReactNode } from "react"

import { ThemeToggle } from "@/components/theme-toggle"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import type { DifficultyChange, DifficultySettings } from "@/lib/difficulty"
import type { ScoreBreakdown } from "@/lib/scoring"
import { cn } from "cn"

type TrainerSidebarProps = {
  settings: DifficultySettings
  distanceFraction: number
  attemptIndex: number
  bestScore: number | null
  lastScore: ScoreBreakdown | null
  lastChange: DifficultyChange | null
  onSettingsChange: (patch: Partial<DifficultySettings>) => void
  onNewPoints: () => void
  onResetProgress: () => void
  className?: string
}

function pct(fraction: number): string {
  return `${Math.round(fraction * 100)}%`
}

function SettingRow({
  label,
  value,
  children,
}: {
  label: string
  value: string
  children: ReactNode
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <Label className="text-muted-foreground">{label}</Label>
        <span className="font-mono text-[11px] tabular-nums text-foreground">
          {value}
        </span>
      </div>
      {children}
    </div>
  )
}

export function TrainerSidebar({
  settings,
  distanceFraction,
  attemptIndex,
  bestScore,
  lastScore,
  lastChange,
  onSettingsChange,
  onNewPoints,
  onResetProgress,
  className,
}: TrainerSidebarProps) {
  return (
    <aside
      className={cn(
        "flex h-full w-full max-w-80 shrink-0 flex-col gap-4 overflow-y-auto border-r border-sidebar-border bg-sidebar p-4 text-sidebar-foreground",
        className
      )}
    >
      <div className="space-y-1">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="font-heading text-lg font-semibold tracking-tight">
              Drawlab
            </p>
            <p className="text-xs text-muted-foreground">
              Straight line trainer
            </p>
          </div>
          <ThemeToggle />
        </div>
      </div>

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

      <div className="space-y-4">
        <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
          Training
        </p>

        <SettingRow
          label="Attempts per round"
          value={String(settings.attemptsPerRound)}
        >
          <Slider
            min={1}
            max={10}
            step={1}
            value={settings.attemptsPerRound}
            onValueChange={(value) =>
              onSettingsChange({ attemptsPerRound: value as number })
            }
          />
        </SettingRow>

        <SettingRow
          label="Starting distance"
          value={pct(settings.startDistance)}
        >
          <Slider
            min={5}
            max={95}
            step={1}
            value={Math.round(settings.startDistance * 100)}
            onValueChange={(value) =>
              onSettingsChange({ startDistance: (value as number) / 100 })
            }
          />
        </SettingRow>

        <SettingRow label="Min distance" value={pct(settings.minDistance)}>
          <Slider
            min={5}
            max={90}
            step={1}
            value={Math.round(settings.minDistance * 100)}
            onValueChange={(value) =>
              onSettingsChange({ minDistance: (value as number) / 100 })
            }
          />
        </SettingRow>

        <SettingRow label="Max distance" value={pct(settings.maxDistance)}>
          <Slider
            min={10}
            max={95}
            step={1}
            value={Math.round(settings.maxDistance * 100)}
            onValueChange={(value) =>
              onSettingsChange({ maxDistance: (value as number) / 100 })
            }
          />
        </SettingRow>

        <SettingRow label="Step size" value={pct(settings.stepSize)}>
          <Slider
            min={1}
            max={25}
            step={1}
            value={Math.round(settings.stepSize * 100)}
            onValueChange={(value) =>
              onSettingsChange({ stepSize: (value as number) / 100 })
            }
          />
        </SettingRow>

        <SettingRow
          label="Good threshold"
          value={String(settings.goodThreshold)}
        >
          <Slider
            min={1}
            max={100}
            step={1}
            value={settings.goodThreshold}
            onValueChange={(value) =>
              onSettingsChange({ goodThreshold: value as number })
            }
          />
        </SettingRow>

        <SettingRow
          label="Bad threshold"
          value={String(settings.badThreshold)}
        >
          <Slider
            min={0}
            max={99}
            step={1}
            value={settings.badThreshold}
            onValueChange={(value) =>
              onSettingsChange({ badThreshold: value as number })
            }
          />
        </SettingRow>

        <div className="flex items-center justify-between gap-3">
          <Label htmlFor="center-dots" className="text-muted-foreground">
            Keep dots near center
          </Label>
          <Switch
            id="center-dots"
            checked={settings.centerDots}
            onCheckedChange={(checked) =>
              onSettingsChange({ centerDots: checked })
            }
          />
        </div>

        <div className="flex items-center justify-between gap-3">
          <Label htmlFor="show-guide" className="text-muted-foreground">
            Show ideal guide after score
          </Label>
          <Switch
            id="show-guide"
            checked={settings.showGuide}
            onCheckedChange={(checked) =>
              onSettingsChange({ showGuide: checked })
            }
          />
        </div>
      </div>

      <p className="mt-auto pt-4 text-[11px] leading-relaxed text-muted-foreground">
        Best of {settings.attemptsPerRound} on the same dots. Score ≥{" "}
        {settings.goodThreshold} lengthens the gap; ≤ {settings.badThreshold}{" "}
        shortens it. Settings and difficulty stay in local storage.
      </p>
    </aside>
  )
}
