import {
  clamp,
  distance,
  type LineSegment,
  type Point,
} from "@/lib/line-geometry"

export type Quad = {
  /** Corners in cyclic order */
  corners: [Point, Point, Point, Point]
}

export function quadEdges(quad: Quad): LineSegment[] {
  const [a, b, c, d] = quad.corners
  return [
    { start: a, end: b },
    { start: b, end: c },
    { start: c, end: d },
    { start: d, end: a },
  ]
}

/** Both corner-to-corner diagonals (0→2 and 1→3). */
export function quadDiagonals(quad: Quad): LineSegment[] {
  const [a, b, c, d] = quad.corners
  return [
    { start: a, end: c },
    { start: b, end: d },
  ]
}

export function averageSideLength(quad: Quad): number {
  const edges = quadEdges(quad)
  const total = edges.reduce((sum, e) => sum + distance(e.start, e.end), 0)
  return total / edges.length
}

function centroid(points: Point[]): Point {
  const n = points.length || 1
  let x = 0
  let y = 0
  for (const p of points) {
    x += p.x
    y += p.y
  }
  return { x: x / n, y: y / n }
}

function rotate(p: Point, angle: number): Point {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c }
}

function isConvex(corners: Point[]): boolean {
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

function withinBounds(
  points: Point[],
  width: number,
  height: number,
  padding: number
): boolean {
  return points.every(
    (p) =>
      p.x >= padding &&
      p.x <= width - padding &&
      p.y >= padding &&
      p.y <= height - padding
  )
}

export type SpawnQuadOptions = {
  centered?: boolean
  padding?: number
}

/**
 * Spawn a convex irregular quad. `sizePx` is the target average side length
 * (difficulty). When centered, the centroid stays at the canvas center.
 */
export function spawnUnevenQuad(
  width: number,
  height: number,
  sizePx: number,
  options: SpawnQuadOptions = {}
): Quad | null {
  const padding = options.padding ?? 32
  const usableW = width - padding * 2
  const usableH = height - padding * 2
  if (usableW < 40 || usableH < 40) {
    return null
  }

  const maxFit = Math.min(usableW, usableH) * 0.92
  const target = Math.min(Math.max(sizePx, 24), maxFit)
  if (target < 24) {
    return null
  }

  for (let attempt = 0; attempt < 100; attempt++) {
    // Unit square corners, then stretch unevenly + jitter
    const sx = 0.75 + Math.random() * 0.55
    const sy = 0.75 + Math.random() * 0.55
    const skewX = (Math.random() - 0.5) * 0.45
    const skewY = (Math.random() - 0.5) * 0.45
    const half = target / 2

    let local: Point[] = [
      { x: -half * sx + skewX * half, y: -half * sy },
      { x: half * sx, y: -half * sy + skewY * half },
      { x: half * sx - skewX * half * 0.6, y: half * sy },
      { x: -half * sx, y: half * sy - skewY * half * 0.6 },
    ]

    // Corner jitter so it isn't a tidy parallelogram
    local = local.map((p) => ({
      x: p.x + (Math.random() - 0.5) * target * 0.12,
      y: p.y + (Math.random() - 0.5) * target * 0.12,
    }))

    if (!isConvex(local)) {
      continue
    }

    const angle = Math.random() * Math.PI * 2
    local = local.map((p) => rotate(p, angle))

    // Scale to match target average side length
    const temp: Quad = {
      corners: [local[0]!, local[1]!, local[2]!, local[3]!],
    }
    const avg = averageSideLength(temp)
    if (avg < 1) {
      continue
    }
    const scale = target / avg
    local = local.map((p) => ({ x: p.x * scale, y: p.y * scale }))

    const c = centroid(local)
    let origin: Point
    if (options.centered) {
      origin = { x: width / 2, y: height / 2 }
    } else {
      const bbox = {
        minX: Math.min(...local.map((p) => p.x)),
        maxX: Math.max(...local.map((p) => p.x)),
        minY: Math.min(...local.map((p) => p.y)),
        maxY: Math.max(...local.map((p) => p.y)),
      }
      const bw = bbox.maxX - bbox.minX
      const bh = bbox.maxY - bbox.minY
      origin = {
        x: padding + bw / 2 + Math.random() * Math.max(1, usableW - bw),
        y: padding + bh / 2 + Math.random() * Math.max(1, usableH - bh),
      }
    }

    const corners = local.map((p) => ({
      x: p.x - c.x + origin.x,
      y: p.y - c.y + origin.y,
    })) as [Point, Point, Point, Point]

    if (!withinBounds(corners, width, height, padding)) {
      // Shrink toward center and retry placement once for this shape
      if (options.centered) {
        const shrink = 0.92
        const shrunk = local.map((p) => ({
          x: p.x * shrink,
          y: p.y * shrink,
        }))
        const sc = centroid(shrunk)
        const corners2 = shrunk.map((p) => ({
          x: p.x - sc.x + width / 2,
          y: p.y - sc.y + height / 2,
        })) as [Point, Point, Point, Point]
        if (
          isConvex(corners2) &&
          withinBounds(corners2, width, height, padding)
        ) {
          return { corners: corners2 }
        }
      }
      continue
    }

    if (!isConvex(corners)) {
      continue
    }

    return { corners }
  }

  // Deterministic fallback: trapezoid at center
  const cx = width / 2
  const cy = height / 2
  const h = clamp(target * 0.45, 20, Math.min(usableW, usableH) / 2 - 4)
  const top = h * 0.7
  const bottom = h
  return {
    corners: [
      { x: cx - top, y: cy - h },
      { x: cx + top * 0.85, y: cy - h * 0.9 },
      { x: cx + bottom, y: cy + h * 0.85 },
      { x: cx - bottom * 0.9, y: cy + h },
    ],
  }
}
