import { useEffect, type CSSProperties } from "react"

import type { Point } from "@/lib/line-geometry"

/**
 * Best-effort OS cursor hide for pen/touch.
 *
 * KDE Plasma/KWin (Wayland) still draws the system pointer beside the brush
 * ring — confirmed; not fixable from the page. Already tried: `cursor: none`,
 * data-URL cursor, PNG file cursor, html/body + !important. Do not retry.
 * See `.cursor/rules/stylus-cursor.mdc`.
 */
const CURSOR_NONE_URL = `${import.meta.env.BASE_URL}cursor-none.png`

export const HIDDEN_CURSOR: NonNullable<CSSProperties["cursor"]> =
  `url("${CURSOR_NONE_URL}") 0 0, none`

const HIDE_CLASS = "drawlab-hide-system-cursor"

/** Best-effort hide; ineffective on some Plasma/KWin tablet setups. */
export function useHiddenSystemCursor(active: boolean) {
  useEffect(() => {
    if (!active) {
      return
    }
    const root = document.documentElement
    const body = document.body
    root.classList.add(HIDE_CLASS)
    body.classList.add(HIDE_CLASS)
    const prevRoot = root.style.cursor
    const prevBody = body.style.cursor
    root.style.setProperty("cursor", HIDDEN_CURSOR, "important")
    body.style.setProperty("cursor", HIDDEN_CURSOR, "important")
    return () => {
      root.classList.remove(HIDE_CLASS)
      body.classList.remove(HIDE_CLASS)
      root.style.cursor = prevRoot
      body.style.cursor = prevBody
    }
  }, [active])
}

/** Krita-style thin ring used for stylus / pen pointers. */
export function BrushCursor({
  point,
  visible,
  size = 16,
}: {
  point: Point | null
  visible: boolean
  /** Outer diameter in CSS pixels */
  size?: number
}) {
  if (!visible || !point) {
    return null
  }

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute z-10 rounded-full border border-foreground/80"
      style={{
        width: size,
        height: size,
        left: point.x,
        top: point.y,
        transform: "translate(-50%, -50%)",
        boxShadow:
          "0 0 0 1px color-mix(in oklab, var(--background) 70%, transparent)",
      }}
    />
  )
}

export type PointerKind = "mouse" | "pen" | "touch"

export function pointerKindFromEvent(
  event: Pick<PointerEvent, "pointerType">
): PointerKind {
  if (event.pointerType === "pen") {
    return "pen"
  }
  if (event.pointerType === "touch") {
    return "touch"
  }
  return "mouse"
}
