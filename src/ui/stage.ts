import type { Dot } from '../types'
import type { AppStore } from '../store'
import { StageRenderer } from '../renderer'
import { dotBrightness } from '../effects'
import { cssRgb, sampleRamp } from '../color'
import { effectivePeriod, frameCount } from '../config'
import { PRESETS_BY_ID, presetDisplayName, presetEnglishName } from '../presets'
import { icon } from './icons'
import { $ } from './dom'

const fmt = (value: number, digits = 2) => value.toFixed(digits)

export class StageView {
  readonly root: HTMLElement
  readonly renderer: StageRenderer
  private store: AppStore
  private screen: HTMLElement
  private overlayCanvas: HTMLCanvasElement
  private sceneCanvas: HTMLCanvasElement
  private nameEl: HTMLElement
  private nameEnEl: HTMLElement
  private taglineEl: HTMLElement
  private metaEl: HTMLElement
  private modifiedEl: HTMLElement
  private resetButton: HTMLButtonElement
  private tooltip: HTMLElement
  private hint: HTMLElement
  private toolButtons: HTMLButtonElement[]
  private hover: Dot | null = null
  private lastTooltipAt = 0
  private resizeObserver: ResizeObserver

  constructor(store: AppStore, mount: HTMLElement) {
    this.store = store
    this.root = mount
    mount.innerHTML = `
      <div class="stage-head">
        <div class="stage-head-main">
          <div class="stage-eyebrow">
            <span class="live-dot"></span>
            <span>LIVE PREVIEW</span>
            <span class="stage-eyebrow-sep">/</span>
            <span class="stage-eyebrow-muted">点阵呼吸</span>
          </div>
          <div class="stage-title-row">
            <h1 class="stage-title"><span class="stage-name"></span><span class="stage-name-en"></span></h1>
          </div>
          <p class="stage-tagline"></p>
        </div>
        <div class="stage-head-side">
          <div class="stage-meta"></div>
          <div class="stage-status">
            <span class="modified-pill" hidden><span></span>已修改</span>
            <button class="text-btn stage-reset" type="button" hidden>恢复模板</button>
          </div>
        </div>
      </div>
      <div class="stage-frame-wrap">
        <div class="stage-frame">
          <div class="stage-screen">
            <canvas class="scene-canvas" role="img" aria-label="点阵呼吸画布"></canvas>
            <canvas class="overlay-canvas" aria-hidden="true"></canvas>
            <div class="stage-tools" aria-label="调试图层">
              <button type="button" class="stage-tool" data-overlay="grid" title="网格 G">${icon('grid')}</button>
              <button type="button" class="stage-tool" data-overlay="index" title="编号 I">${icon('hash')}</button>
              <button type="button" class="stage-tool" data-overlay="heat" title="亮度热图">${icon('heat')}</button>
              <span class="stage-tool-sep"></span>
              <button type="button" class="stage-tool" data-action="focus" title="专注模式 H" aria-pressed="false">${icon('focus')}</button>
            </div>
            <button type="button" class="focus-exit" aria-label="退出专注模式">${icon('close')}<span>退出专注</span></button>
            <div class="stage-hint">点击任意点锁定检视</div>
            <div class="dot-tooltip" hidden></div>
          </div>
          <div class="stage-foot">
            <span class="stage-foot-left"><span class="stage-foot-dot"></span><span class="stage-foot-label">LOOP</span></span>
            <span class="stage-foot-mid"></span>
            <span class="stage-foot-right">H 专注</span>
          </div>
        </div>
      </div>
    `

    this.screen = $<HTMLElement>('.stage-screen', mount)!
    this.sceneCanvas = $<HTMLCanvasElement>('.scene-canvas', mount)!
    this.overlayCanvas = $<HTMLCanvasElement>('.overlay-canvas', mount)!
    this.nameEl = $<HTMLElement>('.stage-name', mount)!
    this.nameEnEl = $<HTMLElement>('.stage-name-en', mount)!
    this.taglineEl = $<HTMLElement>('.stage-tagline', mount)!
    this.metaEl = $<HTMLElement>('.stage-meta', mount)!
    this.modifiedEl = $<HTMLElement>('.modified-pill', mount)!
    this.resetButton = $<HTMLButtonElement>('.stage-reset', mount)!
    this.tooltip = $<HTMLElement>('.dot-tooltip', mount)!
    this.hint = $<HTMLElement>('.stage-hint', mount)!
    this.toolButtons = Array.from(mount.querySelectorAll('.stage-tool')) as HTMLButtonElement[]

    this.renderer = new StageRenderer(this.sceneCanvas, this.overlayCanvas, store.config)
    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(this.screen)
    this.bindEvents()
    this.store.subscribe((event) => this.onStore(event))
    this.update()
    this.resize()
    window.setTimeout(() => this.hint.classList.add('is-quiet'), 9000)
  }

