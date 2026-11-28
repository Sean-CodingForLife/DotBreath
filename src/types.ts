export type EffectId =
  | 'breathe'
  | 'ripple'
  | 'heartbeat'
  | 'twinkle'
  | 'curtain'
  | 'rain'
  | 'corona'
  | 'sweep'
  | 'interference'

export type DotShape = 'circle' | 'square' | 'ring' | 'diamond'
export type GridMask = 'none' | 'circle'
export type GridPattern =
  | 'none'
  | 'heart'
  | 'star'
  | 'moon'
  | 'bolt'
  | 'smile'
  | 'music'
  | 'check'
  | 'cross'
export type Accent = 'lime' | 'cyan' | 'amber'
export type ViewId = 'playground' | 'gallery'
export type TabId = 'settings' | 'inspect' | 'stats' | 'config'
export type OverlayId = 'grid' | 'index' | 'heat'

export interface ColorStop {
  at: number
  c: string
}

export interface Config {
  v: number
  preset: string
  name?: string
  grid: {
    cols: number
    rows: number
    mask: GridMask
    padding: number
    pattern?: GridPattern
  }
  dot: {
    shape: DotShape
    size: number
    minSize: number
  }
  postfx: {
    bloom: {
      enabled: boolean
      intensity: number
      radius: number
      threshold: number
    }
  }
  motion: {
    effect: EffectId
    period: number
    speed: number
    amplitude: number
    gamma: number
    floor: number
    seed: number
    params: Record<string, number>
  }
  color: {
    stops: ColorStop[]
    bg: string
    ambient: number
  }
}

export interface Dot {
  x: number
  y: number
  nx: number
  ny: number
  r: number
  theta: number
  index: number
  seed: number
  active: boolean
}

export interface GridLayout {
  cols: number
  rows: number
  dots: Dot[]
  activeCount: number
}

export interface ParamDef {
  key: string
  label: string
  min: number
  max: number
  step: number
  default: number
  unit?: string
  hint?: string
}

export interface EffectDef {
  id: EffectId
  name: string
  nameEn: string
  blurb: string
  params: ParamDef[]
  compute: (
    u: number,
    dot: Dot,
    params: Record<string, number>,
    seed: number,
  ) => number
}

export interface Preset {
  id: string
  name: string
  nameEn: string
  tagline: string
  category: '呼吸' | '波动' | '流光'
  config: Config
}

export interface CustomPreset {
  id: string
  name: string
  createdAt: number
  config: Config
}

export interface OverlayState {
  grid: boolean
  index: boolean
  heat: boolean
}

export interface Palette {
  name: string
  stops: ColorStop[]
  bg: string
}
