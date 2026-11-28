import type { AppStore } from '../store'
import type { Accent } from '../types'
import { ACCENTS } from '../config'
import { icon, type IconName } from './icons'
import { $ } from './dom'

export type ExportKind =
  | 'png1'
  | 'png2'
  | 'png-transparent'
  | 'json'
  | 'share'
  | 'hardware'
  | 'save'
  | 'dice'

interface TopbarOptions {
  onDice: () => void
  onShare: () => void
  onExport: (kind: ExportKind) => void
  onMobilePanel: (panel: 'templates' | 'panel', trigger: HTMLButtonElement) => void
}

const menuItems: Array<
  | { group: string }
  | { kind: ExportKind; label: string; hint?: string; iconName: IconName; beta?: boolean }
> = [
  { group: '图片' },
  { kind: 'png1', label: 'PNG · 1024 px', hint: '完整背景', iconName: 'image' },
  { kind: 'png2', label: 'PNG · 2048 px', hint: '2× 出片', iconName: 'image' },
  { kind: 'png-transparent', label: '透明 PNG', hint: '仅点阵', iconName: 'spark' },
  { group: '数据' },
  { kind: 'json', label: '配置 JSON', hint: '可再次导入', iconName: 'code' },
  { kind: 'share', label: '复制分享链接', hint: '还原全部参数', iconName: 'link' },
  { kind: 'save', label: '保存为我的模板', hint: '仅本地', iconName: 'save' },
  { group: '创作' },
  { kind: 'dice', label: '灵感骰子', hint: '随机组合一套变体', iconName: 'shuffle' },
  { group: '硬件' },
  { kind: 'hardware', label: '硬件帧序列', hint: 'WS2812 / FastLED', iconName: 'chip', beta: true },
]

export class TopbarView {
  readonly root: HTMLElement
  private store: AppStore
  private viewButtons: HTMLButtonElement[]
  private accentButtons: HTMLButtonElement[]
  private undoButton: HTMLButtonElement
  private redoButton: HTMLButtonElement
  private exportButton: HTMLButtonElement
  private exportMenu: HTMLElement
  private menuOpen = false

