import { Dialog } from "@base-ui/react/dialog"

import { Button } from "@/components/ui/button"
import type { ExerciseMeta } from "@/exercises/types"

import { DrillDemo } from "./DrillDemo"
import type { DrillDefinition, StrokeRecord } from "./types"

export function DrillDemoDialog<T, R extends StrokeRecord>({
  open,
  onOpenChange,
  meta,
  def,
  elo,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  meta: ExerciseMeta
  def: DrillDefinition<T, R>
  elo: number
}) {
  return (
    <Dialog.Root open={open} onOpenChange={(next) => onOpenChange(next)}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/40 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 flex max-h-[92svh] w-[min(94vw,680px)] -translate-x-1/2 -translate-y-1/2 flex-col gap-3 border border-border bg-background p-4 text-foreground shadow-xl transition-[opacity,scale] duration-150 outline-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
          <div>
            <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
              Example · {meta.number}
            </p>
            <Dialog.Title className="font-heading text-lg font-semibold tracking-tight">
              {meta.title}
            </Dialog.Title>
          </div>

          {/* The popup unmounts once closed, which stops the animation. */}
          <DrillDemo
            def={def}
            elo={elo}
            className="h-[min(52svh,380px)] border border-border"
          />

          <Dialog.Description className="text-sm text-muted-foreground">
            {def.copy.instructions}
          </Dialog.Description>

          <div className="flex flex-wrap items-center justify-between gap-2">
            {meta.drawaboxUrl ? (
              <a
                href={meta.drawaboxUrl}
                target="_blank"
                rel="noreferrer"
                className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
              >
                Read the drawabox lesson ↗
              </a>
            ) : (
              <span />
            )}
            <Button type="button" onClick={() => onOpenChange(false)}>
              Start drawing
            </Button>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
