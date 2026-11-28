import type { AppStore } from '../store'
import type { DotShape, EffectId, GridMask, GridPattern } from '../types'
import { EFFECTS, EFFECT_LIST, defaultParams } from '../effects'
import { PALETTES } from '../presets'
import { PATTERN_LIST } from '../patterns'
import {
  effectivePeriod,
  frameCount,
} from '../config'
import { gradientCss } from '../color'
import { buildGrid } from '../grid'
import { icon } from './icons'
import { $, el } from './dom'
import {
  fieldLabel,
  panelSection,
  rangeControl,
  segmented,
  switchControl,
} from './controls'

const shapeOptions: { value: DotShape; label: string }[] = [
  { value: 'circle', label: '圆' },
  { value: 'square', label: '方' },
  { value: 'ring', label: '环' },
  { value: 'diamond', label: '菱' },
]

const maskOptions: { value: GridMask; label: string }[] = [
  { value: 'none', label: '满阵' },
  { value: 'circle', label: '圆阵' },
]

export class SettingsView {
  readonly root: HTMLElement
  private store: AppStore
  private syncers: Array<() => void> = []
  private effectParamsMount: HTMLElement
  private effectPicker: HTMLElement
  private effectSyncers: Array<() => void> = []
  private currentEffect: EffectId
  private maskControl: ReturnType<typeof segmented<GridMask>>
  private shapeControl: ReturnType<typeof segmented<DotShape>>
  private bloomSwitch: ReturnType<typeof switchControl>
  private perfSwitch: ReturnType<typeof switchControl>
  private ramp: RampEditor
  private dotsInfo: HTMLElement
  private frameInfo: HTMLElement
  private seedInput: HTMLInputElement
  private paletteMount: HTMLElement
  private effectName: HTMLElement
  private effectBlurb: HTMLElement

