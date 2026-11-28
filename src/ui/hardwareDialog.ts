import type { AppStore } from '../store'
import type { ColorOrder, HardwareOptions, MappingCorner, MappingOrder } from '../sampler'
import type { HardwareFormat, HardwareRequest, HardwareResponse } from '../hardwareProtocol'
import { framePlan } from '../sampler'
import { presetDisplayName } from '../presets'
import { buildGrid } from '../grid'
import { buildMapping } from '../sampler'
import { downloadBlob, copyText } from '../exporters'
import { openModal } from '../modal'
import { showToast } from '../toast'
import { $, el, formatBytes } from './dom'
import { icon } from './icons'
import { rangeControl, segmented, switchControl } from './controls'

const FPS_VALUES = [15, 24, 30, 60]

export function openHardwareDialog(store: AppStore): void {
  const config = store.config
  const grid = buildGrid(config)
  const options: HardwareOptions = {
    fps: 30,
    brightness: 100,
    mapping: { order: 'row', serpentine: true, corner: 'tl' },
    colorOrder: 'RGB',
  }

  const content = el('div', 'hw-dialog')
  content.innerHTML = `
    <div class="hw-banner">
      <span class="hw-chip">${icon('chip')} ESP32 · WS2812 · FASTLED</span>
      <p>用与屏幕完全相同的效果函数逐帧采样一整轮，首尾无缝。默认行优先 + 蛇形走线，适合常见 16×16 软灯板。</p>
    </div>
    <div class="hw-layout">
      <div class="hw-controls"></div>
      <div class="hw-preview">
        <div class="hw-preview-head"><span>1D MAPPING</span><em>矩阵格中的数字 = 灯带物理序号</em></div>
        <div class="hw-canvas-wrap"><canvas class="hw-canvas"></canvas></div>
        <div class="hw-scale"><span>0</span><span class="hw-scale-bar"></span><span class="hw-scale-max">0</span></div>
        <p class="hw-preview-note">白色圆环标出物理 0 号灯的位置。遮罩与图案之外的点导出为 <code>0,0,0</code>。</p>
      </div>
    </div>
    <div class="hw-stats"></div>
    <div class="hw-warning" hidden></div>
    <p class="hw-status" role="status" aria-live="polite"></p>
    <p class="hw-note">文件只包含点亮数据与映射说明，不含供电、刷新率或具体板型工程建议。采样分辨率跟随当前配置 ${config.grid.cols} × ${config.grid.rows}。</p>
  `

  const controlsMount = $<HTMLElement>('.hw-controls', content)!
  const fpsControl = segmented(
    '帧率',
    FPS_VALUES.map((value) => ({ value: String(value), label: `${value} fps` })),
    String(options.fps),
    (value) => {
      options.fps = Number(value)
      update()
    },
  )
  const brightness = rangeControl({
    label: '主亮度',
    en: 'BRIGHTNESS',
    min: 0,
    max: 100,
    step: 1,
    unit: '%',
    value: options.brightness,
    onInput: (value) => {
      options.brightness = value
      update()
    },
  })
  const order = segmented<MappingOrder>(
    '走线方向',
    [
      { value: 'row', label: '行优先' },
      { value: 'column', label: '列优先' },
    ],
    options.mapping.order,
    (value) => {
      options.mapping.order = value
      update()
    },
  )
  const serpentine = switchControl({
    label: '蛇形走线',
    hint: '奇数行 / 列反向',
    checked: options.mapping.serpentine,
    onChange: (checked) => {
      options.mapping.serpentine = checked
      update()
    },
  })
  const corner = segmented<MappingCorner>(
    '起点角',
    [
      { value: 'tl', label: '左上' },
      { value: 'tr', label: '右上' },
      { value: 'bl', label: '左下' },
      { value: 'br', label: '右下' },
    ],
    options.mapping.corner,
    (value) => {
      options.mapping.corner = value
      update()
    },
  )
  const colorRow = el('div', 'control')
  colorRow.innerHTML = `
    <div class="control-head"><span class="control-label">字节色序 <span class="control-en">COLOR ORDER</span></span></div>
    <select class="select hw-color-order" aria-label="字节色序">
      <option value="RGB">RGB</option>
      <option value="GRB">GRB</option>
      <option value="BRG">BRG</option>
      <option value="BGR">BGR</option>
    </select>
    <p class="control-hint">WS2812 常见 GRB；C 头文件由 FastLED 的模板参数处理。</p>
  `
  const colorSelect = $<HTMLSelectElement>('.hw-color-order', colorRow)!
  colorSelect.value = options.colorOrder
  colorSelect.addEventListener('change', () => {
    options.colorOrder = colorSelect.value as ColorOrder
    update()
  })
  controlsMount.append(
    fpsControl.root,
    brightness.root,
    order.root,
    serpentine.root,
    corner.root,
    colorRow,
  )

  const canvas = $<HTMLCanvasElement>('.hw-canvas', content)!
  const stats = $<HTMLElement>('.hw-stats', content)!
  const warning = $<HTMLElement>('.hw-warning', content)!
  const status = $<HTMLElement>('.hw-status', content)!
  const scaleMax = $<HTMLElement>('.hw-scale-max', content)!
  const activeCount = grid.activeCount

  const update = () => {
    const plan = framePlan(config, options.fps)
    scaleMax.textContent = String(plan.leds - 1)
    const size = plan.bytes + 64
    stats.innerHTML = `
      <div><span>LEDS</span><strong>${plan.leds}</strong><small>${activeCount} 个有效点</small></div>
      <div><span>FRAMES</span><strong>${plan.frames}</strong><small>${plan.period.toFixed(2)}s @ ${options.fps}fps</small></div>
      <div><span>DATA</span><strong>${formatBytes(size)}</strong><small>${plan.leds * 3} B / frame</small></div>
      <div><span>ORDER</span><strong>${options.colorOrder}</strong><small>${options.mapping.order === 'row' ? '行优先' : '列优先'} ${options.mapping.serpentine ? '蛇形' : '顺序'}</small></div>
    `
    const big = plan.frames > 900 || size > 2 * 1024 * 1024
    warning.hidden = !big
    warning.textContent = big
      ? `数据量较大（${plan.frames} 帧 / ${formatBytes(size)}）。建议把帧率降到 24 或 30，或缩小网格后再导出。`
      : ''
    drawMapping(
      canvas,
      plan.cols,
      plan.rows,
      buildMapping(plan.cols, plan.rows, options.mapping),
      grid.dots.map((dot) => dot.active),
    )
  }

  let worker: Worker | null = null
  let requestId = 0
  let busy = false
  let lastProgress = -1
  let pending: {
    resolve: (result: Extract<HardwareResponse, { type: 'result' }>) => void
    reject: (error: Error) => void
  } | null = null

  const stopWorker = () => {
    requestId += 1
    pending?.reject(new Error('导出已取消'))
    pending = null
    busy = false
    worker?.terminate()
    worker = null
  }

  const ensureWorker = (): Worker => {
    if (worker) return worker
    worker = new Worker(new URL('../workers/hardware.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (event: MessageEvent<HardwareResponse>) => {
      const message = event.data
      if (message.id !== requestId) return
      if (message.type === 'progress') {
        if (message.value !== lastProgress) {
          lastProgress = message.value
          status.textContent = message.value < 100 ? `正在采样并生成文件… ${message.value}%` : '正在完成文件…'
        }
        return
      }
      const settle = pending
      pending = null
      busy = false
      if (message.type === 'error') {
        settle?.reject(new Error(message.message))
      } else {
        status.textContent = message.message
        settle?.resolve(message)
      }
    }
    worker.onerror = (event) => {
      const error = new Error(event.message || '硬件导出线程失败')
      const settle = pending
      pending = null
      busy = false
      status.textContent = error.message
      settle?.reject(error)
    }
    return worker
  }

  const runExport = async (format: HardwareFormat, includeText = false) => {
    if (busy) return null
    busy = true
    lastProgress = -1
    status.textContent = format === 'ino' || format === 'json' ? '正在生成文件…' : '正在准备采样…'
    const id = ++requestId
    const plan = framePlan(config, options.fps)
    const base = `dotbreath-${config.preset === 'custom' ? 'custom' : config.preset || 'dotbreath'}-${plan.cols}x${plan.rows}-${options.fps}fps-${options.colorOrder}`
    const request: HardwareRequest = {
      id,
      config,
      options,
      format,
      name: presetDisplayName(config),
      headerFile: format === 'ino' ? `${base}.h` : undefined,
      includeText,
    }
    try {
      return await new Promise<Extract<HardwareResponse, { type: 'result' }>>((resolve, reject) => {
        pending = { resolve, reject }
        ensureWorker().postMessage(request)
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : '硬件导出失败'
      status.textContent = message
      showToast(message, 'error')
      return null
    }
  }

  const download = (format: HardwareFormat) => async () => {
    const result = await runExport(format)
    if (!result) return
    downloadBlob(result.blob, result.filename)
    showToast(result.message)
  }

  openModal({
    title: '硬件帧序列',
    subtitle: '一轮完整循环 · PROGMEM / RGB8 · 与预览同源',
    content,
    wide: true,
    onClose: stopWorker,
    actions: [
      {
        label: '复制 .h',
        onClick: async () => {
          const result = await runExport('h', true)
          if (!result) return
          const ok = await copyText(result.text ?? '')
          showToast(ok ? 'C 头文件已复制' : '复制失败，请下载文件', ok ? 'ok' : 'error')
        },
      },
      { label: '下载 .ino', onClick: download('ino') },
      { label: '下载 .json', onClick: download('json') },
      { label: '下载 .h', onClick: download('h') },
      { label: '下载 .bin', kind: 'primary', onClick: download('bin') },
    ],
  })

  update()
}

function drawMapping(
  canvas: HTMLCanvasElement,
  cols: number,
  rows: number,
  mapping: number[],
  active: boolean[],
): void {
  const wrap = canvas.parentElement
  if (!wrap) return
  const rect = wrap.getBoundingClientRect()
  const width = Math.max(120, rect.width)
  const height = Math.max(120, rect.height)
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
  }
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, width, height)
  const pad = 10
  const field = Math.min(width, height) - pad * 2
  const cell = field / Math.max(cols, rows)
  const ox = (width - cell * cols) / 2
  const oy = (height - cell * rows) / 2
  const leds = cols * rows
  const showText = cell >= 14
  const zeroIndex = mapping.indexOf(0)
  const zeroX = zeroIndex % cols
  const zeroY = Math.floor(zeroIndex / cols)

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const physical = mapping[y * cols + x]
      const ratio = leds <= 1 ? 0 : physical / (leds - 1)
      const hue = 190 + ratio * 220
      const light = 28 + ratio * 24
      const isActive = active[y * cols + x]
      ctx.fillStyle = `hsl(${hue} 68% ${light}% / ${isActive ? '.85' : '.12'})`
      ctx.fillRect(ox + x * cell + 0.6, oy + y * cell + 0.6, cell - 1.2, cell - 1.2)
      if (showText) {
        ctx.fillStyle = isActive ? 'rgba(255,255,255,.8)' : 'rgba(255,255,255,.24)'
        ctx.font = `${Math.max(6, Math.min(9, cell * 0.42))}px ui-monospace, Consolas, monospace`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(String(physical), ox + x * cell + cell / 2, oy + y * cell + cell / 2)
      }
    }
  }
  ctx.strokeStyle = 'rgba(255,255,255,.16)'
  ctx.lineWidth = 1
  ctx.strokeRect(ox, oy, cell * cols, cell * rows)
  ctx.strokeStyle = 'rgba(242,240,234,.92)'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.arc(ox + zeroX * cell + cell / 2, oy + zeroY * cell + cell / 2, Math.max(5, cell * 0.36), 0, Math.PI * 2)
  ctx.stroke()
}
