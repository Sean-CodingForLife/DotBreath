import type {
  Accent,
  Config,
  CustomPreset,
  OverlayId,
  OverlayState,
  Preset,
  TabId,
  ViewId,
} from './types'
import {
  DEFAULT_CONFIG,
  ACCENTS,
  accentFromStorage,
  decodeConfigHash,
  encodeConfigToHash,
  frameCount,
  normalizeConfig,
  saveAccent,
} from './config'
import { PRESETS, PRESETS_BY_ID, cloneConfig } from './presets'

export type StoreEvent =
  | 'config'
  | 'playback'
  | 'history'
  | 'ui'
  | 'accent'
  | 'presets'
  | 'pin'

type Listener = (event: StoreEvent) => void

interface StoreSnapshot {
  config: Config
  baseConfig: Config
  activeCustomId: string | null
}

const LAST_CONFIG_KEY = 'dotbreath:config'
const CUSTOM_KEY = 'dotbreath:presets'

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return null
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

function writeJson(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

function safeNormalize(input: unknown): Config {
  return normalizeConfig(input, DEFAULT_CONFIG)
}

function sameSnapshot(a: StoreSnapshot, b: StoreSnapshot): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

export class AppStore {
  config: Config
  baseConfig: Config
  activeCustomId: string | null = null
  u = 0
  playing = true
  view: ViewId = 'playground'
  tab: TabId = 'settings'
  accent: Accent
  focusMode = false
  performanceMode = false
  hoverIndex: number | null = null
  pinnedIndex: number | null = null
  overlays: OverlayState = { grid: false, index: false, heat: false }
  myPresets: CustomPreset[] = []
  fps = 60
  frameMs = 16
  sampleCount = 0
  private listeners = new Set<Listener>()
  private undoStack: StoreSnapshot[] = []
  private redoStack: StoreSnapshot[] = []
  private pendingBefore: StoreSnapshot | null = null
  private historyTimer: number | null = null
  private persistTimer: number | null = null
  private urlTimer: number | null = null
  private reducedMotionQuery: MediaQueryList

  constructor() {
    const storedAccent = accentFromStorage() ?? 'lime'
    this.accent = storedAccent
    this.reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    this.reducedMotionQuery.addEventListener('change', this.onReducedMotionChange)

    const hashConfig = decodeConfigHash(location.hash)
    const lastConfigRaw = readJson<Partial<Config>>(LAST_CONFIG_KEY)
    const initial = hashConfig ?? (lastConfigRaw ? safeNormalize(lastConfigRaw) : null)
    this.config = cloneConfig(initial ?? DEFAULT_CONFIG)
    this.baseConfig = cloneConfig(this.config)
    this.myPresets = this.loadCustomPresets()
    this.activeCustomId = this.resolveCustomId()
    this.applyAccent(storedAccent)
    this.playing = !this.prefersReducedMotion

    window.addEventListener('beforeunload', () => {
      this.flushPersist()
      this.commitPendingHistory()
    })
  }

  get prefersReducedMotion(): boolean {
    return this.reducedMotionQuery.matches
  }

  private onReducedMotionChange = (): void => {
    if (this.prefersReducedMotion) this.setPlaying(false)
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private emit(event: StoreEvent): void {
    for (const listener of this.listeners) listener(event)
  }

  private loadCustomPresets(): CustomPreset[] {
    const raw = readJson<CustomPreset[]>(CUSTOM_KEY)
    if (!Array.isArray(raw)) return []
    return raw
      .filter((item) => item && typeof item.id === 'string' && typeof item.name === 'string')
      .map((item) => ({
        id: item.id,
        name: item.name.slice(0, 40),
        createdAt: Number(item.createdAt) || Date.now(),
        config: safeNormalize(item.config),
      }))
      .slice(0, 50)
  }

  private persistCustomPresets(): boolean {
    return writeJson(
      CUSTOM_KEY,
      this.myPresets.map((item) => ({
        ...item,
        config: { ...cloneConfig(item.config), preset: 'custom', name: item.name },
      })),
    )
  }

  applyAccent(accent: Accent): void {
    this.accent = accent
    document.documentElement.dataset.accent = accent
    document.documentElement.style.setProperty('--accent', ACCENTS[accent].color)
    document.documentElement.style.setProperty('--accent-ink', ACCENTS[accent].ink)
    document.documentElement.style.setProperty('--accent-soft', ACCENTS[accent].soft)
    saveAccent(accent)
    this.emit('accent')
  }

  setView(view: ViewId): void {
    if (this.view === view) return
    this.view = view
    this.emit('ui')
  }

  setTab(tab: TabId): void {
    if (this.tab === tab) return
    this.tab = tab
    this.emit('ui')
  }

  setFocusMode(value: boolean): void {
    if (this.focusMode === value) return
    this.focusMode = value
    this.emit('ui')
  }

  toggleFocusMode(): void {
    this.setFocusMode(!this.focusMode)
  }

  setPerformanceMode(value: boolean): void {
    if (this.performanceMode === value) return
    this.performanceMode = value
    this.emit('ui')
  }

  toggleOverlay(id: OverlayId): void {
    this.overlays[id] = !this.overlays[id]
    this.emit('ui')
  }

  setPinnedIndex(index: number | null): void {
    if (this.pinnedIndex === index) return
    this.pinnedIndex = index
    this.emit('pin')
  }

  setHoverIndex(index: number | null): void {
    if (this.hoverIndex === index) return
    this.hoverIndex = index
    this.emit('pin')
  }

  setPlaying(value: boolean): void {
    if (this.playing === value) return
    this.playing = value
    this.emit('playback')
  }

  togglePlayback(): void {
    this.setPlaying(!this.playing)
  }

  seek(u: number, pause = false): void {
    this.u = ((u % 1) + 1) % 1
    if (pause) this.playing = false
    this.emit('playback')
  }

  step(direction: number): void {
    const frames = frameCount(this.config)
    this.u = ((this.u + direction / frames) % 1 + 1) % 1
    this.playing = false
    this.emit('playback')
  }

  resetPlayback(): void {
    this.u = 0
    this.emit('playback')
  }

  edit(mutator: (config: Config) => void, history = true): void {
    if (history && !this.pendingBefore) this.pendingBefore = this.snapshot()
    mutator(this.config)
    this.emit('config')
    this.scheduleHistory()
    this.schedulePersist()
    this.scheduleUrl()
  }

  replaceConfig(
    next: Config,
    options: { base?: boolean; resetTime?: boolean; history?: boolean; activeCustomId?: string | null } = {},
  ): void {
    const { base = true, resetTime = true, history = true } = options
    this.commitPendingHistory()
    const normalized = cloneConfig(safeNormalize(next))
    if (history) this.pushUndo(this.snapshot())
    this.config = normalized
    if (base) this.baseConfig = cloneConfig(normalized)
    if (options.activeCustomId !== undefined) {
      this.activeCustomId = options.activeCustomId
    } else if (normalized.preset !== 'custom') {
      this.activeCustomId = null
    } else if (base) {
      this.activeCustomId = this.resolveCustomId()
    }
    if (resetTime) this.u = 0
    this.emit('config')
    this.emit('playback')
    this.schedulePersist()
    this.scheduleUrl()
  }

  loadPreset(preset: Preset): void {
    this.replaceConfig(cloneConfig(preset.config), {
      base: true,
      resetTime: true,
      activeCustomId: null,
    })
    this.setPlaying(!this.prefersReducedMotion)
  }

  loadCustom(custom: CustomPreset): void {
    const config = cloneConfig(custom.config)
    config.preset = 'custom'
    config.name = custom.name
    this.replaceConfig(config, {
      base: true,
      resetTime: true,
      activeCustomId: custom.id,
    })
    this.setPlaying(!this.prefersReducedMotion)
  }

  saveCustom(name: string): boolean {
    const trimmed = name.trim().slice(0, 40) || '未命名呼吸'
    const id = `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
    const config = cloneConfig(this.config)
    config.preset = 'custom'
    config.name = trimmed
    const custom: CustomPreset = {
      id,
      name: trimmed,
      createdAt: Date.now(),
      config,
    }
    this.myPresets = [custom, ...this.myPresets].slice(0, 50)
    const persisted = this.persistCustomPresets()
    this.activeCustomId = id
    this.config = cloneConfig(config)
    this.baseConfig = cloneConfig(config)
    this.emit('config')
    this.emit('presets')
    this.schedulePersist()
    this.scheduleUrl()
    return persisted
  }

  renameCustom(id: string, name: string): void {
    const trimmed = name.trim().slice(0, 40)
    if (!trimmed) return
    const item = this.myPresets.find((preset) => preset.id === id)
    if (!item) return
    item.name = trimmed
    item.config.name = trimmed
    item.config.preset = 'custom'
    if (this.activeCustomId === id) {
      this.config.name = trimmed
      this.baseConfig.name = trimmed
    }
    this.persistCustomPresets()
    this.emit('config')
    this.emit('presets')
    this.schedulePersist()
    this.scheduleUrl()
  }

  deleteCustom(id: string): void {
    this.myPresets = this.myPresets.filter((preset) => preset.id !== id)
    if (this.activeCustomId === id) this.activeCustomId = null
    this.persistCustomPresets()
    this.emit('presets')
  }

  resetToBase(): void {
    this.replaceConfig(cloneConfig(this.baseConfig), {
      base: false,
      resetTime: true,
    })
  }

  isModified(): boolean {
    return JSON.stringify(this.config) !== JSON.stringify(this.baseConfig)
  }

  canUndo(): boolean {
    return this.pendingBefore !== null || this.undoStack.length > 0
  }

  canRedo(): boolean {
    return this.redoStack.length > 0
  }

  undo(): void {
    this.commitPendingHistory()
    const previous = this.undoStack.pop()
    if (!previous) return
    this.redoStack.push(this.snapshot())
    this.restoreSnapshot(previous)
  }

  redo(): void {
    this.commitPendingHistory()
    const next = this.redoStack.pop()
    if (!next) return
    this.undoStack.push(this.snapshot())
    this.restoreSnapshot(next)
  }

  private snapshot(): StoreSnapshot {
    return {
      config: cloneConfig(this.config),
      baseConfig: cloneConfig(this.baseConfig),
      activeCustomId: this.activeCustomId,
    }
  }

  private restoreSnapshot(snapshot: StoreSnapshot): void {
    this.config = cloneConfig(snapshot.config)
    this.baseConfig = cloneConfig(snapshot.baseConfig)
    this.activeCustomId = snapshot.activeCustomId
    this.emit('config')
    this.emit('history')
    this.schedulePersist()
    this.scheduleUrl()
  }

  private pushUndo(snapshot: StoreSnapshot): void {
    const current = this.undoStack[this.undoStack.length - 1]
    if (current && sameSnapshot(current, snapshot)) return
    this.undoStack.push(snapshot)
    if (this.undoStack.length > 60) this.undoStack.shift()
    this.redoStack = []
    this.emit('history')
  }

  private scheduleHistory(): void {
    if (this.historyTimer !== null) window.clearTimeout(this.historyTimer)
    this.historyTimer = window.setTimeout(() => {
      this.historyTimer = null
      this.commitPendingHistory()
    }, 420)
  }

  private commitPendingHistory(): void {
    if (this.historyTimer !== null) {
      window.clearTimeout(this.historyTimer)
      this.historyTimer = null
    }
    if (!this.pendingBefore) return
    const before = this.pendingBefore
    this.pendingBefore = null
    if (sameSnapshot(before, this.snapshot())) return
    this.undoStack.push(before)
    if (this.undoStack.length > 60) this.undoStack.shift()
    this.redoStack = []
    this.emit('history')
  }

  private resolveCustomId(config = this.config): string | null {
    if (config.preset !== 'custom' || !config.name) return null
    const matches = this.myPresets.filter((item) => item.name === config.name)
    return matches.length === 1 ? matches[0].id : null
  }

  private schedulePersist(): void {
    if (this.persistTimer !== null) window.clearTimeout(this.persistTimer)
    this.persistTimer = window.setTimeout(() => {
      this.persistTimer = null
      this.flushPersist()
    }, 500)
  }

  flushPersist(): void {
    writeJson(LAST_CONFIG_KEY, this.config)
  }

  private scheduleUrl(): void {
    if (this.urlTimer !== null) window.clearTimeout(this.urlTimer)
    this.urlTimer = window.setTimeout(() => {
      this.urlTimer = null
      this.updateUrl()
    }, 600)
  }

  updateUrl(): void {
    try {
      const hash = encodeConfigToHash(this.config)
      history.replaceState(null, '', `${location.pathname}${hash}`)
    } catch {
      // URL sharing is an enhancement; never block editing on it.
    }
  }

  shareUrl(): string {
    return `${location.origin}${location.pathname}${encodeConfigToHash(this.config)}`
  }

  presetByConfig(): Preset | null {
    return PRESETS_BY_ID[this.config.preset] ?? null
  }

  allPresets(): Preset[] {
    return PRESETS
  }

  accentColor(): string {
    return ACCENTS[this.accent].color
  }
}