  constructor(store: AppStore, mount: HTMLElement) {
    this.store = store
    this.root = mount
    this.currentEffect = store.config.motion.effect

    mount.innerHTML = `
      <div class="panel-intro">
        <p>所有参数即时生效，改动会自动写入本地与链接。</p>
        <span class="panel-intro-tag">AUTO-SAVED</span>
      </div>
      <div class="settings"></div>
    `
    const settings = $<HTMLElement>('.settings', mount)!

    const gridSection = panelSection({ index: '01', title: '网格', en: 'GRID', open: true })
    const gridTwo = el('div', 'field-grid')
    const cols = rangeControl({
      label: '列',
      en: 'COLS',
      min: 8,
      max: 40,
      step: 1,
      value: store.config.grid.cols,
      onInput: (value) =>
        store.edit((config) => {
          config.grid.cols = Math.round(value)
        }),
    })
    const rows = rangeControl({
      label: '行',
      en: 'ROWS',
      min: 8,
      max: 40,
      step: 1,
      value: store.config.grid.rows,
      onInput: (value) =>
        store.edit((config) => {
          config.grid.rows = Math.round(value)
        }),
    })
    gridTwo.append(cols.root, rows.root)
    this.maskControl = segmented('遮罩', maskOptions, store.config.grid.mask, (value) =>
      store.edit((config) => {
        config.grid.mask = value
      }),
    )
    const patternRow = el('div', 'control')
    patternRow.innerHTML = `
      <div class="control-head"><span class="control-label">图案 <span class="control-en">PATTERN</span></span></div>
      <select class="select pattern-select" aria-label="图案">
        <option value="none">无图案（使用遮罩）</option>
        ${PATTERN_LIST.map((pattern) => `<option value="${pattern.id}">${pattern.name} · ${pattern.nameEn}</option>`).join('')}
      </select>
    `
    const patternSelect = $<HTMLSelectElement>('.pattern-select', patternRow)!
    patternSelect.addEventListener('change', () => {
      store.edit((config) => {
        config.grid.pattern = patternSelect.value as GridPattern
      })
    })
    const patternHint = el('p', 'control-hint pattern-hint')
    patternHint.textContent = '图案会与圆阵取交集；查看完整图标请选择满阵。'
    const padding = rangeControl({
      label: '边距',
      en: 'PADDING',
      min: 0.02,
      max: 0.24,
      step: 0.005,
      value: store.config.grid.padding,
      decimals: 3,
      onInput: (value) =>
        store.edit((config) => {
          config.grid.padding = value
        }),
    })
    this.dotsInfo = el('div', 'inline-info')
    gridSection.body.append(
      gridTwo,
      this.maskControl.root,
      patternRow,
      patternHint,
      padding.root,
      this.dotsInfo,
    )
    this.syncers.push(
      () => cols.set(store.config.grid.cols),
      () => rows.set(store.config.grid.rows),
      () => this.maskControl.set(store.config.grid.mask),
      () => {
        patternSelect.value = store.config.grid.pattern ?? 'none'
        patternHint.hidden = !(
          store.config.grid.mask === 'circle' &&
          store.config.grid.pattern &&
          store.config.grid.pattern !== 'none'
        )
      },
      () => padding.set(store.config.grid.padding),
      () => {
        const active = buildGrid(store.config).activeCount
        this.dotsInfo.innerHTML = `<span class="info-dot"></span>${store.config.grid.cols} × ${store.config.grid.rows} · ${active} 个有效点`
      },
    )

    const motionSection = panelSection({
      index: '02',
      title: '律动',
      en: 'MOTION',
      open: false,
    })
    const effectHead = fieldLabel('效果', 'EFFECT')
    this.effectPicker = el('div', 'effect-picker')
    this.effectPicker.setAttribute('role', 'group')
    this.effectPicker.setAttribute('aria-label', '呼吸效果')
    this.effectPicker.innerHTML = EFFECT_LIST.map(
      (effect) =>
        `<button type="button" class="effect-chip" data-effect="${effect.id}">
          <span>${effect.name}</span>
          <small>${effect.nameEn}</small>
        </button>`,
    ).join('')
    this.effectPicker.addEventListener('click', (event) => {
      const button = (event.target as HTMLElement).closest<HTMLButtonElement>('.effect-chip')
      if (!button) return
      const next = button.dataset.effect as EffectId
      if (!next || next === store.config.motion.effect) return
      store.edit((config) => {
        config.motion.effect = next
        config.motion.params = defaultParams(next)
      })
    })

    this.effectName = el('strong', 'effect-now-name')
    this.effectBlurb = el('p', 'effect-blurb')
    const effectNow = el('div', 'effect-now')
    effectNow.append(this.effectName, this.effectBlurb)

    this.effectParamsMount = el('div', 'effect-params')
    const period = rangeControl({
      label: '基准周期',
      en: 'PERIOD',
      min: 0.6,
      max: 30,
      step: 0.1,
      unit: 's',
      value: store.config.motion.period,
      onInput: (value) =>
        store.edit((config) => {
          config.motion.period = value
        }),
    })
    const speed = rangeControl({
      label: '播放速度',
      en: 'SPEED',
      min: 0.25,
      max: 3,
      step: 0.05,
      unit: '×',
      value: store.config.motion.speed,
      onInput: (value) =>
        store.edit((config) => {
          config.motion.speed = value
        }),
    })
    const amplitude = rangeControl({
      label: '幅度',
      en: 'AMPLITUDE',
      min: 0.2,
      max: 1.2,
      step: 0.01,
      value: store.config.motion.amplitude,
      onInput: (value) =>
        store.edit((config) => {
          config.motion.amplitude = value
        }),
    })
    const gamma = rangeControl({
      label: '伽马',
      en: 'GAMMA',
      min: 0.4,
      max: 3,
      step: 0.05,
      value: store.config.motion.gamma,
      onInput: (value) =>
        store.edit((config) => {
          config.motion.gamma = value
        }),
    })
    const floor = rangeControl({
      label: '底光',
      en: 'FLOOR',
      min: 0,
      max: 0.35,
      step: 0.005,
      value: store.config.motion.floor,
      decimals: 3,
      onInput: (value) =>
        store.edit((config) => {
          config.motion.floor = value
        }),
    })
    const seedRow = el('div', 'seed-row')
    seedRow.innerHTML = `
      <div class="control-head">
        <span class="control-label">随机种子 <span class="control-en">SEED</span></span>
        <button class="seed-shuffle" type="button" title="换一个随机种子">${icon('shuffle')}<span>换</span></button>
      </div>
      <div class="seed-input-wrap"><span>#</span><input class="seed-input" type="number" min="0" max="999999" step="1" aria-label="随机种子" /></div>
    `
    this.seedInput = $<HTMLInputElement>('.seed-input', seedRow)!
    this.seedInput.addEventListener('change', () => {
      const value = Math.round(Number(this.seedInput.value))
      this.applySeed(Number.isFinite(value) ? value : 0)
    })
    $<HTMLButtonElement>('.seed-shuffle', seedRow)!.addEventListener('click', () => {
      this.applySeed(Math.floor(Math.random() * 1000000))
    })
    this.frameInfo = el('div', 'inline-info')
    motionSection.body.append(
      effectHead,
      this.effectPicker,
      effectNow,
      this.effectParamsMount,
      speed.root,
      period.root,
      amplitude.root,
      gamma.root,
      floor.root,
      seedRow,
      this.frameInfo,
    )
    this.syncers.push(
      () => speed.set(store.config.motion.speed),
      () => period.set(store.config.motion.period),
      () => amplitude.set(store.config.motion.amplitude),
      () => gamma.set(store.config.motion.gamma),
      () => floor.set(store.config.motion.floor),
      () => {
        if (document.activeElement !== this.seedInput) {
          this.seedInput.value = String(store.config.motion.seed)
        }
        const frames = frameCount(store.config)
        const periodValue = effectivePeriod(store.config)
        this.frameInfo.innerHTML = `<span class="info-dot"></span>实际周期 ${periodValue.toFixed(2)}s · ${frames} 帧（60fps）`
      },
    )

    const lightSection = panelSection({ index: '03', title: '点阵', en: 'DOTS', open: false })
    const shapeMount = el('div')
    this.shapeControl = segmented('点形', shapeOptions, store.config.dot.shape, (value) =>
      store.edit((config) => {
        config.dot.shape = value
      }),
    )
    shapeMount.append(this.shapeControl.root)
    const size = rangeControl({
      label: '直径',
      en: 'SIZE',
      min: 0.25,
      max: 0.95,
      step: 0.01,
      value: store.config.dot.size,
      onInput: (value) =>
        store.edit((config) => {
          config.dot.size = value
          if (config.dot.minSize > value) config.dot.minSize = value
        }),
    })
    const minSize = rangeControl({
      label: '最小尺寸',
      en: 'MIN',
      min: 0.1,
      max: 0.8,
      step: 0.01,
      value: store.config.dot.minSize,
      onInput: (value) =>
        store.edit((config) => {
          config.dot.minSize = Math.min(value, config.dot.size)
        }),
    })
    this.perfSwitch = switchControl({
      label: '省电模式',
      hint: '关闭 Bloom 并把 DPR 限制为 1',
      checked: store.performanceMode,
      onChange: (checked) => store.setPerformanceMode(checked),
    })
    lightSection.body.append(shapeMount, size.root, minSize.root, this.perfSwitch.root)
    this.syncers.push(
      () => this.shapeControl.set(store.config.dot.shape),
      () => size.set(store.config.dot.size),
      () => minSize.set(store.config.dot.minSize),
      () => {
        if (document.activeElement?.tagName !== 'INPUT') {
          this.perfSwitch.set(store.performanceMode)
        }
      },
    )

    const postfxSection = panelSection({
      index: '04',
      title: '画面效果',
      en: 'POST FX',
      open: false,
    })
    this.bloomSwitch = switchControl({
      label: 'Bloom 辉光',
      hint: '作为后期滤镜叠加，不改变硬件灯点数据',
      checked: store.config.postfx.bloom.enabled,
      onChange: (checked) =>
        store.edit((config) => {
          config.postfx.bloom.enabled = checked
        }),
    })
    const bloomIntensity = rangeControl({
      label: '辉光强度',
      en: 'INTENSITY',
      min: 0,
      max: 1.3,
      step: 0.01,
      value: store.config.postfx.bloom.intensity,
      onInput: (value) =>
        store.edit((config) => {
          config.postfx.bloom.intensity = value
        }),
    })
    const bloomRadius = rangeControl({
      label: '辉光范围',
      en: 'RADIUS',
      min: 0,
      max: 1,
      step: 0.01,
      value: store.config.postfx.bloom.radius,
      onInput: (value) =>
        store.edit((config) => {
          config.postfx.bloom.radius = value
        }),
    })
    const bloomThreshold = rangeControl({
      label: '发光阈值',
      en: 'THRESHOLD',
      min: 0,
      max: 1,
      step: 0.01,
      value: store.config.postfx.bloom.threshold,
      hint: '低于阈值的灯点只保留清晰灯芯，不进入辉光层。',
      onInput: (value) =>
        store.edit((config) => {
          config.postfx.bloom.threshold = value
        }),
    })
    postfxSection.body.append(
      this.bloomSwitch.root,
      bloomIntensity.root,
      bloomRadius.root,
      bloomThreshold.root,
    )
    this.syncers.push(
      () => this.bloomSwitch.set(store.config.postfx.bloom.enabled),
      () => bloomIntensity.set(store.config.postfx.bloom.intensity),
      () => bloomRadius.set(store.config.postfx.bloom.radius),
      () => bloomThreshold.set(store.config.postfx.bloom.threshold),
    )

    const colorSection = panelSection({ index: '05', title: '色彩', en: 'COLOR', open: false })
    this.ramp = new RampEditor(store)
    const paletteHead = fieldLabel('精选色板', 'PALETTES')
    this.paletteMount = el('div', 'palette-grid')
    this.paletteMount.innerHTML = PALETTES.map(
      (palette) =>
        `<button type="button" class="palette-chip" data-palette="${palette.name}" title="${palette.name}">
          <span class="palette-bar" style="background:${gradientCss(palette.stops)}"></span>
          <span class="palette-name">${palette.name}</span>
        </button>`,
    ).join('')
    this.paletteMount.addEventListener('click', (event) => {
      const button = (event.target as HTMLElement).closest<HTMLButtonElement>('.palette-chip')
      if (!button) return
      const palette = PALETTES.find((item) => item.name === button.dataset.palette)
      if (!palette) return
      store.edit((config) => {
        config.color.stops = palette.stops.map((stop) => ({ ...stop }))
        config.color.bg = palette.bg
      })
    })

    const bgRow = el('div', 'color-bg-row')
    bgRow.innerHTML = `
      <div class="control-head"><span class="control-label">背景 <span class="control-en">BG</span></span></div>
      <label class="bg-field">
        <span class="bg-swatch"><input type="color" class="bg-input" aria-label="背景颜色" /></span>
        <span class="bg-hex"></span>
      </label>
    `
    const bgInput = $<HTMLInputElement>('.bg-input', bgRow)!
    const bgHex = $<HTMLElement>('.bg-hex', bgRow)!
    bgInput.addEventListener('input', () => {
      const value = bgInput.value
      bgHex.textContent = value.toUpperCase()
      store.edit((config) => {
        config.color.bg = value
      })
    })
    const ambient = rangeControl({
      label: '环境光',
      en: 'AMBIENT',
      min: 0,
      max: 1,
      step: 0.01,
      value: store.config.color.ambient,
      onInput: (value) =>
        store.edit((config) => {
          config.color.ambient = value
        }),
    })
    colorSection.body.append(
      this.ramp.root,
      paletteHead,
      this.paletteMount,
      bgRow,
      ambient.root,
    )
    this.syncers.push(
      () => this.ramp.sync(),
      () => {
        if (document.activeElement !== bgInput) {
          bgInput.value = store.config.color.bg
          bgHex.textContent = store.config.color.bg.toUpperCase()
        }
        const selected = PALETTES.find(
          (palette) =>
            palette.stops.every(
              (stop, index) =>
                stop.c.toLowerCase() ===
                  (store.config.color.stops[index]?.c ?? '').toLowerCase() &&
                Math.abs(stop.at - (store.config.color.stops[index]?.at ?? 0)) <
                  0.002,
            ) && palette.bg.toLowerCase() === store.config.color.bg.toLowerCase(),
        )
        for (const chip of Array.from(
          this.paletteMount.querySelectorAll<HTMLButtonElement>('.palette-chip'),
        )) {
          chip.classList.toggle('is-active', chip.dataset.palette === selected?.name)
        }
      },
      () => ambient.set(store.config.color.ambient),
    )

    settings.append(
      gridSection.root,
      motionSection.root,
      lightSection.root,
      postfxSection.root,
      colorSection.root,
    )
    this.buildEffectParams()
    this.sync()
    store.subscribe((event) => {
      if (event === 'config') {
        if (store.config.motion.effect !== this.currentEffect) {
          this.buildEffectParams()
        }
        this.sync()
      } else if (event === 'ui') {
        this.perfSwitch.set(store.performanceMode)
        this.sync()
      }
    })
  }

