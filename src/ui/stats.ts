import type { AppStore } from '../store'
import type { EngineStats } from '../engine'
import { effectivePeriod, frameCount } from '../config'
import { cssRgb, hexToRgb } from '../color'
import { buildGrid } from '../grid'
import { $ } from './dom'
import { switchControl } from './controls'

export class StatsView {
  readonly root: HTMLElement
  private store: AppStore
  private metrics: HTMLElement
  private canvas: HTMLCanvasElement
  private chartWrap: HTMLElement
  private stats: EngineStats = { fps: 0, frameMs: 0, samples: [] }
  private perfSwitch: ReturnType<typeof switchControl>
  private sampleRate: HTMLElement
  private visible = false

  constructor(store: AppStore, mount: HTMLElement) {
    this.store = store
    this.root = mount
    mount.innerHTML = `
      <div class="panel-intro">
        <p>实时帧率、画布开销与当前循环的离散帧数。</p>
        <span class="panel-intro-tag">LIVE METRICS</span>
      </div>
      <div class="stats">
        <div class="stats-metrics"></div>
        <div class="panel-subhead"><span>帧时间</span><span class="sample-rate">60 SAMPLES</span></div>
        <div class="stats-chart-wrap">
          <canvas class="stats-chart"></canvas>
          <div class="stats-chart-guides"><span>33ms</span><span>16.7ms</span><span>0ms</span></div>
        </div>
        <div class="stats-legend"><span><i style="background:var(--accent)"></i>帧耗时</span><span>越低越稳</span></div>
        <div class="stats-switch"></div>
        <div class="stats-note">
          <p>省电模式会关闭光晕并限制 DPR，适合 40×40 或较旧的集显。</p>
          <p>页面切到后台时动画自动暂停，回来不会跳帧。</p>
        </div>
        <div class="panel-subhead"><span>当前配置</span><span>CONFIG</span></div>
        <div class="stats-config"></div>
      </div>
    `
    this.metrics = $<HTMLElement>('.stats-metrics', mount)!
    this.canvas = $<HTMLCanvasElement>('.stats-chart', mount)!
    this.chartWrap = $<HTMLElement>('.stats-chart-wrap', mount)!
    this.sampleRate = $<HTMLElement>('.sample-rate', mount)!
    this.perfSwitch = switchControl({
      label: '省电模式',
      hint: '关闭光晕 · DPR 限制为 1',
      checked: store.performanceMode,
      onChange: (checked) => store.setPerformanceMode(checked),
    })
    $<HTMLElement>('.stats-switch', mount)!.append(this.perfSwitch.root)
    new ResizeObserver(() => {
      if (this.visible) this.drawChart()
    }).observe(this.chartWrap)
    store.subscribe((event) => {
      if (event === 'config' || event === 'ui') this.sync()
      if (event === 'accent') this.drawChart()
    })
    this.sync()
  }

  setStats(stats: EngineStats): void {
    this.stats = stats
    if (!this.visible) return
    this.paintMetrics()
    this.drawChart()
  }

  setVisible(visible: boolean): void {
    this.visible = visible
    if (!visible) return
    this.paintMetrics()
    this.drawChart()
  }

  sync(): void {
    this.perfSwitch.set(this.store.performanceMode)
    if (!this.visible) return
    this.paintMetrics()
    this.drawChart()
  }

  private paintMetrics(): void {
    const config = this.store.config
    const grid = buildGrid(config)
    const active = grid.activeCount
    const size = this.store.performanceMode ? 1 : Math.min(2, window.devicePixelRatio || 1)
    const stage = document.querySelector<HTMLCanvasElement>('.scene-canvas')
    const width = stage?.width ?? 0
    const height = stage?.height ?? 0
    this.metrics.innerHTML = `
      <div class="metric metric-wide">
        <span class="metric-label">FPS</span>
        <strong class="metric-value">${this.stats.fps ? this.stats.fps.toFixed(0) : '—'}</strong>
        <span class="metric-sub">${this.stats.fps >= 56 ? '稳定' : this.stats.fps >= 40 ? '轻微掉帧' : this.stats.fps ? '掉帧' : '等待播放'}</span>
      </div>
      <div class="metric">
        <span class="metric-label">FRAME</span>
        <strong class="metric-value">${this.stats.frameMs ? this.stats.frameMs.toFixed(1) : '—'}<small>ms</small></strong>
        <span class="metric-sub">EMA</span>
      </div>
      <div class="metric">
        <span class="metric-label">DOTS</span>
        <strong class="metric-value">${active}</strong>
        <span class="metric-sub">共 ${config.grid.cols}×${config.grid.rows}</span>
      </div>
      <div class="metric">
        <span class="metric-label">CANVAS</span>
        <strong class="metric-value">${width}×${height}</strong>
        <span class="metric-sub">DPR ${size.toFixed(1)}</span>
      </div>
      <div class="metric">
        <span class="metric-label">FRAMES</span>
        <strong class="metric-value">${frameCount(config)}</strong>
        <span class="metric-sub">${effectivePeriod(config).toFixed(2)}s loop</span>
      </div>
      <div class="metric">
        <span class="metric-label">EFFECT</span>
        <strong class="metric-value metric-small">${config.motion.effect}</strong>
        <span class="metric-sub">${config.motion.params ? 'params live' : ''}</span>
      </div>
    `
    this.sampleRate.textContent = `${this.stats.samples.length || 0} SAMPLES`
    this.syncConfig()
  }

