import type { ReactNode } from "react"

import { ExerciseNav } from "@/app/ExerciseNav"
import { MobileExerciseBar } from "@/app/MobileExerciseBar"
import { ThemeToggle } from "@/components/theme-toggle"
import type { ExerciseId } from "@/exercises/types"
import { getExerciseMeta } from "@/exercises/registry"
import { PracticeBar } from "@/practice/PracticeBar"
import { PracticeCard } from "@/practice/PracticeCard"
import { cn } from "cn"

type AppShellProps = {
  activeId: ExerciseId
  onSelectExercise: (id: ExerciseId) => void
  sidebarPanel: ReactNode
  mobileStatus: string
  onNewPoints: () => void
  onShowExample: () => void
  children: ReactNode
}

export function AppShell({
  activeId,
  onSelectExercise,
  sidebarPanel,
  mobileStatus,
  onNewPoints,
  onShowExample,
  children,
}: AppShellProps) {
  const meta = getExerciseMeta(activeId)

  return (
    <div className="flex h-svh min-h-0 w-full overflow-hidden bg-background text-foreground">
      <aside
        className={cn(
          "hidden h-full w-full max-w-80 shrink-0 flex-col gap-4 overflow-y-auto border-r border-sidebar-border bg-sidebar p-4 text-sidebar-foreground md:flex"
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="font-heading text-lg font-semibold tracking-tight">
              Drawlab
            </p>
            <p className="text-xs text-muted-foreground">{meta.title}</p>
          </div>
          <ThemeToggle />
        </div>

        <PracticeCard />

        <ExerciseNav activeId={activeId} onSelect={onSelectExercise} />

        {sidebarPanel}
      </aside>

      <main className="flex min-h-0 min-w-0 flex-1 flex-col">
        <MobileExerciseBar
          activeId={activeId}
          onSelect={onSelectExercise}
          statusText={mobileStatus}
          onNewPoints={onNewPoints}
          onShowExample={onShowExample}
        />
        <PracticeBar />
        {children}
      </main>
    </div>
  )
}
