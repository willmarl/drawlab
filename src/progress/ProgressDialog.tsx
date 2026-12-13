import { Dialog } from "@base-ui/react/dialog"
import { RiArrowLeftLine, RiCloseLine } from "@remixicon/react"
import { useEffect, useMemo, useState, type ReactNode } from "react"

import { Button } from "@/components/ui/button"
import { EXERCISES, getExercise } from "@/exercises/registry"
import type { ExerciseId } from "@/exercises/types"
import { listAttempts, type StoredAttempt } from "@/practice/archive"
import { usePractice } from "@/practice/context"
import { duration } from "@/practice/format"
import { dayKey, practiceStreak, type RoundEntry } from "@/practice/log"
import { cn } from "cn"

import { DayBars, Legend, RoundChart, Sparkline, type Series } from "./charts"
import {
  RANGES,
  bestPerDay,
  dailyMinutes,
  dateTime,
  dayTicks,
  rollingAverage,
  shortDate,
  signed,
  since,
  summarize,
  type Range,
} from "./data"

type Screen =
  | { kind: "overview" }
  | { kind: "drill"; id: ExerciseId }
  | { kind: "replay"; id: ExerciseId; attempt: StoredAttempt }

export function ProgressDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [screen, setScreen] = useState<Screen>({ kind: "overview" })
  const [range, setRange] = useState<Range>("30d")

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next)
        if (!next) {
          setScreen({ kind: "overview" })
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/40 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup className="fixed inset-2 z-50 mx-auto flex max-w-5xl flex-col border border-border bg-background text-foreground shadow-xl transition-[opacity,scale] duration-150 outline-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 md:inset-6">
          <header className="flex items-center gap-2 border-b border-border px-4 py-3">
            {screen.kind !== "overview" ? (
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label="Back"
                onClick={() =>
                  setScreen(
                    screen.kind === "replay"
                      ? { kind: "drill", id: screen.id }
                      : { kind: "overview" }
                  )
                }
              >
                <RiArrowLeftLine />
              </Button>
            ) : null}
            <Dialog.Title className="font-heading text-lg font-semibold tracking-tight">
              {screen.kind === "overview"
                ? "Progress"
                : getExercise(screen.id).title}
            </Dialog.Title>
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              className="ml-auto"
              aria-label="Close"
              onClick={() => {
                onOpenChange(false)
                setScreen({ kind: "overview" })
              }}
            >
              <RiCloseLine />
            </Button>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {screen.kind === "replay" ? (
              <ReplayScreen id={screen.id} attempt={screen.attempt} />
            ) : (
              <>
                <div
                  className="mb-4 flex gap-0.5"
                  role="group"
                  aria-label="Time range"
                >
                  {RANGES.map((r) => (
                    <Button
                      key={r.id}
                      type="button"
                      size="sm"
                      variant={range === r.id ? "secondary" : "ghost"}
                      aria-pressed={range === r.id}
                      onClick={() => setRange(r.id)}
                    >
                      {r.label}
                    </Button>
                  ))}
                </div>
                {screen.kind === "overview" ? (
                  <Overview
                    range={range}
                    onOpenDrill={(id) => setScreen({ kind: "drill", id })}
                  />
                ) : (
                  <DrillScreen
                    id={screen.id}
                    range={range}
                    onReplay={(attempt) =>
                      setScreen({ kind: "replay", id: screen.id, attempt })
                    }
                  />
                )}
              </>
            )}
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function Tile({
  label,
  value,
  note,
}: {
  label: string
  value: ReactNode
  note?: ReactNode
}) {
  return (
    <div className="border border-border p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
      {note ? <p className="text-xs text-muted-foreground">{note}</p> : null}
    </div>
  )
}

function Section({
  title,
  aside,
  children,
}: {
  title: string
  aside?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="mt-6">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-medium">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  )
}

function Overview({
  range,
  onOpenDrill,
}: {
  range: Range
  onOpenDrill: (id: ExerciseId) => void
}) {
  const { log } = usePractice()
  const today = dayKey()
  const from = since(range)
  const days = dailyMinutes(log, today, range === "7d" ? 7 : 30)
  const totalSeconds = days.reduce(
    (sum, d) => sum + (log.seconds[d.day] ?? 0),
    0
  )
  const rows = EXERCISES.map((e) => ({
    e,
    s: summarize(log.rounds[e.id] ?? [], from),
  }))
  const roundCount = rows.reduce((n, r) => n + r.s.rounds, 0)

  return (
    <>
      <div className="grid gap-2 sm:grid-cols-3">
        <Tile
          label={`Practice, last ${days.length} days`}
          value={duration(totalSeconds)}
          note="Time inside daily practice and placement sessions"
        />
        <Tile label="Streak" value={`${practiceStreak(log, today)} days`} />
        <Tile label="Rounds finished" value={roundCount.toLocaleString()} />
      </div>

      <Section title="Practice minutes per day">
        <DayBars
          days={days}
          ariaLabel={`Minutes practised per day over the last ${days.length} days`}
        />
      </Section>

      <Section title="Drills">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr>
              <th className="py-1.5 font-normal">Drill</th>
              <th className="py-1.5 text-right font-normal">Elo</th>
              <th className="py-1.5 text-right font-normal">Change</th>
              <th className="hidden py-1.5 text-right font-normal sm:table-cell">
                Rounds
              </th>
              <th className="hidden py-1.5 pl-4 font-normal md:table-cell">
                Trend
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ e, s }) => (
              <tr
                key={e.id}
                className="cursor-pointer border-t border-border hover:bg-muted/50"
                onClick={() => onOpenDrill(e.id)}
              >
                <td className="py-1.5">
                  <button
                    type="button"
                    className="flex items-center gap-2 text-left"
                    onClick={(ev) => {
                      ev.stopPropagation()
                      onOpenDrill(e.id)
                    }}
                  >
                    <e.Icon className="size-7 shrink-0" />
                    {e.title}
                  </button>
                </td>
                <td className="py-1.5 text-right font-mono tabular-nums">
                  {s.elo ?? "—"}
                </td>
                <td className="py-1.5 text-right font-mono text-muted-foreground tabular-nums">
                  {s.delta === null ? "—" : signed(s.delta)}
                </td>
                <td className="hidden py-1.5 text-right font-mono text-muted-foreground tabular-nums sm:table-cell">
                  {s.rounds}
                </td>
                <td className="hidden py-1.5 pl-4 md:table-cell">
                  <Sparkline values={s.trend} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-xs text-muted-foreground">
          Rounds are recorded from when progress tracking was added. Pick a
          drill for its charts, attempts and replays.
        </p>
      </Section>
    </>
  )
}

function DrillScreen({
  id,
  range,
  onReplay,
}: {
  id: ExerciseId
  range: Range
  onReplay: (a: StoredAttempt) => void
}) {
  const { log } = usePractice()
  const from = since(range)
  const all = log.rounds[id]
  const rounds = useMemo(
    () => (all ?? []).filter((r) => r.t >= from),
    [all, from]
  )
  const s = summarize(all ?? [], from)
  const [asTable, setAsTable] = useState(false)

  return (
    <>
      <div className="grid gap-2 sm:grid-cols-4">
        <Tile
          label="Elo now"
          value={s.elo ?? "—"}
          note={
            s.delta === null
              ? "No rounds in range"
              : `${signed(s.delta)} in range`
          }
        />
        <Tile label="Highest Elo" value={s.bestElo ?? "—"} />
        <Tile label="Rounds" value={s.rounds} />
        <Tile
          label="Rounds passed"
          value={s.passRate === null ? "—" : `${Math.round(s.passRate * 100)}%`}
          note="Elo adjusts toward about half"
        />
      </div>

      {rounds.length === 0 ? (
        <p className="mt-6 text-sm text-muted-foreground">
          No rounds in this range yet. Finish a round of this drill and it shows
          up here.
        </p>
      ) : (
        <>
          <div className="mt-6 flex justify-end">
            <Button
              type="button"
              size="xs"
              variant="ghost"
              aria-pressed={asTable}
              onClick={() => setAsTable((v) => !v)}
            >
              {asTable ? "Show charts" : "Show as table"}
            </Button>
          </div>
          {asTable ? (
            <RoundsTable rounds={rounds} />
          ) : (
            <RoundCharts rounds={rounds} />
          )}
        </>
      )}

      <Collage id={id} from={from} onReplay={onReplay} />
    </>
  )
}

function RoundCharts({ rounds }: { rounds: RoundEntry[] }) {
  const ticks = dayTicks(rounds)
  const label = (i: number) => `Round ${i + 1} · ${dateTime(rounds[i]!.t)}`
  const elo = rounds.map((r) => r.eloAfter)
  const lo = Math.min(...rounds.map((r) => Math.min(r.eloBefore, r.eloAfter)))
  const hi = Math.max(...elo)
  const pad = Math.max(25, (hi - lo) * 0.1)
  const best = rounds.map((r) => r.best)
  const scoreSeries: Series[] = [
    {
      key: "best",
      label: "Round best",
      color: "var(--series-1)",
      kind: "dots",
      values: best,
    },
    {
      key: "avg",
      label: "10-round average",
      color: "var(--series-2)",
      kind: "line",
      values: rollingAverage(best, 10),
      endLabel: true,
    },
  ]
  const scoreLow = Math.min(50, Math.floor(Math.min(...best) / 10) * 10)

  return (
    <>
      <Section title="Elo by round">
        <RoundChart
          ariaLabel={`Elo over ${rounds.length} rounds, from ${elo[0]} to ${elo[elo.length - 1]}`}
          series={[
            {
              key: "elo",
              label: "Elo",
              color: "var(--series-1)",
              kind: "line",
              values: elo,
              endLabel: true,
            },
          ]}
          xLabel={label}
          dayTicks={ticks}
          yDomain={[Math.max(0, lo - pad), hi + pad]}
        />
      </Section>
      <Section
        title="Best score by round"
        aside={<Legend series={scoreSeries} />}
      >
        <RoundChart
          ariaLabel={`Best score of each of ${rounds.length} rounds, with a 10-round average`}
          series={scoreSeries}
          xLabel={label}
          dayTicks={ticks}
          yDomain={[scoreLow, 100]}
        />
      </Section>
    </>
  )
}

function RoundsTable({ rounds }: { rounds: RoundEntry[] }) {
  return (
    <div className="mt-2 max-h-96 overflow-y-auto border border-border">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-background text-left text-xs text-muted-foreground">
          <tr>
            <th className="px-2 py-1.5 font-normal">#</th>
            <th className="px-2 py-1.5 font-normal">When</th>
            <th className="px-2 py-1.5 text-right font-normal">Best</th>
            <th className="px-2 py-1.5 text-right font-normal">Elo</th>
            <th className="px-2 py-1.5 font-normal">Result</th>
          </tr>
        </thead>
        <tbody className="font-mono tabular-nums">
          {[...rounds].reverse().map((r, k) => (
            <tr key={r.t} className="border-t border-border">
              <td className="px-2 py-1 text-muted-foreground">
                {rounds.length - k}
              </td>
              <td className="px-2 py-1 font-sans">{dateTime(r.t)}</td>
              <td className="px-2 py-1 text-right">{r.best}</td>
              <td className="px-2 py-1 text-right">
                {r.eloAfter}{" "}
                <span className="text-muted-foreground">
                  ({signed(r.eloAfter - r.eloBefore)})
                </span>
              </td>
              <td className="px-2 py-1 font-sans text-muted-foreground">
                {r.placement ? "placement" : r.passed ? "passed" : "missed"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Collage({
  id,
  from,
  onReplay,
}: {
  id: ExerciseId
  from: number
  onReplay: (a: StoredAttempt) => void
}) {
  const [attempts, setAttempts] = useState<StoredAttempt[] | null>(null)
  const [mode, setMode] = useState<"day" | "all">("day")
  useEffect(() => {
    let live = true
    void listAttempts(id).then((list) => {
      if (live) {
        setAttempts(list)
      }
    })
    return () => {
      live = false
    }
  }, [id])

  const { Thumb } = getExercise(id)
  const inRange = (attempts ?? []).filter((a) => a.t >= from)
  const shown = (mode === "day" ? bestPerDay(inRange) : inRange)
    .slice()
    .reverse()
    .slice(0, 120)

  return (
    <Section
      title="Your attempts"
      aside={
        <div className="flex gap-0.5" role="group" aria-label="Which attempts">
          {(
            [
              ["day", "Best of each day"],
              ["all", "Every round"],
            ] as const
          ).map(([m, label]) => (
            <Button
              key={m}
              type="button"
              size="xs"
              variant={mode === m ? "secondary" : "ghost"}
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
            >
              {label}
            </Button>
          ))}
        </div>
      }
    >
      {attempts === null ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : shown.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No saved attempts in this range. From now on the best attempt of every
          round is kept here (up to 300 per drill), newest first.
        </p>
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-2">
          {shown.map((a) => (
            <li key={a.id ?? a.t}>
              <button
                type="button"
                onClick={() => onReplay(a)}
                className={cn(
                  "group block w-full border border-border text-left transition-colors hover:border-foreground/40"
                )}
                title="Play this attempt back"
              >
                <Thumb attempt={a} className="block aspect-square w-full" />
                <span className="flex justify-between gap-1 border-t border-border px-1.5 py-1 text-[11px]">
                  <span className="text-muted-foreground">
                    {shortDate(a.t)}
                  </span>
                  <span className="font-mono font-medium tabular-nums">
                    {a.score}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}

function ReplayScreen({
  id,
  attempt,
}: {
  id: ExerciseId
  attempt: StoredAttempt
}) {
  const { Replay } = getExercise(id)
  return (
    <div className="flex h-full min-h-[24rem] flex-col gap-2">
      <p className="text-xs text-muted-foreground">
        {dateTime(attempt.t)} · Elo {attempt.elo} ·{" "}
        {attempt.passed ? "passed" : "missed"} the bar. Long pauses are
        shortened.
      </p>
      <Replay attempt={attempt} className="min-h-0 flex-1" />
    </div>
  )
}
