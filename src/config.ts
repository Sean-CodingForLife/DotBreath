import type { Accent, Config, DotShape, EffectId, GridMask, OverlayId } from './types'
import { EFFECTS, defaultParams } from './effects'
import { cloneConfig, DEFAULT_PRESET } from './presets'
import { isGridPattern } from './patterns'

export const DEFAULT_CONFIG: Config = cloneConfig(DEFAULT_PRESET.config)
export const MAX_CONFIG_BYTES = 256 * 1024
export const MAX_CONFIG_HASH_LENGTH = 64 * 1024

export const SHAPE_LABELS: Record<DotShape, string> = {
  circle: '圆',
  square: '方',
  ring: '环',
  diamond: '菱',
}

export const MASK_LABELS: Record<GridMask, string> = {
  none: '满阵',
  circle: '圆阵',
}

export const ACCENTS: Record<
  Accent,
  { name: string; color: string; ink: string; soft: string }
> = {
  lime: { name: '信号柠', color: '#D9FF57', ink: '#10130A', soft: 'rgba(217,255,87,.14)' },
  cyan: { name: '冰青', color: '#67E8F9', ink: '#05161A', soft: 'rgba(103,232,249,.14)' },
  amber: { name: '琥珀', color: '#F5C26B', ink: '#1A1206', soft: 'rgba(245,194,107,.14)' },
}

export const OVERLAY_LABELS: Record<OverlayId, string> = {
  grid: '网格',
  index: '编号',
  heat: '热图',
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value))

export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value.trim())
}

function normalizeHex(value: string): string {
  let hex = value.trim().replace(/^#/, '').toLowerCase()
  if (hex.length === 3) hex = hex.split('').map((char) => char + char).join('')
  return `#${hex}`
}

function normalizeNumber(value: unknown, fallback: number, min: number, max: number): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return fallback
  return clamp(n, min, max)
}

export function normalizeConfig(input: unknown, fallback = DEFAULT_CONFIG): Config {
  const raw = (input && typeof input === 'object' ? input : {}) as Partial<Config>
  const base = cloneConfig(fallback)
  const effectId = raw.motion?.effect
  const effect: EffectId =
    typeof effectId === 'string' && Object.hasOwn(EFFECTS, effectId)
      ? (effectId as EffectId)
      : base.motion.effect
  const effectDef = EFFECTS[effect]
  const providedParams =
    raw.motion?.params && typeof raw.motion.params === 'object' ? raw.motion.params : {}

  const params: Record<string, number> = { ...defaultParams(effect) }
  for (const def of effectDef.params) {
    const value = (providedParams as Record<string, unknown>)[def.key]
    params[def.key] = normalizeNumber(value, def.default, def.min, def.max)
  }

  const rawStops = Array.isArray(raw.color?.stops) ? raw.color.stops : base.color.stops
  const stops = rawStops
    .slice(0, 4)
    .map((stop, index) => ({
      at: normalizeNumber(stop?.at, index / 3, 0, 1),
      c: isHexColor(stop?.c) ? normalizeHex(stop.c) : base.color.stops[index]?.c ?? '#ffffff',
    }))
    .sort((a, b) => a.at - b.at)
  while (stops.length < 4) {
    const last = stops[stops.length - 1] ?? { at: 1, c: '#ffffff' }
    stops.push({ at: 1, c: last.c })
  }
  stops[0].at = 0
  stops[stops.length - 1].at = 1
  for (let i = 1; i < stops.length - 1; i++) {
    const min = stops[i - 1].at + 0.01
    const max = stops[i + 1].at - 0.01
    stops[i].at = clamp(stops[i].at, min, max)
  }

  const rawMask = raw.grid?.mask
  const rawShape = raw.dot?.shape
  const rawPattern = raw.grid?.pattern
  const rawBloom = raw.postfx?.bloom
  const legacyGlow = (raw.dot as typeof raw.dot & { glow?: unknown } | undefined)?.glow
  const fallbackBloomIntensity = normalizeNumber(
    legacyGlow,
    base.postfx.bloom.intensity,
    0,
    1.3,
  )
  const fallbackPattern =
    isGridPattern(base.grid.pattern) && base.grid.pattern !== 'none'
      ? base.grid.pattern
      : undefined
  const pattern =
    rawPattern === undefined
      ? fallbackPattern
      : isGridPattern(rawPattern)
        ? rawPattern === 'none'
          ? undefined
          : rawPattern
        : fallbackPattern

  const normalized: Config = {
    v: 1,
    preset: typeof raw.preset === 'string' ? raw.preset : base.preset,
    name: typeof raw.name === 'string' ? raw.name.slice(0, 40) : undefined,
    grid: {
      cols: Math.round(normalizeNumber(raw.grid?.cols, base.grid.cols, 8, 40)),
      rows: Math.round(normalizeNumber(raw.grid?.rows, base.grid.rows, 8, 40)),
      mask:
        rawMask === 'circle' || rawMask === 'none' ? rawMask : (base.grid.mask as GridMask),
      padding: normalizeNumber(raw.grid?.padding, base.grid.padding, 0.02, 0.24),
      ...(pattern ? { pattern } : {}),
    },
    dot: {
      shape:
        rawShape === 'circle' ||
        rawShape === 'square' ||
        rawShape === 'ring' ||
        rawShape === 'diamond'
          ? rawShape
          : base.dot.shape,
      size: normalizeNumber(raw.dot?.size, base.dot.size, 0.25, 0.95),
      minSize: normalizeNumber(raw.dot?.minSize, base.dot.minSize, 0.1, 0.8),
    },
    postfx: {
      bloom: {
        enabled:
          typeof rawBloom?.enabled === 'boolean'
            ? rawBloom.enabled
            : legacyGlow === 0
              ? false
              : base.postfx.bloom.enabled,
        intensity: normalizeNumber(
          rawBloom?.intensity,
          fallbackBloomIntensity,
          0,
          1.3,
        ),
        radius: normalizeNumber(rawBloom?.radius, base.postfx.bloom.radius, 0, 1),
        threshold: normalizeNumber(
          rawBloom?.threshold,
          base.postfx.bloom.threshold,
          0,
          1,
        ),
      },
    },
    motion: {
      effect,
      period: normalizeNumber(raw.motion?.period, base.motion.period, 0.6, 30),
      speed: normalizeNumber(raw.motion?.speed, base.motion.speed, 0.25, 3),
      amplitude: normalizeNumber(raw.motion?.amplitude, base.motion.amplitude, 0.2, 1.2),
      gamma: normalizeNumber(raw.motion?.gamma, base.motion.gamma, 0.4, 3),
      floor: normalizeNumber(raw.motion?.floor, base.motion.floor, 0, 0.35),
      seed: Math.round(normalizeNumber(raw.motion?.seed, base.motion.seed, 0, 999999)),
      params,
    },
    color: {
      stops,
      bg: isHexColor(raw.color?.bg) ? normalizeHex(raw.color.bg) : base.color.bg,
      ambient: normalizeNumber(raw.color?.ambient, base.color.ambient, 0, 1),
    },
  }

  if (normalized.dot.minSize > normalized.dot.size) {
    normalized.dot.minSize = normalized.dot.size
  }

  return normalized
}

