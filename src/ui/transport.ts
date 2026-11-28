import type { AppStore } from '../store'
import { effectivePeriod, frameCount } from '../config'
import { icon } from './icons'
import { $ } from './dom'

const SPEEDS = [0.25, 0.5, 0.75, 1, 1.5, 2]

export class TransportView {
  readonly root: HTMLElement
  private store: AppStore
  private playButton: HTMLButtonElement
  private restartButton: HTMLButtonElement
  private prevButton: HTMLButtonElement
  private nextButton: HTMLButtonElement
  private liveLabel: HTMLElement
  private speedSelect: HTMLSelectElement
  private frameLabel: HTMLElement
  private loopState: HTMLElement

  constructor(store: AppStore, mount: HTMLElement) {
    this.store = store
    this.root = mount
    mount.innerHTML = `
      <div class="transport-left">
        <button type="button" class="play-button" aria-label="播放或暂停"></button>
        <span class="transport-divider"></span>
        <button type="button" class="icon-btn transport-restart" aria-label="回到起点" title="回到起点 Home"></button>
        <button type="button" class="icon-btn transport-step" data-dir="-1" aria-label="上一帧" title="上一帧 ←"></button>
        <button type="button" class="icon-btn transport-step" data-dir="1" aria-label="下一帧" title="下一帧 →"></button>
        <span class="transport-state"><span class="transport-state-dot"></span><span class="transport-state-text">LIVE · 循环</span></span>
      </div>
      <div class="transport-right">
        <label class="speed-control">
          <span>速度</span>
          <select class="select speed-select" aria-label="播放速度"></select>
        </label>
        <span class="transport-frames"></span>
      </div>
    `
    this.playButton = $<HTMLButtonElement>('.play-button', mount)!
    this.restartButton = $<HTMLButtonElement>('.transport-restart', mount)!
    this.prevButton = $<HTMLButtonElement>('.transport-step[data-dir="-1"]', mount)!
    this.nextButton = $<HTMLButtonElement>('.transport-step[data-dir="1"]', mount)!
    this.liveLabel = $<HTMLElement>('.transport-state-text', mount)!
    this.loopState = $<HTMLElement>('.transport-state', mount)!
    this.speedSelect = $<HTMLSelectElement>('.speed-select', mount)!
    this.frameLabel = $<HTMLElement>('.transport-frames', mount)!

    this.playButton.innerHTML = icon('play')
    this.restartButton.innerHTML = icon('restart')
    this.prevButton.innerHTML = icon('stepBack')
    this.nextButton.innerHTML = icon('stepForward')
    this.bindEvents()
    store.subscribe((event) => {
      if (event === 'config' || event === 'playback' || event === 'ui') this.sync()
    })
    this.sync()
  }

  private bindEvents(): void {
    this.playButton.addEventListener('click', () => this.store.togglePlayback())
    this.restartButton.addEventListener('click', () => {
      this.store.seek(0)
      this.store.setPlaying(true)
    })
    this.prevButton.addEventListener('click', () => this.store.step(-1))
    this.nextButton.addEventListener('click', () => this.store.step(1))
    this.speedSelect.addEventListener('change', () => {
      const speed = Number(this.speedSelect.value)
      if (!Number.isFinite(speed)) return
      this.store.edit((config) => {
        config.motion.speed = speed
      })
    })
  }

  sync(): void {
    const playing = this.store.playing
    this.playButton.innerHTML = icon(playing ? 'pause' : 'play')
    this.playButton.setAttribute('aria-label', playing ? '暂停' : '播放')
    this.playButton.classList.toggle('is-playing', playing)
    this.loopState.classList.toggle('is-paused', !playing)
    this.liveLabel.textContent = playing ? 'LIVE · 循环' : 'PAUSED · 暂停'

    const speed = this.store.config.motion.speed
    const values = SPEEDS.includes(speed) ? SPEEDS : [...SPEEDS, speed].sort((a, b) => a - b)
    if (this.speedSelect.options.length !== values.length || values.some((value, index) => Number(this.speedSelect.options[index]?.value) !== value)) {
      this.speedSelect.innerHTML = values
        .map((value) => `<option value="${value}">${value}×</option>`)
        .join('')
    }
    this.speedSelect.value = String(speed)

    const period = effectivePeriod(this.store.config)
    const frames = frameCount(this.store.config)
    this.frameLabel.textContent = `${frames} 帧 / ${period.toFixed(2)}s`
  }
}
