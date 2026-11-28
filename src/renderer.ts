import type { Config, Dot, GridLayout, OverlayState } from './types'
import { buildGrid, cellMetrics, findDotAtPoint } from './grid'
import { dotBrightness, easeOutCubic } from './effects'
import { buildRamp, cssRgb, sampleRamp, type RGB } from './color'
import { cloneConfig } from './presets'
import { BloomComposer, drawBloomEmission } from './bloom'

const SPRITE_SIZE = 96
const SPRITE_BUCKETS = 48

export interface SceneOptions {
  transparent?: boolean
  sockets?: boolean
}

export interface OverlayOptions {
  overlays: OverlayState
  hoverIndex: number | null
  pinnedIndex: number | null
  accent: string
  u: number
  performance: boolean
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

function paintShape(
  ctx: CanvasRenderingContext2D,
  shape: Config['dot']['shape'],
  color: string,
): void {
  const pad = 4
  const size = SPRITE_SIZE - pad * 2
  const c = SPRITE_SIZE / 2
  ctx.clearRect(0, 0, SPRITE_SIZE, SPRITE_SIZE)
  ctx.fillStyle = color
  ctx.strokeStyle = color
  ctx.lineJoin = 'round'

  if (shape === 'circle') {
    ctx.beginPath()
    ctx.arc(c, c, size / 2, 0, Math.PI * 2)
    ctx.fill()
  } else if (shape === 'square') {
    roundRectPath(ctx, pad, pad, size, size, size * 0.19)
    ctx.fill()
  } else if (shape === 'ring') {
    ctx.lineWidth = size * 0.24
    ctx.beginPath()
    ctx.arc(c, c, size / 2 - ctx.lineWidth / 2, 0, Math.PI * 2)
    ctx.stroke()
  } else {
    ctx.beginPath()
    ctx.moveTo(c, pad)
    ctx.lineTo(pad + size, c)
    ctx.lineTo(c, pad + size)
    ctx.lineTo(pad, c)
    ctx.closePath()
    ctx.fill()
  }
}

export class SpriteBank {
  readonly core: HTMLCanvasElement[] = []
  key: string
  ramp: RGB[]

  constructor(config: Config, ramp: RGB[]) {
    this.key = ''
    this.ramp = ramp
    for (let i = 0; i < SPRITE_BUCKETS; i++) {
      const core = document.createElement('canvas')
      core.width = SPRITE_SIZE
      core.height = SPRITE_SIZE
      this.core.push(core)
    }
    this.update(config, ramp)
  }

  update(config: Config, ramp: RGB[]): void {
    this.ramp = ramp
    const nextKey = JSON.stringify({ shape: config.dot.shape, stops: config.color.stops })
    if (this.key === nextKey) return
    this.key = nextKey
    for (let i = 0; i < SPRITE_BUCKETS; i++) {
      const b = i / (SPRITE_BUCKETS - 1)
      const color = sampleRamp(ramp, b)
      const cctx = this.core[i].getContext('2d')
      if (cctx) paintShape(cctx, config.dot.shape, cssRgb(color))
    }
  }
}

const valueBuffers = new WeakMap<GridLayout, Float32Array>()

function brightnessBuffer(grid: GridLayout): Float32Array {
  let buffer = valueBuffers.get(grid)
  if (!buffer || buffer.length !== grid.dots.length) {
    buffer = new Float32Array(grid.dots.length)
    valueBuffers.set(grid, buffer)
  }
  return buffer
}

export function drawScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  config: Config,
  grid: GridLayout,
  u: number,
  bank: SpriteBank,
  options: SceneOptions = {},
): Float32Array {
  const transparent = options.transparent ?? false
  const sockets = options.sockets ?? !transparent
  const values = brightnessBuffer(grid)

  ctx.save()
  ctx.clearRect(0, 0, width, height)

  if (!transparent) {
    ctx.fillStyle = config.color.bg
    ctx.fillRect(0, 0, width, height)

    const tint = sampleRamp(bank.ramp, 0.66)
    const ambient = ctx.createRadialGradient(
      width * 0.5,
      height * 0.48,
      0,
      width * 0.5,
      height * 0.48,
      Math.max(width, height) * 0.62,
    )
    ambient.addColorStop(0, cssRgb(tint, 0.26 * config.color.ambient))
    ambient.addColorStop(0.55, cssRgb(tint, 0.075 * config.color.ambient))
    ambient.addColorStop(1, cssRgb(tint, 0))
    ctx.fillStyle = ambient
    ctx.fillRect(0, 0, width, height)

    const vignette = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      Math.min(width, height) * 0.28,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.78,
    )
    vignette.addColorStop(0, 'rgba(0,0,0,0)')
    vignette.addColorStop(0.65, 'rgba(0,0,0,0.13)')
    vignette.addColorStop(1, 'rgba(0,0,0,0.56)')
    ctx.fillStyle = vignette
    ctx.fillRect(0, 0, width, height)
  }

  const { cell, cx, cy } = cellMetrics(grid, width, height, config.grid.padding)
  const baseDiameter = cell * config.dot.size
  const minDiameter = cell * config.dot.minSize
  const centerX = (grid.cols - 1) / 2
  const centerY = (grid.rows - 1) / 2

  for (const dot of grid.dots) {
    const b = dotBrightness(config, dot, u)
    values[dot.index] = b
  }

  if (sockets) {
    ctx.beginPath()
    const socketRadius = Math.max(0.65, cell * 0.105)
    for (const dot of grid.dots) {
      if (!dot.active) continue
      const x = cx + (dot.x - centerX) * cell
      const y = cy + (dot.y - centerY) * cell
      ctx.moveTo(x + socketRadius, y)
      ctx.arc(x, y, socketRadius, 0, Math.PI * 2)
    }
    ctx.fillStyle = 'rgba(225,235,245,0.055)'
    ctx.fill()
  }

  for (const dot of grid.dots) {
    if (!dot.active) continue
    const b = values[dot.index]
    const bucket = Math.min(
      SPRITE_BUCKETS - 1,
      Math.round(b * (SPRITE_BUCKETS - 1)),
    )
    const eased = easeOutCubic(b)
    const diameter = minDiameter + (baseDiameter - minDiameter) * eased
    const img = bank.core[bucket]
    const x = cx + (dot.x - centerX) * cell - diameter / 2
    const y = cy + (dot.y - centerY) * cell - diameter / 2
    ctx.drawImage(img, x, y, diameter, diameter)
  }

  ctx.restore()
  return values
}

