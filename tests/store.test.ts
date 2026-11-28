// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppStore } from '../src/store'
import { DEFAULT_CONFIG } from '../src/config'
import { PRESETS, cloneConfig } from '../src/presets'

let mediaListeners: Set<() => void>
let reducedMotion = false

beforeEach(() => {
  vi.useFakeTimers()
  localStorage.clear()
  history.replaceState(null, '', '/')
  mediaListeners = new Set()
  reducedMotion = false
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: vi.fn(() => ({
      get matches() {
        return reducedMotion
      },
      media: '(prefers-reduced-motion: reduce)',
      onchange: null,
      addEventListener: (_: string, listener: () => void) => mediaListeners.add(listener),
      removeEventListener: (_: string, listener: () => void) => mediaListeners.delete(listener),
      addListener: (listener: () => void) => mediaListeners.add(listener),
      removeListener: (listener: () => void) => mediaListeners.delete(listener),
      dispatchEvent: () => true,
    })),
  })
})

afterEach(() => {
  vi.useRealTimers()
})

describe('AppStore', () => {
  it('falls back when stored config contains an inherited effect key', () => {
    const config = cloneConfig(DEFAULT_CONFIG)
    config.motion.effect = 'constructor' as typeof config.motion.effect
    localStorage.setItem('dotbreath:config', JSON.stringify(config))
    expect(() => new AppStore()).not.toThrow()
    expect(new AppStore().config.motion.effect).toBe(DEFAULT_CONFIG.motion.effect)
  })

  it('restores the matching base config after undoing a preset switch', () => {
    const store = new AppStore()
    store.loadPreset(PRESETS[0])
    store.loadPreset(PRESETS[1])
    store.undo()
    expect(store.config.preset).toBe(PRESETS[0].id)
    expect(store.baseConfig.preset).toBe(PRESETS[0].id)
    store.redo()
    expect(store.config.preset).toBe(PRESETS[1].id)
    expect(store.baseConfig.preset).toBe(PRESETS[1].id)
    store.resetToBase()
    expect(store.config.preset).toBe(PRESETS[1].id)
  })

  it('identifies same-name custom presets by id', () => {
    const store = new AppStore()
    store.saveCustom('same')
    const firstId = store.activeCustomId
    store.saveCustom('other')
    const secondId = store.activeCustomId
    expect(secondId).not.toBe(firstId)
    store.loadCustom(store.myPresets.find((item) => item.id === firstId)!)
    store.renameCustom(secondId!, 'same')
    store.renameCustom(secondId!, 'renamed')
    expect(store.activeCustomId).toBe(firstId)
    expect(store.config.name).toBe('same')
  })

  it('clears the active custom id when that preset is deleted', () => {
    const store = new AppStore()
    store.saveCustom('delete me')
    const id = store.activeCustomId
    store.deleteCustom(id!)
    expect(store.myPresets).toHaveLength(0)
    expect(store.activeCustomId).toBeNull()
  })

  it('does not autoplay under reduced motion but allows explicit playback', () => {
    reducedMotion = true
    const store = new AppStore()
    expect(store.playing).toBe(false)
    store.loadPreset(PRESETS[0])
    expect(store.playing).toBe(false)
    store.setPlaying(true)
    expect(store.playing).toBe(true)
    reducedMotion = true
    for (const listener of mediaListeners) listener()
    expect(store.playing).toBe(false)
  })

  it('omits query strings from share URLs', () => {
    history.replaceState(null, '', '/app?token=secret')
    const store = new AppStore()
    expect(store.shareUrl()).toContain('/app#c=')
    expect(store.shareUrl()).not.toContain('token')
  })

  it('groups rapid edits into one undo entry', () => {
    const store = new AppStore()
    store.edit((config) => { config.motion.period = 5 })
    store.edit((config) => { config.motion.period = 6 })
    vi.advanceTimersByTime(500)
    store.undo()
    expect(store.config.motion.period).toBe(DEFAULT_CONFIG.motion.period)
    expect(store.canUndo()).toBe(false)
  })

  it('keeps editing when persistence is unavailable', () => {
    const setItem = vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError')
    })
    const store = new AppStore()
    expect(store.saveCustom('unavailable')).toBe(false)
    store.edit((config) => { config.motion.period = 7 })
    expect(() => store.flushPersist()).not.toThrow()
    expect(store.config.motion.period).toBe(7)
    expect(store.myPresets).toHaveLength(1)
    setItem.mockRestore()
  })
})
