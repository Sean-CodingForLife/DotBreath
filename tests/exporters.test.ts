// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_CONFIG, MAX_CONFIG_BYTES, serializeConfig } from '../src/config'
import { readConfigFile } from '../src/exporters'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('readConfigFile', () => {
  it('reads and normalizes a valid JSON config', async () => {
    const file = new File([serializeConfig(DEFAULT_CONFIG)], 'config.json', { type: 'application/json' })
    await expect(readConfigFile(file)).resolves.toMatchObject({ grid: DEFAULT_CONFIG.grid })
  })

  it('rejects oversized files before reading them', async () => {
    const file = new File([new Uint8Array(MAX_CONFIG_BYTES + 1)], 'large.json', { type: 'application/json' })
    await expect(readConfigFile(file)).rejects.toThrow('256 KiB')
  })

  it('rejects non-JSON files', async () => {
    const file = new File(['{}'], 'config.txt', { type: 'text/plain' })
    await expect(readConfigFile(file)).rejects.toThrow('只接受 .json')
  })

  it('reports aborted reads', async () => {
    class AbortReader {
      onabort: (() => void) | null = null
      readAsText(): void {
        this.onabort?.()
      }
    }
    vi.stubGlobal('FileReader', AbortReader)
    const file = new File(['{}'], 'config.json', { type: 'application/json' })
    await expect(readConfigFile(file)).rejects.toThrow('文件读取已取消')
  })
})