export class StageRenderer {
  readonly canvas: HTMLCanvasElement
  readonly overlay: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private octx: CanvasRenderingContext2D
  private baseCanvas: HTMLCanvasElement
  private baseContext: CanvasRenderingContext2D
  private bloom: BloomComposer
  private config: Config
  private grid: GridLayout
  private ramp: RGB[]
  private bank: SpriteBank
  private width = 0
  private height = 0
  private dpr = 1
  private lastValues: Float32Array | null = null

  constructor(canvas: HTMLCanvasElement, overlay: HTMLCanvasElement, config: Config) {
    this.canvas = canvas
    this.overlay = overlay
    const ctx = canvas.getContext('2d')
    const octx = overlay.getContext('2d')
    if (!ctx || !octx) throw new Error('Canvas 2D is not available in this browser.')
    this.ctx = ctx
    this.octx = octx
    this.baseCanvas = document.createElement('canvas')
    const baseContext = this.baseCanvas.getContext('2d')
    if (!baseContext) throw new Error('Canvas 2D is not available in this browser.')
    this.baseContext = baseContext
    this.bloom = new BloomComposer()
    this.config = cloneConfig(config)
    this.ramp = buildRamp(this.config.color.stops)
    this.grid = buildGrid(this.config)
    this.bank = new SpriteBank(this.config, this.ramp)
  }

  setConfig(config: Config): void {
    const oldRampKey = JSON.stringify(this.config.color.stops)
    const newRampKey = JSON.stringify(config.color.stops)
    if (oldRampKey !== newRampKey) {
      this.ramp = buildRamp(config.color.stops)
    }
    if (
      oldRampKey !== newRampKey ||
      this.config.dot.shape !== config.dot.shape
    ) {
      this.bank.update(config, this.ramp)
    }
    if (
      this.config.grid.cols !== config.grid.cols ||
      this.config.grid.rows !== config.grid.rows ||
      this.config.grid.mask !== config.grid.mask ||
      this.config.grid.pattern !== config.grid.pattern ||
      this.config.grid.padding !== config.grid.padding ||
      this.config.motion.seed !== config.motion.seed
    ) {
      this.grid = buildGrid(config)
      this.lastValues = null
    }
    this.config = cloneConfig(config)
  }

  getConfig(): Config {
    return this.config
  }

  getGrid(): GridLayout {
    return this.grid
  }

  getSize(): { width: number; height: number; dpr: number } {
    return { width: this.width, height: this.height, dpr: this.dpr }
  }

  resize(cssWidth: number, cssHeight: number, dpr = window.devicePixelRatio || 1): void {
    const width = Math.max(1, Math.round(cssWidth))
    const height = Math.max(1, Math.round(cssHeight))
    const pixelRatio = Math.min(2, Math.max(1, dpr))
    if (this.width === width && this.height === height && this.dpr === pixelRatio) return
    this.width = width
    this.height = height
    this.dpr = pixelRatio
    for (const canvas of [this.canvas, this.overlay, this.baseCanvas]) {
      canvas.width = Math.round(width * pixelRatio)
      canvas.height = Math.round(height * pixelRatio)
    }
    this.ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
    this.octx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
    this.baseContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
  }

