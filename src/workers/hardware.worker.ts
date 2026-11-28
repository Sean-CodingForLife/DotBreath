import type { HardwareRequest, HardwareResponse } from '../hardwareProtocol'
import {
  buildBinary,
  buildCHeaderChunks,
  buildInoExample,
  buildManifest,
  framePlan,
  sampleHardware,
  type HardwareFrames,
} from '../sampler'

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<HardwareRequest>) => void) | null
  postMessage: (message: HardwareResponse) => void
}

let cachedKey = ''
let cachedFrames: HardwareFrames | null = null

function report(id: number, value: number): void {
  scope.postMessage({ id, type: 'progress', value: Math.round(value * 100) })
}

scope.onmessage = (event) => {
  const request = event.data
  try {
    const { config, options, format, id } = request
    const plan = framePlan(config, options.fps)
    const slug = config.preset === 'custom' ? 'custom' : config.preset || 'dotbreath'
    const base = `dotbreath-${slug}-${plan.cols}x${plan.rows}-${options.fps}fps-${options.colorOrder}`
    let blob: Blob
    let mime = 'text/plain'
    let message = ''
    let text: string | undefined

    if (format === 'ino' || format === 'json') {
      text = format === 'ino'
        ? buildInoExample(request.name, request.headerFile)
        : buildManifest(config, plan, options, request.name)
      mime = format === 'json' ? 'application/json' : 'text/plain'
      message = format === 'ino' ? '.ino 示例已导出' : '硬件清单 JSON 已导出'
      blob = new Blob([text], { type: mime })
    } else {
      const key = JSON.stringify({ config, options })
      if (!cachedFrames || cachedKey !== key) {
        report(id, 0)
        cachedFrames = sampleHardware(config, options, (value) => report(id, value))
        cachedKey = key
      } else {
        report(id, 1)
      }
      if (format === 'bin') {
        const data = buildBinary(cachedFrames, options)
        const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer
        mime = 'application/octet-stream'
        message = `已导出 ${(data.length / 1024 / 1024).toFixed(2)} MiB 的 .bin`
        blob = new Blob([buffer], { type: mime })
      } else {
        const chunks = Array.from(buildCHeaderChunks(cachedFrames, options, request.name))
        if (request.includeText) text = chunks.join('')
        mime = 'text/x-c'
        message = 'FastLED C 头文件已导出'
        blob = new Blob(chunks, { type: mime })
      }
    }

    scope.postMessage({
      id,
      type: 'result',
      blob,
      filename: `${base}.${format}`,
      mime,
      message,
      text,
    })
  } catch (error) {
    scope.postMessage({
      id: request.id,
      type: 'error',
      message: error instanceof Error ? error.message : '硬件导出失败',
    })
  }
}
