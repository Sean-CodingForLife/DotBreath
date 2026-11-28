import type { Config, Dot, EffectDef, EffectId, ParamDef } from './types'
import { clamp01 } from './color'

const TAU = Math.PI * 2

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a || 1)))
  return t * t * (3 - 2 * t)
}

const wrapDelta = (x: number, center: number) => x - center - Math.round(x - center)

const gaussian = (x: number, center: number, width: number) =>
  Math.exp(-0.5 * Math.pow(wrapDelta(x, center) / Math.max(width, 0.0001), 2))

function p(params: Record<string, number>, key: string, fallback: number): number {
  const v = params[key]
  return Number.isFinite(v) ? v : fallback
}

const BREATHE: EffectDef = {
  id: 'breathe',
  name: '同频呼吸',
  nameEn: 'Breathe',
  blurb: '整片点阵一起缓慢起伏，边缘稍微滞后，像一次安静的深呼吸。',
  params: [
    { key: 'stagger', label: '边缘延迟', min: 0, max: 0.35, step: 0.01, default: 0.1 },
    { key: 'sharpness', label: '呼吸曲线', min: 1, max: 4, step: 0.1, default: 1.7 },
  ],
  compute(u, dot, params) {
    const local = u - dot.r * p(params, 'stagger', 0.1)
    const wave = 0.5 + 0.5 * Math.cos((local - Math.floor(local)) * TAU)
    return Math.pow(wave, p(params, 'sharpness', 1.7))
  },
}

const RIPPLE: EffectDef = {
  id: 'ripple',
  name: '离心涟漪',
  nameEn: 'Ripple',
  blurb: '一圈圈光从中心向外推开，越远越淡；中心的微光一直留着。',
  params: [
    { key: 'rings', label: '环数', min: 1, max: 4, step: 0.1, default: 2.4 },
    { key: 'sharpness', label: '环锋', min: 1, max: 6, step: 0.1, default: 2.6 },
    { key: 'falloff', label: '外圈衰减', min: 0, max: 1, step: 0.01, default: 0.35 },
    { key: 'core', label: '中心余温', min: 0, max: 0.6, step: 0.01, default: 0.35 },
  ],
  compute(u, dot, params) {
    const rings = p(params, 'rings', 2.4)
    const sharp = p(params, 'sharpness', 2.6)
    const falloff = p(params, 'falloff', 0.35)
    const core = p(params, 'core', 0.35)
    const cycles = Math.max(1, Math.round(rings))
    const phase = dot.r * rings * TAU - u * cycles * TAU
    const wave = Math.pow(0.5 + 0.5 * Math.cos(phase), sharp)
    const fall = 1 - falloff * smoothstep(0.6, 1.2, dot.r)
    const center = core * Math.pow(Math.max(0, 1 - dot.r * 1.65), 2.4)
    return clamp01(wave * fall + center)
  },
}

const HEARTBEAT: EffectDef = {
  id: 'heartbeat',
  name: '双峰脉搏',
  nameEn: 'Heartbeat',
  blurb: '两下轻而快的搏动，然后收住；中心比边缘更热，像一颗小小的灯心。',
  params: [
    { key: 'delay', label: '径向延迟', min: 0, max: 0.12, step: 0.005, default: 0.04 },
    { key: 'width', label: '脉冲宽度', min: 0.02, max: 0.09, step: 0.002, default: 0.045 },
    { key: 'core', label: '中心余温', min: 0, max: 0.5, step: 0.01, default: 0.3 },
  ],
  compute(u, dot, params) {
    const delay = p(params, 'delay', 0.04)
    const width = p(params, 'width', 0.045)
    const core = p(params, 'core', 0.3)
    const local = u - dot.r * delay
    const first = gaussian(local, 0.1, width)
    const second = 0.58 * gaussian(local, 0.3, width * 1.45)
    const center = core * Math.exp(-dot.r * dot.r * 4.2)
    return clamp01((first + second) * 1.22 + center)
  },
}