  render(u: number, performanceMode = false): void {
    if (this.width < 2 || this.height < 2) return
    this.lastValues = drawScene(
      this.baseContext,
      this.width,
      this.height,
      this.config,
      this.grid,
      u,
      this.bank,
      { transparent: false, sockets: true },
    )
    this.ctx.clearRect(0, 0, this.width, this.height)
    this.ctx.drawImage(this.baseCanvas, 0, 0, this.width, this.height)
    if (!performanceMode && this.config.postfx.bloom.enabled) {
      const emission = this.bloom.beginEmission(this.width, this.height, 0.5)
      if (emission) {
        drawBloomEmission(
          emission,
          this.width,
          this.height,
          this.config,
          this.grid,
          this.lastValues,
          this.ramp,
        )
        this.bloom.composite(this.ctx, this.width, this.height, this.config.postfx.bloom)
      }
    }
  }

  drawOverlay(options: OverlayOptions): void {
    const { overlays, hoverIndex, pinnedIndex, accent, u } = options
    const w = this.width
    const h = this.height
    const ctx = this.octx
    ctx.clearRect(0, 0, w, h)
    if (w < 2 || h < 2) return

    const { cell, cx, cy } = cellMetrics(
      this.grid,
      w,
      h,
      this.config.grid.padding,
    )
    const centerX = (this.grid.cols - 1) / 2
    const centerY = (this.grid.rows - 1) / 2
    const position = (dot: Dot) => ({
      x: cx + (dot.x - centerX) * cell,
      y: cy + (dot.y - centerY) * cell,
    })

    if (overlays.grid) {
      ctx.beginPath()
      for (const dot of this.grid.dots) {
        if (!dot.active) continue
        const { x, y } = position(dot)
        const half = cell / 2 - 1
        ctx.rect(x - half, y - half, half * 2, half * 2)
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.075)'
      ctx.lineWidth = 0.7
      ctx.stroke()
    }

    if (overlays.heat) {
      const values = this.lastValues
      ctx.save()
      ctx.fillStyle = accent
      ctx.globalCompositeOperation = 'lighter'
      for (const dot of this.grid.dots) {
        if (!dot.active) continue
        const b = values ? values[dot.index] : dotBrightness(this.config, dot, u)
        ctx.globalAlpha = 0.06 + b * 0.3
        const { x, y } = position(dot)
        ctx.beginPath()
        ctx.arc(x, y, cell * 0.44, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    }

    if (overlays.index) {
      const showLabels = this.grid.cols <= 18 && this.grid.rows <= 18
      if (showLabels) {
        ctx.fillStyle = 'rgba(255,255,255,0.47)'
        ctx.font = `${Math.max(6, Math.min(10, cell * 0.3))}px ui-monospace, Consolas, monospace`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        for (const dot of this.grid.dots) {
          if (!dot.active) continue
          const { x, y } = position(dot)
          ctx.fillText(String(dot.index), x, y)
        }
      }
    }

    if (hoverIndex !== null || pinnedIndex !== null) {
      const target = this.grid.dots.find((d) => d.index === (pinnedIndex ?? hoverIndex))
      if (target && target.active) {
        const { x, y } = position(target)
        ctx.strokeStyle = accent
        ctx.globalAlpha = 0.9
        ctx.lineWidth = 1.4
        ctx.beginPath()
        ctx.arc(x, y, Math.max(5, cell * 0.56), 0, Math.PI * 2)
        ctx.stroke()

        ctx.globalAlpha = 0.14
        ctx.setLineDash([2, 4])
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(w, y)
        ctx.moveTo(x, 0)
        ctx.lineTo(x, h)
        ctx.stroke()
        ctx.setLineDash([])

        if (target.index === pinnedIndex) {
          ctx.globalAlpha = 0.4
          ctx.beginPath()
          ctx.arc(x, y, Math.max(8, cell * 0.82), 0, Math.PI * 2)
          ctx.stroke()
        }
        ctx.globalAlpha = 1
      }
    }
  }

  hitTest(x: number, y: number): Dot | null {
    return findDotAtPoint(
      this.grid,
      { x, y },
      this.width,
      this.height,
      this.config.grid.padding,
    )
  }

  renderToCanvas(size: number, u: number, transparent: boolean): HTMLCanvasElement {
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas 2D is not available.')
    const base = document.createElement('canvas')
    base.width = size
    base.height = size
    const baseContext = base.getContext('2d')
    if (!baseContext) throw new Error('Canvas 2D is not available.')
    const values = drawScene(baseContext, size, size, this.config, this.grid, u, this.bank, {
      transparent,
      sockets: !transparent,
    })
    ctx.drawImage(base, 0, 0)
    if (this.config.postfx.bloom.enabled) {
      const composer = new BloomComposer()
      const emission = composer.beginEmission(size, size, 0.5)
      if (emission) {
        drawBloomEmission(emission, size, size, this.config, this.grid, values, this.ramp)
        composer.composite(ctx, size, size, this.config.postfx.bloom)
      }
    }
    return canvas
  }

  getRamp(): RGB[] {
    return this.ramp
  }
}
