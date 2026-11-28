// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BloomComposer, drawBloomEmission } from '../src/bloom'
import { buildRamp } from '../src/color'
import { DEFAULT_CONFIG } from '../src/config'
import { buildGrid } from '../src/grid'
import { cloneConfig } from '../src/presets'

function mockContext(): CanvasRenderingContext2D {
  return {
    filter: 'none',
    setTransform: vi.fn(),
    clearRect: vi.fn(),
    drawImage: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    fillRect: vi.fn(),
  } as unknown as CanvasRenderingContext2D
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('bloom post processing', () => {
  it('composites the blurred emission layer over the clean frame', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(mockContext())
    const composer = new BloomComposer()
    expect(composer.beginEmission(200, 120, 0.5)).not.toBeNull()
    const target = mockContext()
    composer.composite(target, 200, 120, {
      enabled: true,
      intensity: 0.8,
      radius: 0.65,
      threshold: 0.55,
    })
    expect(target.drawImage).toHaveBeenCalledTimes(1)
  })

  it('skips the composite pass when bloom is disabled', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(mockContext())
    const composer = new BloomComposer()
    composer.beginEmission(200, 120, 0.5)
    const target = mockContext()
    composer.composite(target, 200, 120, {
      enabled: false,
      intensity: 0.8,
      radius: 0.65,
      threshold: 0.55,
    })
    expect(target.drawImage).not.toHaveBeenCalled()
  })

  it('keeps dim dots out of the emission layer', () => {
    const config = cloneConfig(DEFAULT_CONFIG)
    config.grid.mask = 'none'
    delete config.grid.pattern
    config.dot.shape = 'circle'
    const grid = buildGrid(config)
    const values = new Float32Array(grid.dots.length).fill(0.2)
    const context = mockContext()
    drawBloomEmission(context, 200, 200, config, grid, values, buildRamp(config.color.stops))
    expect(context.arc).not.toHaveBeenCalled()
    expect(context.fill).not.toHaveBeenCalled()
  })

  it('emits bright dots when they exceed the threshold', () => {
    const config = cloneConfig(DEFAULT_CONFIG)
    config.grid.mask = 'none'
    delete config.grid.pattern
    config.dot.shape = 'circle'
    const grid = buildGrid(config)
    const values = new Float32Array(grid.dots.length).fill(1)
    const context = mockContext()
    drawBloomEmission(context, 200, 200, config, grid, values, buildRamp(config.color.stops))
    expect(context.arc).toHaveBeenCalled()
    expect(context.fill).toHaveBeenCalled()
  })
})
