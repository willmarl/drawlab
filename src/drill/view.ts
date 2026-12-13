import { useCallback, useState } from "react"

import type { Point } from "@/lib/line-geometry"

/** Tablet comforts; shared by every drill and kept between visits. */
export type TabletSettings = {
  /** View rotation, degrees clockwise. */
  rotation: number
  /** Mirror the view left–right. */
  mirror: boolean
  /** Pen pressure changes how thick your strokes look (display only). */
  pressure: boolean
  /** Only the pen draws; mouse and touch on the canvas are ignored. */
  penOnly: boolean
}

export const ROTATE_STEP = 15

const KEY = "drawlab.tablet.v1"
const DEFAULTS: TabletSettings = {
  rotation: 0,
  mirror: false,
  pressure: true,
  penOnly: false,
}

/** Wrap to -180…180. */
export function normalizeAngle(deg: number): number {
  const a = ((((Math.round(deg) + 180) % 360) + 360) % 360) - 180
  return a === -180 ? 180 : a
}

function load(): TabletSettings {
  try {
    const raw = JSON.parse(
      localStorage.getItem(KEY) ?? "{}"
    ) as Partial<TabletSettings>
    return {
      rotation: normalizeAngle(Number(raw.rotation) || 0),
      mirror: Boolean(raw.mirror),
      pressure: raw.pressure ?? DEFAULTS.pressure,
      penOnly: Boolean(raw.penOnly),
    }
  } catch {
    return DEFAULTS
  }
}

export type TabletControls = {
  tablet: TabletSettings
  setTablet: (patch: Partial<TabletSettings>) => void
  rotateBy: (deg: number) => void
}

export function useTabletSettings(): TabletControls {
  const [tablet, setState] = useState(load)
  const setTablet = useCallback((patch: Partial<TabletSettings>) => {
    setState((prev) => {
      const next = { ...prev, ...patch }
      next.rotation = normalizeAngle(next.rotation)
      try {
        localStorage.setItem(KEY, JSON.stringify(next))
      } catch {
        // storage blocked: settings last until reload
      }
      return next
    })
  }, [])
  const rotateBy = useCallback(
    (deg: number) =>
      setState((prev) => {
        const next = { ...prev, rotation: normalizeAngle(prev.rotation + deg) }
        try {
          localStorage.setItem(KEY, JSON.stringify(next))
        } catch {
          // storage blocked
        }
        return next
      }),
    []
  )
  return { tablet, setTablet, rotateBy }
}

/**
 * Maps drill space (what targets and scoring use) to the screen: mirror,
 * rotate about the canvas centre, and zoom out only as far as needed to keep
 * the target's anchor points on screen.
 */
export type View = {
  /** Canvas transform [a, b, c, d, e, f], drill → screen. */
  matrix: [number, number, number, number, number, number]
  toScreen: (p: Point) => Point
  toDrill: (p: Point) => Point
  scale: number
  identity: boolean
}

/** Keep anchors at least this far inside the screen edge, px. */
const MARGIN = 8

export function makeView(
  width: number,
  height: number,
  rotationDeg: number,
  mirror: boolean,
  anchors: Point[]
): View {
  const theta = (rotationDeg * Math.PI) / 180
  const cos = Math.cos(theta)
  const sin = Math.sin(theta)
  const fx = mirror ? -1 : 1
  const cx = width / 2
  const cy = height / 2

  // Mirror then rotate, about the centre (before any zoom).
  const turn = (p: Point): Point => {
    const x = (p.x - cx) * fx
    const y = p.y - cy
    return { x: x * cos - y * sin, y: x * sin + y * cos }
  }

  let scale = 1
  for (const a of anchors) {
    const q = turn(a)
    if (Math.abs(q.x) > 1e-6) {
      scale = Math.min(scale, (cx - MARGIN) / Math.abs(q.x))
    }
    if (Math.abs(q.y) > 1e-6) {
      scale = Math.min(scale, (cy - MARGIN) / Math.abs(q.y))
    }
  }
  scale = Math.max(0.2, Math.min(1, scale))

  // screen = C + s·R·F·(p − C)
  const a = scale * cos * fx
  const b = scale * sin * fx
  const c = -scale * sin
  const d = scale * cos
  const e = cx - a * cx - c * cy
  const f = cy - b * cx - d * cy

  const toScreen = (p: Point): Point => ({
    x: a * p.x + c * p.y + e,
    y: b * p.x + d * p.y + f,
  })
  const det = a * d - b * c
  const toDrill = (p: Point): Point => {
    const x = p.x - e
    const y = p.y - f
    return { x: (d * x - c * y) / det, y: (-b * x + a * y) / det }
  }
  return {
    matrix: [a, b, c, d, e, f],
    toScreen,
    toDrill,
    scale,
    identity: rotationDeg === 0 && !mirror && scale === 1,
  }
}
