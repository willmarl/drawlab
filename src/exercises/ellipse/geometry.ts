import { clamp, type Point } from "@/lib/line-geometry"

export type EllipseTarget = {
  center: Point
  /** Half-axis along local x. The oval touches the left and right of the box. */
  rx: number
  /** Half-axis along local y. The oval touches the top and bottom of the box. */
  ry: number
  /** Rotation of the local x axis, radians. */
  angle: number
}

/**
 * Minor/major axis ratio. 1 is a circle; the floor is a medium oval,
 * not a long skinny one.
 */
const MIN_ASPECT = 0.7
const MAX_ASPECT = 1

export type SpawnEllipseOptions = {
  centered?: boolean
  padding?: number
}

export function ellipseCircumference(rx: number, ry: number): number {
  const a = Math.max(rx, ry)
  const b = Math.min(rx, ry)
  return Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)))
}

export function ellipsePoint(target: EllipseTarget, t: number): Point {
  const c = Math.cos(target.angle)
  const s = Math.sin(target.angle)
  const x = target.rx * Math.cos(t)
  const y = target.ry * Math.sin(t)
  return {
    x: target.center.x + x * c - y * s,
    y: target.center.y + x * s + y * c,
  }
}

export function sampleEllipse(target: EllipseTarget, count = 96): Point[] {
  const points: Point[] = []
  for (let i = 0; i < count; i++) {
    points.push(ellipsePoint(target, (i / count) * Math.PI * 2))
  }
  return points
}

/** Corners of the bounding rectangle, cyclic order. */
export function ellipseRectCorners(
  target: EllipseTarget
): [Point, Point, Point, Point] {
  const c = Math.cos(target.angle)
  const s = Math.sin(target.angle)
  const toWorld = (x: number, y: number): Point => ({
    x: target.center.x + x * c - y * s,
    y: target.center.y + x * s + y * c,
  })
  return [
    toWorld(-target.rx, -target.ry),
    toWorld(target.rx, -target.ry),
    toWorld(target.rx, target.ry),
    toWorld(-target.rx, target.ry),
  ]
}

function aabbHalf(
  rx: number,
  ry: number,
  angle: number
): { hx: number; hy: number } {
  const c = Math.abs(Math.cos(angle))
  const s = Math.abs(Math.sin(angle))
  return {
    hx: rx * c + ry * s,
    hy: rx * s + ry * c,
  }
}

/**
 * Spawn a rotated box and the oval inscribed in it.
 * `sizePx` is the target length of the longer side. Aspect stays in a
 * narrow band so the result is a circle or a small-to-medium oval.
 */
export function spawnEllipse(
  width: number,
  height: number,
  sizePx: number,
  options: SpawnEllipseOptions = {}
): EllipseTarget | null {
  const padding = options.padding ?? 36
  const usableW = width - padding * 2
  const usableH = height - padding * 2
  if (usableW < 48 || usableH < 48) {
    return null
  }

  const maxMajor = Math.min(usableW, usableH) * 0.92
  const major = clamp(sizePx, 56, maxMajor)
  if (major < 48) {
    return null
  }

  const aspect = MIN_ASPECT + Math.random() * (MAX_ASPECT - MIN_ASPECT)
  let rx = major / 2
  let ry = (major * aspect) / 2
  const angle = Math.random() * Math.PI

  let { hx, hy } = aabbHalf(rx, ry, angle)
  const fit = Math.min((usableW / 2) / hx, (usableH / 2) / hy, 1)
  rx *= fit
  ry *= fit
  hx *= fit
  hy *= fit

  if (Math.max(rx, ry) * 2 < 40) {
    return null
  }

  let center: Point
  if (options.centered) {
    center = { x: width / 2, y: height / 2 }
  } else {
    const minX = padding + hx
    const maxX = width - padding - hx
    const minY = padding + hy
    const maxY = height - padding - hy
    center = {
      x: minX + Math.random() * Math.max(1, maxX - minX),
      y: minY + Math.random() * Math.max(1, maxY - minY),
    }
  }

  return { center, rx, ry, angle }
}
