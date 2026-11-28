import { describe, expect, it } from 'vitest'
import { DEFAULT_CONFIG } from '../src/config'
import { EFFECT_LIST, defaultParams, dotBrightness } from '../src/effects'
import { buildGrid } from '../src/grid'
import { cloneConfig } from '../src/presets'

describe('effect sampling', () => {
  it.each(EFFECT_LIST)('$id is deterministic, bounded, and seamless', (effect) => {
    const config = cloneConfig(DEFAULT_CONFIG)
    config.motion.effect = effect.id
    config.motion.params = defaultParams(effect.id)
    const grid = buildGrid(config)

    for (const dot of grid.dots) {
      const start = dotBrightness(config, dot, 0)
      expect(start).toBeGreaterThanOrEqual(0)
      expect(start).toBeLessThanOrEqual(1)
      const first = dotBrightness(config, dot, 0.37)
      expect(dotBrightness(config, dot, 0.37)).toBe(first)
      expect(dotBrightness(config, dot, 1)).toBeCloseTo(start, 12)
      for (const u of [0.01, 0.2, 0.5, 0.8, 0.99]) {
        const value = dotBrightness(config, dot, u)
        expect(value).toBeGreaterThanOrEqual(0)
        expect(value).toBeLessThanOrEqual(1)
      }
    }
  })
})
