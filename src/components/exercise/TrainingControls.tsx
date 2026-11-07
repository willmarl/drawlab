import type { ReactNode } from "react"

import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import type { DifficultySettings } from "@/lib/difficulty"

function pct(fraction: number): string {
  return `${Math.round(fraction * 100)}%`
}

export function SettingRow({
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

type TrainingControlsProps = {
  settings: DifficultySettings
  onSettingsChange: (patch: Partial<DifficultySettings>) => void
  /** Label for the size/distance sliders */
  sizeLabel?: string
  idPrefix?: string
}

export function TrainingControls({
  settings,
  onSettingsChange,
  sizeLabel = "distance",
  idPrefix = "train",
}: TrainingControlsProps) {
  return (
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
        label={`Starting ${sizeLabel}`}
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

      <SettingRow label={`Min ${sizeLabel}`} value={pct(settings.minDistance)}>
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

      <SettingRow label={`Max ${sizeLabel}`} value={pct(settings.maxDistance)}>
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

      <SettingRow label="Good threshold" value={String(settings.goodThreshold)}>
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

      <SettingRow label="Bad threshold" value={String(settings.badThreshold)}>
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
        <Label
          htmlFor={`${idPrefix}-center-dots`}
          className="text-muted-foreground"
        >
          Keep dots near center
        </Label>
        <Switch
          id={`${idPrefix}-center-dots`}
          checked={settings.centerDots}
          onCheckedChange={(checked) =>
            onSettingsChange({ centerDots: checked })
          }
        />
      </div>

      <div className="flex items-center justify-between gap-3">
        <Label
          htmlFor={`${idPrefix}-show-guide`}
          className="text-muted-foreground"
        >
          Show ideal guide after score
        </Label>
        <Switch
          id={`${idPrefix}-show-guide`}
          checked={settings.showGuide}
          onCheckedChange={(checked) =>
            onSettingsChange({ showGuide: checked })
          }
        />
      </div>
    </div>
  )
}

export { pct }
