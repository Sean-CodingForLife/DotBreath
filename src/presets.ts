import type { ColorStop, Config, GridPattern, Palette, Preset } from './types'

export const PALETTES: Palette[] = [
  {
    name: '月潮深海',
    bg: '#05080B',
    stops: [
      { at: 0, c: '#07131C' },
      { at: 0.45, c: '#0E7490' },
      { at: 0.8, c: '#67E8F9' },
      { at: 1, c: '#ECFEFF' },
    ],
  },
  {
    name: '心跳玫瑰',
    bg: '#090305',
    stops: [
      { at: 0, c: '#1A0509' },
      { at: 0.42, c: '#9F1239' },
      { at: 0.76, c: '#FB7185' },
      { at: 1, c: '#FFE4E6' },
    ],
  },
  {
    name: '星屑琥珀',
    bg: '#050506',
    stops: [
      { at: 0, c: '#07060A' },
      { at: 0.35, c: '#A16207' },
      { at: 0.7, c: '#FBBF24' },
      { at: 1, c: '#FEF9C3' },
    ],
  },
  {
    name: '极光森林',
    bg: '#030807',
    stops: [
      { at: 0, c: '#04120F' },
      { at: 0.4, c: '#065F46' },
      { at: 0.74, c: '#2DD4BF' },
      { at: 1, c: '#A78BFA' },
    ],
  },
  {
    name: '雨幕青',
    bg: '#02090B',
    stops: [
      { at: 0, c: '#021014' },
      { at: 0.4, c: '#0F766E' },
      { at: 0.75, c: '#5EEAD4' },
      { at: 1, c: '#CCFBF1' },
    ],
  },
  {
    name: '日冕琥珀',
    bg: '#070402',
    stops: [
      { at: 0, c: '#160A03' },
      { at: 0.38, c: '#B45309' },
      { at: 0.72, c: '#F59E0B' },
      { at: 1, c: '#FEF3C7' },
    ],
  },
  {
    name: '霓虹紫',
    bg: '#0B0710',
    stops: [
      { at: 0, c: '#0B0114' },
      { at: 0.32, c: '#A21CAF' },
      { at: 0.64, c: '#F472B6' },
      { at: 1, c: '#67E8F9' },
    ],
  },
  {
    name: '干涉紫',
    bg: '#04030A',
    stops: [
      { at: 0, c: '#070316' },
      { at: 0.38, c: '#4C1D95' },
      { at: 0.7, c: '#8B5CF6' },
      { at: 1, c: '#5EEAD4' },
    ],
  },
  {
    name: '静息暖灰',
    bg: '#080706',
    stops: [
      { at: 0, c: '#0D0906' },
      { at: 0.4, c: '#78716C' },
      { at: 0.74, c: '#E7E5E4' },
      { at: 1, c: '#FFFBEB' },
    ],
  },
  {
    name: '深海珊瑚',
    bg: '#04090C',
    stops: [
      { at: 0, c: '#041018' },
      { at: 0.4, c: '#0E7490' },
      { at: 0.72, c: '#F97316' },
      { at: 1, c: '#FED7AA' },
    ],
  },
  {
    name: '酸性森林',
    bg: '#060803',
    stops: [
      { at: 0, c: '#0A0D04' },
      { at: 0.36, c: '#3F6212' },
      { at: 0.7, c: '#A3E635' },
      { at: 1, c: '#F7FEE7' },
    ],
  },
  {
    name: '蓝调',
    bg: '#03050C',
    stops: [
      { at: 0, c: '#030816' },
      { at: 0.4, c: '#1D4ED8' },
      { at: 0.72, c: '#60A5FA' },
      { at: 1, c: '#DBEAFE' },
    ],
  },
  {
    name: '熔岩',
    bg: '#080202',
    stops: [
      { at: 0, c: '#140303' },
      { at: 0.38, c: '#7F1D1D' },
      { at: 0.7, c: '#F97316' },
      { at: 1, c: '#FEF08A' },
    ],
  },
  {
    name: '薄荷',
    bg: '#020806',
    stops: [
      { at: 0, c: '#03100C' },
      { at: 0.4, c: '#0F766E' },
      { at: 0.72, c: '#5EEAD4' },
      { at: 1, c: '#ECFDF5' },
    ],
  },
  {
    name: '正确绿',
    bg: '#020806',
    stops: [
      { at: 0, c: '#02100B' },
      { at: 0.4, c: '#065F46' },
      { at: 0.72, c: '#22C55E' },
      { at: 1, c: '#ECFDF5' },
    ],
  },
  {
    name: '错误红',
    bg: '#120204',
    stops: [
      { at: 0, c: '#120204' },
      { at: 0.4, c: '#991B1B' },
      { at: 0.72, c: '#EF4444' },
      { at: 1, c: '#FEF2F2' },
    ],
  },
]

