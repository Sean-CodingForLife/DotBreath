import { copyText } from '../exporters'
import { showToast } from '../toast'
import { openModal } from '../modal'
import { el } from './dom'

export interface PromptOptions {
  title: string
  subtitle?: string
  label: string
  initial?: string
  placeholder?: string
  confirmLabel?: string
}

export function promptDialog(options: PromptOptions): Promise<string | null> {
  return new Promise((resolve) => {
    let settled = false
    const finish = (value: string | null) => {
      if (settled) return
      settled = true
      resolve(value)
    }
    const wrap = el('div', 'prompt-dialog')
    const label = el('label', 'prompt-label')
    label.textContent = options.label
    const input = el('input', 'prompt-input')
    input.type = 'text'
    input.maxLength = 40
    input.value = options.initial ?? ''
    input.placeholder = options.placeholder ?? ''
    input.setAttribute('aria-label', options.label)
    const hint = el('p', 'prompt-hint')
    hint.textContent = '最多 40 个字符，仅保存在这台设备。'
    wrap.append(label, input, hint)

    const modal = openModal({
      title: options.title,
      subtitle: options.subtitle,
      content: wrap,
      actions: [
        {
          label: '取消',
          onClick: (close) => {
            finish(null)
            close()
          },
        },
        {
          label: options.confirmLabel ?? '保存',
          kind: 'primary',
          onClick: (close) => {
            const value = input.value.trim()
            if (!value) {
              input.classList.add('is-invalid')
              input.focus()
              return
            }
            finish(value)
            close()
          },
        },
      ],
      onClose: () => finish(null),
    })
    input.addEventListener('input', () => input.classList.remove('is-invalid'))
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault()
        const buttons = document.querySelectorAll<HTMLButtonElement>('.modal-foot .btn-primary')
        buttons[buttons.length - 1]?.click()
      }
    })
    requestAnimationFrame(() => {
      input.focus()
      input.select()
    })
    void modal
  })
}

export function shortcutsDialog(): void {
  const content = el('div', 'shortcut-sheet')
  const groups: Array<{ title: string; en: string; rows: Array<[string[], string]> }> = [
    {
      title: '播放',
      en: 'PLAYBACK',
      rows: [
        [['Space'], '播放 / 暂停'],
        [['Home'], '回到循环起点'],
        [['←', '→'], '上一帧 / 下一帧'],
        [['Shift', '← / →'], '快退 / 快进 10 帧'],
      ],
    },
    {
      title: '调试',
      en: 'DEBUG',
      rows: [
        [['G'], '网格叠加层'],
        [['I'], '点编号叠加层'],
        [['H'], '专注模式'],
        [['Esc'], '退出专注 / 关闭弹层'],
      ],
    },
    {
      title: '文件',
      en: 'FILES',
      rows: [
        [['S'], '导出 2048 PNG'],
        [['Ctrl/⌘', 'S'], '保存当前为模板'],
        [['Ctrl/⌘', 'Z'], '撤销'],
        [['Ctrl/⌘', 'Shift', 'Z'], '重做'],
      ],
    },
    {
      title: '界面',
      en: 'UI',
      rows: [
        [['?'], '打开这张快捷键表'],
        [['1', '2', '3'], '切换焦点色'],
        [['F'], '跳转展厅'],
        [['W'], '回到工坊'],
      ],
    },
  ]
  content.innerHTML = groups
    .map(
      (group) => `
      <section class="shortcut-group">
        <div class="shortcut-group-head"><span>${group.title}</span><em>${group.en}</em></div>
        ${group.rows
          .map(
            ([keys, desc]) =>
              `<div class="shortcut-row"><span class="shortcut-desc">${desc}</span><span class="shortcut-keys">${keys
                .map((key) => `<kbd>${key}</kbd>`)
                .join('<i>+</i>')}</span></div>`,
          )
          .join('')}
      </section>`,
    )
    .join('')
  openModal({
    title: '快捷键',
    subtitle: '输入框聚焦时，单键快捷键自动让位。',
    content,
    wide: true,
  })
}

export function shareDialog(url: string): void {
  const content = el('div', 'share-dialog')
  const row = el('div', 'share-row')
  const input = el('input', 'share-input')
  input.type = 'text'
  input.value = url
  input.readOnly = true
  input.setAttribute('aria-label', '分享链接')
  const copy = el('button', 'btn btn-primary btn-small')
  copy.type = 'button'
  copy.textContent = '复制链接'
  row.append(input, copy)
  const note = el('p', 'share-note')
  note.textContent = '链接包含完整配置，不含界面焦点色与本地保存的模板。'
  content.append(row, note)
  openModal({
    title: '分享这盏呼吸',
    subtitle: '打开链接的人会看到完全相同的画面。',
    content,
  })
  input.select()
  copy.addEventListener('click', async () => {
    const ok = await copyText(url)
    showToast(ok ? '分享链接已复制' : '复制失败，请手动复制', ok ? 'ok' : 'error')
  })
}
