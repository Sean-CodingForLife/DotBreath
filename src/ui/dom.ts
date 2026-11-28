export const $ = <T extends Element = HTMLElement>(
  selector: string,
  root: ParentNode = document,
): T | null => root.querySelector(selector) as T | null

export const $$ = <T extends Element = HTMLElement>(
  selector: string,
  root: ParentNode = document,
): T[] => Array.from(root.querySelectorAll(selector)) as T[]

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  html = '',
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (html) node.innerHTML = html
  return node
}

export function button(
  html: string,
  className = 'btn',
  onClick?: (event: MouseEvent) => void,
): HTMLButtonElement {
  const node = el('button', className, html)
  node.type = 'button'
  if (onClick) node.addEventListener('click', onClick)
  return node
}

export function iconButton(
  iconHtml: string,
  label: string,
  className = 'icon-btn',
  onClick?: (event: MouseEvent) => void,
): HTMLButtonElement {
  const node = button(iconHtml, className, onClick)
  node.setAttribute('aria-label', label)
  node.title = label
  return node
}

export function pad2(value: number): string {
  return Math.round(value).toString().padStart(2, '0')
}

export function formatTime(seconds: number): string {
  const s = Math.max(0, seconds)
  const minutes = Math.floor(s / 60)
  const rest = s - minutes * 60
  return `${minutes}:${rest.toFixed(2).padStart(5, '0')}`
}

export function formatSeconds(seconds: number): string {
  return seconds < 10 ? `${seconds.toFixed(2)}s` : `${seconds.toFixed(1)}s`
}

export function formatCompact(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}MB`
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k`
  return String(value)
}

export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(2)} MB`
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${bytes} B`
}

export function setRangeFill(input: HTMLInputElement): void {
  const min = Number(input.min || 0)
  const max = Number(input.max || 100)
  const value = Number(input.value)
  const p = max === min ? 0 : ((value - min) / (max - min)) * 100
  input.style.setProperty('--range-p', `${p}%`)
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function on<K extends keyof HTMLElementEventMap>(
  target: HTMLElement,
  event: K,
  handler: (event: HTMLElementEventMap[K]) => void,
  options?: AddEventListenerOptions,
): void {
  target.addEventListener(event, handler as EventListener, options)
}
