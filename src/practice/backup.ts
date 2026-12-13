import { listAttempts, replaceAttempts, type StoredAttempt } from "./archive"
import { dayKey } from "./log"

/** Everything the app saves: drill Elo/settings, practice log, seen examples… */
const isAppKey = (key: string) => key.startsWith("drawlab.") || key === "theme"

/**
 * Version 1 had only the saved settings and log; version 2 adds the saved
 * attempts (collage and replays).
 */
export type Backup = {
  app: "drawlab"
  version: 1 | 2
  exportedAt: string
  data: Record<string, string>
  attempts: StoredAttempt[]
}

export async function makeBackup(): Promise<Backup> {
  const data: Record<string, string> = {}
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (key && isAppKey(key)) {
      data[key] = localStorage.getItem(key) ?? ""
    }
  }
  const attempts = (await listAttempts()).map((a) => {
    const copy = { ...a }
    delete copy.id
    return copy
  })
  return {
    app: "drawlab",
    version: 2,
    exportedAt: new Date().toISOString(),
    data,
    attempts,
  }
}

export async function downloadBackup(): Promise<void> {
  const blob = new Blob([JSON.stringify(await makeBackup())], {
    type: "application/json",
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = `drawlab-progress-${dayKey()}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const isNum = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v)

/** Keep only attempts shaped like ours; anything else in the file is dropped. */
function validAttempt(raw: unknown): raw is StoredAttempt {
  const a = raw as Partial<StoredAttempt> | null
  return Boolean(
    a &&
    typeof a.drill === "string" &&
    isNum(a.t) &&
    isNum(a.score) &&
    isNum(a.elo) &&
    isNum(a.width) &&
    isNum(a.height) &&
    typeof a.target === "object" &&
    a.target !== null &&
    Array.isArray(a.strokes) &&
    a.strokes.every((s) => Array.isArray(s) && s.every(isNum))
  )
}

/** Parse a backup file; throws a readable message if it isn't one. */
export function parseBackup(text: string): Backup {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error("That file isn't JSON.")
  }
  const b = raw as Partial<Backup>
  if (!b || b.app !== "drawlab" || typeof b.data !== "object" || !b.data) {
    throw new Error("That file isn't a Drawlab progress backup.")
  }
  const data: Record<string, string> = {}
  for (const [key, value] of Object.entries(b.data)) {
    if (isAppKey(key) && typeof value === "string") {
      data[key] = value
    }
  }
  const attempts = Array.isArray(b.attempts)
    ? b.attempts.filter(validAttempt).map((a) => ({
        ...a,
        passed: Boolean(a.passed),
      }))
    : []
  return {
    app: "drawlab",
    version: b.version === 1 ? 1 : 2,
    exportedAt: String(b.exportedAt ?? ""),
    data,
    attempts,
  }
}

/** Replace this browser's progress, saved attempts included, with the backup's. */
export async function restoreBackup(backup: Backup): Promise<void> {
  const old: string[] = []
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (key && isAppKey(key)) {
      old.push(key)
    }
  }
  for (const key of old) {
    localStorage.removeItem(key)
  }
  for (const [key, value] of Object.entries(backup.data)) {
    localStorage.setItem(key, value)
  }
  try {
    await replaceAttempts(backup.attempts)
  } catch {
    // no IndexedDB here: settings and charts still restore, attempts don't
  }
}
