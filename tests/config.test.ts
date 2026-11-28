import { describe, expect, it } from 'vitest'
import {
  DEFAULT_CONFIG,
  MAX_CONFIG_BYTES,
  MAX_CONFIG_HASH_LENGTH,
  decodeConfigHash,
  encodeConfigToHash,
  normalizeConfig,
} from '../src/config'
import { cloneConfig } from '../src/presets'

describe('normalizeConfig', () => {
  it.each(['constructor', 'toString', '__proto__'])('rejects inherited effect key %s', (effect) => {
    const input = cloneConfig(DEFAULT_CONFIG)
    input.motion.effect = effect as typeof DEFAULT_CONFIG.motion.effect
    expect(normalizeConfig(input).motion.effect).toBe(DEFAULT_CONFIG.motion.effect)
  })

  it('normalizes malformed numbers and clamps grid dimensions', () => {
    const input = cloneConfig(DEFAULT_CONFIG)
    input.grid.cols = 999
    input.grid.rows = Number.NaN
    input.motion.period = Number.POSITIVE_INFINITY
    const config = normalizeConfig(input)
    expect(config.grid.cols).toBe(40)
    expect(config.grid.rows).toBe(DEFAULT_CONFIG.grid.rows)
    expect(config.motion.period).toBe(DEFAULT_CONFIG.motion.period)
  })

  it('keeps valid patterns and omits an explicit none pattern', () => {
    const input = cloneConfig(DEFAULT_CONFIG)
    input.grid.pattern = 'heart'
    expect(normalizeConfig(input).grid.pattern).toBe('heart')
    input.grid.pattern = 'none'
    expect(normalizeConfig(input).grid).not.toHaveProperty('pattern')
  })

  it.each(['constructor', 'toString', '__proto__', 'unknown'])(
    'rejects invalid pattern %s',
    (pattern) => {
      const input = cloneConfig(DEFAULT_CONFIG)
      input.grid.pattern = pattern as typeof input.grid.pattern
      expect(normalizeConfig(input).grid.pattern).toBeUndefined()
    },
  )

  it('inherits a fallback pattern only when the field is missing', () => {
    const fallback = cloneConfig(DEFAULT_CONFIG)
    fallback.grid.pattern = 'star'
    const input = cloneConfig(DEFAULT_CONFIG)
    delete input.grid.pattern
    expect(normalizeConfig(input, fallback).grid.pattern).toBe('star')
    input.grid.pattern = 'constructor' as unknown as typeof input.grid.pattern
    expect(normalizeConfig(input, fallback).grid.pattern).toBe('star')
    input.grid.pattern = 'none'
    expect(normalizeConfig(input, fallback).grid.pattern).toBeUndefined()
  })

  it('normalizes bloom settings and maps the legacy glow field', () => {
    const input = cloneConfig(DEFAULT_CONFIG)
    input.postfx.bloom.intensity = 99
    input.postfx.bloom.radius = -1
    input.postfx.bloom.threshold = Number.NaN
    const config = normalizeConfig(input)
    expect(config.postfx.bloom.intensity).toBe(1.3)
    expect(config.postfx.bloom.radius).toBe(0)
    expect(config.postfx.bloom.threshold).toBe(DEFAULT_CONFIG.postfx.bloom.threshold)

    const legacy = cloneConfig(DEFAULT_CONFIG) as unknown as {
      dot: typeof DEFAULT_CONFIG.dot & { glow: number }
    }
    delete (legacy as unknown as { postfx?: unknown }).postfx
    legacy.dot.glow = 0
    expect(normalizeConfig(legacy).postfx.bloom).toMatchObject({
      enabled: false,
      intensity: 0,
    })
  })

  it('round-trips bloom settings through a share hash', () => {
    const config = cloneConfig(DEFAULT_CONFIG)
    config.postfx.bloom = { enabled: false, intensity: 0.42, radius: 0.3, threshold: 0.7 }
    expect(decodeConfigHash(encodeConfigToHash(config))).toEqual(normalizeConfig(config))
  })

  it('round-trips an icon pattern through a share hash', () => {
    const config = cloneConfig(DEFAULT_CONFIG)
    config.grid.pattern = 'music'
    expect(decodeConfigHash(encodeConfigToHash(config))).toEqual(normalizeConfig(config))
  })

  it('repairs invalid color stops and preserves ordered endpoints', () => {
    const input = cloneConfig(DEFAULT_CONFIG)
    input.color.stops = [
      { at: Number.NaN, c: 'not-a-color' },
      { at: 0.8, c: '#abc' },
      { at: -1, c: '#123456' },
    ] as typeof input.color.stops
    const config = normalizeConfig(input)
    expect(config.color.stops).toHaveLength(4)
    expect(config.color.stops[0].at).toBe(0)
    expect(config.color.stops[3].at).toBe(1)
    expect(config.color.stops.every((stop) => stop.c.startsWith('#') && stop.c.length === 7)).toBe(true)
    expect(config.color.stops.map((stop) => stop.at)).toEqual([...config.color.stops.map((stop) => stop.at)].sort((a, b) => a - b))
  })

  it('round-trips a config through a share hash', () => {
    const config = cloneConfig(DEFAULT_CONFIG)
    config.name = '测试呼吸'
    expect(decodeConfigHash(encodeConfigToHash(config))).toEqual(normalizeConfig(config))
  })

  it('rejects oversized share hashes', () => {
    expect(decodeConfigHash(`#c=${'a'.repeat(MAX_CONFIG_HASH_LENGTH + 1)}`)).toBeNull()
  })

  it('keeps the public import limit small and finite', () => {
    expect(MAX_CONFIG_BYTES).toBe(256 * 1024)
  })
})
