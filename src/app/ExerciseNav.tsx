import { EXERCISE_GROUPS, EXERCISES } from "@/exercises/registry"
import type { ExerciseId } from "@/exercises/types"
import { cn } from "cn"

type ExerciseNavProps = {
  activeId: ExerciseId
  onSelect: (id: ExerciseId) => void
  className?: string
}

export function ExerciseNav({
  activeId,
  onSelect,
  className,
}: ExerciseNavProps) {
  return (
    <nav className={cn("space-y-3", className)} aria-label="Exercises">
      <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
        Lesson 1
      </p>
      {EXERCISE_GROUPS.map((group) => {
        const items = EXERCISES.filter((e) => e.group === group)
        if (items.length === 0) {
          return null
        }
        return (
          <div key={group} className="space-y-0.5">
            <p className="px-2 text-[11px] text-muted-foreground">{group}</p>
            <ul className="space-y-0.5">
              {items.map((exercise) => {
                const active = exercise.id === activeId
                return (
                  <li key={exercise.id}>
                    <button
                      type="button"
                      onClick={() => onSelect(exercise.id)}
                      className={cn(
                        "flex w-full items-center gap-2.5 border border-transparent px-2 py-1 text-left text-sm transition-colors",
                        active
                          ? "border-border bg-background text-foreground"
                          : "text-muted-foreground hover:bg-background/60 hover:text-foreground"
                      )}
                      aria-current={active ? "page" : undefined}
                    >
                      <exercise.Icon
                        className={cn(
                          "size-8 shrink-0 transition-opacity",
                          active ? "opacity-100" : "opacity-75"
                        )}
                      />
                      <span className="font-mono text-[11px] tabular-nums opacity-70">
                        {exercise.number}
                      </span>
                      <span className="font-medium">{exercise.title}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
    </nav>
  )
}
