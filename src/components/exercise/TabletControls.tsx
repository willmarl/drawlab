import { SettingRow } from "@/components/exercise/TrainingControls"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import type { TabletControls as Tablet } from "@/drill/view"

function Toggle({
  id,
  label,
  hint,
  checked,
  onChange,
}: {
  id: string
  label: string
  hint: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <Label htmlFor={id} className="text-muted-foreground">
          {label}
        </Label>
        <p className="mt-0.5 text-[11px] text-muted-foreground/80">{hint}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  )
}

/** Tablet comforts, shared by every drill. */
export function TabletControls({ tablet: t }: { tablet: Tablet }) {
  const { tablet, setTablet } = t
  return (
    <div className="space-y-4">
      <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
        Tablet
      </p>

      <SettingRow label="Rotate view" value={`${tablet.rotation}°`}>
        <Slider
          min={-180}
          max={180}
          step={5}
          value={tablet.rotation}
          onValueChange={(value) => setTablet({ rotation: value as number })}
        />
      </SettingRow>

      <Toggle
        id="tablet-mirror"
        label="Mirror view"
        hint="Flip the pad left–right."
        checked={tablet.mirror}
        onChange={(mirror) => setTablet({ mirror })}
      />
      <Toggle
        id="tablet-pressure"
        label="Pressure width"
        hint="Pen pressure sets how thick strokes look. Scoring ignores it."
        checked={tablet.pressure}
        onChange={(pressure) => setTablet({ pressure })}
      />
      <Toggle
        id="tablet-pen-only"
        label="Pen only"
        hint="Ignore mouse and touch on the pad (palm rejection)."
        checked={tablet.penOnly}
        onChange={(penOnly) => setTablet({ penOnly })}
      />

      <p className="text-[11px] leading-relaxed text-muted-foreground">
        Keys (map them to pad buttons): <kbd className="font-mono">4</kbd> /{" "}
        <kbd className="font-mono">6</kbd> rotate,{" "}
        <kbd className="font-mono">5</kbd> reset,{" "}
        <kbd className="font-mono">M</kbd> mirror,{" "}
        <kbd className="font-mono">N</kbd> new target.
      </p>
    </div>
  )
}
