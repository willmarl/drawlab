import { EXERCISES } from "@/exercises/registry"
import type { ExerciseId } from "@/exercises/types"
import { cn } from "cn"

type ExerciseNavProps = {
  activeId: ExerciseId
  onSelect: (id: ExerciseId) => void
  className?: string
}

export function ExerciseNav({ activeId, onSelect, className }: ExerciseNavProps) {
  return (
    <nav className={cn("space-y-1", className)} aria-label="Exercises">
      <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
        Exercises
      </p>
      <ul className="space-y-0.5">
        {EXERCISES.map((exercise) => {
          const active = exercise.id === activeId
          return (
            <li key={exercise.id}>
              <button
                type="button"
                onClick={() => onSelect(exercise.id)}
                className={cn(
                  "flex w-full items-baseline gap-2 border border-transparent px-2 py-1.5 text-left text-sm transition-colors",
                  active
                    ? "border-border bg-background text-foreground"
                    : "text-muted-foreground hover:bg-background/60 hover:text-foreground"
                )}
                aria-current={active ? "page" : undefined}
              >
                <span className="font-mono text-[11px] tabular-nums opacity-70">
                  {exercise.number}
                </span>
                <span className="font-medium">{exercise.title}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
