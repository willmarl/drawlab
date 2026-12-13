import { RiLineChartLine } from "@remixicon/react"
import { useMemo, useRef, useState } from "react"

import { Button } from "@/components/ui/button"
import { EXERCISES } from "@/exercises/registry"
import { ProgressDialog } from "@/progress/ProgressDialog"
import { cn } from "cn"

import { downloadBackup, parseBackup, restoreBackup } from "./backup"
import { usePractice } from "./context"
import { duration } from "./format"
import { dayKey, practiceStreak } from "./log"
import { DAILY_MINUTES, planDaily, type PlannedDrill } from "./plan"

const REASON: Record<PlannedDrill["reason"], string> = {
  new: "not practised yet",
  overdue: "overdue",
  due: "due today",
  struggling: "struggling lately",
  review: "extra review",
}

/** Sidebar entry point: placement test, daily practice, progress backup. */
export function PracticeCard({ className }: { className?: string }) {
  const p = usePractice()
  const today = dayKey()
  const plan = useMemo(
    () =>
      planDaily(
        p.log,
        EXERCISES.map((e) => e.id),
        today,
        p.minutes
      ),
    [p.log, today, p.minutes]
  )
  const streak = practiceStreak(p.log, today)
  const todaySeconds = p.log.seconds[today] ?? 0
  const active = p.session && !p.session.done

  return (
    <section
      className={cn(
        "space-y-2.5 rounded-none border border-sidebar-border bg-background/40 p-3 text-xs",
        className
      )}
    >
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-sm font-medium">Practice</p>
        <p className="text-muted-foreground tabular-nums">
          {todaySeconds > 0
            ? `Today ${duration(todaySeconds)}`
            : "Not yet today"}
          {streak > 1 ? ` · ${streak}-day streak` : ""}
        </p>
      </div>

      {active ? (
        <p className="text-muted-foreground">
          {p.session!.kind === "placement"
            ? "Placement test"
            : "Daily practice"}{" "}
          in progress; see the bar above the canvas.
        </p>
      ) : (
        <>
          {!p.log.placedAt ? (
            <div className="space-y-1.5">
              <p className="text-muted-foreground">
                New here? The placement test runs every drill briefly (about 5
                min) so each one starts near your level.
              </p>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={p.startPlacement}
              >
                Take the placement test
              </Button>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <div className="flex gap-0.5" role="group" aria-label="Minutes">
              {DAILY_MINUTES.map((m) => (
                <Button
                  key={m}
                  type="button"
                  size="xs"
                  variant={p.minutes === m ? "secondary" : "ghost"}
                  className="flex-1"
                  onClick={() => p.setMinutes(m)}
                  aria-pressed={p.minutes === m}
                >
                  {m}m
                </Button>
              ))}
            </div>
            <Button type="button" className="w-full" onClick={p.startDaily}>
              Start {p.minutes}-minute practice
            </Button>
            <div className="flex flex-wrap items-center gap-1">
              <span className="mr-1 text-muted-foreground">Today:</span>
              {plan.map((d) => {
                const e = EXERCISES.find((x) => x.id === d.id)!
                return (
                  <span key={d.id} title={`${e.title}: ${REASON[d.reason]}`}>
                    <e.Icon className="size-6" />
                  </span>
                )
              })}
            </div>
          </div>
        </>
      )}

      <ProgressButton />
      <BackupRow />
    </section>
  )
}

function ProgressButton() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="w-full"
        onClick={() => setOpen(true)}
      >
        <RiLineChartLine data-icon="inline-start" />
        View progress
      </Button>
      <ProgressDialog open={open} onOpenChange={setOpen} />
    </>
  )
}

function BackupRow() {
  const input = useRef<HTMLInputElement>(null)

  const onFile = async (file: File) => {
    try {
      const backup = parseBackup(await file.text())
      const when = backup.exportedAt
        ? new Date(backup.exportedAt).toLocaleString()
        : "an unknown date"
      const saved = backup.attempts.length
      const ok = window.confirm(
        `Replace all progress in this browser with the backup from ${when}` +
          ` (${saved.toLocaleString()} saved attempt${saved === 1 ? "" : "s"})?` +
          " Your current progress here will be overwritten."
      )
      if (ok) {
        await restoreBackup(backup)
        window.location.reload()
      }
    } catch (err) {
      window.alert(err instanceof Error ? err.message : String(err))
    }
  }

  return (
    <div className="flex items-center gap-1 border-t border-sidebar-border pt-2 text-muted-foreground">
      <span className="mr-auto">Progress file</span>
      <Button
        type="button"
        size="xs"
        variant="ghost"
        onClick={() => {
          downloadBackup().catch((err: unknown) =>
            window.alert(err instanceof Error ? err.message : String(err))
          )
        }}
      >
        Export
      </Button>
      <Button
        type="button"
        size="xs"
        variant="ghost"
        onClick={() => input.current?.click()}
      >
        Import
      </Button>
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ""
          if (file) {
            void onFile(file)
          }
        }}
      />
    </div>
  )
}
