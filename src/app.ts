import type { Config, TabId } from './types'
import { AppStore } from './store'
import { Engine, type EngineFrame } from './engine'
import { StageView } from './ui/stage'
import { TransportView } from './ui/transport'
import { TimelineView } from './ui/timeline'
import { SettingsView } from './ui/settings'
import { InspectorView } from './ui/inspector'
import { StatsView } from './ui/stats'
import { ConfigPanelView } from './ui/configPanel'
import { TemplatesView } from './ui/templates'
import { GalleryView } from './ui/gallery'
import { TopbarView, type ExportKind } from './ui/topbar'
import {
  promptDialog,
  shortcutsDialog,
  shareDialog,
} from './ui/dialogs'
import { openHardwareDialog } from './ui/hardwareDialog'
import { showToast } from './toast'
import { confirmDialog } from './modal'
import {
  downloadConfig,
  exportPng,
  copyText,
  readConfigFile,
} from './exporters'
import { normalizeConfig, decodeConfigHash } from './config'
import { defaultParams, EFFECTS } from './effects'
import { PALETTES, presetDisplayName } from './presets'
import { $ } from './ui/dom'
import { icon } from './ui/icons'

type MobilePanel = 'templates' | 'panel' | 'none'

const TAB_LABELS: Array<{ id: TabId; label: string; en: string }> = [
  { id: 'settings', label: '调节', en: 'TUNE' },
  { id: 'inspect', label: '检视', en: 'INSPECT' },
  { id: 'stats', label: '性能', en: 'STATS' },
  { id: 'config', label: '配置', en: 'CONFIG' },
]

export function nextTabIndex(current: number, count: number, key: string): number | null {
  if (count <= 0) return null
  if (key === 'ArrowRight') return (current + 1) % count
  if (key === 'ArrowLeft') return (current - 1 + count) % count
  if (key === 'Home') return 0
  if (key === 'End') return count - 1
  return null
}

export class App {
  readonly root: HTMLElement
  private store: AppStore
  private engine: Engine
  private stage: StageView
  private timeline: TimelineView
  private templates: TemplatesView
  private gallery: GalleryView
  private inspector: InspectorView
  private stats: StatsView
  private configPanel: ConfigPanelView
  private topbar: TopbarView
  private tabButtons: HTMLButtonElement[] = []
  private galleryU = 0
  private lastThumbs = 0
  private lastGallery = 0
  private mobilePanel: MobilePanel = 'none'
  private mobileTrigger: HTMLButtonElement | null = null
  private dropDepth = 0

