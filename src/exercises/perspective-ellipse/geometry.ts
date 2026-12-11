import { clamp, distance, type Point } from "@/lib/line-geometry"

/** A square and its inscribed circle after a perspective projection. */
export type PerspectiveEllipse = {
  corners: [Point, Point, Point, Point]
  /** Projected circle, sampled in order and not closed (first point is not repeated). */
  curve: Point[]
}

type Vec3 = { x: number; y: number; z: number }

type View = {
  roll: number
  pitch: number
  yaw: number
  /** Camera distance in front of the plane. Smaller is a stronger taper. */
  distance: number
}

const SOURCE_CORNERS: [number, number][] = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
]

function rotX(p: Vec3, angle: number): Vec3 {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  return { x: p.x, y: p.y * c - p.z * s, z: p.y * s + p.z * c }
}

function rotY(p: Vec3, angle: number): Vec3 {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  return { x: p.x * c + p.z * s, y: p.y, z: -p.x * s + p.z * c }
}

function rotZ(p: Vec3, angle: number): Vec3 {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c, z: p.z }
}

/** Homography of the plane z = 0 through a tilted camera, then perspective divide. */
function projectPlane(x: number, y: number, view: View): Point | null {
  let p: Vec3 = { x, y, z: 0 }
  p = rotZ(p, view.roll)
  p = rotX(p, view.pitch)
  p = rotY(p, view.yaw)
  const z = p.z + view.distance
  if (z < 0.45) {
    return null
  }
  return { x: p.x / z, y: p.y / z }
}

function isConvex(corners: Point[]): boolean {
  let sign = 0
  for (let i = 0; i < corners.length; i++) {
    const a = corners[i]!
    const b = corners[(i + 1) % corners.length]!
    const c = corners[(i + 2) % corners.length]!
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

function bounds(points: Point[]) {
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
  return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY }
}

/** How much opposite edges differ. 1 is a flat, untilted view. */
function edgeTaper(corners: Point[]): number {
  const lens = corners.map((p, i) =>
    distance(p, corners[(i + 1) % corners.length]!)
  )
  const pair = (a: number, b: number) =>
    Math.max(a, b) / Math.max(1e-6, Math.min(a, b))
  return Math.max(pair(lens[0]!, lens[2]!), pair(lens[1]!, lens[3]!))
}

export function curveLength(curve: Point[]): number {
  if (curve.length < 2) {
    return 0
  }
  let total = 0
  for (let i = 0; i < curve.length; i++) {
    total += distance(curve[i]!, curve[(i + 1) % curve.length]!)
  }
  return total
}

export type SpawnPerspectiveOptions = {
  centered?: boolean
  padding?: number
}

/**
 * Project a square and its inscribed circle into the canvas.
 * Tilt stays in a band that reads as 3D without turning the circle into a sliver.
 * `sizePx` is the target length of the quad's longer screen side.
 */
export function spawnPerspectiveEllipse(
  width: number,
  height: number,
  sizePx: number,
  options: SpawnPerspectiveOptions = {}
): PerspectiveEllipse | null {
  const padding = options.padding ?? 36
  const usableW = width - padding * 2
  const usableH = height - padding * 2
  if (usableW < 48 || usableH < 48) {
    return null
  }

  const major = clamp(sizePx, 64, Math.min(usableW, usableH) * 0.9)
  if (major < 48) {
    return null
  }

  for (let attempt = 0; attempt < 80; attempt++) {
    const view: View = {
      roll: Math.random() * Math.PI * 2,
      pitch:
        (((32 + Math.random() * 22) * Math.PI) / 180) *
        (Math.random() < 0.5 ? 1 : -1),
      yaw: ((Math.random() * 44 - 22) * Math.PI) / 180,
      distance: 2.5 + Math.random() * 1.3,
    }

    const rawCorners: Point[] = []
    let failed = false
    for (const [x, y] of SOURCE_CORNERS) {
      const p = projectPlane(x, y, view)
      if (!p) {
        failed = true
        break
      }
      rawCorners.push(p)
    }
    if (failed || rawCorners.length !== 4 || !isConvex(rawCorners)) {
      continue
    }
    if (edgeTaper(rawCorners) < 1.16) {
      continue
    }

    const rawCurve: Point[] = []
    const samples = 96
    for (let i = 0; i < samples; i++) {
      const t = (i / samples) * Math.PI * 2
      const p = projectPlane(Math.cos(t), Math.sin(t), view)
      if (!p) {
        failed = true
        break
      }
      rawCurve.push(p)
    }
    if (failed) {
      continue
    }

    const curveBox = bounds(rawCurve)
    const curveAspect =
      Math.min(curveBox.w, curveBox.h) / Math.max(curveBox.w, curveBox.h, 1e-6)
    if (curveAspect < 0.5) {
      continue
    }

    const box = bounds(rawCorners)
    if (box.w < 1e-4 || box.h < 1e-4) {
      continue
    }

    let scale = major / Math.max(box.w, box.h)
    let halfW = (box.w * scale) / 2
    let halfH = (box.h * scale) / 2
    const fit = Math.min(usableW / 2 / halfW, usableH / 2 / halfH, 1)
    scale *= fit
    halfW = (box.w * scale) / 2
    halfH = (box.h * scale) / 2
    if (Math.max(box.w, box.h) * scale < 48) {
      continue
    }

    const midX = (box.minX + box.maxX) / 2
    const midY = (box.minY + box.maxY) / 2
    const origin = options.centered
      ? { x: width / 2, y: height / 2 }
      : {
          x: padding + halfW + Math.random() * Math.max(1, usableW - halfW * 2),
          y: padding + halfH + Math.random() * Math.max(1, usableH - halfH * 2),
        }

    const map = (p: Point): Point => ({
      x: (p.x - midX) * scale + origin.x,
      y: (p.y - midY) * scale + origin.y,
    })

    return {
      corners: rawCorners.map(map) as [Point, Point, Point, Point],
      curve: rawCurve.map(map),
    }
  }

  return null
}
