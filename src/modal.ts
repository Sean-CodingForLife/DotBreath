import { button, el } from './ui/dom'
import { icon } from './ui/icons'

export interface ModalAction {
  label: string
  kind?: 'primary' | 'ghost' | 'danger'
  onClick: (close: () => void) => void | Promise<void>
}

export interface ModalOptions {
  eyebrow?: string
  title: string
  subtitle?: string
  content?: HTMLElement | string
  actions?: ModalAction[]
  wide?: boolean
  onClose?: () => void
}

let activeModal: (() => void) | null = null

export function openModal(options: ModalOptions): () => void {
  if (activeModal) activeModal()

  const previouslyFocused = document.activeElement as HTMLElement | null
  const app = document.getElementById('app')
  const wasInert = app?.inert ?? false
  if (app) app.inert = true
  const backdrop = el('div', 'modal-backdrop')
  const dialog = el('div', `modal${options.wide ? ' modal-wide' : ''}`)
  dialog.setAttribute('role', 'dialog')
  dialog.setAttribute('aria-modal', 'true')
  dialog.setAttribute('aria-label', options.title)

  const header = el('div', 'modal-head')
  const headCopy = el('div', 'modal-head-copy')
  if (options.eyebrow) {
    const eyebrow = el('div', 'eyebrow')
    eyebrow.textContent = options.eyebrow
    headCopy.append(eyebrow)
  }
  const title = el('h2', 'modal-title')
  title.textContent = options.title
  headCopy.append(title)
  if (options.subtitle) {
    const sub = el('p', 'modal-subtitle')
    sub.textContent = options.subtitle
    headCopy.append(sub)
  }
  const closeButton = button(icon('close'), 'icon-btn modal-close', () => close())
  closeButton.setAttribute('aria-label', '关闭')
  header.append(headCopy, closeButton)

  const body = el('div', 'modal-body')
  if (typeof options.content === 'string') {
    body.innerHTML = options.content
  } else if (options.content) {
    body.append(options.content)
  }

  dialog.append(header)
  if (options.content) dialog.append(body)

  let closed = false
  const close = () => {
    if (closed) return
    closed = true
    document.removeEventListener('keydown', onKey)
    backdrop.classList.add('is-out')
    window.setTimeout(() => backdrop.remove(), 180)
    document.body.classList.remove('modal-open')
    if (app) app.inert = wasInert
    activeModal = null
    if (previouslyFocused && document.contains(previouslyFocused)) {
      previouslyFocused.focus({ preventScroll: true })
    }
    options.onClose?.()
  }

  if (options.actions?.length) {
    const footer = el('div', 'modal-foot')
    const spacer = el('div', 'modal-foot-spacer')
    footer.append(spacer)
    for (const action of options.actions) {
      const cls =
        action.kind === 'primary'
          ? 'btn btn-primary'
          : action.kind === 'danger'
            ? 'btn btn-danger'
            : 'btn btn-ghost'
      const actionButton = button(action.label, cls, async () => {
        if (actionButton.disabled) return
        actionButton.disabled = true
        try {
          await action.onClick(close)
        } finally {
          if (!closed) actionButton.disabled = false
        }
      })
      footer.append(actionButton)
    }
    dialog.append(footer)
  }

  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      close()
      return
    }
    if (event.key !== 'Tab') return
    const focusable = Array.from(
      dialog.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((node) => node.offsetParent !== null || node === document.activeElement)
    if (!focusable.length) return
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  backdrop.addEventListener('mousedown', (event) => {
    if (event.target === backdrop) close()
  })
  document.addEventListener('keydown', onKey)
  document.body.classList.add('modal-open')
  backdrop.append(dialog)
  document.body.append(backdrop)
  activeModal = close
  requestAnimationFrame(() => backdrop.classList.add('is-in'))
  const focusable = dialog.querySelector<HTMLElement>(
    'input, textarea, select, button:not(.modal-close)',
  )
  ;(focusable ?? closeButton).focus({ preventScroll: true })
  return close
}

export function closeActiveModal(): void {
  activeModal?.()
}

export function confirmDialog(
  title: string,
  message: string,
  confirmLabel = '确定',
  dangerous = false,
): Promise<boolean> {
  return new Promise((resolve) => {
    let settled = false
    const finish = (value: boolean) => {
      if (settled) return
      settled = true
      resolve(value)
    }
    const content = el('p', 'modal-copy')
    content.textContent = message
    openModal({
      title,
      content,
      actions: [
        {
          label: '取消',
          onClick: (close) => {
            finish(false)
            close()
          },
        },
        {
          label: confirmLabel,
          kind: dangerous ? 'danger' : 'primary',
          onClick: (close) => {
            finish(true)
            close()
          },
        },
      ],
      onClose: () => finish(false),
    })
  })
}
