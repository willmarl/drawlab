import { dayKey } from "./log"

/** Everything the app saves: drill Elo/settings, practice log, seen examples… */
const isAppKey = (key: string) => key.startsWith("drawlab.") || key === "theme"

export type Backup = {
  app: "drawlab"
  version: 1
  exportedAt: string
  data: Record<string, string>
}

export function makeBackup(): Backup {
  const data: Record<string, string> = {}
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (key && isAppKey(key)) {
      data[key] = localStorage.getItem(key) ?? ""
    }
  }
  return {
    app: "drawlab",
    version: 1,
    exportedAt: new Date().toISOString(),
    data,
  }
}

export function downloadBackup(): void {
  const blob = new Blob([JSON.stringify(makeBackup(), null, 2)], {
    type: "application/json",
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = `drawlab-progress-${dayKey()}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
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
  return {
    app: "drawlab",
    version: 1,
    exportedAt: String(b.exportedAt ?? ""),
    data,
  }
}

/** Replace this browser's progress with the backup's. */
export function restoreBackup(backup: Backup): void {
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
}
