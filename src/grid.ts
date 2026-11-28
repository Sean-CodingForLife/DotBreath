import type { Config, Dot, GridLayout } from './types'
import { patternContains } from './patterns'

export function hash01(n: number): number {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453
  return x - Math.floor(x)
}

export function buildGrid(config: Config): GridLayout {
  const cols = Math.max(2, Math.round(config.grid.cols))
  const rows = Math.max(2, Math.round(config.grid.rows))
  const cx = (cols - 1) / 2
  const cy = (rows - 1) / 2
  const ax = Math.max(cx, 1)
  const ay = Math.max(cy, 1)
  const seed = config.motion.seed
  const dots: Dot[] = []
  let activeCount = 0

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const nx = (x - cx) / ax
      const ny = (y - cy) / ay
      const r = Math.hypot(nx, ny)
      const theta = (Math.atan2(ny, nx) / (Math.PI * 2) + 1) % 1
      const maskAllows = config.grid.mask === 'circle' ? r <= 1.001 : true
      const patternAllows = patternContains(config.grid.pattern, x, y, cols, rows)
      const active = maskAllows && patternAllows
      if (active) activeCount++
      dots.push({
        x,
        y,
        nx,
        ny,
        r,
        theta,
        index: y * cols + x,
        seed: hash01(x * 73856093 + y * 19349663 + seed * 83492791),
        active,
      })
    }
  }

  return { cols, rows, dots, activeCount }
}

export function findDotAtPoint(
  grid: GridLayout,
  point: { x: number; y: number },
  width: number,
  height: number,
  padding: number,
): Dot | null {
  const field = Math.min(width, height) * (1 - padding * 2)
  const cell = field / Math.max(grid.cols, grid.rows)
  const cx = width / 2
  const cy = height / 2
  let best: Dot | null = null
  let bestDist = Infinity

  for (const dot of grid.dots) {
    if (!dot.active) continue
    const dx = cx + (dot.x - (grid.cols - 1) / 2) * cell - point.x
    const dy = cy + (dot.y - (grid.rows - 1) / 2) * cell - point.y
    const d = dx * dx + dy * dy
    if (d < bestDist) {
      bestDist = d
      best = dot
    }
  }

  if (!best) return null
  const threshold = Math.max(cell * 0.62, 7)
  return bestDist <= threshold * threshold ? best : null
}

export function cellMetrics(
  grid: GridLayout,
  width: number,
  height: number,
  padding: number,
): { cell: number; cx: number; cy: number } {
  const field = Math.min(width, height) * (1 - padding * 2)
  return {
    cell: field / Math.max(grid.cols, grid.rows),
    cx: width / 2,
    cy: height / 2,
  }
}
