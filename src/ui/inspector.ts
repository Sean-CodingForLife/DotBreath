import type { AppStore } from '../store'
import type { Dot } from '../types'
import { buildGrid } from '../grid'
import { dotBrightness, easeOutCubic } from '../effects'
import { buildRamp, cssRgb, hexToRgb, rgbToHex, sampleRamp, type RGB } from '../color'
import { icon } from './icons'
import { $ } from './dom'
import { copyText } from '../exporters'
import { showToast } from '../toast'

const CURVE_SAMPLES = 256

export class InspectorView {
  readonly root: HTMLElement
  private store: AppStore
  private empty: HTMLElement
  private content: HTMLElement
  private indexEl: HTMLElement
  private swatchEl: HTMLElement
  private gridEl: HTMLElement
  private curve: HTMLCanvasElement
  private curveMeta: HTMLElement
  private values: Float32Array | null = null
  private valuesKey = ''
  private dot: Dot | null = null
  private curveWrap: HTMLElement
  private visible = false
  private ramp: RGB[] | null = null
  private rampKey = ''
  private liveTimer: number | null = null

  constructor(store: AppStore, mount: HTMLElement) {
    this.store = store
    this.root = mount
    mount.innerHTML = `
      <div class="panel-intro">
        <p>锁定任意一个点，查看它这一整轮里的亮度曲线。</p>
        <span class="panel-intro-tag">INSPECT</span>
      </div>
      <div class="inspector">
        <div class="inspect-title-row">
          <div>
            <div class="eyebrow">POINT INSPECTOR</div>
            <h3 class="inspect-title">单点检视</h3>
          </div>
          <button type="button" class="icon-btn inspect-clear" title="取消锁定" aria-label="取消锁定">${icon('close')}</button>
        </div>
        <div class="inspect-empty">
          <div class="empty-rings" aria-hidden="true"><span></span><span></span><span></span></div>
          <p>还没有锁定点</p>
          <small>把鼠标移到画布上查看实时数据，点击即可锁定。</small>
        </div>
        <div class="inspect-content" hidden>
          <div class="inspect-hero">
            <div class="inspect-index-wrap">
              <span class="inspect-hash">POINT</span>
              <strong class="inspect-index">#000</strong>
            </div>
            <span class="inspect-swatch" aria-hidden="true"></span>
          </div>
          <div class="inspect-grid"></div>
          <div class="panel-subhead">
            <span>整轮亮度</span>
            <span class="curve-meta"></span>
          </div>
          <div class="curve-wrap"><canvas class="curve-canvas"></canvas></div>
          <div class="curve-axis"><span>0.00</span><span>0.25</span><span>0.50</span><span>0.75</span><span>1.00</span></div>
          <div class="inspect-actions">
            <button type="button" class="btn btn-small inspect-copy">复制点位数据</button>
          </div>
          <p class="inspect-note">曲线由同一套效果函数直接采样，与时间轴和硬件导出保持一致。</p>
        </div>
      </div>
    `
    this.empty = $<HTMLElement>('.inspect-empty', mount)!
    this.content = $<HTMLElement>('.inspect-content', mount)!
    this.indexEl = $<HTMLElement>('.inspect-index', mount)!
    this.swatchEl = $<HTMLElement>('.inspect-swatch', mount)!
    this.gridEl = $<HTMLElement>('.inspect-grid', mount)!
    this.curve = $<HTMLCanvasElement>('.curve-canvas', mount)!
    this.curveMeta = $<HTMLElement>('.curve-meta', mount)!
    this.curveWrap = $<HTMLElement>('.curve-wrap', mount)!
    $<HTMLButtonElement>('.inspect-clear', mount)!.addEventListener('click', () => {
      store.setPinnedIndex(null)
    })
    $<HTMLButtonElement>('.inspect-copy', mount)!.addEventListener('click', async () => {
      if (!this.dot) return
      const value = dotBrightness(store.config, this.dot, store.u)
      const text = [
        `DotBreath · ${store.config.preset}`,
        `point #${this.dot.index}`,
        `col ${this.dot.x} / row ${this.dot.y}`,
        `r ${this.dot.r.toFixed(3)} / theta ${Math.round(this.dot.theta * 360)}°`,
        `u ${store.u.toFixed(4)} / b ${value.toFixed(4)}`,
        `grid ${store.config.grid.cols}x${store.config.grid.rows}`,
      ].join('\n')
      const ok = await copyText(text)
      showToast(ok ? '点位数据已复制' : '复制失败，请手动选择', ok ? 'ok' : 'error')
    })
    new ResizeObserver(() => this.queueDraw()).observe(this.curveWrap)
    store.subscribe((event) => {
      if (event === 'pin') {
        this.sync()
        this.queueDraw()
      } else if (event === 'config') {
        this.sync()
        this.values = null
        this.queueDraw()
      } else if (event === 'playback') {
        this.sync()
        this.draw()
      } else if (event === 'accent') {
        this.queueDraw()
      }
    })
    this.sync()
  }

  private resolveDot(): Dot | null {
    const pinned = this.store.pinnedIndex
    if (pinned === null) return null
    const grid = buildGrid(this.store.config)
    return grid.dots.find((dot) => dot.index === pinned && dot.active) ?? null
  }

