import { setRangeFill } from './dom'

let controlId = 0

const decimalsFor = (step: number): number => {
  if (step >= 1) return 0
  const text = String(step)
  const dot = text.indexOf('.')
  return dot >= 0 ? Math.min(3, text.length - dot - 1) : 0
}

export interface RangeOptions {
  label: string
  en?: string
  min: number
  max: number
  step: number
  value: number
  unit?: string
  decimals?: number
  hint?: string
  onInput: (value: number) => void
  onReset?: () => void
}

export interface RangeControl {
  root: HTMLElement
  input: HTMLInputElement
  set: (value: number) => void
}

export function rangeControl(options: RangeOptions): RangeControl {
  const id = `range-${++controlId}`
  const decimals = options.decimals ?? decimalsFor(options.step)
  const root = document.createElement('div')
  root.className = 'control'
  root.innerHTML = `
    <div class="control-head">
      <label class="control-label" for="${id}">
        <span>${options.label}</span>
        ${options.en ? `<span class="control-en">${options.en}</span>` : ''}
      </label>
      <div class="control-value">
        <input class="value-input" type="text" inputmode="decimal" aria-label="${options.label}数值" />
        ${options.unit ? `<span class="value-unit">${options.unit}</span>` : ''}
        ${options.onReset ? `<button class="value-reset" type="button" title="重置" aria-label="重置${options.label}">↺</button>` : ''}
      </div>
    </div>
    <input class="range" id="${id}" type="range" min="${options.min}" max="${options.max}" step="${options.step}" value="${options.value}" />
    ${options.hint ? `<p class="control-hint">${options.hint}</p>` : ''}
  `
  const range = root.querySelector<HTMLInputElement>('.range')!
  const valueInput = root.querySelector<HTMLInputElement>('.value-input')!
  const reset = root.querySelector<HTMLButtonElement>('.value-reset')

  const paintValue = (value: number) => {
    valueInput.value = value.toFixed(decimals)
    setRangeFill(range)
  }
  range.value = String(options.value)
  paintValue(options.value)

  range.addEventListener('input', () => {
    const value = Number(range.value)
    valueInput.value = value.toFixed(decimals)
    setRangeFill(range)
    options.onInput(value)
  })

  const commitTyped = () => {
    const parsed = Number(valueInput.value.replace(/[^\d.+-]/g, ''))
    if (!Number.isFinite(parsed)) {
      paintValue(Number(range.value))
      return
    }
    const clamped = Math.min(options.max, Math.max(options.min, parsed))
    range.value = String(clamped)
    paintValue(clamped)
    options.onInput(clamped)
  }
  valueInput.addEventListener('change', commitTyped)
  valueInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      commitTyped()
      valueInput.blur()
    } else if (event.key === 'Escape') {
      paintValue(Number(range.value))
      valueInput.blur()
    }
  })

  reset?.addEventListener('click', () => {
    options.onReset?.()
  })

  return {
    root,
    input: range,
    set(value: number) {
      if (document.activeElement === valueInput) return
      if (Number(range.value) === value) {
        paintValue(value)
        return
      }
      range.value = String(value)
      paintValue(value)
    },
  }
}

export interface SwitchOptions {
  label: string
  hint?: string
  checked: boolean
  onChange: (checked: boolean) => void
}

export function switchControl(options: SwitchOptions): {
  root: HTMLElement
  set: (checked: boolean) => void
} {
  const root = document.createElement('label')
  root.className = 'switch-row'
  root.innerHTML = `
    <span class="switch-copy">
      <span class="switch-label">${options.label}</span>
      ${options.hint ? `<span class="switch-hint">${options.hint}</span>` : ''}
    </span>
    <input type="checkbox" class="switch-input" />
    <span class="switch-track" aria-hidden="true"><span></span></span>
  `
  const input = root.querySelector<HTMLInputElement>('.switch-input')!
  input.checked = options.checked
  input.addEventListener('change', () => options.onChange(input.checked))
  return {
    root,
    set(checked: boolean) {
      input.checked = checked
    },
  }
}

export interface SegmentOption<T extends string> {
  value: T
  label: string
  hint?: string
}

export function segmented<T extends string>(
  label: string,
  options: SegmentOption<T>[],
  value: T,
  onChange: (value: T) => void,
): { root: HTMLElement; set: (value: T) => void } {
  const root = document.createElement('div')
  root.className = 'segmented-field'
  root.innerHTML = `
    <div class="control-head"><span class="control-label">${label}</span></div>
    <div class="segmented" role="group" aria-label="${label}">
      ${options
        .map(
          (option) =>
            `<button type="button" class="segment" data-value="${option.value}" title="${option.hint ?? option.label}">${option.label}</button>`,
        )
        .join('')}
    </div>
  `
  const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('.segment'))
  const set = (next: T) => {
    for (const button of buttons) {
      const active = button.dataset.value === next
      button.classList.toggle('is-active', active)
      button.setAttribute('aria-pressed', String(active))
    }
  }
  for (const button of buttons) {
    button.addEventListener('click', () => onChange(button.dataset.value as T))
  }
  set(value)
  return { root, set }
}

export interface SectionOptions {
  index: string
  title: string
  en: string
  open?: boolean
  actions?: HTMLElement
}

export function panelSection(options: SectionOptions): {
  root: HTMLDetailsElement
  body: HTMLElement
  summary: HTMLElement
} {
  const root = document.createElement('details')
  root.className = 'panel-section'
  root.open = options.open ?? false
  root.innerHTML = `
    <summary class="section-head">
      <span class="section-index">${options.index}</span>
      <span class="section-title">${options.title}</span>
      <span class="section-en">${options.en}</span>
      <span class="section-chevron" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="m8 10 4 4 4-4"/></svg>
      </span>
    </summary>
    <div class="section-body"></div>
  `
  const body = root.querySelector<HTMLElement>('.section-body')!
  const summary = root.querySelector<HTMLElement>('.section-head')!
  if (options.actions) {
    options.actions.classList.add('section-action')
    summary.insertBefore(options.actions, summary.querySelector('.section-chevron'))
    options.actions.addEventListener('click', (event) => event.stopPropagation())
  }
  return { root, body, summary }
}

export function fieldLabel(label: string, en?: string): HTMLElement {
  const node = document.createElement('div')
  node.className = 'control-head'
  node.innerHTML = `<span class="control-label">${label}</span>${en ? `<span class="control-en">${en}</span>` : ''}`
  return node
}
