// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppStore } from '../src/store'
import { TransportView } from '../src/ui/transport'
import { SettingsView } from '../src/ui/settings'
import { InspectorView } from '../src/ui/inspector'
import { StatsView } from '../src/ui/stats'
import { openModal, closeActiveModal } from '../src/modal'
import { openHardwareDialog } from '../src/ui/hardwareDialog'
import { SpriteBank, StageRenderer } from '../src/renderer'
import { PeekRenderer } from '../src/peek'
import { StageView } from '../src/ui/stage'
import { TopbarView } from '../src/ui/topbar'
import { TemplatesView } from '../src/ui/templates'
import { GalleryView } from '../src/ui/gallery'
import { cloneConfig, PRESETS } from '../src/presets'

function mockCanvas() {
  const gradient = { addColorStop: vi.fn() }
  const context = new Proxy({
    createRadialGradient: vi.fn(() => gradient),
    createLinearGradient: vi.fn(() => gradient),
  } as Record<string, unknown>, {
    get(target, key) {
      if (key in target) return target[key as string]
      return vi.fn()
    },
    set(target, key, value) {
      target[key as string] = value
      return true
    },
  })
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as unknown as CanvasRenderingContext2D)
}

beforeEach(() => {
  localStorage.clear()
  history.replaceState(null, '', '/')
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: () => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  })
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    disconnect() {}
  })
  mockCanvas()
})