  private bindEvents(): void {
    this.screen.addEventListener('pointermove', (event) => {
      if ((event.target as HTMLElement).closest('.stage-tools, .focus-exit')) {
        this.clearHover()
        return
      }
      const dot = this.dotAt(event.clientX, event.clientY)
      if (dot !== this.hover) {
        this.hover = dot
        this.drawOverlayOnly()
        if (dot) this.showTooltip(event.clientX, event.clientY)
        else this.hideTooltip()
      } else if (dot) {
        this.positionTooltip(event.clientX, event.clientY)
        this.refreshTooltip()
      }
    })

    this.screen.addEventListener('pointerleave', () => this.clearHover())
    this.screen.addEventListener('pointerdown', (event) => {
      if ((event.target as HTMLElement).closest('.stage-tools, .focus-exit')) return
      const dot = this.dotAt(event.clientX, event.clientY)
      if (dot) {
        this.store.setPinnedIndex(dot.index)
        this.store.setTab('inspect')
        this.hint.classList.add('is-quiet')
      } else {
        this.store.setPinnedIndex(null)
      }
    })

    this.resetButton.addEventListener('click', () => {
      this.store.resetToBase()
    })

    for (const button of this.toolButtons) {
      const overlay = button.dataset.overlay
      if (overlay === 'grid' || overlay === 'index' || overlay === 'heat') {
        button.addEventListener('click', () => this.store.toggleOverlay(overlay))
      }
      if (button.dataset.action === 'focus') {
        button.addEventListener('click', () => this.store.toggleFocusMode())
      }
    }
    $<HTMLButtonElement>('.focus-exit', this.root)!.addEventListener('click', () => this.store.setFocusMode(false))
  }

  private onStore(event: string): void {
    if (event === 'config') {
      this.renderer.setConfig(this.store.config)
      this.update()
      this.draw()
      const pinned = this.store.pinnedIndex
      if (pinned !== null && !this.renderer.getGrid().dots[pinned]?.active) {
        this.store.setPinnedIndex(null)
      }
    } else if (event === 'ui') {
      this.updateTools()
      this.resize()
      this.draw()
    } else if (event === 'playback' || event === 'pin' || event === 'accent') {
      this.updateTools()
      this.draw()
    } else if (event === 'history') {
      this.update()
    }
  }

  private dotAt(clientX: number, clientY: number): Dot | null {
    const rect = this.screen.getBoundingClientRect()
    return this.renderer.hitTest(clientX - rect.left, clientY - rect.top)
  }

  private resize(): void {
    const rect = this.screen.getBoundingClientRect()
    if (rect.width < 2) return
    const dpr = this.store.performanceMode ? 1 : window.devicePixelRatio || 1
    this.renderer.resize(rect.width, rect.height, dpr)
    this.draw()
  }

  update(): void {
    const config = this.store.config
    const preset = PRESETS_BY_ID[config.preset] ?? null
    const period = effectivePeriod(config)
    const frames = frameCount(config)
    this.nameEl.textContent = presetDisplayName(config)
    this.nameEnEl.textContent = presetEnglishName(config).toUpperCase()
    this.taglineEl.textContent = preset?.tagline ?? '你自己的呼吸，随时可以继续修改。'
    this.metaEl.innerHTML = `
      <span>${config.grid.cols} × ${config.grid.rows}</span>
      <span class="meta-sep"></span>
      <span>${this.renderer.getGrid().activeCount} DOTS</span>
      <span class="meta-sep"></span>
      <span>${period.toFixed(2)}s</span>
      <span class="meta-sep"></span>
      <span>${frames} FRAMES</span>
    `
    this.modifiedEl.hidden = !this.store.isModified()
    this.resetButton.hidden = !this.store.isModified()
    this.sceneCanvas.setAttribute(
      'aria-label',
      `${presetDisplayName(config)} 点阵呼吸画布，${config.grid.cols} 乘 ${config.grid.rows}，周期 ${period.toFixed(2)} 秒`,
    )
    const footMid = $<HTMLElement>('.stage-foot-mid', this.root)
    if (footMid) {
      footMid.textContent = `${config.grid.cols}×${config.grid.rows} / ${config.dot.shape.toUpperCase()} / ${config.motion.effect.toUpperCase()}`
    }
    this.updateTools()
  }

