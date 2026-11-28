import { describe, expect, it } from 'vitest'
import { DEFAULT_CONFIG } from '../src/config'
import { buildGrid } from '../src/grid'
import { PATTERN_LIST, patternContains } from '../src/patterns'
import { cloneConfig, PRESETS } from '../src/presets'
import type { GridPattern } from '../src/types'

const dimensions: Array<[number, number]> = [
  [8, 8],
  [8, 40],
  [40, 8],
  [21, 21],
  [40, 40],
]

const configFor = (pattern: GridPattern, cols = 8, rows = 8) => {
  const config = cloneConfig(DEFAULT_CONFIG)
  config.grid.cols = cols
  config.grid.rows = rows
  config.grid.mask = 'none'
  config.grid.pattern = pattern
  return config
}

const ascii = (pattern: GridPattern, size = 8): string =>
  buildGrid(configFor(pattern, size, size))
    .dots.map((dot) => (dot.active ? '██' : '  '))
    .reduce<string[]>((lines, cell, index) => {
      if (index % size === 0) lines.push('')
      lines[lines.length - 1] += cell
      return lines
    }, [])
    .join('\n')

describe('grid patterns', () => {
  it('keeps the original presets and inserts eight icon templates before stillness', () => {
    expect(PRESETS).toHaveLength(17)
    expect(PRESETS[0].id).toBe('moon-tide')
    expect(PRESETS.slice(0, 8).map((preset) => preset.id)).toEqual([
      'moon-tide',
      'cardiac',
      'stardust',
      'aurora',
      'monsoon',
      'corona',
      'neon',
      'interference',
    ])
    expect(PRESETS.slice(8, 16).map((preset) => [preset.id, preset.config.grid.pattern])).toEqual([
      ['icon-heart', 'heart'],
      ['icon-star', 'star'],
      ['icon-moon', 'moon'],
      ['icon-bolt', 'bolt'],
      ['icon-smile', 'smile'],
      ['icon-music', 'music'],
      ['icon-check', 'check'],
      ['icon-cross', 'cross'],
    ])
    expect(PRESETS[14].config.color.stops[2].c).toBe('#22C55E')
    expect(PRESETS[15].config.color.stops[2].c).toBe('#EF4444')
    expect(PRESETS[16].id).toBe('stillness')
  })

  it.each(PATTERN_LIST)('keeps $name recognizable at low resolution', ({ id }) => {
    expect(ascii(id)).toMatchSnapshot()
  })

  it.each(dimensions)('keeps a nonempty outline at %ix%i', (cols, rows) => {
    for (const { id } of PATTERN_LIST) {
      const grid = buildGrid(configFor(id, cols, rows))
      expect(grid.dots).toHaveLength(cols * rows)
      expect(grid.activeCount).toBeGreaterThan(0)
      expect(grid.activeCount).toBeLessThan(grid.dots.length)
      expect(grid.dots.map((dot) => dot.index)).toEqual(
        Array.from({ length: cols * rows }, (_, index) => index),
      )
    }
  })

  it('keeps the cross perfectly mirrored at sampled grid sizes', () => {
    for (const size of [9, 12, 16, 21, 25, 32, 40]) {
      const grid = buildGrid(configFor('cross', size, size))
      const active = (x: number, y: number) => grid.dots[y * size + x].active
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          expect(active(x, y)).toBe(active(size - 1 - x, y))
          expect(active(x, y)).toBe(active(x, size - 1 - y))
        }
      }
    }
  })

  it('does not change the outline when the motion seed changes', () => {
    for (const { id } of PATTERN_LIST) {
      const config = configFor(id, 21, 21)
      const before = buildGrid(config).dots.map((dot) => dot.active)
      config.motion.seed += 1
      const after = buildGrid(config).dots.map((dot) => dot.active)
      expect(after).toEqual(before)
    }
  })

  it('intersects patterns with the circular mask', () => {
    const config = configFor('heart', 21, 21)
    config.grid.mask = 'circle'
    const grid = buildGrid(config)
    expect(grid.dots.every((dot) => dot.active === (dot.r <= 1.001 && patternContains('heart', dot.x, dot.y, 21, 21)))).toBe(true)
  })

  it('preserves the existing full and circular grids without a pattern', () => {
    for (const mask of ['none', 'circle'] as const) {
      const config = cloneConfig(DEFAULT_CONFIG)
      config.grid.mask = mask
      delete config.grid.pattern
      const grid = buildGrid(config)
      expect(grid.dots.every((dot) => dot.active === (mask === 'none' || dot.r <= 1.001))).toBe(true)
    }
  })
})
