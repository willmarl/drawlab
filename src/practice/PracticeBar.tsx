import { Button } from "@/components/ui/button"
import { getExerciseMeta } from "@/exercises/registry"

import { usePractice } from "./context"
import { clock } from "./format"

/** Session status above the canvas: which drill, time or rounds left. */
export function PracticeBar() {
  const p = usePractice()
  const s = p.session
  if (!s) {
    return null
  }
  if (s.done) {
    return <PracticeSummary />
  }
  const block = p.block!
  const placement = s.kind === "placement"

  let status: string
  let blockFraction: number
  if (block.rounds !== undefined) {
    status = `Round ${Math.min(s.roundsDone + 1, block.rounds)} of ${block.rounds} · one attempt each`
    blockFraction = s.roundsDone / block.rounds
  } else {
    const total = block.seconds ?? 0
    const left = Math.max(0, total - s.spent)
    status =
      left > 0
        ? `${clock(left)} left on this drill`
        : "Time's up: finish this round"
    blockFraction = total ? Math.min(1, s.spent / total) : 1
  }
  const overall = (s.index + blockFraction) / s.blocks.length

  return (
    <div className="border-b border-border bg-sidebar px-3 py-2 text-xs md:mx-3 md:mt-3 md:border">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-medium">
          {placement ? "Placement test" : "Daily practice"}
        </span>
        <span className="text-muted-foreground tabular-nums">
          Drill {s.index + 1} of {s.blocks.length}
        </span>
        {p.onBlock ? (
          <span className="tabular-nums">{status}</span>
        ) : (
          <span className="flex items-center gap-2">
            <span className="text-muted-foreground">
              Paused: the plan is on {getExerciseMeta(block.id).title}
            </span>
            <Button type="button" size="xs" onClick={p.goToBlock}>
              Back to it
            </Button>
          </span>
        )}
        <span className="ml-auto flex gap-1">
          <Button type="button" size="xs" variant="ghost" onClick={p.skip}>
            Next drill
          </Button>
          <Button type="button" size="xs" variant="ghost" onClick={p.end}>
            End
          </Button>
        </span>
      </div>
      <div className="mt-2 h-1 w-full bg-muted">
        <div
          className="h-full bg-primary transition-[width] duration-500"
          style={{ width: `${Math.round(overall * 100)}%` }}
        />
      </div>
    </div>
  )
}

function PracticeSummary() {
  const p = usePractice()
  const s = p.session!
  const lines = s.blocks.map((b) => {
    const rounds = (p.log.rounds[b.id] ?? []).filter((r) => r.t >= s.startedAt)
    const delta = rounds.length
      ? rounds[rounds.length - 1]!.eloAfter - rounds[0]!.eloBefore
      : null
    return { id: b.id, rounds: rounds.length, delta }
  })
  const placement = s.kind === "placement"

  return (
    <div className="border-b border-border bg-sidebar px-3 py-3 text-xs md:mx-3 md:mt-3 md:border">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold">
            {placement ? "Placement done" : "Practice done"}
          </p>
          <p className="text-muted-foreground">
            {placement
              ? "Every drill now starts near your level. Daily practice picks what to work on from here."
              : "Nice. Come back tomorrow; drills you held come back less often."}
          </p>
        </div>
        <div className="flex gap-1">
          {placement ? (
            <Button type="button" size="xs" onClick={p.startDaily}>
              Start daily practice
            </Button>
          ) : null}
          <Button type="button" size="xs" variant="outline" onClick={p.end}>
            Close
          </Button>
        </div>
      </div>
      <ul className="mt-2 grid gap-x-4 gap-y-0.5 sm:grid-cols-2">
        {lines.map((l) => (
          <li key={l.id} className="flex justify-between gap-2">
            <span>{getExerciseMeta(l.id).title}</span>
            <span className="font-mono text-muted-foreground tabular-nums">
              {l.rounds === 0
                ? "skipped"
                : `${l.rounds} round${l.rounds === 1 ? "" : "s"} · Elo ${
                    l.delta! >= 0 ? "+" : ""
                  }${l.delta}`}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
