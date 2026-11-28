import type { AppStore } from '../store'
import type { Config } from '../types'
import { MAX_CONFIG_BYTES, normalizeConfig, parseConfigJson, serializeConfig } from '../config'
import { presetDisplayName } from '../presets'
import { showToast } from '../toast'
import { downloadConfig, copyText, readConfigFile } from '../exporters'
import { $, el, formatBytes } from './dom'
import { openModal } from '../modal'

export class ConfigPanelView {
  readonly root: HTMLElement
  private store: AppStore
  private textarea: HTMLTextAreaElement
  private status: HTMLElement
  private applyButton: HTMLButtonElement
  private refreshButton: HTMLButtonElement
  private fileInput: HTMLInputElement
  private meta: HTMLElement
  private dirty = false

  constructor(store: AppStore, mount: HTMLElement) {
    this.store = store
    this.root = mount
    mount.innerHTML = `
      <div class="panel-intro">
        <p>整个作品就是一个配置对象。粘贴 JSON 可以还原一份完整的呼吸。</p>
        <span class="panel-intro-tag">SCHEMA v1</span>
      </div>
      <div class="config-panel">
        <div class="config-head">
          <span class="config-file">dotbreath.config.json</span>
          <span class="config-status"></span>
        </div>
        <textarea class="config-text" spellcheck="false" aria-label="配置 JSON"></textarea>
        <div class="config-meta"></div>
        <div class="config-actions">
          <button type="button" class="btn btn-primary btn-small config-apply">应用</button>
          <button type="button" class="btn btn-small config-refresh">刷新</button>
          <button type="button" class="btn btn-small config-copy">复制</button>
          <button type="button" class="btn btn-small config-download">下载</button>
          <button type="button" class="btn btn-small config-import">导入</button>
          <input type="file" class="config-file-input" accept="application/json,.json" hidden />
        </div>
        <div class="panel-subhead"><span>结构</span><span>FIELDS</span></div>
        <div class="config-schema">
          <div><code>grid</code><span>行列、遮罩、图案、边距</span></div>
          <div><code>dot</code><span>点形、大小、光晕</span></div>
          <div><code>motion</code><span>效果、周期、参数、种子</span></div>
          <div><code>color</code><span>4 段渐变、背景、环境光</span></div>
        </div>
        <button type="button" class="btn btn-ghost btn-small config-restore">恢复当前模板</button>
        <p class="config-note">非法字段会被 clamp 到安全范围；版本号 <code>v</code> 预留给以后迁移。</p>
      </div>
    `
    this.textarea = $<HTMLTextAreaElement>('.config-text', mount)!
    this.textarea.maxLength = MAX_CONFIG_BYTES
    this.status = $<HTMLElement>('.config-status', mount)!
    this.applyButton = $<HTMLButtonElement>('.config-apply', mount)!
    this.refreshButton = $<HTMLButtonElement>('.config-refresh', mount)!
    this.fileInput = $<HTMLInputElement>('.config-file-input', mount)!
    this.meta = $<HTMLElement>('.config-meta', mount)!

    this.textarea.addEventListener('input', () => {
      this.dirty = true
      this.validate()
    })
    this.applyButton.addEventListener('click', () => this.applyText())
    this.refreshButton.addEventListener('click', () => this.refresh())
    $<HTMLButtonElement>('.config-copy', mount)!.addEventListener('click', async () => {
      const ok = await copyText(this.textarea.value)
      showToast(ok ? '配置 JSON 已复制' : '复制失败', ok ? 'ok' : 'error')
    })
    $<HTMLButtonElement>('.config-download', mount)!.addEventListener('click', () => {
      downloadConfig(this.store.config)
      showToast('配置 JSON 已下载')
    })
    $<HTMLButtonElement>('.config-import', mount)!.addEventListener('click', () => {
      this.fileInput.click()
    })
    this.fileInput.addEventListener('change', async () => {
      const file = this.fileInput.files?.[0]
      this.fileInput.value = ''
      if (!file) return
      try {
        const config = await readConfigFile(file)
        this.applyConfig(config)
        showToast('配置已导入')
      } catch (error) {
        showToast(error instanceof Error ? error.message : '配置读取失败', 'error')
      }
    })
    $<HTMLButtonElement>('.config-restore', mount)!.addEventListener('click', () => {
      store.resetToBase()
      showToast('已恢复到当前模板的起点')
    })

    store.subscribe((event) => {
      if (event === 'config') {
        if (!this.dirty) this.refresh()
        else this.validate()
      }
    })
    this.refresh()
  }

  private refresh(): void {
    this.dirty = false
    this.textarea.value = serializeConfig(this.store.config)
    this.validate()
  }

  private validate(): Config | null {
    try {
      const parsed = parseConfigJson(this.textarea.value)
      const normalized = normalizeConfig(parsed, this.store.config)
      this.status.textContent = this.dirty ? '未应用' : '已同步'
      this.status.classList.toggle('is-warn', this.dirty)
      const bytes = new Blob([this.textarea.value]).size
      this.meta.textContent = `${formatBytes(bytes)} · ${normalized.grid.cols}×${normalized.grid.rows} · ${presetDisplayName(normalized)}`
      this.applyButton.disabled = false
      return normalized
    } catch (error) {
      this.status.textContent = 'JSON 有误'
      this.status.classList.add('is-warn')
      this.meta.textContent = error instanceof Error ? error.message : '无法解析 JSON'
      this.applyButton.disabled = true
      return null
    }
  }

  private applyText(): void {
    const normalized = this.validate()
    if (!normalized) {
      showToast('JSON 格式不正确，未应用', 'error')
      return
    }
    this.applyConfig(normalized)
    showToast('配置已应用')
  }

  private applyConfig(config: Config): void {
    this.store.replaceConfig(config, { base: true, resetTime: true })
    this.dirty = false
    this.refresh()
  }

  setVisible(visible: boolean): void {
    if (!visible) return
    if (!this.dirty) this.refresh()
  }

  showImportHint(): void {
    this.fileInput.click()
  }

  openJsonDialog(): void {
    const area = el('textarea', 'config-text modal-config-area')
    area.value = serializeConfig(this.store.config)
    area.spellcheck = false
    const content = el('div', 'modal-json')
    content.append(area)
    openModal({
      title: '当前配置 JSON',
      subtitle: `${presetDisplayName(this.store.config)} · ${this.store.config.grid.cols}×${this.store.config.grid.rows}`,
      content,
      wide: true,
      actions: [
        {
          label: '复制',
          onClick: async (close) => {
            const ok = await copyText(area.value)
            showToast(ok ? '配置 JSON 已复制' : '复制失败', ok ? 'ok' : 'error')
            if (ok) close()
          },
        },
      ],
    })
  }
}