afterEach(() => {
  closeActiveModal()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('UI regressions', () => {
  it('adds an imported speed to the candidate list', () => {
    const store = new AppStore()
    store.edit((config) => { config.motion.speed = 0.9 })
    const mount = document.createElement('div')
    new TransportView(store, mount)
    const select = mount.querySelector('select')!
    expect(Array.from(select.options).some((option) => option.value === '0.9')).toBe(true)
    expect(select.value).toBe('0.9')
  })

  it('supports keyboard adjustment and locked ramp endpoints', () => {
    const store = new AppStore()
    const mount = document.createElement('div')
    new SettingsView(store, mount)
    const handles = mount.querySelectorAll<HTMLButtonElement>('[role="slider"]')
    expect(handles).toHaveLength(4)
    const before = store.config.color.stops[1].at
    handles[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    expect(store.config.color.stops[1].at).toBeCloseTo(before + 0.01)
    handles[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true, bubbles: true }))
    expect(store.config.color.stops[1].at).toBeCloseTo(before + 0.06)
    const endpoint = store.config.color.stops[0].at
    handles[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    expect(store.config.color.stops[0].at).toBe(endpoint)
    expect(handles[0].getAttribute('aria-disabled')).toBe('true')
  })

  it('syncs the pattern selector without changing playback or unrelated settings', () => {
    const store = new AppStore()
    const mount = document.createElement('div')
    new SettingsView(store, mount)
    const select = mount.querySelector<HTMLSelectElement>('.pattern-select')!
    const hint = mount.querySelector<HTMLElement>('.pattern-hint')!
    expect(Array.from(select.options).map((option) => option.value)).toEqual([
      'none',
      'heart',
      'star',
      'moon',
      'bolt',
      'smile',
      'music',
      'check',
      'cross',
    ])
    const before = cloneConfig(store.config)
    store.u = 0.42
    select.value = 'heart'
    select.dispatchEvent(new Event('change', { bubbles: true }))
    expect(store.config).toEqual({
      ...before,
      grid: { ...before.grid, pattern: 'heart' },
    })
    expect(store.u).toBe(0.42)
    store.edit((config) => { config.grid.mask = 'circle' })
    expect(select.value).toBe('heart')
    expect(hint.hidden).toBe(false)
    select.value = 'none'
    select.dispatchEvent(new Event('change', { bubbles: true }))
    expect(hint.hidden).toBe(true)
  })

  it('keeps only the grid settings section open by default', () => {
    const store = new AppStore()
    const mount = document.createElement('div')
    new SettingsView(store, mount)
    const sections = Array.from(mount.querySelectorAll<HTMLDetailsElement>('.panel-section'))
    expect(sections.map((section) => section.open)).toEqual([true, false, false, false, false])
  })

  it('renders dynamic preset counts in the template rail and gallery', () => {
    const store = new AppStore()
    const templates = document.createElement('div')
    new TemplatesView(store, templates, {
      onSave: vi.fn(),
      onShortcuts: vi.fn(),
      onRename: vi.fn(),
      onDelete: vi.fn(),
    })
    expect(templates.querySelector('.eyebrow-count')?.textContent).toBe(String(PRESETS.length).padStart(2, '0'))
    expect(templates.querySelectorAll('.preset-card')).toHaveLength(PRESETS.length)

    const gallery = document.createElement('div')
    new GalleryView(store, gallery)
    expect(gallery.querySelector('.gallery-eyebrow')?.textContent).toContain(`${PRESETS.length} COLLECTED`)
    expect(gallery.querySelector('.gallery-title')?.textContent).toContain(`${PRESETS.length} 种呼吸方式`)
    expect(gallery.querySelectorAll('.gallery-card')).toHaveLength(PRESETS.length)
  })

  it('opens and navigates the export menu from the keyboard', () => {
    const store = new AppStore()
    const mount = document.createElement('div')
    document.body.append(mount)
    new TopbarView(store, mount, {
      onDice: vi.fn(),
      onShare: vi.fn(),
      onExport: vi.fn(),
      onMobilePanel: vi.fn(),
    })
    const trigger = mount.querySelector<HTMLButtonElement>('.topbar-export')!
    const menu = mount.querySelector<HTMLElement>('.export-menu')!
    const items = Array.from(menu.querySelectorAll<HTMLButtonElement>('[data-export]'))
    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    expect(menu.hidden).toBe(false)
    expect(document.activeElement).toBe(items[0])
    items[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    expect(document.activeElement).toBe(items[1])
    items[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(menu.hidden).toBe(true)
    expect(document.activeElement).toBe(trigger)
  })

  it('exposes mobile drawer controls and passes the trigger back', () => {
    const store = new AppStore()
    const mount = document.createElement('div')
    document.body.append(mount)
    const onMobilePanel = vi.fn()
    new TopbarView(store, mount, {
      onDice: vi.fn(),
      onShare: vi.fn(),
      onExport: vi.fn(),
      onMobilePanel,
    })
    const templates = mount.querySelector<HTMLButtonElement>('[data-mobile-panel="templates"]')!
    const panel = mount.querySelector<HTMLButtonElement>('[data-mobile-panel="panel"]')!
    expect(templates.getAttribute('aria-controls')).toBe('templates-panel')
    expect(panel.getAttribute('aria-controls')).toBe('settings-panel')
    expect(templates.getAttribute('aria-expanded')).toBe('false')
    expect(panel.getAttribute('aria-expanded')).toBe('false')
    templates.click()
    expect(onMobilePanel).toHaveBeenCalledWith('templates', templates)
  })

  it('keeps focus state in sync and exposes a touch exit control', () => {
    const store = new AppStore()
    const mount = document.createElement('div')
    new StageView(store, mount)
    expect(mount.querySelector('.stage-halo')).toBeNull()
    const focus = mount.querySelector<HTMLButtonElement>('[data-action="focus"]')!
    const exit = mount.querySelector<HTMLButtonElement>('.focus-exit')!
    focus.click()
    expect(store.focusMode).toBe(true)
    expect(focus.getAttribute('aria-pressed')).toBe('true')
    exit.click()
    expect(store.focusMode).toBe(false)
    expect(focus.getAttribute('aria-pressed')).toBe('false')
  })

  it('makes the app inert while a modal is open and restores it', () => {
    const app = document.createElement('div')
    app.id = 'app'
    document.body.append(app)
    openModal({ title: 'Test', content: document.createElement('p') })
    expect(app.inert).toBe(true)
    closeActiveModal()
    expect(app.inert).toBe(false)
  })

  it('cycles modal focus at both ends of the dialog', () => {
    const app = document.createElement('div')
    app.id = 'app'
    document.body.append(app)
    openModal({
      title: 'Focus',
      content: document.createElement('p'),
      actions: [
        { label: 'First', onClick: vi.fn() },
        { label: 'Last', onClick: vi.fn() },
      ],
    })
    const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('.modal button'))
    for (const button of buttons) {
      Object.defineProperty(button, 'offsetParent', { configurable: true, value: document.body })
    }
    const first = buttons.find((button) => button.getAttribute('aria-label') === '关闭')!
    const last = buttons.find((button) => button.textContent === 'Last')!
    first.focus()
    first.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true }))
    expect(document.activeElement).toBe(last)
    last.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
    expect(document.activeElement).toBe(first)
  })

  it('does not draw hidden inspector or stats views', () => {
    const store = new AppStore()
    store.setPinnedIndex(0)
    const inspector = new InspectorView(store, document.createElement('div'))
    const stats = new StatsView(store, document.createElement('div'))
    inspector.setVisible(false)
    stats.setVisible(false)
    inspector.updateLive()
    stats.setStats({ fps: 60, frameMs: 10, samples: [10] })
    expect(HTMLCanvasElement.prototype.getContext).not.toHaveBeenCalled()
  })

  it('reuses sprite canvases when color and shape are unchanged', () => {
    const store = new AppStore()
    const renderer = new StageRenderer(document.createElement('canvas'), document.createElement('canvas'), store.config)
    const bank = new SpriteBank(store.config, renderer.getRamp())
    const getContext = vi.spyOn(bank.core[0], 'getContext')
    getContext.mockClear()
    bank.update(store.config, bank.ramp)
    expect(getContext).not.toHaveBeenCalled()
  })

  it('rebuilds seeded grid data in the stage renderer', () => {
    const store = new AppStore()
    const renderer = new StageRenderer(document.createElement('canvas'), document.createElement('canvas'), store.config)
    const before = JSON.stringify(renderer.getGrid().dots)
    const next = cloneConfig(store.config)
    next.motion.seed += 1
    renderer.setConfig(next)
    expect(JSON.stringify(renderer.getGrid().dots)).not.toBe(before)
  })

  it('rebuilds grid data when only the pattern changes', () => {
    const store = new AppStore()
    const renderer = new StageRenderer(document.createElement('canvas'), document.createElement('canvas'), store.config)
    const before = renderer.getGrid()
    const next = cloneConfig(store.config)
    next.grid.pattern = 'heart'
    renderer.setConfig(next)
    expect(renderer.getGrid()).not.toBe(before)
    expect(renderer.getGrid().activeCount).toBeGreaterThan(0)
    expect(renderer.getGrid().activeCount).toBeLessThan(renderer.getGrid().dots.length)
  })

  it('renders gallery previews without ambient glow', () => {
    const store = new AppStore()
    const canvas = document.createElement('canvas')
    Object.defineProperties(canvas, {
      clientWidth: { configurable: true, value: 240 },
      clientHeight: { configurable: true, value: 180 },
    })
    new PeekRenderer(store.config).render(canvas, 0.5)
    const context = vi.mocked(HTMLCanvasElement.prototype.getContext).mock.results[0]?.value as CanvasRenderingContext2D
    expect(context.createRadialGradient).not.toHaveBeenCalled()
  })

  it('runs hardware export in a worker and terminates it on close', async () => {
    const instances: MockWorker[] = []
    class MockWorker {
      onmessage: ((event: MessageEvent) => void) | null = null
      onerror: ((event: ErrorEvent) => void) | null = null
      posted: unknown[] = []
      terminated = false
      constructor() { instances.push(this) }
      postMessage(message: unknown) { this.posted.push(message) }
      terminate() { this.terminated = true }
    }
    vi.stubGlobal('Worker', MockWorker)
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: vi.fn(() => 'blob:test') })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() })
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const store = new AppStore()
    openHardwareDialog(store)
    const button = Array.from(document.querySelectorAll<HTMLButtonElement>('.modal-foot button'))
      .find((item) => item.textContent?.includes('下载 .bin'))!
    button.click()
    expect(instances).toHaveLength(1)
    expect(button.disabled).toBe(true)
    expect(instances[0].posted).toHaveLength(1)
    instances[0].onmessage?.(new MessageEvent('message', {
      data: { id: 1, type: 'progress', value: 42 },
    }))
    expect(document.querySelector('.hw-status')?.textContent).toContain('42%')
    button.click()
    expect(instances[0].posted).toHaveLength(1)
    instances[0].onmessage?.(new MessageEvent('message', {
      data: { id: 1, type: 'error', message: 'export failed' },
    }))
    await vi.waitFor(() => expect(button.disabled).toBe(false))
    expect(document.querySelector('.hw-status')?.textContent).toBe('export failed')
    button.click()
    expect(instances[0].posted).toHaveLength(2)
    instances[0].onmessage?.(new MessageEvent('message', {
      data: { id: 1, type: 'progress', value: 99 },
    }))
    expect(document.querySelector('.hw-status')?.textContent).toBe('正在准备采样…')
    instances[0].onmessage?.(new MessageEvent('message', {
      data: { id: 2, type: 'progress', value: 7 },
    }))
    expect(document.querySelector('.hw-status')?.textContent).toContain('7%')
    instances[0].onmessage?.(new MessageEvent('message', {
      data: {
        id: 2,
        type: 'result',
        blob: new Blob(['data']),
        filename: 'frames.bin',
        mime: 'application/octet-stream',
        message: 'export complete',
      },
    }))
    await vi.waitFor(() => expect(button.disabled).toBe(false))
    expect(document.querySelector('.hw-status')?.textContent).toBe('export complete')
    expect(HTMLAnchorElement.prototype.click).toHaveBeenCalled()
    closeActiveModal()
    expect(instances[0].terminated).toBe(true)
  })
})