  constructor(mount: HTMLElement) {
    this.store = new AppStore()
    this.root = mount
    mount.innerHTML = `
      <div class="app" data-mobile-panel="none">
        <header class="topbar"></header>
        <main class="workspace">
          <aside class="rail rail-left" id="templates-panel" aria-label="模板库">
            <button type="button" class="rail-close rail-close-left" aria-label="关闭模板库">${icon('close')}</button>
            <div class="rail-scroll"></div>
          </aside>
          <section class="workspace-center" aria-label="舞台">
            <div class="center-inner">
              <div class="stage-mount"></div>
              <div class="transport-mount"></div>
              <div class="timeline-mount"></div>
            </div>
          </section>
          <aside class="rail rail-right" id="settings-panel" aria-label="调试面板">
            <button type="button" class="rail-close rail-close-right" aria-label="关闭调节面板">${icon('close')}</button>
            <nav class="panel-tabs" aria-label="调试面板" role="tablist">
              ${TAB_LABELS.map(
                (tab) =>
                  `<button type="button" class="panel-tab" id="tab-${tab.id}" data-tab="${tab.id}" role="tab" aria-controls="panel-${tab.id}" aria-selected="false" tabindex="-1"><span>${tab.label}</span><em>${tab.en}</em></button>`,
              ).join('')}
            </nav>
            <div class="panel-body">
              <div class="panel-page" id="panel-settings" data-page="settings" role="tabpanel" aria-labelledby="tab-settings"></div>
              <div class="panel-page" id="panel-inspect" data-page="inspect" role="tabpanel" aria-labelledby="tab-inspect" hidden></div>
              <div class="panel-page" id="panel-stats" data-page="stats" role="tabpanel" aria-labelledby="tab-stats" hidden></div>
              <div class="panel-page" id="panel-config" data-page="config" role="tabpanel" aria-labelledby="tab-config" hidden></div>
            </div>
          </aside>
        </main>
        <section class="gallery-view" hidden></section>
        <div class="drawer-backdrop" hidden></div>
        <div class="drop-overlay" aria-hidden="true">
          <div><span class="drop-icon">${icon('download')}</span><strong>松开以载入 DotBreath 配置</strong><small>只接受 .json 文件，非法字段会被校正</small></div>
        </div>
      </div>
    `

    const topbarMount = $<HTMLElement>('.topbar', mount)!
    const stageMount = $<HTMLElement>('.stage-mount', mount)!
    const transportMount = $<HTMLElement>('.transport-mount', mount)!
    const timelineMount = $<HTMLElement>('.timeline-mount', mount)!
    const railScroll = $<HTMLElement>('.rail-left .rail-scroll', mount)!
    const panelOuter = $<HTMLElement>('.rail-right', mount)!
    this.tabButtons = Array.from(
      panelOuter.querySelectorAll<HTMLButtonElement>('.panel-tab'),
    )
    const settingsPage = $<HTMLElement>('[data-page="settings"]', mount)!
    const inspectPage = $<HTMLElement>('[data-page="inspect"]', mount)!
    const statsPage = $<HTMLElement>('[data-page="stats"]', mount)!
    const configPage = $<HTMLElement>('[data-page="config"]', mount)!
    const galleryMount = $<HTMLElement>('.gallery-view', mount)!

    this.topbar = new TopbarView(this.store, topbarMount, {
      onDice: () => this.rollDice(),
      onShare: () => void this.shareConfig(),
      onExport: (kind) => void this.handleExport(kind),
      onMobilePanel: (panel, trigger) => this.toggleMobilePanel(panel, trigger),
    })
    this.stage = new StageView(this.store, stageMount)
    new TransportView(this.store, transportMount)
    this.timeline = new TimelineView(this.store, timelineMount)
    this.templates = new TemplatesView(this.store, railScroll, {
      onSave: () => void this.saveTemplate(),
      onShortcuts: () => shortcutsDialog(),
      onRename: (item) => void this.renameTemplate(item.id, item.name),
      onDelete: (item) => void this.deleteTemplate(item.id, item.name),
    })
    new SettingsView(this.store, settingsPage)
    this.inspector = new InspectorView(this.store, inspectPage)
    this.stats = new StatsView(this.store, statsPage)
    this.configPanel = new ConfigPanelView(this.store, configPage)
    this.gallery = new GalleryView(this.store, galleryMount)

    this.engine = new Engine(this.store, (frame) => this.onFrame(frame))
    this.engine.onStats((stats) => this.stats.setStats(stats))
    this.engine.start()

    for (const button of this.tabButtons) {
      button.addEventListener('click', () => {
        this.store.setTab(button.dataset.tab as TabId)
      })
      button.addEventListener('keydown', (event) => {
        const next = nextTabIndex(this.tabButtons.indexOf(button), this.tabButtons.length, event.key)
        if (next === null) return
        event.preventDefault()
        event.stopPropagation()
        this.store.setTab(this.tabButtons[next].dataset.tab as TabId)
        this.tabButtons[next].focus()
      })
    }
    $<HTMLElement>('.rail-close-left', mount)!.addEventListener('click', () => this.closeMobilePanel())
    $<HTMLElement>('.rail-close-right', mount)!.addEventListener('click', () => this.closeMobilePanel())
    $<HTMLElement>('.drawer-backdrop', mount)!.addEventListener('click', () => this.closeMobilePanel())

    this.store.subscribe((event) => {
      if (event === 'ui') this.syncUI()
      if (event === 'pin') {
        if (
          this.store.pinnedIndex !== null &&
          this.store.view === 'playground' &&
          window.matchMedia('(max-width: 1099px)').matches &&
          this.mobilePanel !== 'panel'
        ) {
          this.toggleMobilePanel(
            'panel',
            this.root.querySelector<HTMLButtonElement>('.topbar-mobile[data-mobile-panel="panel"]')!,
          )
        }
      }
    })
    this.bindKeyboard()
    this.bindDrop()
    this.bindHash()
    matchMedia('(max-width: 1099px)').addEventListener('change', () => this.closeMobilePanel(false))
    this.syncUI()
    this.syncTabs()
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      showToast('检测到减少动态偏好，已停在静态帧，可随时播放')
    }
    requestAnimationFrame(() => {
      this.stage.lazyResize()
      this.templates.renderThumbs(this.store.u)
    })
  }

  private onFrame(frame: EngineFrame): void {
    const { u, dt, playing } = frame
    if (this.store.view === 'playground') {
      if (playing) {
        this.stage.draw()
        this.timeline.updateProgress(u)
        this.inspector.updateLive()
      }
      const now = performance.now()
      if (this.canRenderThumbs() && playing && now - this.lastThumbs > 66) {
        this.lastThumbs = now
        this.templates.renderThumbs(u)
      }
    } else {
      this.galleryU = (this.galleryU + dt / 9) % 1
      const now = performance.now()
      if (now - this.lastGallery > 52) {
        const animateGallery = !this.store.prefersReducedMotion || this.store.playing
        if (animateGallery) {
          this.lastGallery = now
          this.gallery.renderFrame(this.galleryU)
        }
      }
    }
  }

  private canRenderThumbs(): boolean {
    return this.store.view === 'playground' &&
      !this.store.focusMode &&
      !this.store.performanceMode &&
      this.templates.root.getBoundingClientRect().width > 0 &&
      getComputedStyle(this.templates.root).visibility !== 'hidden'
  }

  private syncUI(): void {
    const app = $<HTMLElement>('.app', this.root)!
    const galleryMount = $<HTMLElement>('.gallery-view', this.root)!
    const workspace = $<HTMLElement>('.workspace', this.root)!
    const playground = this.store.view === 'playground'
    workspace.hidden = !playground
    galleryMount.hidden = playground
    app.classList.toggle('is-focus', this.store.focusMode)
    if (this.store.focusMode) this.closeMobilePanel()
    if (!playground && this.store.focusMode) {
      this.store.setFocusMode(false)
    }
    if (!playground) {
      this.closeMobilePanel()
      this.gallery.setVisible(true)
      this.gallery.renderFrame(this.galleryU)
    }
    if (playground) {
      this.gallery.hide()
      requestAnimationFrame(() => {
        this.stage.lazyResize()
        this.stage.draw()
        if (this.canRenderThumbs()) this.templates.renderThumbs(this.store.u)
      })
    }
    this.syncTabs()
    this.syncMobile()
  }

  private syncTabs(): void {
    const store = this.store
    for (const button of this.tabButtons) {
      const active = button.dataset.tab === store.tab
      button.classList.toggle('is-active', active)
      button.setAttribute('aria-selected', String(active))
      button.tabIndex = active ? 0 : -1
    }
    for (const page of Array.from(
      this.root.querySelectorAll<HTMLElement>('.panel-page'),
    )) {
      const active = page.dataset.page === store.tab
      page.hidden = !active
      if (active) {
        this.inspector.setVisible(store.tab === 'inspect')
        this.stats.setVisible(store.tab === 'stats')
        if (store.tab === 'stats') this.stats.setStats(this.engine.getStats())
        if (store.tab === 'config') this.configPanel.setVisible(true)
      } else {
        this.inspector.setVisible(false)
        this.stats.setVisible(false)
      }
    }
  }

  private toggleMobilePanel(panel: 'templates' | 'panel', trigger: HTMLButtonElement): void {
    this.topbar.closeMenu()
    if (this.store.view !== 'playground') {
      this.store.setView('playground')
    }
    const next = this.mobilePanel === panel ? 'none' : panel
    if (next === 'none') {
      this.closeMobilePanel()
      return
    }
    this.mobileTrigger = trigger
    this.mobilePanel = next
    const app = $<HTMLElement>('.app', this.root)!
    app.dataset.mobilePanel = next
    app.classList.add('has-drawer')
    $<HTMLElement>('.drawer-backdrop', this.root)!.hidden = false
    this.syncMobile()
    window.setTimeout(() => {
      if (this.mobilePanel !== next) return
      const closeButton = this.root.querySelector<HTMLButtonElement>(
        next === 'templates' ? '.rail-close-left' : '.rail-close-right',
      )
      closeButton?.focus({ preventScroll: true })
    }, 60)
  }

  private closeMobilePanel(restoreFocus = true): void {
    const trigger = this.mobileTrigger
    this.mobileTrigger = null
    this.mobilePanel = 'none'
    const app = $<HTMLElement>('.app', this.root)!
    app.dataset.mobilePanel = 'none'
    app.classList.remove('has-drawer')
    $<HTMLElement>('.drawer-backdrop', this.root)!.hidden = true
    this.syncMobile()
    if (restoreFocus && trigger && document.contains(trigger) && trigger.offsetParent !== null) {
      trigger.focus({ preventScroll: true })
    }
  }

  private syncMobile(): void {
    const app = $<HTMLElement>('.app', this.root)!
    for (const button of Array.from(
      this.root.querySelectorAll<HTMLButtonElement>('.topbar-mobile'),
    )) {
      const panel = button.dataset.mobilePanel
      const active =
        (panel === 'templates' && this.mobilePanel === 'templates') ||
        (panel === 'panel' && this.mobilePanel === 'panel')
      button.classList.toggle('is-active', active)
      button.setAttribute('aria-expanded', String(active))
      button.setAttribute(
        'aria-label',
        panel === 'templates'
          ? active ? '关闭模板库' : '打开模板库'
          : active ? '关闭调节面板' : '打开调节面板',
      )
    }
    if (this.mobilePanel === 'none') {
      app.classList.remove('has-drawer')
      $<HTMLElement>('.drawer-backdrop', this.root)!.hidden = true
    }
  }

  private trapMobileFocus(event: KeyboardEvent): void {
    const drawer = this.root.querySelector<HTMLElement>(
      this.mobilePanel === 'templates' ? '.rail-left' : '.rail-right',
    )
    if (!drawer) return
    const focusable = Array.from(
      drawer.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, a[href], [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((node) => node.offsetParent !== null || node === document.activeElement)
    if (!focusable.length) return
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    const active = document.activeElement
    if (!drawer.contains(active)) {
      event.preventDefault()
      ;(event.shiftKey ? last : first).focus()
    } else if (event.shiftKey && active === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && active === last) {
      event.preventDefault()
      first.focus()
    }
  }

  private async shareConfig(): Promise<void> {
    this.store.updateUrl()
    const url = this.store.shareUrl()
    const ok = await copyText(url)
    if (ok) showToast('分享链接已复制')
    else shareDialog(url)
  }

  private async handleExport(kind: ExportKind): Promise<void> {
    try {
      if (kind === 'png1') {
        await exportPng(this.stage.renderer, this.store.config, this.store.u, 1024, false)
        showToast('PNG 1024 已导出')
      } else if (kind === 'png2') {
        await exportPng(this.stage.renderer, this.store.config, this.store.u, 2048, false)
        showToast('PNG 2048 已导出')
      } else if (kind === 'png-transparent') {
        await exportPng(this.stage.renderer, this.store.config, this.store.u, 2048, true)
        showToast('透明 PNG 已导出')
      } else if (kind === 'json') {
        downloadConfig(this.store.config)
        showToast('配置 JSON 已下载')
      } else if (kind === 'share') {
        await this.shareConfig()
      } else if (kind === 'hardware') {
        openHardwareDialog(this.store)
      } else if (kind === 'save') {
        await this.saveTemplate()
      } else if (kind === 'dice') {
        this.rollDice()
      }
    } catch (error) {
      showToast(error instanceof Error ? error.message : '导出失败', 'error')
    }
  }

  private async saveTemplate(): Promise<void> {
    const suggested =
      this.store.config.preset === 'custom'
        ? `${this.store.config.name ?? '我的呼吸'} 副本`
        : `${presetDisplayName(this.store.config)} 变体`
    const name = await promptDialog({
      title: '保存为我的模板',
      subtitle: '存进本地模板库，刷新或下次打开都还在。',
      label: '模板名称',
      initial: suggested,
      confirmLabel: '保存模板',
    })
    if (!name) return
    const persisted = this.store.saveCustom(name)
    this.closeMobilePanel()
    if (persisted) {
      showToast(`已保存「${name}」到我的模板`)
    } else {
      showToast('已保存在本次会话，但浏览器拒绝持久化', 'error')
    }
    window.setTimeout(() => this.templates.scrollToMine(), 60)
  }

  private async renameTemplate(id: string, current: string): Promise<void> {
    const name = await promptDialog({
      title: '重命名模板',
      label: '新的名称',
      initial: current,
      confirmLabel: '保存名称',
    })
    if (!name) return
    this.store.renameCustom(id, name)
    showToast('模板已重命名')
  }

  private async deleteTemplate(id: string, name: string): Promise<void> {
    const confirmed = await confirmDialog(
      '删除这个模板？',
      `「${name}」会从本地模板库移除，但不会影响当前画布。`,
      '删除',
      true,
    )
    if (!confirmed) return
    this.store.deleteCustom(id)
    showToast('模板已删除')
  }

  private rollDice(): void {
    const palette = PALETTES[Math.floor(Math.random() * PALETTES.length)]
    const effects = Object.keys(EFFECTS)
    const effect = effects[Math.floor(Math.random() * effects.length)] as Config['motion']['effect']
    const effectsWithPeriod: Record<string, [number, number]> = {
      breathe: [4, 8],
      ripple: [4, 7.5],
      heartbeat: [1.4, 2.2],
      twinkle: [4, 8],
      curtain: [10, 16],
      rain: [2.4, 4.2],
      corona: [5, 9],
      sweep: [1.4, 2.6],
      interference: [7, 12],
    }
    const [minPeriod, maxPeriod] = effectsWithPeriod[effect] ?? [4, 9]
    const square = Math.random() > 0.35
    const size = [16, 18, 21, 24, 27][Math.floor(Math.random() * 5)]
    const grid = square
      ? { cols: size, rows: size, mask: Math.random() > 0.4 ? 'circle' : 'none', padding: 0.1 }
      : { cols: 30, rows: 18, mask: 'none', padding: 0.1 }
    const params = defaultParams(effect)
    for (const def of EFFECTS[effect].params) {
      const span = def.max - def.min
      const value = def.default + (Math.random() - 0.5) * span * 0.38
      params[def.key] = def.step >= 1 ? Math.round(value) : Number(value.toFixed(3))
    }
    const shapes: Config['dot']['shape'][] = ['circle', 'circle', 'circle', 'ring', 'diamond', 'square']
    const next = normalizeConfig({
      ...this.store.config,
      preset: this.store.config.preset,
      name: this.store.config.name,
      grid,
      dot: {
        shape: shapes[Math.floor(Math.random() * shapes.length)],
        size: 0.5 + Math.random() * 0.2,
        minSize: 0.24 + Math.random() * 0.1,
      },
      postfx: {
        bloom: {
          enabled: true,
          intensity: 0.55 + Math.random() * 0.55,
          radius: 0.55 + Math.random() * 0.3,
          threshold: 0.5 + Math.random() * 0.15,
        },
      },
      motion: {
        effect,
        period: minPeriod + Math.random() * (maxPeriod - minPeriod),
        speed: 1,
        amplitude: 0.88 + Math.random() * 0.14,
        gamma: 0.95 + Math.random() * 0.6,
        floor: 0.02 + Math.random() * 0.045,
        seed: Math.floor(Math.random() * 999999),
        params,
      },
      color: {
        stops: palette.stops.map((stop) => ({ ...stop })),
        bg: palette.bg,
        ambient: 0.15 + Math.random() * 0.3,
      },
    })
    this.store.replaceConfig(next, { base: false, resetTime: true, history: true })
    this.store.setPlaying(!this.store.prefersReducedMotion)
    showToast('换了一种呼吸，Ctrl/⌘Z 可以撤回')
  }

  private bindKeyboard(): void {
    document.addEventListener('keydown', (event) => {
      const target = event.target as HTMLElement | null
      const typing =
        !!target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      const modalOpen = document.body.classList.contains('modal-open')
      if (modalOpen) return
      if (event.key === 'Tab' && this.mobilePanel !== 'none') {
        this.trapMobileFocus(event)
        return
      }

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
        if (typing) return
        event.preventDefault()
        if (event.shiftKey) this.store.redo()
        else this.store.undo()
        return
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault()
        void this.saveTemplate()
        return
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return

      if (event.key === 'Escape') {
        if (this.mobilePanel !== 'none') {
          this.closeMobilePanel()
          return
        }
        if (this.store.focusMode) {
          this.store.setFocusMode(false)
          return
        }
        this.topbar.closeMenu()
        return
      }
      if (typing) return
      const interactive =
        target instanceof HTMLElement &&
        !!target.closest(
          'button, summary, a, [role="button"], [role="tab"], [role="slider"]',
        )
      if (interactive && (event.key === ' ' || event.key === 'Enter')) return

      switch (event.key) {
        case ' ':
          event.preventDefault()
          this.store.togglePlayback()
          break
        case 'ArrowLeft':
        case 'ArrowRight': {
          event.preventDefault()
          const directions = event.key === 'ArrowLeft' ? -1 : 1
          const amount = event.shiftKey ? 10 : 1
          this.store.step(directions * amount)
          break
        }
        case 'Home':
          event.preventDefault()
          this.store.seek(0)
          break
        case 'g':
        case 'G':
          this.store.toggleOverlay('grid')
          break
        case 'i':
        case 'I':
          this.store.toggleOverlay('index')
          break
        case 'h':
        case 'H':
          if (this.store.view !== 'playground') return
          this.store.toggleFocusMode()
          window.setTimeout(() => this.stage.lazyResize(), 260)
          if (this.store.focusMode) showToast('专注模式 · 按 Esc 退出')
          break
        case '?':
          event.preventDefault()
          shortcutsDialog()
          break
        case 's':
        case 'S':
          void this.handleExport('png2')
          break
        case '1':
          this.store.applyAccent('lime')
          break
        case '2':
          this.store.applyAccent('cyan')
          break
        case '3':
          this.store.applyAccent('amber')
          break
        case 'f':
        case 'F':
          this.store.setView('gallery')
          break
        case 'w':
        case 'W':
          this.store.setView('playground')
          break
        default:
          break
      }
    })
  }

  private bindDrop(): void {
    window.addEventListener('dragenter', (event) => {
      if (!event.dataTransfer?.types.includes('Files')) return
      event.preventDefault()
      this.dropDepth++
      this.root.querySelector('.app')?.classList.add('is-dropping')
    })
    window.addEventListener('dragover', (event) => {
      if (!event.dataTransfer?.types.includes('Files')) return
      event.preventDefault()
      event.dataTransfer.dropEffect = 'copy'
    })
    window.addEventListener('dragleave', (event) => {
      if (this.dropDepth === 0) return
      event.preventDefault()
      this.dropDepth = Math.max(0, this.dropDepth - 1)
      if (this.dropDepth === 0) {
        this.root.querySelector('.app')?.classList.remove('is-dropping')
      }
    })
    window.addEventListener('drop', async (event) => {
      event.preventDefault()
      this.dropDepth = 0
      this.root.querySelector('.app')?.classList.remove('is-dropping')
      const file = event.dataTransfer?.files?.[0]
      if (!file) return
      if (!/\.json$/i.test(file.name)) {
        showToast('只接受 .json 配置文件', 'error')
        return
      }
      try {
        const config = await readConfigFile(file)
        this.store.replaceConfig(config, {
          base: true,
          resetTime: true,
          history: true,
        })
        showToast(`已载入 ${file.name}`)
      } catch (error) {
        showToast(error instanceof Error ? error.message : '配置文件无法读取', 'error')
      }
    })
  }

  private bindHash(): void {
    window.addEventListener('hashchange', () => {
      const config = decodeConfigHash(location.hash)
      if (!config) return
      if (JSON.stringify(config) === JSON.stringify(this.store.config)) return
      this.store.replaceConfig(config, { base: true, resetTime: true })
      showToast('已载入链接里的配置')
    })
  }
}