  constructor(store: AppStore, mount: HTMLElement, options: TopbarOptions) {
    this.store = store
    this.root = mount
    mount.innerHTML = `
      <div class="topbar-brand">
        <button type="button" class="brand" data-view="playground" aria-label="回到工坊">
          <span class="brand-mark" aria-hidden="true">
            ${Array.from({ length: 9 }, (_, index) => `<i style="--i:${index}"></i>`).join('')}
          </span>
          <span class="brand-copy"><strong>DOTBREATH</strong><small>点阵呼吸灯</small></span>
        </button>
      </div>
      <nav class="topbar-views" aria-label="视图">
        <button type="button" class="view-tab" data-view="playground"><span>工坊</span><em>PLAYGROUND</em></button>
        <button type="button" class="view-tab" data-view="gallery"><span>展厅</span><em>GALLERY</em></button>
      </nav>
      <div class="topbar-actions">
        <div class="history-actions">
          <button type="button" class="icon-btn topbar-icon undo-btn" title="撤销 Ctrl+Z" aria-label="撤销">${icon('undo')}</button>
          <button type="button" class="icon-btn topbar-icon redo-btn" title="重做 Shift+Ctrl+Z" aria-label="重做">${icon('redo')}</button>
        </div>
        <span class="topbar-sep"></span>
        <button type="button" class="topbar-mobile" data-mobile-panel="templates" aria-label="打开模板库" aria-controls="templates-panel" aria-expanded="false">模板</button>
        <button type="button" class="topbar-mobile" data-mobile-panel="panel" aria-label="打开调节面板" aria-controls="settings-panel" aria-expanded="false">调节</button>
        <button type="button" class="btn btn-ghost topbar-dice" aria-label="灵感骰子" title="灵感骰子">${icon('shuffle')}<span>灵感骰子</span></button>
        <button type="button" class="btn btn-ghost topbar-share" aria-label="分享链接" title="分享链接">${icon('share')}<span>分享</span></button>
        <div class="export-wrap">
          <button type="button" class="btn btn-primary topbar-export" aria-expanded="false" aria-haspopup="menu">导出 ${icon('chevron')}</button>
          <div class="export-menu" role="menu" hidden>
            ${menuItems
              .map((item) =>
                'group' in item
                  ? `<div class="menu-group" role="presentation">${item.group}</div>`
                  : `<button type="button" class="menu-item" role="menuitem" data-export="${item.kind}">
                      <span class="menu-icon">${icon(item.iconName)}</span>
                      <span class="menu-copy"><span>${item.label}${item.beta ? '<em class="menu-beta">BETA</em>' : ''}</span><small>${item.hint ?? ''}</small></span>
                    </button>`,
              )
              .join('')}
          </div>
        </div>
        <div class="accent-switches" role="group" aria-label="界面焦点色">
          ${(Object.keys(ACCENTS) as Accent[])
            .map(
              (accent) =>
                `<button type="button" class="accent-dot" data-accent="${accent}" style="--dot:${ACCENTS[accent].color}" title="${ACCENTS[accent].name}" aria-label="切换焦点色为${ACCENTS[accent].name}"></button>`,
            )
            .join('')}
        </div>
      </div>
    `
    this.viewButtons = Array.from(mount.querySelectorAll<HTMLButtonElement>('.view-tab'))
    this.accentButtons = Array.from(mount.querySelectorAll<HTMLButtonElement>('.accent-dot'))
    this.undoButton = $<HTMLButtonElement>('.undo-btn', mount)!
    this.redoButton = $<HTMLButtonElement>('.redo-btn', mount)!
    this.exportButton = $<HTMLButtonElement>('.topbar-export', mount)!
    this.exportMenu = $<HTMLElement>('.export-menu', mount)!

    for (const button of this.viewButtons) {
      button.addEventListener('click', () => {
        this.store.setView(button.dataset.view as 'playground' | 'gallery')
      })
    }
    $<HTMLButtonElement>('.brand', mount)!.addEventListener('click', () => {
      this.store.setView('playground')
    })
    for (const button of this.accentButtons) {
      button.addEventListener('click', () => {
        this.store.applyAccent(button.dataset.accent as Accent)
      })
    }
    this.undoButton.addEventListener('click', () => this.store.undo())
    this.redoButton.addEventListener('click', () => this.store.redo())
    $<HTMLButtonElement>('.topbar-dice', mount)!.addEventListener('click', options.onDice)
    $<HTMLButtonElement>('.topbar-share', mount)!.addEventListener('click', options.onShare)
    for (const button of Array.from(mount.querySelectorAll<HTMLButtonElement>('.topbar-mobile'))) {
      button.addEventListener('click', () => {
        options.onMobilePanel(button.dataset.mobilePanel as 'templates' | 'panel', button)
      })
    }

    this.exportButton.addEventListener('click', (event) => {
      event.stopPropagation()
      this.toggleMenu(!this.menuOpen)
    })
    this.exportButton.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
      event.preventDefault()
      event.stopPropagation()
      this.toggleMenu(true)
      this.focusMenuItem(event.key === 'ArrowDown' ? 0 : -1)
    })
    this.exportMenu.addEventListener('click', (event) => {
      const item = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-export]')
      if (!item) return
      this.toggleMenu(false)
      this.exportButton.focus()
      options.onExport(item.dataset.export as ExportKind)
    })
    this.exportMenu.addEventListener('keydown', (event) => {
      const items = this.menuItems()
      const current = items.indexOf(document.activeElement as HTMLButtonElement)
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        event.stopPropagation()
        const delta = event.key === 'ArrowDown' ? 1 : -1
        this.focusMenuItem((current + delta + items.length) % items.length)
      } else if (event.key === 'Home' || event.key === 'End') {
        event.preventDefault()
        event.stopPropagation()
        this.focusMenuItem(event.key === 'Home' ? 0 : items.length - 1)
      } else if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        this.toggleMenu(false)
        this.exportButton.focus()
      }
    })
    document.addEventListener('click', (event) => {
      if (!this.menuOpen) return
      if (!this.exportMenu.contains(event.target as Node) && !this.exportButton.contains(event.target as Node)) {
        this.toggleMenu(false)
      }
    })
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && this.menuOpen) this.toggleMenu(false)
    })

    store.subscribe((event) => {
      if (event === 'ui' || event === 'history' || event === 'accent' || event === 'config') this.sync()
    })
    this.sync()
  }

  private toggleMenu(open: boolean): void {
    this.menuOpen = open
    this.exportMenu.hidden = !open
    this.exportButton.classList.toggle('is-open', open)
    this.exportButton.setAttribute('aria-expanded', String(open))
  }

  private menuItems(): HTMLButtonElement[] {
    return Array.from(this.exportMenu.querySelectorAll<HTMLButtonElement>('[data-export]'))
  }

  private focusMenuItem(index: number): void {
    if (!this.menuOpen) this.toggleMenu(true)
    this.menuItems()[index]?.focus()
  }

  closeMenu(): void {
    if (this.menuOpen) this.toggleMenu(false)
  }

  sync(): void {
    for (const button of this.viewButtons) {
      const active = button.dataset.view === this.store.view
      button.classList.toggle('is-active', active)
      button.setAttribute('aria-current', active ? 'page' : 'false')
    }
    for (const button of this.accentButtons) {
      const active = button.dataset.accent === this.store.accent
      button.classList.toggle('is-active', active)
      button.setAttribute('aria-pressed', String(active))
    }
    this.undoButton.disabled = !this.store.canUndo()
    this.redoButton.disabled = !this.store.canRedo()
  }
}