  private updateTools(): void {
    for (const button of this.toolButtons) {
      const overlay = button.dataset.overlay
      if (overlay === 'grid' || overlay === 'index' || overlay === 'heat') {
        button.classList.toggle('is-active', this.store.overlays[overlay])
        button.setAttribute('aria-pressed', String(this.store.overlays[overlay]))
      }
      if (button.dataset.action === 'focus') {
        button.classList.toggle('is-active', this.store.focusMode)
        button.setAttribute('aria-pressed', String(this.store.focusMode))
      }
    }
    const hint = $<HTMLElement>('.stage-foot-left .stage-foot-label', this.root)
    if (hint) hint.textContent = this.store.playing ? 'LOOP' : 'PAUSED'
    this.root.classList.toggle('is-paused', !this.store.playing)
  }

  draw(): void {
    this.renderer.render(this.store.u, this.store.performanceMode)
    this.drawOverlayOnly()
    if (this.hover) this.refreshTooltip()
  }

  private drawOverlayOnly(): void {
    this.renderer.drawOverlay({
      overlays: this.store.overlays,
      hoverIndex: this.hover?.index ?? null,
      pinnedIndex: this.store.pinnedIndex,
      accent: this.store.accentColor(),
      u: this.store.u,
      performance: this.store.performanceMode,
    })
  }

  private clearHover(): void {
    if (!this.hover) return
    this.hover = null
    this.hideTooltip()
    this.drawOverlayOnly()
  }

  private showTooltip(clientX: number, clientY: number): void {
    this.tooltip.hidden = false
    this.refreshTooltip()
    this.positionTooltip(clientX, clientY)
  }

  private refreshTooltip(): void {
    if (!this.hover) return
    const dot = this.hover
    const b = dotBrightness(this.store.config, dot, this.store.u)
    const ramp = this.renderer.getRamp()
    const color = sampleRamp(ramp, b)
    const theta = `${Math.round(dot.theta * 360)}°`
    this.tooltip.innerHTML = `
      <div class="tooltip-top"><span>POINT</span><strong>#${String(dot.index).padStart(3, '0')}</strong></div>
      <div class="tooltip-grid">
        <span>列 / 行</span><b>${dot.x} / ${dot.y}</b>
        <span>半径</span><b>${fmt(dot.r)}</b>
        <span>角度</span><b>${theta}</b>
        <span>亮度</span><b>${fmt(b)}</b>
      </div>
      <div class="tooltip-bar"><span style="width:${(b * 100).toFixed(1)}%"></span></div>
      <div class="tooltip-foot"><span class="tooltip-swatch" style="background:${cssRgb(color)}"></span>点击锁定此点</div>
    `
  }

  private positionTooltip(clientX: number, clientY: number): void {
    const rect = this.screen.getBoundingClientRect()
    const x = clientX - rect.left
    const y = clientY - rect.top
    const tw = this.tooltip.offsetWidth || 178
    const th = this.tooltip.offsetHeight || 150
    let left = x + 16
    let top = y + 16
    if (left + tw > rect.width - 10) left = x - tw - 16
    if (top + th > rect.height - 10) top = y - th - 16
    this.tooltip.style.left = `${Math.max(10, left)}px`
    this.tooltip.style.top = `${Math.max(10, top)}px`
  }

  private hideTooltip(): void {
    this.tooltip.hidden = true
  }

  refreshLive(): void {
    if (this.hover && this.store.playing) {
      const now = performance.now()
      if (now - this.lastTooltipAt > 110) {
        this.lastTooltipAt = now
        this.refreshTooltip()
      }
    }
  }

  lazyResize(): void {
    this.resize()
  }
}
