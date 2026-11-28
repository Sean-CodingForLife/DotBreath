import type { ColorStop } from './types'

export type RGB = [number, number, number]

const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v))

export function clamp01(v: number): number {
  return clamp(v)
}

export function hexToRgb(hex: string): RGB {
  let h = (hex || '').trim().replace(/^#/, '')
  if (h.length === 3) h = h.split('').map((c) => c + c).join('')
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return [10, 12, 16]
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ]
}

export function rgbToHex([r, g, b]: RGB): string {
  const to = (v: number) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')
  return `#${to(r)}${to(g)}${to(b)}`
}

const srgbToLinear = (c: number) => {
  const x = c / 255
  return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)
}

const linearToSrgb = (x: number) => {
  const c = x <= 0.0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - 0.055
  return Math.round(clamp(c) * 255)
}

function linearRgbToOklab(r: number, g: number, b: number): RGB {
  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b
  const l_ = Math.cbrt(l)
  const m_ = Math.cbrt(m)
  const s_ = Math.cbrt(s)
  return [
    0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_,
    1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_,
    0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_,
  ]
}

function oklabToLinearRgb(L: number, A: number, B: number): RGB {
  const l_ = L + 0.3963377774 * A + 0.2158037573 * B
  const m_ = L - 0.1055613458 * A - 0.0638541728 * B
  const s_ = L - 0.0894841775 * A - 1.291485548 * B
  const l = l_ * l_ * l_
  const m = m_ * m_ * m_
  const s = s_ * s_ * s_
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
}

export function rgbToOklab(rgb: RGB): RGB {
  const [r, g, b] = rgb.map(srgbToLinear)
  return linearRgbToOklab(r, g, b)
}

export function oklabToRgb([L, A, B]: RGB): RGB {
  const [r, g, b] = oklabToLinearRgb(L, A, B)
  return [linearToSrgb(r), linearToSrgb(g), linearToSrgb(b)]
}

function mixOklab(a: RGB, b: RGB, t: number): RGB {
  const labA = rgbToOklab(a)
  const labB = rgbToOklab(b)
  return oklabToRgb([
    labA[0] + (labB[0] - labA[0]) * t,
    labA[1] + (labB[1] - labA[1]) * t,
    labA[2] + (labB[2] - labA[2]) * t,
  ])
}

export function buildRamp(stops: ColorStop[], size = 256): RGB[] {
  const clean = stops
    .map((s) => ({ at: clamp(Number(s.at) || 0), c: hexToRgb(s.c) }))
    .sort((a, b) => a.at - b.at)
  if (!clean.length) return Array.from({ length: size }, () => [10, 12, 16] as RGB)
  const out: RGB[] = []
  for (let i = 0; i < size; i++) {
    const t = i / (size - 1)
    if (t <= clean[0].at) {
      out.push(clean[0].c)
      continue
    }
    const last = clean[clean.length - 1]
    if (t >= last.at) {
      out.push(last.c)
      continue
    }
    let a = clean[0]
    let b = clean[1] ?? clean[0]
    for (let j = 1; j < clean.length; j++) {
      if (t <= clean[j].at) {
        a = clean[j - 1]
        b = clean[j]
        break
      }
    }
    const span = b.at - a.at || 1
    out.push(mixOklab(a.c, b.c, (t - a.at) / span))
  }
  return out
}

export function sampleRamp(ramp: RGB[], b: number): RGB {
  const i = Math.round(clamp01(b) * (ramp.length - 1))
  return ramp[i]
}

export function cssRgb(rgb: RGB, alpha = 1): string {
  if (alpha >= 1) return `rgb(${rgb[0]} ${rgb[1]} ${rgb[2]})`
  return `rgb(${rgb[0]} ${rgb[1]} ${rgb[2]} / ${alpha})`
}

export function gradientCss(stops: ColorStop[]): string {
  const clean = stops
    .map((s) => `${s.c} ${(clamp(Number(s.at) || 0) * 100).toFixed(1)}%`)
    .join(', ')
  return `linear-gradient(90deg, ${clean})`
}

export function relativeLuminance(rgb: RGB): number {
  const [r, g, b] = rgb.map((v) => {
    const x = v / 255
    return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function mixHex(a: string, b: string, t: number): string {
  return rgbToHex(mixOklab(hexToRgb(a), hexToRgb(b), clamp01(t)))
}
