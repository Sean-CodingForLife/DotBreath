import type { AppStore } from '../store'
import type { CustomPreset, Preset } from '../types'
import { PRESETS } from '../presets'
import { PATTERNS } from '../patterns'
import { effectivePeriod } from '../config'
import { PeekRenderer, previewForPreset } from '../peek'
import { icon } from './icons'
import { $, el, escapeHtml } from './dom'

interface Entry {
  canvas: HTMLCanvasElement
  renderer: PeekRenderer
}

export class GalleryView {
  readonly root: HTMLElement
  private store: AppStore
  private grid: HTMLElement
  private customSection: HTMLElement
  private customGrid: HTMLElement
  private entries: Entry[] = []
  private visible = false

  constructor(store: AppStore, mount: HTMLElement) {
    this.store = store
    this.root = mount
    const count = String(PRESETS.length).padStart(2, '0')
    mount.innerHTML = `
      <div class="gallery-inner">
        <header class="gallery-head">
          <div class="gallery-eyebrow"><span class="live-dot"></span>SHOWCASE <span>/</span> ${count} COLLECTED</div>
          <h1 class="gallery-title">${PRESETS.length} 种呼吸方式<span>Ways to breathe</span></h1>
          <p class="gallery-lead">${PRESETS.length} 种点阵呼吸：扩散、搏动、闪烁、漂移、坠落、旋转、扫描、干涉与同频，也有爱心、星星、月亮等图标轮廓。每一件都可以进入工坊继续修改。</p>
          <div class="gallery-legend">
            <span><i></i>实时预览</span>
            <span>点击任意作品进入工坊</span>
            <span class="gallery-legend-right">NO. 01—${count}</span>
          </div>
        </header>
        <div class="gallery-grid"></div>
        <section class="gallery-mine" hidden>
          <div class="gallery-mine-head"><span>我的模板</span><em>COLLECTED LOCALLY</em></div>
          <div class="gallery-grid gallery-grid-custom"></div>
        </section>
        <footer class="gallery-foot">
          <span>DOTBREATH · 点阵呼吸灯 PLAYGROUND</span>
          <span>96 × 96 → 40 × 40 · CANVAS 2D</span>
        </footer>
      </div>
    `
    this.grid = $<HTMLElement>('.gallery-grid', mount)!
    this.customSection = $<HTMLElement>('.gallery-mine', mount)!
    this.customGrid = $<HTMLElement>('.gallery-grid-custom', mount)!
    this.grid.addEventListener('click', (event) => {
      const card = (event.target as HTMLElement).closest<HTMLElement>('.gallery-card')
      if (!card) return
      const preset = PRESETS.find((item) => item.id === card.dataset.preset)
      if (preset) this.openPreset(preset)
    })
    this.customGrid.addEventListener('click', (event) => {
      const card = (event.target as HTMLElement).closest<HTMLElement>('.gallery-card')
      if (!card) return
      const item = store.myPresets.find((preset) => preset.id === card.dataset.custom)
      if (item) this.openCustom(item)
    })
    store.subscribe((event) => {
      if (event === 'presets') this.rebuild()
    })
    this.rebuild()
  }

  private openPreset(preset: Preset): void {
    this.store.loadPreset(preset)
    this.store.setView('playground')
  }

  private openCustom(item: CustomPreset): void {
    this.store.loadCustom(item)
    this.store.setView('playground')
  }

  private rebuild(): void {
    this.grid.innerHTML = ''
    this.entries = []
    PRESETS.forEach((preset, index) => {
      const card = this.makeCard({
        preset,
        index: String(index + 1).padStart(2, '0'),
        custom: false,
      })
      this.grid.append(card)
    })
    this.customGrid.innerHTML = ''
    this.entries = this.entries.filter((entry) => entry.canvas.isConnected)
    this.store.myPresets.forEach((item, index) => {
      this.customGrid.append(
        this.makeCard({
          custom: true,
          item,
          index: String(index + 1).padStart(2, '0'),
        }),
      )
    })
    this.customSection.hidden = this.store.myPresets.length === 0
    requestAnimationFrame(() => this.renderFrame(this.store.u))
  }

  private makeCard(data: {
    preset?: Preset
    item?: CustomPreset
    index: string
    custom: boolean
  }): HTMLButtonElement {
    const card = el('button', `gallery-card${data.custom ? ' gallery-card-custom' : ''}`)
    card.type = 'button'
    if (data.preset) card.dataset.preset = data.preset.id
    if (data.item) card.dataset.custom = data.item.id
    const config = data.preset?.config ?? data.item!.config
    const name = data.preset?.name ?? data.item!.name
    const nameEn = data.preset?.nameEn ?? 'Custom'
    const tagline = data.preset?.tagline ?? '你自己的呼吸，随时可以继续修改。'
    const period = effectivePeriod(config)
    const maskLabel = config.grid.mask === 'circle' ? '圆形遮罩' : '满阵'
    const patternLabel =
      config.grid.pattern && config.grid.pattern !== 'none'
        ? PATTERNS[config.grid.pattern].name
        : ''
    card.innerHTML = `
      <span class="gallery-canvas-wrap">
        <canvas aria-hidden="true"></canvas>
        <span class="gallery-num">${data.index}</span>
        <span class="gallery-open">进入工坊 ${icon('arrowLeft')}</span>
      </span>
      <span class="gallery-copy">
        <span class="gallery-name-row">
          <strong>${escapeHtml(name)}</strong>
          <em>${escapeHtml(nameEn)}</em>
        </span>
        <span class="gallery-tagline">${escapeHtml(tagline)}</span>
        <span class="gallery-meta">
          <span>${config.grid.cols} × ${config.grid.rows}</span>
          <span>${period.toFixed(1)}s</span>
          <span>${maskLabel}${patternLabel ? ` · ${patternLabel}` : ''}</span>
        </span>
      </span>
    `
    const canvas = card.querySelector<HTMLCanvasElement>('canvas')!
    this.entries.push({
      canvas,
      renderer: data.preset ? previewForPreset(data.preset) : new PeekRenderer(config),
    })
    return card
  }

  renderFrame(u: number): void {
    for (const entry of this.entries) {
      if (!entry.canvas.isConnected) continue
      entry.renderer.render(entry.canvas, u)
    }
  }

  setVisible(visible: boolean): void {
    if (!visible || this.visible) return
    this.visible = true
    this.rebuild()
  }

  hide(): void {
    this.visible = false
  }
}
