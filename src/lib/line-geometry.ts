export type Point = { x: number; y: number }

export type LineSegment = {
  start: Point
  end: Point
}

export function distance(a: Point, b: Point): number {
  const dx = a.x - b.x
  const dy = a.y - b.y
  return Math.hypot(dx, dy)
}

export function midpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/** Perpendicular distance from point P to the infinite line through A–B. */
export function pointToLineDistance(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const lenSq = dx * dx + dy * dy
  if (lenSq < 1e-9) {
    return distance(p, a)
  }
  return (
    Math.abs(dy * p.x - dx * p.y + b.x * a.y - b.y * a.x) / Math.sqrt(lenSq)
  )
}

/** Mean absolute perpendicular deviation of stroke points from ideal segment. */
export function meanPerpendicularDeviation(
  stroke: Point[],
  ideal: LineSegment
): number {
  if (stroke.length === 0) {
    return Infinity
  }
  let total = 0
  for (const p of stroke) {
    total += pointToLineDistance(p, ideal.start, ideal.end)
  }
  return total / stroke.length
}

export type SpawnOptions = {
  /** Keep the segment midpoint at canvas center; only randomize angle. */
  centered?: boolean
  padding?: number
}

/**
 * Spawn two points separated by exact `distancePx`, both inside the canvas
 * with padding. By default angle and placement are random.
 * When `centered` is true, the midpoint stays at the canvas center and only
 * the angle is randomized (dots on a circle whose diameter is the distance).
 */
export function spawnPoints(
  width: number,
  height: number,
  distancePx: number,
  options: SpawnOptions = {}
): LineSegment | null {
  const padding = options.padding ?? 32
  const usableW = width - padding * 2
  const usableH = height - padding * 2
  if (usableW <= 0 || usableH <= 0) {
    return null
  }

  const maxPossible = Math.hypot(usableW, usableH)
  let d = Math.min(distancePx, maxPossible * 0.98)
  if (d < 8) {
    return null
  }

  if (options.centered) {
    const cx = width / 2
    const cy = height / 2
    // Diameter must fit inside padded canvas for every angle
    const maxCentered =
      2 *
      Math.min(
        cx - padding,
        cy - padding,
        width - padding - cx,
        height - padding - cy
      )
    d = Math.min(d, maxCentered)
    if (d < 8) {
      return null
    }
    const half = d / 2
    const angle = Math.random() * Math.PI * 2
    const dx = Math.cos(angle) * half
    const dy = Math.sin(angle) * half
    return {
      start: { x: cx - dx, y: cy - dy },
      end: { x: cx + dx, y: cy + dy },
    }
  }

  for (let attempt = 0; attempt < 80; attempt++) {
    const angle = Math.random() * Math.PI * 2
    const start: Point = {
      x: padding + Math.random() * usableW,
      y: padding + Math.random() * usableH,
    }
    const end: Point = {
      x: start.x + Math.cos(angle) * d,
      y: start.y + Math.sin(angle) * d,
    }
    if (
      end.x >= padding &&
      end.x <= width - padding &&
      end.y >= padding &&
      end.y <= height - padding
    ) {
      return { start, end }
    }
  }

  // Fallback: place along the longer axis centered as well as possible
  const cx = width / 2
  const cy = height / 2
  const half = d / 2
  if (usableW >= usableH) {
    return {
      start: { x: clamp(cx - half, padding, width - padding), y: cy },
      end: { x: clamp(cx + half, padding, width - padding), y: cy },
    }
  }
  return {
    start: { x: cx, y: clamp(cy - half, padding, height - padding) },
    end: { x: cx, y: clamp(cy + half, padding, height - padding) },
  }
}

export function shortSide(width: number, height: number): number {
  return Math.min(width, height)
}

/** True if the polygon turns the same way at every corner. */
export function isConvex(corners: Point[]): boolean {
  const n = corners.length
  let sign = 0
  for (let i = 0; i < n; i++) {
    const a = corners[i]!
    const b = corners[(i + 1) % n]!
    const c = corners[(i + 2) % n]!
    const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x)
    if (Math.abs(cross) < 1e-6) {
      continue
    }
    const s = cross > 0 ? 1 : -1
    if (sign === 0) {
      sign = s
    } else if (s !== sign) {
      return false
    }
  }
  return sign !== 0
}
