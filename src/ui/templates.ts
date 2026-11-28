import type { AppStore } from '../store'
import type { CustomPreset, Preset } from '../types'
import { PRESETS } from '../presets'
import { effectivePeriod } from '../config'
import { PeekRenderer, previewForPreset } from '../peek'
import { icon } from './icons'
import { $, el, escapeHtml } from './dom'

interface TemplateOptions {
  onSave: () => void
  onShortcuts: () => void
  onRename: (item: CustomPreset) => void
  onDelete: (item: CustomPreset) => void
}

interface ThumbEntry {
  canvas: HTMLCanvasElement
  renderer: PeekRenderer
}

export class TemplatesView {
  readonly root: HTMLElement
  private store: AppStore
  private options: TemplateOptions
  private listMount: HTMLElement
  private customMount: HTMLElement
  private customCount: HTMLElement
  private thumbs: ThumbEntry[] = []
  private lastKey = ''

  constructor(store: AppStore, mount: HTMLElement, options: TemplateOptions) {
    this.store = store
    this.options = options
    this.root = mount
    mount.innerHTML = `
      <div class="rail-head">
        <div>
          <div class="eyebrow">TEMPLATES <span class="eyebrow-count">${String(PRESETS.length).padStart(2, '0')}</span></div>
          <h2 class="rail-title">呼吸模板</h2>
        </div>
        <button type="button" class="icon-btn rail-save" title="保存当前为模板" aria-label="保存当前为模板">${icon('plus')}</button>
      </div>
      <p class="rail-desc">内置样式也是起点。选中载入，改动会保留在链接里。</p>
      <div class="preset-list"></div>
      <div class="rail-divider"></div>
      <div class="rail-subhead">
        <span>我的模板 <em>MY PRESETS</em></span>
        <span class="custom-count">0</span>
      </div>
      <div class="custom-list"></div>
      <div class="custom-empty" hidden>
        <span class="empty-orbit" aria-hidden="true"><i></i></span>
        <p>还没有存过自己的呼吸</p>
        <button type="button" class="btn btn-small custom-save-empty">保存当前状态</button>
      </div>
      <div class="rail-footer">
        <button type="button" class="rail-foot-btn rail-save-foot">
          <span>${icon('save')}保存当前</span><kbd>Ctrl S</kbd>
        </button>
        <button type="button" class="rail-foot-btn shortcuts-btn">
          <span>${icon('keyboard')}快捷键</span><kbd>?</kbd>
        </button>
        <p class="rail-foot-note">所有画面都在你的浏览器里生成。没有账号，没有上传。</p>
      </div>
    `
    this.listMount = $<HTMLElement>('.preset-list', mount)!
    this.customMount = $<HTMLElement>('.custom-list', mount)!
    this.customCount = $<HTMLElement>('.custom-count', mount)!
    $<HTMLButtonElement>('.rail-save', mount)!.addEventListener('click', options.onSave)
    $<HTMLButtonElement>('.rail-save-foot', mount)!.addEventListener('click', options.onSave)
    $<HTMLButtonElement>('.custom-save-empty', mount)!.addEventListener('click', options.onSave)
    $<HTMLButtonElement>('.shortcuts-btn', mount)!.addEventListener('click', options.onShortcuts)

    this.listMount.addEventListener('click', (event) => {
      const card = (event.target as HTMLElement).closest<HTMLElement>('.preset-card')
      if (!card) return
      const preset = PRESETS.find((item) => item.id === card.dataset.preset)
      if (preset) this.loadPreset(preset)
    })

    this.customMount.addEventListener('click', (event) => {
      const action = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-custom-action]')
      if (action) {
        const wrap = action.closest<HTMLElement>('.custom-wrap')
        const item = store.myPresets.find((preset) => preset.id === wrap?.dataset.customId)
        if (!item) return
        event.stopPropagation()
        if (action.dataset.customAction === 'rename') this.options.onRename(item)
        if (action.dataset.customAction === 'delete') this.options.onDelete(item)
        return
      }
      const card = (event.target as HTMLElement).closest<HTMLElement>('.preset-card')
      if (!card) return
      const item = store.myPresets.find((preset) => preset.id === card.dataset.custom)
      if (item) this.loadCustom(item)
    })

