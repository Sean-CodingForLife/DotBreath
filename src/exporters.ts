import type { Config } from './types'
import type { StageRenderer } from './renderer'
import { presetDisplayName } from './presets'
import { MAX_CONFIG_BYTES, normalizeConfig, parseConfigJson, serializeConfig } from './config'

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.style.display = 'none'
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1500)
}

export function downloadText(text: string, filename: string, mime = 'text/plain'): void {
  downloadBlob(new Blob([text], { type: `${mime};charset=utf-8` }), filename)
}

export function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'dotbreath'
  )
}

export async function copyText(text: string): Promise<boolean> {
  let fallbackTimer = 0
  try {
    if (navigator.clipboard?.writeText) {
      const written = await Promise.race<boolean>([
        navigator.clipboard.writeText(text).then(
          () => true,
          () => false,
        ),
        new Promise<boolean>((resolve) => {
          fallbackTimer = window.setTimeout(() => resolve(false), 1200)
        }),
      ])
      window.clearTimeout(fallbackTimer)
      if (written) return true
    }
    const area = document.createElement('textarea')
    area.value = text
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.append(area)
    area.select()
    const ok = document.execCommand('copy')
    area.remove()
    return ok
  } catch {
    window.clearTimeout(fallbackTimer)
    return false
  }
}

export async function exportPng(
  renderer: StageRenderer,
  config: Config,
  u: number,
  size: number,
  transparent: boolean,
): Promise<void> {
  const canvas = renderer.renderToCanvas(size, u, transparent)
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((result) => resolve(result), 'image/png'),
  )
  if (!blob) throw new Error('PNG encoding failed.')
  const suffix = transparent ? '-transparent' : ''
  downloadBlob(
    blob,
    `dotbreath-${slugify(presetDisplayName(config))}-${size}${suffix}.png`,
  )
}

export function downloadConfig(config: Config): void {
  downloadText(
    serializeConfig(config),
    `dotbreath-${slugify(presetDisplayName(config))}.json`,
    'application/json',
  )
}

export function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(reader.error ?? new Error('File read failed'))
    reader.onabort = () => reject(new Error('文件读取已取消'))
    reader.readAsText(file)
  })
}

export async function readConfigFile(file: File): Promise<Config> {
  if (!/\.json$/i.test(file.name)) throw new Error('只接受 .json 配置文件')
  if (file.size > MAX_CONFIG_BYTES) throw new Error('配置文件超过 256 KiB 限制')
  return normalizeConfig(parseConfigJson(await readFileAsText(file)))
}