  private applySeed(value: number): void {
    const seed = Math.min(999999, Math.max(0, Math.round(value)))
    this.seedInput.value = String(seed)
    this.store.edit((config) => {
      config.motion.seed = seed
    })
  }

  private buildEffectParams(): void {
    const effectId = this.store.config.motion.effect
    this.currentEffect = effectId
    const def = EFFECTS[effectId] ?? EFFECTS.breathe
    this.effectName.textContent = `${def.name} · ${def.nameEn}`
    this.effectBlurb.textContent = def.blurb
    for (const chip of Array.from(
    this.effectPicker.querySelectorAll<HTMLButtonElement>('.effect-chip'),
    )) {
      const active = chip.dataset.effect === effectId
      chip.classList.toggle('is-active', active)
      chip.setAttribute('aria-pressed', String(active))
    }
    this.effectParamsMount.innerHTML = ''
    this.effectSyncers = []
    const head = el('div', 'effect-params-head')
    head.innerHTML = `<span>专属参数</span><span>PARAMETERS</span>`
    this.effectParamsMount.append(head)
    if (!def.params.length) {
      const empty = el('p', 'control-hint')
      empty.textContent = '这个效果没有专属参数。'
      this.effectParamsMount.append(empty)
      return
    }
    for (const param of def.params) {
      const control = rangeControl({
        label: param.label,
        min: param.min,
        max: param.max,
        step: param.step,
        unit: param.unit,
        value: this.store.config.motion.params[param.key] ?? param.default,
        onInput: (value) =>
          this.store.edit((config) => {
            config.motion.params[param.key] = value
          }),
        onReset: () => {
          this.store.edit((config) => {
            config.motion.params[param.key] = param.default
          })
          control.set(param.default)
        },
      })
      this.effectSyncers.push(() =>
        control.set(
          this.store.config.motion.params[param.key] ?? param.default,
        ),
      )
      this.effectParamsMount.append(control.root)
    }
  }

