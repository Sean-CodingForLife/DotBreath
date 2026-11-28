import type { AppStore } from '../store'
import { effectivePeriod, frameCount } from '../config'
import { $, formatTime } from './dom'

export class TimelineView {
  readonly root: HTMLElement
  private store: AppStore
  private track: HTMLElement
  private fill: HTMLElement
  private head: HTMLElement
  private timeLabel: HTMLElement
  private frameLabel: HTMLElement
  private scale: HTMLElement
  private dragging = false
  private lastTextAt = 0
  private lastTextKey = ''

  constructor(store: AppStore, mount: HTMLElement) {
    this.store = store
    this.root = mount
    mount.innerHTML = `
      <div class="timeline-top">
        <div class="timeline-time">
          <span class="time-now"></span>
          <span class="time-total"></span>
        </div>
        <div class="timeline-frames"></div>
      </div>
      <div class="timeline-track" role="slider" tabindex="0" aria-label="动画时间轴" aria-valuemin="0" aria-valuemax="1">
        <div class="timeline-ticks" aria-hidden="true"></div>
        <div class="timeline-fill" aria-hidden="true"></div>
        <div class="timeline-head" aria-hidden="true"><span></span></div>
      </div>
      <div class="timeline-scale"></div>
    `
    this.track = $<HTMLElement>('.timeline-track', mount)!
    this.fill = $<HTMLElement>('.timeline-fill', mount)!
    this.head = $<HTMLElement>('.timeline-head', mount)!
    this.timeLabel = $<HTMLElement>('.time-now', mount)!
    this.frameLabel = $<HTMLElement>('.timeline-frames', mount)!
    this.scale = $<HTMLElement>('.timeline-scale', mount)!
    const total = $<HTMLElement>('.time-total', mount)!
    total.textContent = ''
    this.bindEvents()
    store.subscribe((event) => {
      if (event === 'config') {
        this.rebuild()
        this.updateProgress(store.u, true)
      } else if (event === 'playback') {
        this.updateProgress(store.u, true)
      }
    })
    this.rebuild()
    this.updateProgress(store.u, true)
  }

  private bindEvents(): void {
    const seekFromEvent = (event: PointerEvent) => {
      const rect = this.track.getBoundingClientRect()
      const p = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
      this.store.seek(p)
      this.updateProgress(p, true)
    }

    this.track.addEventListener('pointerdown', (event) => {
      event.preventDefault()
      this.dragging = true
      this.track.setPointerCapture(event.pointerId)
      this.store.setPlaying(false)
      this.root.classList.add('is-scrubbing')
      seekFromEvent(event)
    })
    this.track.addEventListener('pointermove', (event) => {
      if (!this.dragging) return
      seekFromEvent(event)
    })
    const stop = () => {
      this.dragging = false
      this.root.classList.remove('is-scrubbing')
    }
    this.track.addEventListener('pointerup', stop)
    this.track.addEventListener('pointercancel', stop)

    this.track.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        this.store.step(-1)
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        this.store.step(1)
      } else if (event.key === 'Home') {
        event.preventDefault()
        this.store.seek(0, true)
      } else if (event.key === 'End') {
        event.preventDefault()
        this.store.seek(0.9999, true)
      }
    })
  }

  private rebuild(): void {
    const period = effectivePeriod(this.store.config)
    const frames = frameCount(this.store.config)
    const total = $<HTMLElement>('.time-total', this.root)
    if (total) total.textContent = ` / ${formatTime(period)}`
    this.frameLabel.textContent = `${frames} FRAMES · ${this.store.config.motion.speed.toFixed(2)}×`
    this.scale.innerHTML = [0, 0.25, 0.5, 0.75, 1]
      .map((p) => `<span>${formatTime(period * p)}</span>`)
      .join('')
    this.track.setAttribute('aria-valuemax', String(frames))
    this.track.setAttribute('aria-valuetext', `0 / ${frames} 帧`)
  }

  updateProgress(u: number, forceText = false): void {
    const clamped = ((u % 1) + 1) % 1
    const percent = clamped * 100
    this.head.style.left = `${percent}%`
    this.fill.style.width = `${percent}%`
    const period = effectivePeriod(this.store.config)
    const frames = frameCount(this.store.config)
    const frame = Math.round(clamped * frames)
    const now = performance.now()
    const key = `${Math.round(clamped * 10000)}-${frames}`
    if (forceText || now - this.lastTextAt > 70 || key !== this.lastTextKey) {
      this.lastTextAt = now
      this.lastTextKey = key
      this.timeLabel.textContent = formatTime(clamped * period)
      this.track.setAttribute('aria-valuenow', String(frame))
      this.track.setAttribute('aria-valuetext', `${frame} / ${frames} 帧，${formatTime(clamped * period)}`)
      this.frameLabel.textContent = `${frames} FRAMES · ${this.store.config.motion.speed.toFixed(2)}×`
    }
  }
}
