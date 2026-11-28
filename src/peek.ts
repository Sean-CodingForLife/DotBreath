import type { Config, GridLayout, Preset } from './types'
import { buildGrid, cellMetrics } from './grid'
import { buildRamp, cssRgb, sampleRamp, type RGB } from './color'
import { dotBrightness, easeOutCubic } from './effects'
import { BloomComposer, drawBloomEmission } from './bloom'

/**
 * A lightweight renderer for template thumbnails and the gallery.
 * It intentionally skips the sprite/glow cache and draws dots directly.
 */
export class PeekRenderer {
  private config: Config
  private grid: GridLayout
  private ramp: RGB[]
  private values: Float32Array
  private baseCanvas: HTMLCanvasElement
  private baseContext: CanvasRenderingContext2D | null
  private bloom: BloomComposer

  constructor(config: Config) {
    this.config = config
    this.grid = buildGrid(config)
    this.ramp = buildRamp(config.color.stops)
    this.values = new Float32Array(this.grid.dots.length)
    this.baseCanvas = document.createElement('canvas')
    this.baseContext = this.baseCanvas.getContext('2d')
    this.bloom = new BloomComposer()
  }

  render(canvas: HTMLCanvasElement, u: number): void {
    const cssWidth = canvas.clientWidth
    const cssHeight = canvas.clientHeight
    if (cssWidth < 2 || cssHeight < 2) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const pixelWidth = Math.round(cssWidth * dpr)
    const pixelHeight = Math.round(cssHeight * dpr)
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth
      canvas.height = pixelHeight
    }
    if (this.baseCanvas.width !== pixelWidth) this.baseCanvas.width = pixelWidth
    if (this.baseCanvas.height !== pixelHeight) this.baseCanvas.height = pixelHeight
    const ctx = canvas.getContext('2d')
    const base = this.baseContext
    if (!ctx || !base) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    base.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, cssWidth, cssHeight)
    base.clearRect(0, 0, cssWidth, cssHeight)

    const cfg = this.config
    base.fillStyle = cfg.color.bg
    base.fillRect(0, 0, cssWidth, cssHeight)

    const { cell, cx, cy } = cellMetrics(this.grid, cssWidth, cssHeight, cfg.grid.padding)
    const centerX = (this.grid.cols - 1) / 2
    const centerY = (this.grid.rows - 1) / 2
    const baseDiameter = cell * cfg.dot.size
    const minDiameter = cell * cfg.dot.minSize
    const small = cell < 4

    for (const dot of this.grid.dots) {
      if (!dot.active) continue
      const b = dotBrightness(cfg, dot, u)
      this.values[dot.index] = b
      const eased = easeOutCubic(b)
      const diameter = minDiameter + (baseDiameter - minDiameter) * eased
      if (diameter < 0.35) continue
      const color = sampleRamp(this.ramp, b)
      const x = cx + (dot.x - centerX) * cell
      const y = cy + (dot.y - centerY) * cell

      base.fillStyle = cssRgb(color)
      if (!small && cfg.dot.shape === 'ring' && diameter > 2.4) {
        base.strokeStyle = cssRgb(color)
        base.lineWidth = Math.max(0.7, diameter * 0.26)
        base.beginPath()
        base.arc(x, y, diameter * 0.36, 0, Math.PI * 2)
        base.stroke()
      } else if (!small && cfg.dot.shape === 'diamond' && diameter > 2.4) {
        base.beginPath()
        base.moveTo(x, y - diameter / 2)
        base.lineTo(x + diameter / 2, y)
        base.lineTo(x, y + diameter / 2)
        base.lineTo(x - diameter / 2, y)
        base.closePath()
        base.fill()
      } else if (!small && cfg.dot.shape === 'square' && diameter > 2.4) {
        base.fillRect(x - diameter / 2, y - diameter / 2, diameter, diameter)
      } else {
        base.beginPath()
        base.arc(x, y, Math.max(0.55, diameter / 2), 0, Math.PI * 2)
        base.fill()
      }
    }

    ctx.drawImage(this.baseCanvas, 0, 0, cssWidth, cssHeight)
    if (cfg.postfx.bloom.enabled) {
      const emission = this.bloom.beginEmission(cssWidth, cssHeight, 0.25, 160)
      if (emission) {
        drawBloomEmission(
          emission,
          cssWidth,
          cssHeight,
          cfg,
          this.grid,
          this.values,
          this.ramp,
        )
        this.bloom.composite(ctx, cssWidth, cssHeight, cfg.postfx.bloom)
      }
    }
  }
}

const previewCache = new Map<string, PeekRenderer>()

export function previewForPreset(preset: Preset): PeekRenderer {
  let preview = previewCache.get(preset.id)
  if (!preview) {
    preview = new PeekRenderer(preset.config)
    previewCache.set(preset.id, preview)
  }
  return preview
}