  sync(): void {
    for (const syncer of this.syncers) syncer()
    for (const syncer of this.effectSyncers) syncer()
  }
}

class RampEditor {
  readonly root: HTMLElement
  private store: AppStore
  private track: HTMLElement
  private handles: HTMLButtonElement[] = []
  private colorInputs: HTMLInputElement[] = []
  private hexLabels: HTMLElement[] = []
  private dragging = -1

  constructor(store: AppStore) {
    this.store = store
    this.root = el('div', 'ramp-editor')
    this.root.innerHTML = `
      <div class="control-head"><span class="control-label">渐变 <span class="control-en">RAMP</span></span><span class="ramp-hint">拖动色标调整位置</span></div>
      <div class="ramp-track"><div class="ramp-gradient"></div></div>
      <div class="ramp-fields"></div>
    `
    this.track = $<HTMLElement>('.ramp-track', this.root)!
    const fields = $<HTMLElement>('.ramp-fields', this.root)!

    for (let index = 0; index < 4; index++) {
      const handle = el('button', 'ramp-handle')
      handle.type = 'button'
      handle.dataset.index = String(index)
      handle.setAttribute('role', 'slider')
      handle.setAttribute('aria-valuemin', '0')
      handle.setAttribute('aria-valuemax', '100')
      handle.setAttribute('aria-orientation', 'horizontal')
      handle.setAttribute('aria-disabled', String(index === 0 || index === 3))
      handle.title = index === 0 || index === 3 ? '端点固定在 0% / 100%' : '拖动调整色标位置'
      if (index === 0 || index === 3) handle.classList.add('is-locked')
      handle.addEventListener('pointerdown', (event) => this.beginDrag(event, index))
      handle.addEventListener('pointermove', (event) => this.moveDrag(event, index, handle))
      handle.addEventListener('pointerup', () => {
        this.dragging = -1
        handle.classList.remove('is-dragging')
      })
      handle.addEventListener('pointercancel', () => {
        this.dragging = -1
        handle.classList.remove('is-dragging')
      })
      handle.addEventListener('keydown', (event) => {
        if (index === 0 || index === 3) return
        const stops = this.store.config.color.stops
        const min = stops[index - 1].at + 0.02
        const max = stops[index + 1].at - 0.02
        const step = event.shiftKey ? 0.05 : 0.01
        let at = stops[index].at
        if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') at -= step
        else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') at += step
        else if (event.key === 'Home') at = min
        else if (event.key === 'End') at = max
        else return
        event.preventDefault()
        event.stopPropagation()
        this.updateStop(index, { at: Math.min(max, Math.max(min, at)) })
      })
      this.track.append(handle)
      this.handles.push(handle)

      const field = el('label', 'stop-field')
      field.innerHTML = `
        <span class="stop-color"><input type="color" /></span>
        <span class="stop-meta"><span class="stop-index">0${index + 1}</span><span class="stop-hex"></span></span>
      `
      const input = $<HTMLInputElement>('input[type="color"]', field)!
      const hex = $<HTMLElement>('.stop-hex', field)!
      input.addEventListener('input', () => {
        const color = input.value
        hex.textContent = color.toUpperCase()
        this.updateStop(index, { c: color })
      })
      input.addEventListener('change', () => {
        const color = input.value
        this.updateStop(index, { c: color })
      })
      fields.append(field)
      this.colorInputs.push(input)
      this.hexLabels.push(hex)
    }
    this.sync()
  }

