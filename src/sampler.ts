import type { Config } from './types'
import { buildGrid } from './grid'
import { buildRamp, sampleRamp } from './color'
import { dotBrightness } from './effects'
import { effectivePeriod } from './config'

export type MappingOrder = 'row' | 'column'
export type MappingCorner = 'tl' | 'tr' | 'bl' | 'br'
export type ColorOrder = 'RGB' | 'GRB' | 'BRG' | 'BGR'

export interface MappingOptions {
  order: MappingOrder
  serpentine: boolean
  corner: MappingCorner
}

export interface HardwareOptions {
  fps: number
  brightness: number
  mapping: MappingOptions
  colorOrder: ColorOrder
}

export interface HardwarePlan {
  cols: number
  rows: number
  leds: number
  frames: number
  fps: number
  period: number
  bytes: number
  mappingFlags: number
}

export interface HardwareFrames extends HardwarePlan {
  rgb: Uint8Array
  mapping: number[]
}

const cornerCode: Record<MappingCorner, number> = {
  tl: 0,
  tr: 1,
  bl: 2,
  br: 3,
}

export function mappingFlags(options: MappingOptions): number {
  return (
    (options.order === 'column' ? 1 : 0) |
    (options.serpentine ? 2 : 0) |
    (cornerCode[options.corner] << 2)
  )
}

/**
 * Returns physical LED index for every matrix cell, row-major.
 * The generated animation writes colors into this physical order.
 */
export function buildMapping(
  cols: number,
  rows: number,
  options: MappingOptions,
): number[] {
  const mapping = new Array<number>(cols * rows)
  const flipX = options.corner === 'tr' || options.corner === 'br'
  const flipY = options.corner === 'bl' || options.corner === 'br'

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const ox = flipX ? cols - 1 - x : x
      const oy = flipY ? rows - 1 - y : y
      let index: number
      if (options.order === 'row') {
        const sx = options.serpentine && oy % 2 === 1 ? cols - 1 - ox : ox
        index = oy * cols + sx
      } else {
        const sy = options.serpentine && ox % 2 === 1 ? rows - 1 - oy : oy
        index = ox * rows + sy
      }
      mapping[y * cols + x] = index
    }
  }
  return mapping
}

export function framePlan(config: Config, fps: number): HardwarePlan {
  const cols = config.grid.cols
  const rows = config.grid.rows
  const leds = cols * rows
  const period = effectivePeriod(config)
  const frames = Math.max(2, Math.round(period * fps))
  return {
    cols,
    rows,
    leds,
    frames,
    fps,
    period,
    bytes: frames * leds * 3 + 24,
    mappingFlags: 0,
  }
}

export function sampleHardware(
  config: Config,
  options: HardwareOptions,
  onProgress?: (value: number) => void,
): HardwareFrames {
  const plan = framePlan(config, options.fps)
  const grid = buildGrid(config)
  const ramp = buildRamp(config.color.stops)
  const mapping = buildMapping(plan.cols, plan.rows, options.mapping)
  const rgb = new Uint8Array(plan.frames * plan.leds * 3)
  const master = Math.max(0, Math.min(100, options.brightness)) / 100
  const active = grid.dots.filter((dot) => dot.active)

  for (let frame = 0; frame < plan.frames; frame++) {
    if (onProgress && (frame % 8 === 0 || frame === plan.frames - 1)) {
      onProgress(frame / plan.frames)
    }
    const u = frame / plan.frames
    const base = frame * plan.leds * 3
    for (const dot of active) {
      const b = dotBrightness(config, dot, u)
      const color = sampleRamp(ramp, b)
      const led = mapping[dot.index]
      const offset = base + led * 3
      rgb[offset] = Math.round(color[0] * master)
      rgb[offset + 1] = Math.round(color[1] * master)
      rgb[offset + 2] = Math.round(color[2] * master)
    }
  }

  return {
    ...plan,
    rgb,
    mapping,
    mappingFlags: mappingFlags(options.mapping),
  }
}

export function swizzleColorOrder(rgb: Uint8Array, order: ColorOrder): Uint8Array {
  if (order === 'RGB') return rgb
  const out = new Uint8Array(rgb.length)
  const map: Record<Exclude<ColorOrder, 'RGB'>, [number, number, number]> = {
    GRB: [1, 0, 2],
    BRG: [2, 0, 1],
    BGR: [2, 1, 0],
  }
  const [r, g, b] = map[order]
  for (let i = 0; i < rgb.length; i += 3) {
    out[i] = rgb[i + r]
    out[i + 1] = rgb[i + g]
    out[i + 2] = rgb[i + b]
  }
  return out
}

export function buildBinary(frames: HardwareFrames, options: HardwareOptions): Uint8Array {
  const swizzled = swizzleColorOrder(frames.rgb, options.colorOrder)
  const header = new Uint8Array(24)
  const view = new DataView(header.buffer)
  header.set([0x44, 0x42, 0x46, 0x31], 0) // DBF1
  header[4] = 1
  header[5] = frames.fps
  header[6] = ['RGB', 'GRB', 'BRG', 'BGR'].indexOf(options.colorOrder)
  header[7] = frames.mappingFlags
  view.setUint16(8, frames.cols, true)
  view.setUint16(10, frames.rows, true)
  view.setUint32(12, frames.frames, true)
  view.setUint32(16, frames.leds, true)
  const out = new Uint8Array(24 + swizzled.length)
  out.set(header, 0)
  out.set(swizzled, 24)
  return out
}