  sync(): void {
    this.dot = this.resolveDot()
    const has = this.dot !== null
    this.empty.hidden = has
    this.content.hidden = !has
    if (!this.dot) return
    const dot = this.dot
    const b = dotBrightness(this.store.config, dot, this.store.u)
    const stopsKey = JSON.stringify(this.store.config.color.stops)
    if (!this.ramp || this.rampKey !== stopsKey) {
      this.ramp = buildRamp(this.store.config.color.stops)
      this.rampKey = stopsKey
    }
    const color = sampleRamp(this.ramp, b)
    this.indexEl.textContent = `#${String(dot.index).padStart(3, '0')}`
    this.swatchEl.style.background = cssRgb(color)
    this.swatchEl.style.setProperty('--swatch-glow', cssRgb(color, 0.5))
    const size = this.store.config.dot.minSize +
      (this.store.config.dot.size - this.store.config.dot.minSize) * easeOutCubic(b)
    this.gridEl.innerHTML = `
      <div><span>列 / 行</span><b>${dot.x} / ${dot.y}</b></div>
      <div><span>网格索引</span><b>${dot.index}</b></div>
      <div><span>归一化半径</span><b>${dot.r.toFixed(3)}</b></div>
      <div><span>角度</span><b>${Math.round(dot.theta * 360)}°</b></div>
      <div><span>当前亮度</span><b>${b.toFixed(4)}</b></div>
      <div><span>当前直径</span><b>${size.toFixed(3)}</b></div>
      <div><span>颜色</span><b>${rgbToHex(color).toUpperCase()}</b></div>
      <div><span>相位 u</span><b>${this.store.u.toFixed(4)}</b></div>
    `
    this.curveMeta.textContent = `b ${b.toFixed(2)} · 点击时间轴可对照`
  }

  updateLive(): void {
    if (!this.visible || !this.dot || !this.store.playing || this.liveTimer !== null) return
    this.liveTimer = window.setTimeout(() => {
      this.liveTimer = null
      if (!this.visible) return
      this.sync()
      this.draw()
    }, 90)
  }

  private queueDraw(): void {
    if (!this.visible || !this.dot) return
    this.sync()
    this.draw()
  }

  private ensureValues(): Float32Array {
    if (!this.dot) return new Float32Array(CURVE_SAMPLES)
    const key = JSON.stringify(this.store.config)
    if (this.values && this.valuesKey === key) return this.values
    const values = new Float32Array(CURVE_SAMPLES)
    for (let i = 0; i < CURVE_SAMPLES; i++) {
      values[i] = dotBrightness(this.store.config, this.dot, i / (CURVE_SAMPLES - 1))
    }
    this.values = values
    this.valuesKey = key
    let peak = 0
    let peakAt = 0
    values.forEach((value, index) => {
      if (value > peak) {
        peak = value
        peakAt = index
      }
    })
    this.curveMeta.dataset.peak = `${peak.toFixed(3)}@${peakAt}`
    return values
  }

  private draw(): void {
    if (!this.visible || !this.dot) return
    const rect = this.curveWrap.getBoundingClientRect()
    const cssWidth = Math.max(120, rect.width)
    const cssHeight = Math.max(72, rect.height || 92)
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    if (this.curve.width !== Math.round(cssWidth * dpr) || this.curve.height !== Math.round(cssHeight * dpr)) {
      this.curve.width = Math.round(cssWidth * dpr)
      this.curve.height = Math.round(cssHeight * dpr)
    }
    const ctx = this.curve.getContext('2d')
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, cssWidth, cssHeight)
    const values = this.ensureValues()
    const accent = this.store.accentColor()
    const pad = 8
    const w = cssWidth - pad * 2
    const h = cssHeight - pad * 2

    ctx.strokeStyle = 'rgba(255,255,255,.07)'
    ctx.lineWidth = 1
    for (let i = 1; i < 4; i++) {
      const y = pad + (h * i) / 4
      ctx.beginPath()
      ctx.moveTo(pad, y)
      ctx.lineTo(pad + w, y)
      ctx.stroke()
    }

    const path = new Path2D()
    values.forEach((value, index) => {
      const x = pad + (index / (CURVE_SAMPLES - 1)) * w
      const y = pad + (1 - value) * h
      if (index === 0) path.moveTo(x, y)
      else path.lineTo(x, y)
    })
    const fill = new Path2D(path)
    fill.lineTo(pad + w, pad + h)
    fill.lineTo(pad, pad + h)
    fill.closePath()
    const gradient = ctx.createLinearGradient(0, pad, 0, pad + h)
    gradient.addColorStop(0, cssRgb(hexToRgb(accent), 0.3))
    gradient.addColorStop(1, cssRgb(hexToRgb(accent), 0.01))
    ctx.fillStyle = gradient
    ctx.fill(fill)
    ctx.strokeStyle = accent
    ctx.lineWidth = 1.4
    ctx.stroke(path)

    const u = ((this.store.u % 1) + 1) % 1
    const x = pad + u * w
    const index = Math.round(u * (CURVE_SAMPLES - 1))
    const b = values[index] ?? 0
    const y = pad + (1 - b) * h
    ctx.strokeStyle = 'rgba(255,255,255,.24)'
    ctx.setLineDash([2, 3])
    ctx.beginPath()
    ctx.moveTo(x, pad)
    ctx.lineTo(x, pad + h)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.fillStyle = accent
    ctx.beginPath()
    ctx.arc(x, y, 3.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(8,9,10,.8)'
    ctx.beginPath()
    ctx.arc(x, y, 1.2, 0, Math.PI * 2)
    ctx.fill()

    if (this.store.playing) {
      this.sync()
      this.curveMeta.textContent = `b ${b.toFixed(2)} · 播放在 ${u.toFixed(2)}`
    }
  }

  setVisible(visible: boolean): void {
    this.visible = visible
    if (!visible) {
      if (this.liveTimer !== null) window.clearTimeout(this.liveTimer)
      this.liveTimer = null
      return
    }
    this.sync()
    this.draw()
  }
}

