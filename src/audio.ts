type BuzzHandle = {
  osc: OscillatorNode
  gain: GainNode
  filter: BiquadFilterNode
}

export class ParlorAudio {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private buzz: BuzzHandle | null = null
  muted = false
  private backgrounded = false
  private lifecycleBound = false

  constructor() {
    this.bindLifecycle()
  }

  /** Suspend audio while the app/tab is backgrounded and resume on return (mute state preserved). */
  private bindLifecycle(): void {
    if (this.lifecycleBound || typeof document === 'undefined') return
    this.lifecycleBound = true
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.suspendForBackground()
      else this.resumeFromBackground()
    })
    window.addEventListener('pagehide', () => this.suspendForBackground())
    window.addEventListener('pageshow', () => {
      if (!document.hidden) this.resumeFromBackground()
    })
  }

  private suspendForBackground(): void {
    this.backgrounded = true
    this.stopBuzz()
    const ctx = this.ctx
    if (ctx && ctx.state === 'running') {
      ctx.suspend().catch(() => undefined)
    }
  }

  private resumeFromBackground(): void {
    this.backgrounded = false
    const ctx = this.ctx
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => undefined)
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted
    if (this.master) this.master.gain.value = muted ? 0 : 0.9
    if (muted) this.stopBuzz()
  }

  async unlock(): Promise<void> {
    const ctx = this.ensure()
    if (this.backgrounded) return
    if (ctx.state === 'suspended') await ctx.resume()
  }

  startBuzz(speed: number): void {
    if (this.muted || this.backgrounded) return
    const ctx = this.ensure()
    if (!this.buzz) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      const filter = ctx.createBiquadFilter()
      osc.type = 'sawtooth'
      filter.type = 'bandpass'
      filter.frequency.value = 420
      filter.Q.value = 4.5
      gain.gain.value = 0.0001
      osc.connect(filter)
      filter.connect(gain)
      gain.connect(this.master!)
      osc.start()
      this.buzz = { osc, gain, filter }
    }
    const pitch = 78 + Math.min(90, speed * 0.18)
    this.buzz.osc.frequency.setTargetAtTime(pitch, ctx.currentTime, 0.04)
    this.buzz.filter.frequency.setTargetAtTime(280 + speed * 0.35, ctx.currentTime, 0.05)
    this.buzz.gain.gain.setTargetAtTime(0.045, ctx.currentTime, 0.03)
  }

  stopBuzz(): void {
    if (!this.buzz || !this.ctx) return
    this.buzz.gain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.04)
  }

  dip(): void {
    this.blip(180, 0.09, 'sine', 0.12)
    this.noiseBurst(0.08, 900, 0.08)
  }

  stamp(): void {
    this.blip(140, 0.12, 'triangle', 0.16)
    this.noiseBurst(0.06, 500, 0.1)
  }

  combo(): void {
    this.blip(660, 0.08, 'square', 0.07)
    this.blip(880, 0.1, 'square', 0.06, 0.07)
  }

  flinch(): void {
    this.blip(520, 0.08, 'square', 0.08)
    this.blip(390, 0.12, 'square', 0.07, 0.09)
  }

  wipe(): void {
    this.noiseBurst(0.22, 1400, 0.07)
  }

  cash(): void {
    this.blip(740, 0.07, 'square', 0.08)
    this.blip(988, 0.08, 'square', 0.08, 0.07)
    this.blip(1318, 0.16, 'triangle', 0.1, 0.14)
  }

  click(): void {
    this.blip(240, 0.05, 'triangle', 0.06)
  }

  private ensure(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext()
      this.master = this.ctx.createGain()
      this.master.gain.value = this.muted ? 0 : 0.9
      this.master.connect(this.ctx.destination)
    }
    return this.ctx
  }

  private blip(
    freq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    delay = 0,
  ): void {
    if (this.muted || this.backgrounded) return
    const ctx = this.ensure()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.value = freq
    const t = ctx.currentTime + delay
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    osc.connect(gain)
    gain.connect(this.master!)
    osc.start(t)
    osc.stop(t + dur + 0.02)
  }

  private noiseBurst(dur: number, cutoff: number, vol: number): void {
    if (this.muted || this.backgrounded) return
    const ctx = this.ensure()
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    const src = ctx.createBufferSource()
    src.buffer = buffer
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = cutoff
    const gain = ctx.createGain()
    const t = ctx.currentTime
    gain.gain.setValueAtTime(vol, t)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    src.connect(filter)
    filter.connect(gain)
    gain.connect(this.master!)
    src.start()
  }
}

export const parlorAudio = new ParlorAudio()