export function paletteByName(name: string): Palette {
  return PALETTES.find((palette) => palette.name === name) ?? PALETTES[0]
}

const stops = (name: string): ColorStop[] =>
  paletteByName(name).stops.map((stop) => ({ ...stop }))

type ConfigSeed = Omit<Config, 'v' | 'preset'>

function makePreset(
  id: string,
  name: string,
  nameEn: string,
  tagline: string,
  category: Preset['category'],
  seed: ConfigSeed,
): Preset {
  return {
    id,
    name,
    nameEn,
    tagline,
    category,
    config: { ...seed, v: 1, preset: id },
  }
}

const circleGrid = (size: number, padding = 0.1): Config['grid'] => ({
  cols: size,
  rows: size,
  mask: 'circle',
  padding,
})

const patternGrid = (
  size: number,
  pattern: Exclude<GridPattern, 'none'>,
): Config['grid'] => ({
  cols: size,
  rows: size,
  mask: 'none',
  padding: 0.1,
  pattern,
})

const bloom = (intensity: number, radius = 0.65, threshold = 0.55): Config['postfx'] => ({
  bloom: { enabled: true, intensity, radius, threshold },
})

export const PRESETS: Preset[] = [
  makePreset(
    'moon-tide',
    '月潮',
    'Moon Tide',
    '双圈涟漪从中心推开，边缘慢慢暗下去。',
    '波动',
    {
      grid: circleGrid(21),
      dot: { shape: 'circle', size: 0.68, minSize: 0.27 },
      postfx: bloom(0.95),
      motion: {
        effect: 'ripple',
        period: 5.2,
        speed: 1,
        amplitude: 0.96,
        gamma: 1.5,
        floor: 0.035,
        seed: 2371,
        params: { rings: 2.4, sharpness: 2.5, falloff: 0.32, core: 0.38 },
      },
      color: { stops: stops('月潮深海'), bg: '#05080B', ambient: 0.42 },
    },
  ),
  makePreset(
    'cardiac',
    '心跳',
    'Cardiac',
    '两下轻的搏动，中心比边缘更热。',
    '呼吸',
    {
      grid: circleGrid(17),
      dot: { shape: 'circle', size: 0.64, minSize: 0.3 },
      postfx: bloom(1.05),
      motion: {
        effect: 'heartbeat',
        period: 1.65,
        speed: 1,
        amplitude: 1,
        gamma: 1.3,
        floor: 0.045,
        seed: 911,
        params: { delay: 0.04, width: 0.045, core: 0.32 },
      },
      color: { stops: stops('心跳玫瑰'), bg: '#090305', ambient: 0.32 },
    },
  ),
  makePreset(
    'stardust',
    '星屑',
    'Stardust',
    '只有一部分点会亮，各自有各自的夜晚。',
    '呼吸',
    {
      grid: { cols: 25, rows: 25, mask: 'none', padding: 0.1 },
      dot: { shape: 'circle', size: 0.5, minSize: 0.24 },
      postfx: bloom(1.1),
      motion: {
        effect: 'twinkle',
        period: 6,
        speed: 1,
        amplitude: 1,
        gamma: 1.25,
        floor: 0.02,
        seed: 4801,
        params: { density: 0.24, sharpness: 4.2, cycles: 2 },
      },
      color: { stops: stops('星屑琥珀'), bg: '#050506', ambient: 0.14 },
    },
  ),
  makePreset(
    'aurora',
    '极光',
    'Aurora',
    '几层斜向的光幕缓慢交错，低对比。',
    '流光',
    {
      grid: { cols: 30, rows: 18, mask: 'none', padding: 0.1 },
      dot: { shape: 'circle', size: 0.58, minSize: 0.3 },
      postfx: bloom(0.7),
      motion: {
        effect: 'curtain',
        period: 14,
        speed: 1,
        amplitude: 0.95,
        gamma: 1.1,
        floor: 0.03,
        seed: 7717,
        params: { layers: 3, tilt: 0.28, softness: 2.4 },
      },
      color: { stops: stops('极光森林'), bg: '#030807', ambient: 0.3 },
    },
  ),
  makePreset(
    'monsoon',
    '雨幕',
    'Monsoon',
    '雨滴按列落下，身后拖着一条渐暗的尾巴。',
    '流光',
    {
      grid: { cols: 22, rows: 26, mask: 'none', padding: 0.1 },
      dot: { shape: 'ring', size: 0.58, minSize: 0.3 },
      postfx: bloom(0.95),
      motion: {
        effect: 'rain',
        period: 2.8,
        speed: 1,
        amplitude: 1,
        gamma: 1.2,
        floor: 0.025,
        seed: 3607,
        params: { tail: 0.3, drops: 1, wet: 0.82 },
      },
      color: { stops: stops('雨幕青'), bg: '#02090B', ambient: 0.22 },
    },
  ),
  makePreset(
    'corona',
    '日冕',
    'Corona',
    '两束光沿圆周慢慢旋转，边缘被点亮。',
    '流光',
    {
      grid: circleGrid(25),
      dot: { shape: 'diamond', size: 0.56, minSize: 0.26 },
      postfx: bloom(1.0),
      motion: {
        effect: 'corona',
        period: 7,
        speed: 1,
        amplitude: 1,
        gamma: 1.15,
        floor: 0.035,
        seed: 1229,
        params: { arms: 2, sharpness: 3.2, core: 0.28 },
      },
      color: { stops: stops('日冕琥珀'), bg: '#070402', ambient: 0.36 },
    },
  ),
  makePreset(
    'neon',
    '霓虹脉冲',
    'Neon Pulse',
    '一条条高对比光带沿对角线扫过。',
    '波动',
    {
      grid: { cols: 24, rows: 24, mask: 'none', padding: 0.1 },
      dot: { shape: 'ring', size: 0.62, minSize: 0.3 },
      postfx: bloom(0.85),
      motion: {
        effect: 'sweep',
        period: 1.8,
        speed: 1,
        amplitude: 0.98,
        gamma: 1.0,
        floor: 0.03,
        seed: 5531,
        params: { bands: 2.5, angle: 0.25, sharpness: 3.2, flicker: 0.18 },
      },
      color: { stops: stops('霓虹紫'), bg: '#0B0710', ambient: 0.24 },
    },
  ),
  makePreset(
    'interference',
    '干涉场',
    'Interference',
    '两个波源绕着场心游动，交叠出莫尔纹。',
    '波动',
    {
      grid: circleGrid(27),
      dot: { shape: 'circle', size: 0.54, minSize: 0.25 },
      postfx: bloom(0.8),
      motion: {
        effect: 'interference',
        period: 9.5,
        speed: 1,
        amplitude: 1,
        gamma: 1.35,
        floor: 0.035,
        seed: 8281,
        params: { separation: 0.58, frequency: 2.2, sharpness: 2.0 },
      },
      color: { stops: stops('干涉紫'), bg: '#04030A', ambient: 0.28 },
    },
  ),
  makePreset(
    'icon-heart',
    '心弦',
    'Heart Sign',
    '爱心轮廓里响起两下脉搏，像一封会发光的信。',
    '呼吸',
    {
      grid: patternGrid(21, 'heart'),
      dot: { shape: 'circle', size: 0.64, minSize: 0.3 },
      postfx: bloom(1.05),
      motion: {
        effect: 'heartbeat',
        period: 1.65,
        speed: 1,
        amplitude: 1,
        gamma: 1.3,
        floor: 0.045,
        seed: 1207,
        params: { delay: 0.04, width: 0.045, core: 0.32 },
      },
      color: { stops: stops('心跳玫瑰'), bg: '#090305', ambient: 0.32 },
    },
  ),
  makePreset(
    'icon-star',
    '星徽',
    'Star Sign',
    '五角星里的光点各自闪烁，像一小片安静的夜空。',
    '呼吸',
    {
      grid: patternGrid(25, 'star'),
      dot: { shape: 'diamond', size: 0.52, minSize: 0.24 },
      postfx: bloom(1.15),
      motion: {
        effect: 'twinkle',
        period: 5.6,
        speed: 1,
        amplitude: 1,
        gamma: 1.2,
        floor: 0.025,
        seed: 4807,
        params: { density: 0.72, sharpness: 3.4, cycles: 2 },
      },
      color: { stops: stops('星屑琥珀'), bg: '#050506', ambient: 0.16 },
    },
  ),
  makePreset(
    'icon-moon',
    '月牙',
    'Moon Sign',
    '一弯月牙缓缓明暗，把深海留给安静的夜晚。',
    '呼吸',
    {
      grid: patternGrid(21, 'moon'),
      dot: { shape: 'circle', size: 0.62, minSize: 0.28 },
      postfx: bloom(0.92),
      motion: {
        effect: 'breathe',
        period: 6.4,
        speed: 1,
        amplitude: 0.84,
        gamma: 1.2,
        floor: 0.055,
        seed: 2311,
        params: { stagger: 0.08, sharpness: 1.8 },
      },
      color: { stops: stops('月潮深海'), bg: '#05080B', ambient: 0.38 },
    },
  ),
  makePreset(
    'icon-bolt',
    '电光',
    'Bolt Sign',
    '一束霓虹沿闪电游走，留下短促而清亮的电弧。',
    '流光',
    {
      grid: patternGrid(21, 'bolt'),
      dot: { shape: 'diamond', size: 0.6, minSize: 0.26 },
      postfx: bloom(1.1),
      motion: {
        effect: 'sweep',
        period: 1.9,
        speed: 1,
        amplitude: 0.98,
        gamma: 1,
        floor: 0.03,
        seed: 5537,
        params: { bands: 2.2, angle: 0.18, sharpness: 3.5, flicker: 0.12 },
      },
      color: { stops: stops('霓虹紫'), bg: '#0B0710', ambient: 0.24 },
    },
  ),
  makePreset(
    'icon-smile',
    '笑意',
    'Smile Sign',
    '薄荷色的笑脸轻轻呼吸，把好心情留给每个路过的人。',
    '呼吸',
    {
      grid: patternGrid(21, 'smile'),
      dot: { shape: 'circle', size: 0.62, minSize: 0.28 },
      postfx: bloom(0.82),
      motion: {
        effect: 'breathe',
        period: 4.8,
        speed: 1,
        amplitude: 0.7,
        gamma: 1.1,
        floor: 0.075,
        seed: 3141,
        params: { stagger: 0.1, sharpness: 1.5 },
      },
      color: { stops: stops('薄荷'), bg: '#020806', ambient: 0.3 },
    },
  ),
  makePreset(
    'icon-music',
    '音符',
    'Note Sign',
    '细雨沿着符干流动，青色的旋律一圈圈循环。',
    '流光',
    {
      grid: patternGrid(21, 'music'),
      dot: { shape: 'ring', size: 0.58, minSize: 0.28 },
      postfx: bloom(0.96),
      motion: {
        effect: 'rain',
        period: 3.2,
        speed: 1,
        amplitude: 1,
        gamma: 1.2,
        floor: 0.025,
        seed: 3613,
        params: { tail: 0.36, drops: 2, wet: 0.9 },
      },
      color: { stops: stops('雨幕青'), bg: '#02090B', ambient: 0.22 },
    },
  ),
  makePreset(
    'icon-check',
    '对',
    'Check Sign',
    '绿色对勾轻轻呼吸，给每一次确认一个明确的回应。',
    '呼吸',
    {
      grid: patternGrid(21, 'check'),
      dot: { shape: 'circle', size: 0.62, minSize: 0.28 },
      postfx: bloom(0.9),
      motion: {
        effect: 'breathe',
        period: 4.2,
        speed: 1,
        amplitude: 0.82,
        gamma: 1.15,
        floor: 0.06,
        seed: 2718,
        params: { stagger: 0.08, sharpness: 1.6 },
      },
      color: { stops: stops('正确绿'), bg: '#020806', ambient: 0.32 },
    },
  ),
  makePreset(
    'icon-cross',
    '错',
    'Cross Sign',
    '红色叉号清晰明暗，让否定也变得直接而醒目。',
    '呼吸',
    {
      grid: patternGrid(21, 'cross'),
      dot: { shape: 'circle', size: 0.62, minSize: 0.28 },
      postfx: bloom(0.9),
      motion: {
        effect: 'breathe',
        period: 3.8,
        speed: 1,
        amplitude: 0.86,
        gamma: 1.1,
        floor: 0.055,
        seed: 3141,
        params: { stagger: 0.06, sharpness: 1.7 },
      },
      color: { stops: stops('错误红'), bg: '#120204', ambient: 0.3 },
    },
  ),
  makePreset(
    'stillness',
    '静息',
    'Stillness',
    '整片点阵同频呼吸，作为从零开始的空白。',
    '呼吸',
    {
      grid: { cols: 16, rows: 16, mask: 'none', padding: 0.1 },
      dot: { shape: 'circle', size: 0.62, minSize: 0.3 },
      postfx: bloom(0.6),
      motion: {
        effect: 'breathe',
        period: 6,
        speed: 1,
        amplitude: 0.92,
        gamma: 1.15,
        floor: 0.06,
        seed: 101,
        params: { stagger: 0.12, sharpness: 1.7 },
      },
      color: { stops: stops('静息暖灰'), bg: '#080706', ambient: 0.3 },
    },
  ),
]

export const PRESETS_BY_ID = Object.fromEntries(
  PRESETS.map((preset) => [preset.id, preset]),
) as Record<string, Preset>

export const DEFAULT_PRESET = PRESETS[0]

export function cloneConfig(config: Config): Config {
  return JSON.parse(JSON.stringify(config)) as Config
}

export function presetDisplayName(config: Config): string {
  if (config.preset && PRESETS_BY_ID[config.preset]) {
    return PRESETS_BY_ID[config.preset].name
  }
  return config.name?.trim() || '自定义呼吸'
}

export function presetEnglishName(config: Config): string {
  if (config.preset && PRESETS_BY_ID[config.preset]) {
    return PRESETS_BY_ID[config.preset].nameEn
  }
  return 'Custom'
}