const TWINKLE: EffectDef = {
  id: 'twinkle',
  name: '独立闪烁',
  nameEn: 'Twinkle',
  blurb: '每个点有自己的节奏和周期，只有一部分会亮，像星屑落在暗处。',
  params: [
    { key: 'density', label: '星点密度', min: 0.03, max: 0.7, step: 0.01, default: 0.24 },
    { key: 'sharpness', label: '闪烁锐度', min: 2, max: 12, step: 0.1, default: 4.2 },
    { key: 'cycles', label: '基础周期数', min: 1, max: 3, step: 1, default: 2 },
  ],
  compute(u, dot, params) {
    const density = p(params, 'density', 0.24)
    const sharp = p(params, 'sharpness', 4.2)
    const baseCycles = p(params, 'cycles', 2)
    if (dot.seed > density) return 0
    const cycles = baseCycles + Math.floor(dot.seed * 731.7) % 2
    const phase = dot.seed * 17.31
    const wave = 0.5 + 0.5 * Math.cos((u * cycles + phase) * TAU)
    const amp = 0.55 + 0.45 * dot.seed
    return clamp01(Math.pow(wave, sharp) * amp)
  },
}

const CURTAIN: EffectDef = {
  id: 'curtain',
  name: '横向帘幕',
  nameEn: 'Curtain',
  blurb: '几层斜向的光幕缓慢交错漂流，低对比、大尺度，像夜里的极光。',
  params: [
    { key: 'layers', label: '帘幕层数', min: 2, max: 4, step: 1, default: 3 },
    { key: 'tilt', label: '倾斜', min: -1, max: 1, step: 0.05, default: 0.28 },
    { key: 'softness', label: '柔和度', min: 1, max: 4, step: 0.1, default: 2.4 },
  ],
  compute(u, dot, params) {
    const layers = Math.round(p(params, 'layers', 3))
    const tilt = p(params, 'tilt', 0.28)
    const soft = p(params, 'softness', 2.4)
    let sum = 0
    for (let i = 0; i < layers; i++) {
      const phase =
        dot.nx * (2.2 + i * 0.65) +
        dot.ny * (tilt * 2.6 + i * 0.42) +
        u * TAU * (1 + i) +
        i * 2.1
      sum += Math.pow(0.5 + 0.5 * Math.cos(phase), soft)
    }
    const vertical = 0.82 + 0.18 * Math.cos(dot.ny * 3.1 - u * TAU)
    return clamp01((sum / layers) * vertical * 1.08)
  },
}

const RAIN: EffectDef = {
  id: 'rain',
  name: '纵向坠落',
  nameEn: 'Rain',
  blurb: '雨滴按列错相落下，身后拖着一条渐暗的尾巴；有些列会晚一点。',
  params: [
    { key: 'tail', label: '拖尾长度', min: 0.1, max: 0.55, step: 0.01, default: 0.3 },
    { key: 'drops', label: '每轮雨滴', min: 1, max: 2, step: 1, default: 1 },
    { key: 'wet', label: '有雨列数', min: 0.3, max: 1, step: 0.01, default: 0.82 },
  ],
  compute(u, dot, params) {
    const tail = p(params, 'tail', 0.3)
    const drops = Math.round(p(params, 'drops', 1))
    const wet = p(params, 'wet', 0.82)
    const colSeed = Math.abs(Math.sin(dot.x * 12.9898 + 4.1414) * 43758.5453) % 1
    if (colSeed > wet) return 0
    const cycles = drops + Math.floor(Math.abs(Math.sin(dot.x * 4.7 + 1.3) * 997.1) * 2)
    const phase = Math.abs(Math.sin(dot.x * 8.21 + 2.7) * 731.3) % 1
    const head = (((u * cycles + phase) % 1) * (2 + tail * 2)) - 1 - tail
    const lag = head - dot.ny
    if (lag < -0.015) return 0
    const sigma = Math.max(0.035, tail * 0.42)
    const wave = Math.exp(-0.5 * Math.pow(Math.max(0, lag) / sigma, 2))
    return clamp01(wave * (0.78 + colSeed * 0.22))
  },
}

const CORONA: EffectDef = {
  id: 'corona',
  name: '角向旋转',
  nameEn: 'Corona',
  blurb: '几束光沿着圆周慢慢旋转，外圈被点亮，中心保留一颗微弱的日核。',
  params: [
    { key: 'arms', label: '光臂数', min: 1, max: 4, step: 1, default: 2 },
    { key: 'sharpness', label: '光束锐度', min: 1.5, max: 8, step: 0.1, default: 3.2 },
    { key: 'core', label: '日核', min: 0, max: 0.6, step: 0.01, default: 0.28 },
  ],
  compute(u, dot, params) {
    const arms = Math.round(p(params, 'arms', 2))
    const sharp = p(params, 'sharpness', 3.2)
    const core = p(params, 'core', 0.28)
    const sweep = 0.5 + 0.5 * Math.cos((dot.theta * arms - u) * TAU)
    const beam = Math.pow(sweep, sharp)
    const edge = 0.24 + 0.76 * smoothstep(0.08, 0.94, dot.r)
    const center = core * Math.exp(-dot.r * dot.r * 7.5)
    return clamp01(beam * edge * 1.1 + center)
  },
}