  private syncConfig(): void {
    const config = this.store.config
    const target = $<HTMLElement>('.stats-config', this.root)
    if (!target) return
    target.innerHTML = `
      <div><span>周期 / 速度</span><b>${config.motion.period.toFixed(2)}s / ${config.motion.speed.toFixed(2)}×</b></div>
      <div><span>幅度 / 伽马 / 底光</span><b>${config.motion.amplitude.toFixed(2)} / ${config.motion.gamma.toFixed(2)} / ${config.motion.floor.toFixed(3)}</b></div>
      <div><span>点形 / 大小</span><b>${config.dot.shape} / ${config.dot.size.toFixed(2)}</b></div>
      <div><span>Bloom</span><b>${config.postfx.bloom.enabled ? `${config.postfx.bloom.intensity.toFixed(2)} / R${config.postfx.bloom.radius.toFixed(2)} / T${config.postfx.bloom.threshold.toFixed(2)}` : 'OFF'}</b></div>
      <div><span>点精灵缓存</span><b>48 档 + 256 级 LUT</b></div>
    `
  }

  private drawChart(): void {
    const rect = this.chartWrap.getBoundingClientRect()
    const width = Math.max(120, rect.width)
    const height = Math.max(52, rect.height || 96)
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    if (this.canvas.width !== Math.round(width * dpr) || this.canvas.height !== Math.round(height * dpr)) {
      this.canvas.width = Math.round(width * dpr)
      this.canvas.height = Math.round(height * dpr)
    }
    const ctx = this.canvas.getContext('2d')
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, width, height)
    const accent = this.store.accentColor()
    const samples = this.stats.samples
    const pad = 4
    const w = width - pad * 2
    const h = height - pad * 2
    const maxMs = 33.4

    ctx.strokeStyle = 'rgba(255,255,255,.06)'
    ctx.lineWidth = 1
    for (let i = 1; i < 4; i++) {
      const y = pad + (h * i) / 4
      ctx.beginPath()
      ctx.moveTo(pad, y)
      ctx.lineTo(pad + w, y)
      ctx.stroke()
    }

    if (!samples.length) {
      ctx.fillStyle = 'rgba(255,255,255,.24)'
      ctx.font = '11px ui-monospace, Consolas, monospace'
      ctx.textAlign = 'center'
      ctx.fillText('播放后开始采样', width / 2, height / 2)
      return
    }

    const points = samples.map((value, index) => ({
      x: pad + (index / Math.max(1, samples.length - 1)) * w,
      y: pad + (1 - Math.min(1, value / maxMs)) * h,
    }))
    const line = new Path2D()
    points.forEach((point, index) => {
      if (index === 0) line.moveTo(point.x, point.y)
      else line.lineTo(point.x, point.y)
    })
    const fill = new Path2D(line)
    fill.lineTo(points[points.length - 1].x, pad + h)
    fill.lineTo(points[0].x, pad + h)
    fill.closePath()
    const grad = ctx.createLinearGradient(0, pad, 0, pad + h)
    grad.addColorStop(0, cssRgb(hexToRgb(accent), 0.32))
    grad.addColorStop(1, cssRgb(hexToRgb(accent), 0.02))
    ctx.fillStyle = grad
    ctx.fill(fill)
    ctx.strokeStyle = accent
    ctx.lineWidth = 1.3
    ctx.stroke(line)
    const last = points[points.length - 1]
    ctx.fillStyle = accent
    ctx.beginPath()
    ctx.arc(last.x, last.y, 2.6, 0, Math.PI * 2)
    ctx.fill()
  }
}
