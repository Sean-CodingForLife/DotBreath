import { describe, expect, it } from 'vitest'
import { DEFAULT_CONFIG } from '../src/config'
import { buildRamp, sampleRamp } from '../src/color'
import { dotBrightness } from '../src/effects'
import { buildGrid } from '../src/grid'
import { cloneConfig } from '../src/presets'
import {
  buildBinary,
  buildCHeader,
  buildCHeaderChunks,
  buildInoExample,
  buildManifest,
  buildMapping,
  framePlan,
  mappingFlags,
  sampleHardware,
  swizzleColorOrder,
  type ColorOrder,
  type HardwareOptions,
  type MappingCorner,
  type MappingOrder,
} from '../src/sampler'

const options: HardwareOptions = {
  fps: 15,
  brightness: 80,
  mapping: { order: 'row', serpentine: true, corner: 'tl' },
  colorOrder: 'GRB',
}

describe('hardware export', () => {
  it('produces a permutation for every mapping combination', () => {
    for (const [cols, rows] of [[1, 1], [3, 4], [8, 5]]) {
      for (const order of ['row', 'column'] as MappingOrder[]) {
        for (const serpentine of [false, true]) {
          for (const corner of ['tl', 'tr', 'bl', 'br'] as MappingCorner[]) {
            const mapping = buildMapping(cols, rows, { order, serpentine, corner })
            expect([...mapping].sort((a, b) => a - b)).toEqual(Array.from({ length: cols * rows }, (_, i) => i))
          }
        }
      }
    }
  })

  it('encodes mapping flags and color order', () => {
    expect(mappingFlags({ order: 'column', serpentine: true, corner: 'br' })).toBe(15)
    const rgb = new Uint8Array([1, 2, 3])
    expect([...swizzleColorOrder(rgb, 'RGB')]).toEqual([1, 2, 3])
    for (const order of ['GRB', 'BRG', 'BGR'] as ColorOrder[]) {
      expect([...swizzleColorOrder(rgb, order)].sort()).toEqual([1, 2, 3])
    }
  })

  it('keeps the full 40 by 40, 120 second, 60 fps export plan available', () => {
    const config = cloneConfig(DEFAULT_CONFIG)
    config.grid = { cols: 40, rows: 40, mask: 'none', padding: 0.1 }
    config.motion.period = 30
    config.motion.speed = 0.25
    const plan = framePlan(config, 60)
    expect(plan.leds).toBe(1600)
    expect(plan.period).toBe(120)
    expect(plan.frames).toBe(7200)
    expect(plan.bytes).toBe(7200 * 1600 * 3 + 24)
  })

  it('writes a complete binary header and exact payload size', () => {
    const config = cloneConfig(DEFAULT_CONFIG)
    config.grid = { cols: 2, rows: 2, mask: 'none', padding: 0.1 }
    config.motion.period = 1
    const frames = sampleHardware(config, options)
    const binary = buildBinary(frames, options)
    const view = new DataView(binary.buffer, binary.byteOffset, binary.byteLength)
    expect(Array.from(binary.subarray(0, 4))).toEqual([0x44, 0x42, 0x46, 0x31])
    expect(binary[4]).toBe(1)
    expect(binary[5]).toBe(options.fps)
    expect(binary[6]).toBe(1)
    expect(binary[7]).toBe(frames.mappingFlags)
    expect(view.getUint16(8, true)).toBe(2)
    expect(view.getUint16(10, true)).toBe(2)
    expect(view.getUint32(12, true)).toBe(frames.frames)
    expect(view.getUint32(16, true)).toBe(4)
    expect(binary).toHaveLength(24 + frames.rgb.length)
  })

  it('reports sampling progress and exact frame size', () => {
    const config = cloneConfig(DEFAULT_CONFIG)
    config.grid = { cols: 4, rows: 3, mask: 'none', padding: 0.1 }
    config.motion.period = 1
    const progress: number[] = []
    const frames = sampleHardware(config, options, (value) => progress.push(value))
    expect(frames.rgb).toHaveLength(frames.frames * frames.leds * 3)
    expect(progress[0]).toBe(0)
    expect(progress.at(-1)).toBeGreaterThan(0.9)
  })

  it('keeps names inside C line comments', () => {
    const config = cloneConfig(DEFAULT_CONFIG)
    config.grid = { cols: 2, rows: 2, mask: 'none', padding: 0.1 }
    config.motion.period = 1
    const frames = sampleHardware(config, options)
    const hostile = 'safe\n#include "evil.h"\r\u2028\u2029\x00tail'
    const header = buildCHeader(frames, options, hostile)
    const ino = buildInoExample(hostile)
    expect(header).toContain('// DotBreath · safe #include "evil.h"')
    expect(header).not.toContain('\n#include "evil.h"')
    expect(ino).not.toContain('\n#include "evil.h"')
    const chunks = Array.from(buildCHeaderChunks(frames, options, hostile))
    expect(chunks.join('')).toBe(header)
    expect(chunks.every((chunk) => chunk.length <= 1024)).toBe(true)
  })

  it('keeps inactive pattern LEDs black for every frame and mapping', () => {
    const config = cloneConfig(DEFAULT_CONFIG)
    config.grid = { cols: 8, rows: 8, mask: 'none', padding: 0.1, pattern: 'heart' }
    config.motion.period = 1
    const grid = buildGrid(config)
    const ramp = buildRamp(config.color.stops)
    const master = options.brightness / 100

    for (const order of ['row', 'column'] as MappingOrder[]) {
      for (const serpentine of [false, true]) {
        for (const corner of ['tl', 'tr', 'bl', 'br'] as MappingCorner[]) {
          const mappingOptions = { order, serpentine, corner }
          const frames = sampleHardware(config, { ...options, mapping: mappingOptions })
          expect(frames.mapping).toEqual(buildMapping(8, 8, mappingOptions))
          for (const dot of grid.dots) {
            const led = frames.mapping[dot.index]
            if (!dot.active) {
              for (let frame = 0; frame < frames.frames; frame++) {
                const offset = (frame * frames.leds + led) * 3
                expect(Array.from(frames.rgb.subarray(offset, offset + 3))).toEqual([0, 0, 0])
              }
            }
          }
          for (const dot of grid.dots.filter((item) => item.active)) {
            const led = frames.mapping[dot.index]
            const color = sampleRamp(ramp, dotBrightness(config, dot, 0))
            expect(Array.from(frames.rgb.subarray(led * 3, led * 3 + 3))).toEqual(
              color.map((channel) => Math.round(channel * master)),
            )
          }
        }
      }
    }
  })

  it('keeps hardware samples identical when only Bloom changes', () => {
    const withBloom = cloneConfig(DEFAULT_CONFIG)
    withBloom.grid = { cols: 4, rows: 4, mask: 'none', padding: 0.1 }
    withBloom.motion.period = 1
    const withoutBloom = cloneConfig(withBloom)
    withoutBloom.postfx.bloom.enabled = false
    withoutBloom.postfx.bloom.intensity = 0
    expect(sampleHardware(withoutBloom, options)).toEqual(sampleHardware(withBloom, options))
  })

  it('builds manifests from a plan without sampled pixels', () => {
    const config = cloneConfig(DEFAULT_CONFIG)
    config.grid.pattern = 'heart'
    const plan = framePlan(config, 24)
    const manifest = JSON.parse(buildManifest(config, plan, options, 'test'))
    expect(manifest.dataBytes).toBe(plan.leds * plan.frames * 3)
    expect(manifest.loop.frames).toBe(plan.frames)
    expect(manifest.grid.pattern).toBe('heart')
    expect(manifest.grid.active).toBe(buildGrid(config).activeCount)
  })
})
