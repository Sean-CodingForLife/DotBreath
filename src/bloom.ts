import type { Config, GridLayout } from './types'
import { cellMetrics } from './grid'
import { easeOutCubic } from './effects'
import { cssRgb, sampleRamp, type RGB } from './color'

export interface BloomSettings {
  enabled: boolean
  intensity: number
  radius: number
  threshold: number
}

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value))

const clampIndex = (value: number, max: number): number =>
  Math.min(max, Math.max(0, value))

function blurHorizontal(
  source: Uint8ClampedArray,
  target: Uint8ClampedArray,
  width: number,
  height: number,
  radius: number,
): void {
  const divisor = radius * 2 + 1
  for (let y = 0; y < height; y++) {
    const row = y * width
    let red = 0
    let green = 0
    let blue = 0
    let alpha = 0
    for (let offset = -radius; offset <= radius; offset++) {
      const index = (row + clampIndex(offset, width - 1)) * 4
      red += source[index]
      green += source[index + 1]
      blue += source[index + 2]
      alpha += source[index + 3]
    }
    for (let x = 0; x < width; x++) {
      const targetIndex = (row + x) * 4
      target[targetIndex] = red / divisor
      target[targetIndex + 1] = green / divisor
      target[targetIndex + 2] = blue / divisor
      target[targetIndex + 3] = alpha / divisor
      const outgoing = (row + clampIndex(x - radius, width - 1)) * 4
      const incoming = (row + clampIndex(x + radius + 1, width - 1)) * 4
      red += source[incoming] - source[outgoing]
      green += source[incoming + 1] - source[outgoing + 1]
      blue += source[incoming + 2] - source[outgoing + 2]
      alpha += source[incoming + 3] - source[outgoing + 3]
    }
  }
}

function blurVertical(
  source: Uint8ClampedArray,
  target: Uint8ClampedArray,
  width: number,
  height: number,
  radius: number,
): void {
  const divisor = radius * 2 + 1
  for (let x = 0; x < width; x++) {
    let red = 0
    let green = 0
    let blue = 0
    let alpha = 0
    for (let offset = -radius; offset <= radius; offset++) {
      const index = (clampIndex(offset, height - 1) * width + x) * 4
      red += source[index]
      green += source[index + 1]
      blue += source[index + 2]
      alpha += source[index + 3]
    }
    for (let y = 0; y < height; y++) {
      const targetIndex = (y * width + x) * 4
      target[targetIndex] = red / divisor
      target[targetIndex + 1] = green / divisor
      target[targetIndex + 2] = blue / divisor
      target[targetIndex + 3] = alpha / divisor
      const outgoing = (clampIndex(y - radius, height - 1) * width + x) * 4
      const incoming = (clampIndex(y + radius + 1, height - 1) * width + x) * 4
      red += source[incoming] - source[outgoing]
      green += source[incoming + 1] - source[outgoing + 1]
      blue += source[incoming + 2] - source[outgoing + 2]
      alpha += source[incoming + 3] - source[outgoing + 3]
    }
  }
}

export class BloomComposer {
  private emission = document.createElement('canvas')
  private horizontal = document.createElement('canvas')
  private blurred = document.createElement('canvas')
  private emissionContext: CanvasRenderingContext2D | null
  private horizontalContext: CanvasRenderingContext2D | null
  private blurredContext: CanvasRenderingContext2D | null
  private temp: Uint8ClampedArray | null = null

  constructor() {
    this.emissionContext = this.emission.getContext('2d')
    this.horizontalContext = this.horizontal.getContext('2d')
    this.blurredContext = this.blurred.getContext('2d')
  }