    store.subscribe((event) => {
      if (event === 'presets' || event === 'config') {
        const key = this.selectionKey()
        if (key !== this.lastKey) this.rebuild()
        else this.syncSelection()
      }
    })
    this.rebuild()
  }

  private selectionKey(): string {
    const config = this.store.config
    return [
      config.preset,
      this.store.activeCustomId ?? '',
      this.store.myPresets.map((item) => `${item.id}:${item.name}`).join('|'),
    ].join('::')
  }

  private loadPreset(preset: Preset): void {
    this.store.loadPreset(preset)
    this.syncSelection()
  }

  private loadCustom(item: CustomPreset): void {
    this.store.loadCustom(item)
    this.syncSelection()
  }

  private rebuild(): void {
    this.lastKey = this.selectionKey()
    this.thumbs = []
    const config = this.store.config
    this.listMount.innerHTML = ''
    PRESETS.forEach((preset, index) => {
      const card = this.makeCard({
        kind: 'preset',
        id: preset.id,
        number: String(index + 1).padStart(2, '0'),
        name: preset.name,
        nameEn: preset.nameEn,
        tagline: preset.tagline,
        meta: `${preset.config.grid.cols}×${preset.config.grid.rows} · ${effectivePeriod(preset.config).toFixed(1)}s · ${preset.category}`,
        config: preset.config,
        selected: config.preset === preset.id,
      })
      this.listMount.append(card)
    })

    this.customCount.textContent = String(this.store.myPresets.length)
    this.customMount.innerHTML = ''
    this.store.myPresets.forEach((item) => {
      const wrap = el('div', 'custom-wrap')
      wrap.dataset.customId = item.id
      const selected = this.store.activeCustomId === item.id
      const card = this.makeCard({
        kind: 'custom',
        id: item.id,
        number: 'MY',
        name: item.name,
        nameEn: 'CUSTOM',
        tagline: '保存于本地的自定义呼吸。',
        meta: `${item.config.grid.cols}×${item.config.grid.rows} · ${effectivePeriod(item.config).toFixed(1)}s`,
        config: item.config,
        selected,
        customId: item.id,
      })
      card.querySelector<HTMLElement>('.preset-tagline')!.remove()
      const actions = el('div', 'custom-actions')
      actions.innerHTML = `
        <button type="button" class="mini-btn" data-custom-action="rename" title="重命名" aria-label="重命名${escapeHtml(item.name)}">${icon('pencil')}</button>
        <button type="button" class="mini-btn mini-danger" data-custom-action="delete" title="删除" aria-label="删除${escapeHtml(item.name)}">${icon('trash')}</button>
      `
      wrap.append(card, actions)
      this.customMount.append(wrap)
    })
    $<HTMLElement>('.custom-empty', this.root)!.hidden = this.store.myPresets.length > 0
    this.syncSelection()
    requestAnimationFrame(() => this.renderThumbs(this.store.u))
  }

  private makeCard(data: {
    kind: 'preset' | 'custom'
    id: string
    number: string
    name: string
    nameEn: string
    tagline: string
    meta: string
    config: Preset['config']
    selected: boolean
    customId?: string
  }): HTMLButtonElement {
    const card = el('button', 'preset-card')
    card.type = 'button'
    if (data.kind === 'preset') card.dataset.preset = data.id
    else card.dataset.custom = data.customId ?? data.id
    card.setAttribute('aria-pressed', String(data.selected))
    card.innerHTML = `
      <span class="preset-thumb"><canvas width="56" height="56" aria-hidden="true"></canvas><span class="preset-num">${data.number}</span></span>
      <span class="preset-copy">
        <span class="preset-name">${escapeHtml(data.name)}<em>${escapeHtml(data.nameEn)}</em></span>
        <span class="preset-tagline">${escapeHtml(data.tagline)}</span>
        <span class="preset-meta">${escapeHtml(data.meta)}</span>
      </span>
      <span class="preset-flag" aria-hidden="true"></span>
    `
    const canvas = card.querySelector<HTMLCanvasElement>('canvas')!
    const renderer = data.kind === 'preset'
      ? previewForPreset(PRESETS.find((preset) => preset.id === data.id)!)
      : new PeekRenderer(data.config)
    this.thumbs.push({ canvas, renderer })
    return card
  }

  syncSelection(): void {
    const config = this.store.config
    for (const card of Array.from(this.listMount.querySelectorAll<HTMLElement>('.preset-card'))) {
      const selected = card.dataset.preset === config.preset
      card.classList.toggle('is-selected', selected)
      card.setAttribute('aria-pressed', String(selected))
      card.classList.toggle('is-modified', selected && this.store.isModified())
    }
    for (const card of Array.from(this.customMount.querySelectorAll<HTMLElement>('.preset-card'))) {
      const item = this.store.myPresets.find((preset) => preset.id === card.dataset.custom)
      const selected = this.store.activeCustomId === item?.id
      card.classList.toggle('is-selected', selected)
      card.setAttribute('aria-pressed', String(selected))
    }
  }

  renderThumbs(u: number): void {
    for (const thumb of this.thumbs) {
      if (!thumb.canvas.isConnected) continue
      thumb.renderer.render(thumb.canvas, u)
    }
  }

  scrollToMine(): void {
    const empty = $<HTMLElement>('.custom-empty', this.root)
    empty?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }
}
