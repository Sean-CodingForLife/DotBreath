import type { Config } from './types'
import type { HardwareOptions } from './sampler'

export type HardwareFormat = 'bin' | 'h' | 'ino' | 'json'

export interface HardwareRequest {
  id: number
  config: Config
  options: HardwareOptions
  format: HardwareFormat
  name: string
  headerFile?: string
  includeText?: boolean
}

export type HardwareResponse =
  | { id: number; type: 'progress'; value: number }
  | {
      id: number
      type: 'result'
      blob: Blob
      filename: string
      mime: string
      message: string
      text?: string
    }
  | { id: number; type: 'error'; message: string }
