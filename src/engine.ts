import type { AppStore } from './store'
import { effectivePeriod } from './config'

export interface EngineFrame {
  u: number
  dt: number
  playing: boolean
  visible: boolean
}

export interface EngineStats {
  fps: number
  frameMs: number
  samples: number[]
}

/**
 * The single animation clock for the whole app. All views read the same
 * normalized loop phase `u`, so pausing, scrubbing and exporting agree.
 */
export class Engine {
  private store: AppStore
  private onFrame: (frame: EngineFrame) => void
  private raf = 0
  private last = 0
  private lastStatsAt = 0
  private fpsEma = 0
  private frameEma = 0
  private samples: number[] = []
  private visible = true
  private running = false
  private subscribers = new Set<(stats: EngineStats) => void>()
  private statsTimer: number | null = null

  constructor(store: AppStore, onFrame: (frame: EngineFrame) => void) {
    this.store = store
    this.onFrame = onFrame
    document.addEventListener('visibilitychange', () => {
      this.visible = document.visibilityState === 'visible'
      this.last = 0
    })
  }

  start(): void {
    if (this.running) return
    this.running = true
    this.last = 0
    const tick = (now: number) => {
      if (!this.running) return
      this.step(now)
      this.raf = requestAnimationFrame(tick)
    }
    this.raf = requestAnimationFrame(tick)
  }

  stop(): void {
    this.running = false
    cancelAnimationFrame(this.raf)
  }

  onStats(listener: (stats: EngineStats) => void): () => void {
    this.subscribers.add(listener)
    return () => this.subscribers.delete(listener)
  }

  getStats(): EngineStats {
    return {
      fps: this.fpsEma,
      frameMs: this.frameEma,
      samples: [...this.samples],
    }
  }

  private step(now: number): void {
    if (!this.last) this.last = now
    const rawDt = Math.max(0, now - this.last)
    this.last = now
    if (!this.visible) return

    const dt = Math.min(0.1, rawDt / 1000)
    const playing = this.store.playing
    if (playing) {
      const period = effectivePeriod(this.store.config)
      this.store.u = (this.store.u + dt / Math.max(0.2, period)) % 1
    }

    this.onFrame({
      u: this.store.u,
      dt,
      playing,
      visible: this.visible,
    })

    if (playing && rawDt > 0 && rawDt < 250) {
      const frameMs = rawDt
      const instantFps = 1000 / Math.max(1, frameMs)
      if (this.fpsEma <= 0) {
        this.fpsEma = instantFps
        this.frameEma = frameMs
      } else {
        this.fpsEma = this.fpsEma * 0.92 + instantFps * 0.08
        this.frameEma = this.frameEma * 0.9 + frameMs * 0.1
      }
      this.samples.push(frameMs)
      if (this.samples.length > 72) this.samples.shift()
      this.store.fps = this.fpsEma
      this.store.frameMs = this.frameEma
      this.store.sampleCount = this.samples.length
      if (now - this.lastStatsAt > 300) {
        this.lastStatsAt = now
        this.emitStats()
      }
    }
  }

  private emitStats(): void {
    if (this.statsTimer !== null) return
    this.statsTimer = window.setTimeout(() => {
      this.statsTimer = null
      const stats = this.getStats()
      for (const listener of this.subscribers) listener(stats)
    }, 0)
  }
}