  beginEmission(
    width: number,
    height: number,
    scale = 0.5,
    maxSize = 640,
  ): CanvasRenderingContext2D | null {
    const ratio = Math.min(scale, maxSize / Math.max(width, height))
    const pixelWidth = Math.max(1, Math.round(width * ratio))
    const pixelHeight = Math.max(1, Math.round(height * ratio))
    if (this.emission.width !== pixelWidth) this.emission.width = pixelWidth
    if (this.emission.height !== pixelHeight) this.emission.height = pixelHeight
    const ctx = this.emissionContext
    if (!ctx) return null
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, pixelWidth, pixelHeight)
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    return ctx
  }

  composite(
    target: CanvasRenderingContext2D,
    width: number,
    height: number,
    settings: BloomSettings,
  ): void {
    if (!settings.enabled || settings.intensity <= 0) return
    const pixelWidth = this.emission.width
    const pixelHeight = this.emission.height
    const source = this.emissionContext
    const horizontal = this.horizontalContext
    const blurred = this.blurredContext
    if (pixelWidth < 2 || pixelHeight < 2 || !source || !horizontal || !blurred) return

    if (this.horizontal.width !== pixelWidth) this.horizontal.width = pixelWidth
    if (this.horizontal.height !== pixelHeight) this.horizontal.height = pixelHeight
    if (this.blurred.width !== pixelWidth) this.blurred.width = pixelWidth
    if (this.blurred.height !== pixelHeight) this.blurred.height = pixelHeight

    const radius = Math.max(
      1,
      Math.round((0.01 + clamp(settings.radius, 0, 1) * 0.06) * Math.max(pixelWidth, pixelHeight)),
    )
    horizontal.setTransform(1, 0, 0, 1, 0, 0)
    horizontal.clearRect(0, 0, pixelWidth, pixelHeight)
    blurred.setTransform(1, 0, 0, 1, 0, 0)
    blurred.clearRect(0, 0, pixelWidth, pixelHeight)

    if (this.supportsNativeBlur(blurred)) {
      blurred.filter = `blur(${radius}px)`
      blurred.drawImage(this.emission, 0, 0)
      blurred.filter = 'none'
    } else {
      const image = source.getImageData(0, 0, pixelWidth, pixelHeight)
      if (!image?.data || image.data.length !== pixelWidth * pixelHeight * 4) return
      if (!this.temp || this.temp.length !== image.data.length) {
        this.temp = new Uint8ClampedArray(image.data.length)
      }
      blurHorizontal(image.data, this.temp, pixelWidth, pixelHeight, radius)
      blurVertical(this.temp, image.data, pixelWidth, pixelHeight, radius)
      blurred.putImageData(image, 0, 0)
    }

    target.save()
    target.globalCompositeOperation = 'screen'
    target.globalAlpha = clamp(settings.intensity, 0, 1)
    target.drawImage(this.blurred, 0, 0, width, height)
    target.restore()
  }

  private supportsNativeBlur(ctx: CanvasRenderingContext2D): boolean {
    try {
      const previous = ctx.filter
      ctx.filter = 'blur(1px)'
      const supported = ctx.filter === 'blur(1px)'
      ctx.filter = previous
      return supported
    } catch {
      return false
    }
  }
}

export function drawBloomEmission(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  config: Config,
  grid: GridLayout,
  values: Float32Array,
  ramp: RGB[],
): void {
  const threshold = clamp(config.postfx.bloom.threshold, 0, 1)
  if (threshold >= 1) return
  const { cell, cx, cy } = cellMetrics(grid, width, height, config.grid.padding)
  const baseDiameter = cell * config.dot.size
  const minDiameter = cell * config.dot.minSize
  const centerX = (grid.cols - 1) / 2
  const centerY = (grid.rows - 1) / 2

  for (const dot of grid.dots) {
    if (!dot.active) continue
    const brightness = values[dot.index]
    if (brightness <= threshold) continue
    const normalized = (brightness - threshold) / (1 - threshold)
    const strength = normalized * normalized * (3 - 2 * normalized)
    const eased = easeOutCubic(brightness)
    const diameter = minDiameter + (baseDiameter - minDiameter) * eased
    if (diameter < 0.25) continue
    const x = cx + (dot.x - centerX) * cell
    const y = cy + (dot.y - centerY) * cell
    const color = cssRgb(sampleRamp(ramp, brightness), strength)
    ctx.fillStyle = color
    ctx.strokeStyle = color

    if (config.dot.shape === 'ring' && diameter > 1.2) {
      ctx.lineWidth = Math.max(0.45, diameter * 0.24)
      ctx.beginPath()
      ctx.arc(x, y, Math.max(0.2, diameter * 0.38), 0, Math.PI * 2)
      ctx.stroke()
    } else if (config.dot.shape === 'diamond' && diameter > 1.2) {
      ctx.beginPath()
      ctx.moveTo(x, y - diameter / 2)
      ctx.lineTo(x + diameter / 2, y)
      ctx.lineTo(x, y + diameter / 2)
      ctx.lineTo(x - diameter / 2, y)
      ctx.closePath()
      ctx.fill()
    } else if (config.dot.shape === 'square' && diameter > 1.2) {
      ctx.fillRect(x - diameter / 2, y - diameter / 2, diameter, diameter)
    } else {
      ctx.beginPath()
      ctx.arc(x, y, Math.max(0.2, diameter / 2), 0, Math.PI * 2)
      ctx.fill()
    }
  }
}
