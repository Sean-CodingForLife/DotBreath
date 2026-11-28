import { describe, expect, it } from 'vitest'
import { DEFAULT_CONFIG } from '../src/config'
import { buildGrid } from '../src/grid'
import { cloneConfig } from '../src/presets'

describe('buildGrid', () => {
  it('changes per-dot seeds when the motion seed changes', () => {
    const config = cloneConfig(DEFAULT_CONFIG)
    const before = buildGrid(config)
    config.motion.seed++
    const after = buildGrid(config)
    expect(after.dots.map((dot) => dot.seed)).not.toEqual(before.dots.map((dot) => dot.seed))
  })

  it('keeps inactive dots outside a circular mask', () => {
    const config = cloneConfig(DEFAULT_CONFIG)
    config.grid.mask = 'circle'
    const grid = buildGrid(config)
    expect(grid.activeCount).toBeGreaterThan(0)
    expect(grid.activeCount).toBeLessThan(grid.dots.length)
    expect(grid.dots.filter((dot) => !dot.active).every((dot) => dot.r > 1.001)).toBe(true)
  })
})
