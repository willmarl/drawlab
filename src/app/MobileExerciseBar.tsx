import { RiPlayCircleLine } from "@remixicon/react"
import { useState } from "react"

import { ExerciseNav } from "@/app/ExerciseNav"
import { ThemeToggle } from "@/components/theme-toggle"
import { Button } from "@/components/ui/button"
import type { ExerciseId } from "@/exercises/types"
import { getExerciseMeta } from "@/exercises/registry"
import { PracticeCard } from "@/practice/PracticeCard"

type MobileExerciseBarProps = {
  activeId: ExerciseId
  onSelect: (id: ExerciseId) => void
  statusText: string
  onNewPoints: () => void
  onShowExample: () => void
}

export function MobileExerciseBar({
  activeId,
  onSelect,
  statusText,
  onNewPoints,
  onShowExample,
}: MobileExerciseBarProps) {
  const [open, setOpen] = useState(false)
  const meta = getExerciseMeta(activeId)

  return (
    <div className="border-b border-border md:hidden">
      <div className="flex items-center justify-between gap-3 px-3 py-2">
        <div className="min-w-0">
          <p className="font-heading text-sm font-semibold">{meta.title}</p>
          <p className="truncate text-[11px] text-muted-foreground">
            {statusText}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggle />
          <Button
            type="button"
            size="icon-xs"
            variant="outline"
            onClick={onShowExample}
            aria-label="Watch an example"
            title="Watch an example"
          >
            <RiPlayCircleLine />
          </Button>
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={onNewPoints}
          >
            New
          </Button>
          <Button
            type="button"
            size="xs"
            variant="secondary"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
          >
            Exercises
          </Button>
        </div>
      </div>
      {open ? (
        <div className="max-h-[75svh] space-y-3 overflow-y-auto border-t border-border bg-sidebar px-3 py-3">
          <PracticeCard />
          <ExerciseNav
            activeId={activeId}
            onSelect={(id) => {
              onSelect(id)
              setOpen(false)
            }}
          />
        </div>
      ) : null}
    </div>
  )
}
