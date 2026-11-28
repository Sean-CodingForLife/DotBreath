import { el } from './ui/dom'

export type ToastTone = 'ok' | 'error'

let root: HTMLElement | null = null

function getRoot(): HTMLElement {
  if (root) return root
  root = el('div', 'toast-root')
  root.setAttribute('aria-live', 'polite')
  document.body.append(root)
  return root
}

export function showToast(message: string, tone: ToastTone = 'ok', duration = 2600): void {
  const node = el('div', `toast toast-${tone}`)
  const dot = el('span', 'toast-dot')
  const text = el('span', 'toast-text')
  text.textContent = message
  node.append(dot, text)
  getRoot().append(node)
  requestAnimationFrame(() => node.classList.add('is-in'))
  window.setTimeout(() => {
    node.classList.remove('is-in')
    node.classList.add('is-out')
    window.setTimeout(() => node.remove(), 240)
  }, duration)
}