export function sanitizeName(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return base || 'dotbreath'
}

export function buildManifest(
  config: Config,
  frames: HardwarePlan,
  options: HardwareOptions,
  name: string,
): string {
  const manifest = {
    generator: 'DotBreath',
    version: 1,
    name,
    preset: config.preset,
    grid: {
      cols: frames.cols,
      rows: frames.rows,
      mask: config.grid.mask,
      pattern: config.grid.pattern ?? 'none',
      active: buildGrid(config).activeCount,
    },
    loop: {
      period: Number(frames.period.toFixed(4)),
      sampledPeriod: Number((frames.frames / frames.fps).toFixed(4)),
      speed: config.motion.speed,
      fps: frames.fps,
      frames: frames.frames,
      seamless: true,
    },
    leds: frames.leds,
    dataBytes: frames.bytes - 24,
    colorOrder: options.colorOrder,
    brightness: options.brightness,
    mapping: {
      order: options.mapping.order,
      serpentine: options.mapping.serpentine,
      corner: options.mapping.corner,
      flags: frames.mappingFlags,
    },
    effect: {
      id: config.motion.effect,
      amplitude: config.motion.amplitude,
      gamma: config.motion.gamma,
      floor: config.motion.floor,
      seed: config.motion.seed,
      params: config.motion.params,
    },
    color: {
      stops: config.color.stops,
      bg: config.color.bg,
      ambient: config.color.ambient,
    },
  }
  return JSON.stringify(manifest, null, 2)
}

export function safeComment(name: string): string {
  return name.replace(/[\r\n\u2028\u2029\u0000-\u001f\u007f]+/g, ' ')
}

export function* buildCHeaderChunks(
  frames: HardwareFrames,
  options: HardwareOptions,
  name: string,
): Generator<string> {
  const commentName = safeComment(name)
  yield `// DotBreath · ${commentName}\n`
  yield `// Generated from DotBreath Playground. One seamless loop.\n`
  yield `// Physical order: ${options.mapping.order === 'row' ? 'row-major' : 'column-major'}, ${options.mapping.serpentine ? 'serpentine' : 'progressive'}, origin ${options.mapping.corner.toUpperCase()}.\n`
  yield `#pragma once\n#include <Arduino.h>\n#if defined(__AVR__)\n#include <avr/pgmspace.h>\n#define DB_PROGMEM PROGMEM\n#else\n#define DB_PROGMEM\n#endif\n\n`
  yield `#define DB_COLS ${frames.cols}\n#define DB_ROWS ${frames.rows}\n#define DB_LEDS ${frames.leds}\n#define DB_FRAMES ${frames.frames}\n#define DB_FPS ${frames.fps}\n#define DB_COLOR_ORDER ${options.colorOrder}\n#define DB_BRIGHTNESS ${Math.round(options.brightness)}\n\n`
  yield `const uint8_t DB_PROGMEM db_frames[DB_FRAMES][DB_LEDS][3] = {\n`
  for (let f = 0; f < frames.frames; f++) {
    yield `  { // frame ${f}\n`
    const start = f * frames.leds * 3
    const end = start + frames.leds * 3
    let line = '    '
    for (let i = start; i < end; i++) {
      line += `${frames.rgb[i]},`
      if ((i - start + 1) % 32 === 0) {
        yield `${line}\n`
        line = '    '
      }
    }
    if (line.trim()) yield `${line}\n`
    yield `  },\n`
  }
  yield `};\n`
}

export function buildCHeader(
  frames: HardwareFrames,
  options: HardwareOptions,
  name: string,
): string {
  return Array.from(buildCHeaderChunks(frames, options, name)).join('')
}

export function buildInoExample(
  name: string,
  headerFile?: string,
): string {
  const safe = sanitizeName(name).replace(/[^a-z0-9]+/g, '_')
  const include = headerFile ?? `${safe}.h`
  return `// DotBreath · ${safeComment(name)}
// Drop the generated header next to this sketch, then adjust LED_PIN.
#include <FastLED.h>
#include "${include}"

#define LED_PIN 5
#define LED_TYPE WS2812B
#define MASTER_BRIGHTNESS 255

CRGB leds[DB_LEDS];

void setup() {
  FastLED.addLeds<LED_TYPE, LED_PIN, DB_COLOR_ORDER>(leds, DB_LEDS);
  FastLED.setBrightness(MASTER_BRIGHTNESS);
  FastLED.clear(true);
}

void loop() {
  for (uint32_t frame = 0; frame < DB_FRAMES; frame++) {
#if defined(__AVR__)
    memcpy_P(leds, db_frames[frame], DB_LEDS * 3);
#else
    memcpy(leds, db_frames[frame], DB_LEDS * 3);
#endif
    FastLED.show();
    delay(1000 / DB_FPS);
  }
}
`
}

// End of DotBreath hardware export helpers.
