import type { GridPattern } from './types'

type Point = [number, number]
type PatternContains = (x: number, y: number, scale: number) => boolean

interface PatternDef {
  name: string
  nameEn: string
  contains: PatternContains
}

const inCircle = (x: number, y: number, cx: number, cy: number, radius: number): boolean =>
  Math.hypot(x - cx, y - cy) <= radius

const inEllipse = (
  x: number,
  y: number,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
): boolean => Math.hypot((x - cx) / rx, (y - cy) / ry) <= 1

const polygon = (points: Point[], scale = 1): Point[] =>
  points.map(([x, y]) => [x * scale, y * scale])

const inPolygon = (x: number, y: number, points: Point[]): boolean => {
  let inside = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i]
    const [xj, yj] = points[j]
    const intersects =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi
    if (intersects) inside = !inside
  }
  return inside
}

const heart = polygon(
  [
    [-0.92, 0.18],
    [-0.78, -0.28],
    [-0.42, -0.72],
    [0, -0.42],
    [0.42, -0.72],
    [0.78, -0.28],
    [0.92, 0.18],
    [0.56, 0.62],
    [0, 0.92],
    [-0.56, 0.62],
  ],
  0.44,
)

const star = polygon(
  Array.from({ length: 10 }, (_, index) => {
    const angle = -Math.PI / 2 + (index * Math.PI) / 5
    const radius = index % 2 === 0 ? 0.96 : 0.4
    return [Math.cos(angle) * radius, Math.sin(angle) * radius] as Point
  }),
  0.44,
)

const bolt = polygon(
  [
    [-0.18, -0.96],
    [0.56, -0.96],
    [0.12, -0.14],
    [0.62, -0.14],
    [-0.4, 0.96],
    [-0.1, 0.18],
    [-0.6, 0.18],
  ],
  0.44,
)

const check = polygon(
  [
    [-0.42, 0.02],
    [-0.2, 0.24],
    [0.32, -0.32],
    [0.48, -0.16],
    [-0.2, 0.52],
    [-0.56, 0.18],
  ],
  0.75,
)

const inCross = (x: number, y: number, scale: number): boolean => {
  const ax = Math.abs(x)
  const ay = Math.abs(y)
  const halfWidth = Math.max(0.06, 0.9 / scale)
  return Math.max(ax, ay) <= 0.42 && Math.abs(ax - ay) <= halfWidth
}

const musicBeam = polygon(
  [
    [-0.12, -0.36],
    [0.34, -0.36],
    [0.34, -0.2],
    [-0.12, -0.2],
  ],
  1,
)

const LOW_RES_PATTERNS: Record<Exclude<GridPattern, 'none'>, string[]> = {
  heart: [
    '........',
    '.██..██.',
    '████████',
    '████████',
    '.██████.',
    '..████..',
    '...██...',
    '........',
  ],
  star: [
    '...██...',
    '..████..',
    '████████',
    '.██████.',
    '..████..',
    '.██..██.',
    '██....██',
    '........',
  ],
  moon: [
    '..████..',
    '.██.....',
    '██......',
    '██......',
    '██......',
    '██......',
    '.██.....',
    '..████..',
  ],
  bolt: [
    '....██..',
    '...██...',
    '..██....',
    '.████...',
    '...██...',
    '..██....',
    '.██.....',
    '██......',
  ],
  smile: [
    '..████..',
    '.██████.',
    '██....██',
    '██.██.██',
    '████████',
    '██.██.██',
    '.██████.',
    '..████..',
  ],
  music: [
    '.....██.',
    '.....██.',
    '.....██.',
    '..██████',
    '..██.██.',
    '..██..██',
    '.██...██',
    '........',
  ],
  check: [
    '........',
    '......██',
    '.....██.',
    '....██..',
    '.████...',
    '..██....',
    '........',
    '........',
  ],
  cross: [
    '........',
    '.██..██.',
    '.██..██.',
    '..████..',
    '..████..',
    '.██..██.',
    '.██..██.',
    '........',
  ],
}

export const PATTERNS: Record<Exclude<GridPattern, 'none'>, PatternDef> = {
  heart: {
    name: '爱心',
    nameEn: 'Heart',
    contains: (x, y) => inPolygon(x, y, heart),
  },
  star: {
    name: '星星',
    nameEn: 'Star',
    contains: (x, y) => inPolygon(x, y, star),
  },
  moon: {
    name: '月亮',
    nameEn: 'Moon',
    contains: (x, y) => inCircle(x, y, 0, 0, 0.38) && !inCircle(x, y, 0.16, -0.08, 0.34),
  },
  bolt: {
    name: '闪电',
    nameEn: 'Bolt',
    contains: (x, y) => inPolygon(x, y, bolt),
  },
  smile: {
    name: '笑脸',
    nameEn: 'Smile',
    contains: (x, y) => {
      if (!inCircle(x, y, 0, 0, 0.38)) return false
      if (inCircle(x, y, -0.13, -0.1, 0.045) || inCircle(x, y, 0.13, -0.1, 0.045)) {
        return false
      }
      const mouth =
        y > 0.015 && Math.abs(Math.hypot(x / 0.29, (y - 0.015) / 0.22) - 1) < 0.14
      return !mouth
    },
  },
  music: {
    name: '音符',
    nameEn: 'Music',
    contains: (x, y) =>
      inEllipse(x, y, -0.2, 0.23, 0.12, 0.075) ||
      inEllipse(x, y, 0.18, 0.14, 0.12, 0.075) ||
      (x >= -0.1 && x <= -0.045 && y >= -0.36 && y <= 0.23) ||
      (x >= 0.28 && x <= 0.335 && y >= -0.36 && y <= 0.14) ||
      inPolygon(x, y, musicBeam),
  },
  check: {
    name: '对',
    nameEn: 'Check',
    contains: (x, y) => inPolygon(x, y, check),
  },
  cross: {
    name: '错',
    nameEn: 'Cross',
    contains: (x, y, scale) => inCross(x, y, scale),
  },
}

export const PATTERN_LIST = (
  Object.entries(PATTERNS) as Array<[Exclude<GridPattern, 'none'>, PatternDef]>
).map(([id, pattern]) => ({ id, name: pattern.name, nameEn: pattern.nameEn }))

export function isGridPattern(value: unknown): value is GridPattern {
  return value === 'none' || (typeof value === 'string' && Object.hasOwn(PATTERNS, value))
}

export function patternContains(
  pattern: GridPattern | undefined,
  x: number,
  y: number,
  cols: number,
  rows: number,
): boolean {
  if (!pattern || pattern === 'none') return true
  if (Math.min(cols, rows) <= 8) {
    const localX = x - Math.round((cols - 8) / 2)
    const localY = y - Math.round((rows - 8) / 2)
    if (localX < 0 || localX > 7 || localY < 0 || localY > 7) return false
    return LOW_RES_PATTERNS[pattern][localY][localX] === '█'
  }
  const scale = Math.max(1, Math.min(cols, rows) - 1)
  const nx = (x - (cols - 1) / 2) / scale
  const ny = (y - (rows - 1) / 2) / scale
  return PATTERNS[pattern].contains(nx, ny, scale)
}