const SWEEP: EffectDef = {
  id: 'sweep',
  name: '对角扫描',
  nameEn: 'Sweep',
  blurb: '一条条高对比光带沿对角线扫过，像示波器或旧屏幕的一次刷新。',
  params: [
    { key: 'bands', label: '光带数', min: 1, max: 5, step: 0.5, default: 2.5 },
    { key: 'angle', label: '扫描角度', min: 0, max: 1, step: 0.01, default: 0.25 },
    { key: 'sharpness', label: '光带锐度', min: 1.5, max: 8, step: 0.1, default: 3.2 },
    { key: 'flicker', label: '扫描颗粒', min: 0, max: 0.5, step: 0.01, default: 0.18 },
  ],
  compute(u, dot, params) {
    const bands = p(params, 'bands', 2.5)
    const angle = p(params, 'angle', 0.25)
    const sharp = p(params, 'sharpness', 3.2)
    const flicker = p(params, 'flicker', 0.18)
    const direction = angle * TAU
    const position = dot.nx * Math.cos(direction) + dot.ny * Math.sin(direction)
    const wave = 0.5 + 0.5 * Math.cos(position * bands * TAU * 0.75 - u * TAU * 2)
    const grain = 1 - flicker * (0.5 + 0.5 * Math.cos(dot.index * 7.3 + u * TAU * 3))
    return clamp01(Math.pow(wave, sharp) * (0.9 + 0.1 * grain))
  },
}

const INTERFERENCE: EffectDef = {
  id: 'interference',
  name: '双源干涉',
  nameEn: 'Interference',
  blurb: '两个波源绕着场心缓慢游动，波峰与波谷交叠出莫尔纹。',
  params: [
    { key: 'separation', label: '源距', min: 0, max: 0.95, step: 0.01, default: 0.58 },
    { key: 'frequency', label: '波频', min: 1, max: 4, step: 0.1, default: 2.2 },
    { key: 'sharpness', label: '对比', min: 1, max: 5, step: 0.1, default: 2.0 },
  ],
  compute(u, dot, params) {
    const sep = p(params, 'separation', 0.58)
    const freq = p(params, 'frequency', 2.2)
    const sharp = p(params, 'sharpness', 2.0)
    const t = u * TAU
    const ax = Math.cos(t) * sep
    const ay = Math.sin(t) * sep * 0.72
    const d1 = Math.hypot(dot.nx - ax, dot.ny - ay)
    const d2 = Math.hypot(dot.nx + ax, dot.ny + ay)
    const wave =
      (Math.cos(d1 * freq * TAU - t) + Math.cos(d2 * freq * TAU + t)) * 0.5
    return clamp01(Math.pow(0.5 + 0.5 * wave, sharp))
  },
}

export const EFFECTS: Record<EffectId, EffectDef> = {
  breathe: BREATHE,
  ripple: RIPPLE,
  heartbeat: HEARTBEAT,
  twinkle: TWINKLE,
  curtain: CURTAIN,
  rain: RAIN,
  corona: CORONA,
  sweep: SWEEP,
  interference: INTERFERENCE,
}

export const EFFECT_LIST: EffectDef[] = Object.values(EFFECTS)

export function defaultParams(effect: EffectId): Record<string, number> {
  const def = EFFECTS[effect]
  return Object.fromEntries(def.params.map((param) => [param.key, param.default]))
}

export function dotBrightness(config: Config, dot: Dot, u: number): number {
  if (!dot.active) return 0
  const effect = EFFECTS[config.motion.effect] ?? EFFECTS.breathe
  const raw = effect.compute(
    ((u % 1) + 1) % 1,
    dot,
    config.motion.params,
    config.motion.seed,
  )
  let value = clamp01(raw * config.motion.amplitude)
  value = Math.pow(value, Math.max(0.1, config.motion.gamma))
  value = config.motion.floor + (1 - config.motion.floor) * value
  return clamp01(value)
}

export function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - clamp01(t), 3)
}

export type { ParamDef }