  private beginDrag(event: PointerEvent, index: number): void {
    if (index === 0 || index === 3) return
    event.preventDefault()
    this.dragging = index
    this.handles[index].setPointerCapture(event.pointerId)
    this.handles[index].classList.add('is-dragging')
  }

  private moveDrag(event: PointerEvent, index: number, handle: HTMLElement): void {
    if (this.dragging !== index) return
    const rect = this.track.getBoundingClientRect()
    if (!rect.width) return
    const stops = this.store.config.color.stops
    const previous = stops[index - 1]?.at ?? 0
    const next = stops[index + 1]?.at ?? 1
    const at = Math.min(next - 0.02, Math.max(previous + 0.02, (event.clientX - rect.left) / rect.width))
    handle.style.left = `${at * 100}%`
    this.updateStop(index, { at })
    handle.setAttribute('aria-valuenow', String(Math.round(at * 100)))
  }

  private updateStop(index: number, patch: { at?: number; c?: string }): void {
    this.store.edit((config) => {
      const stop = config.color.stops[index]
      if (!stop) return
      if (patch.at !== undefined) stop.at = patch.at
      if (patch.c !== undefined) stop.c = patch.c
    })
    this.sync()
  }

  sync(): void {
    const stops = this.store.config.color.stops
    const gradient = $<HTMLElement>('.ramp-gradient', this.root)
    if (gradient) gradient.style.background = gradientCss(stops)
    stops.forEach((stop, index) => {
      const handle = this.handles[index]
      if (handle) {
        handle.style.left = `${stop.at * 100}%`
        handle.style.setProperty('--stop-color', stop.c)
        handle.setAttribute('aria-label', `色标 ${index + 1}，位置 ${Math.round(stop.at * 100)}%`)
        handle.setAttribute('aria-valuenow', String(Math.round(stop.at * 100)))
        handle.setAttribute('aria-valuetext', `${Math.round(stop.at * 100)}%`)
      }
      const input = this.colorInputs[index]
      if (input && document.activeElement !== input) input.value = stop.c
      const hex = this.hexLabels[index]
      if (hex) hex.textContent = stop.c.toUpperCase()
    })
  }
}
