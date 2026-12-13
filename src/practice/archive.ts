import type { InkPoint } from "@/drill/pen"
import type { ExerciseId } from "@/exercises/types"
import type { Point } from "@/lib/line-geometry"

/**
 * The best attempt of a round, kept for the collage and replays. Strokes are
 * stored flat to stay small: [x, y, ms since the attempt began, pressure %
 * or -1, x, y, …] per stroke.
 */
export type StoredAttempt = {
  id?: number
  drill: ExerciseId
  /** Epoch ms when the round ended. */
  t: number
  score: number
  passed: boolean
  /** Elo the round was played at. */
  elo: number
  /** Drill-space size (the canvas when it was drawn). */
  width: number
  height: number
  target: unknown
  strokes: number[][]
}

/** Attempts kept per drill; older ones are dropped. */
export const KEEP_PER_DRILL = 300
/** Points closer than this to the last kept one are dropped, px. */
const MIN_GAP = 1.5

export function encodeStrokes(strokes: InkPoint[][]): number[][] {
  const t0 = strokes[0]?.[0]?.t ?? 0
  let fallback = 0
  return strokes.map((stroke) => {
    const out: number[] = []
    let last: Point | null = null
    stroke.forEach((p, i) => {
      fallback += 8
      const isLast = i === stroke.length - 1
      if (last && !isLast && Math.hypot(p.x - last.x, p.y - last.y) < MIN_GAP) {
        return
      }
      last = p
      out.push(
        Math.round(p.x * 10) / 10,
        Math.round(p.y * 10) / 10,
        Math.round(p.t !== undefined ? p.t - t0 : fallback),
        p.p !== undefined ? Math.round(p.p * 100) : -1
      )
    })
    return out
  })
}

export function decodeStrokes(strokes: number[][]): InkPoint[][] {
  return strokes.map((flat) => {
    const out: InkPoint[] = []
    for (let i = 0; i + 3 < flat.length; i += 4) {
      const p: InkPoint = { x: flat[i]!, y: flat[i + 1]!, t: flat[i + 2]! }
      if (flat[i + 3]! >= 0) {
        p.p = flat[i + 3]! / 100
      }
      out.push(p)
    }
    return out
  })
}

// ── IndexedDB ───────────────────────────────────────────────────────────

const DB_NAME = "drawlab"
const STORE = "attempts"

let dbPromise: Promise<IDBDatabase> | null = null

function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === "undefined") {
        reject(new Error("IndexedDB is not available"))
        return
      }
      const req = indexedDB.open(DB_NAME, 1)
      req.onupgradeneeded = () => {
        const store = req.result.createObjectStore(STORE, {
          keyPath: "id",
          autoIncrement: true,
        })
        store.createIndex("drill", "drill")
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
    dbPromise.catch(() => {
      dbPromise = null
    })
  }
  return dbPromise
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
}

function all<T>(req: IDBRequest<T[]>): Promise<T[]> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

/** Save one attempt, then trim that drill to the newest KEEP_PER_DRILL. */
export async function addAttempt(attempt: StoredAttempt): Promise<void> {
  const db = await openDb()
  const tx = db.transaction(STORE, "readwrite")
  const store = tx.objectStore(STORE)
  store.add(attempt)
  const keys = await all(store.index("drill").getAllKeys(attempt.drill))
  // Keys grow with time, so the smallest are the oldest.
  const extra = keys.length - KEEP_PER_DRILL
  if (extra > 0) {
    ;(keys as number[])
      .sort((a, b) => a - b)
      .slice(0, extra)
      .forEach((k) => store.delete(k))
  }
  await done(tx)
}

/** Every saved attempt for one drill (or all drills), oldest first. */
export async function listAttempts(
  drill?: ExerciseId
): Promise<StoredAttempt[]> {
  try {
    const db = await openDb()
    const store = db.transaction(STORE).objectStore(STORE)
    const list = await all<StoredAttempt>(
      drill ? store.index("drill").getAll(drill) : store.getAll()
    )
    return list.sort((a, b) => a.t - b.t)
  } catch {
    return []
  }
}

/** Replace every saved attempt (used by import). */
export async function replaceAttempts(list: StoredAttempt[]): Promise<void> {
  const db = await openDb()
  const tx = db.transaction(STORE, "readwrite")
  const store = tx.objectStore(STORE)
  store.clear()
  for (const a of list) {
    const copy = { ...a }
    delete copy.id
    store.add(copy)
  }
  await done(tx)
}
