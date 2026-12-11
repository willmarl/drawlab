import type { Point } from "./line-geometry"

export type Placement = {
  /** Map a local-space point to canvas space. */
  map: (p: Point) => Point
  /** Uniform scale applied (≤ 1 when the shape had to shrink to fit). */
  scale: number
}

export function rotatePoint(p: Point, angle: number): Point {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c }
}

/**
 * Fit a shape given in local space (any origin) onto the canvas: shrink it if
 * its bounding box does not fit inside the padding, then centre it or drop it
 * at a random spot where it fits.
 */
export function placeLocal(
  points: Point[],
  opts: { width: number; height: number; padding: number; centered: boolean }
): Placement | null {
  const { width, height, padding, centered } = opts
  const usableW = width - padding * 2
  const usableH = height - padding * 2
  if (points.length === 0 || usableW < 40 || usableH < 40) {
    return null
  }
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const p of points) {
    minX = Math.min(minX, p.x)
    minY = Math.min(minY, p.y)
    maxX = Math.max(maxX, p.x)
    maxY = Math.max(maxY, p.y)
  }
  const w = Math.max(maxX - minX, 1e-6)
  const h = Math.max(maxY - minY, 1e-6)
  const scale = Math.min(1, usableW / w, usableH / h)
  const midX = (minX + maxX) / 2
  const midY = (minY + maxY) / 2
  const halfW = (w * scale) / 2
  const halfH = (h * scale) / 2
  const origin = centered
    ? { x: width / 2, y: height / 2 }
    : {
        x: padding + halfW + Math.random() * Math.max(0, usableW - halfW * 2),
        y: padding + halfH + Math.random() * Math.max(0, usableH - halfH * 2),
      }
  return {
    scale,
    map: (p) => ({
      x: (p.x - midX) * scale + origin.x,
      y: (p.y - midY) * scale + origin.y,
    }),
  }
}

export function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min)
}