export function effectivePeriod(config: Config): number {
  return config.motion.period / config.motion.speed
}

export function frameCount(config: Config, fps = 60): number {
  return Math.max(2, Math.round(effectivePeriod(config) * fps))
}

export function stepFrame(config: Config, direction: number): number {
  const frames = frameCount(config)
  return direction / frames
}

export function encodeConfigToHash(config: Config): string {
  const json = JSON.stringify(config)
  const bytes = new TextEncoder().encode(json)
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  const b64 = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  return `#c=${b64}`
}

export function decodeConfigHash(hash: string): Config | null {
  if (hash.length > MAX_CONFIG_HASH_LENGTH) return null
  try {
    const match = hash.match(/[#&]c=([^&]+)/)
    if (!match) return null
    const b64 = match[1].replace(/-/g, '+').replace(/_/g, '/')
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4)
    const binary = atob(padded)
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
    const json = new TextDecoder().decode(bytes)
    return normalizeConfig(JSON.parse(json))
  } catch {
    return null
  }
}

export function parseConfigJson(text: string): unknown {
  if (new TextEncoder().encode(text).byteLength > MAX_CONFIG_BYTES) {
    throw new Error('配置文件超过 256 KiB 限制')
  }
  return JSON.parse(text) as unknown
}

export function configFromUnknown(input: unknown): Config {
  return normalizeConfig(input)
}

export function serializeConfig(config: Config): string {
  return JSON.stringify(config, null, 2)
}

export function accentFromStorage(): Accent | null {
  try {
    const value = localStorage.getItem('dotbreath:accent')
    return value === 'lime' || value === 'cyan' || value === 'amber' ? value : null
  } catch {
    return null
  }
}

export function saveAccent(accent: Accent): void {
  try {
    localStorage.setItem('dotbreath:accent', accent)
  } catch {
    // Private mode: the interface still changes for this session.
  }
}
