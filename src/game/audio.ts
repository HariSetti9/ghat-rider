class RideAudio {
  private context: AudioContext | null = null
  private master: GainNode | null = null
  private environment: GainNode | null = null
  private effects: GainNode | null = null
  private wind: AudioBufferSourceNode | null = null
  private windFilter: BiquadFilterNode | null = null
  private chain: OscillatorNode | null = null
  private chainGain: GainNode | null = null

  async init() {
    if (!this.context) {
      this.context = new AudioContext()
      this.master = this.context.createGain()
      this.environment = this.context.createGain()
      this.effects = this.context.createGain()
      this.master.connect(this.context.destination)
      this.environment.connect(this.master)
      this.effects.connect(this.master)

      const buffer = this.context.createBuffer(1, this.context.sampleRate * 3, this.context.sampleRate)
      const data = buffer.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      this.wind = this.context.createBufferSource()
      this.wind.buffer = buffer
      this.wind.loop = true
      this.windFilter = this.context.createBiquadFilter()
      this.windFilter.type = 'lowpass'
      this.windFilter.frequency.value = 480
      this.wind.connect(this.windFilter).connect(this.environment)
      this.wind.start()

      this.chain = this.context.createOscillator()
      this.chain.type = 'sawtooth'
      this.chain.frequency.value = 34
      this.chainGain = this.context.createGain()
      this.chainGain.gain.value = 0
      this.chain.connect(this.chainGain).connect(this.effects)
      this.chain.start()
    }
    if (this.context.state === 'suspended') await this.context.resume()
  }

  configure(master: number, environment: number, effects: number, muted: boolean) {
    if (!this.context || !this.master || !this.environment || !this.effects) return
    const t = this.context.currentTime
    this.master.gain.setTargetAtTime(muted ? 0 : master, t, 0.04)
    this.environment.gain.setTargetAtTime(environment * 0.42, t, 0.08)
    this.effects.gain.setTargetAtTime(effects * 0.35, t, 0.08)
  }

  update(speed: number, pedalling: boolean) {
    if (!this.context || !this.windFilter || !this.chain || !this.chainGain) return
    const t = this.context.currentTime
    this.windFilter.frequency.setTargetAtTime(360 + speed * 75, t, 0.1)
    this.chain.frequency.setTargetAtTime(28 + speed * 4.5, t, 0.06)
    this.chainGain.gain.setTargetAtTime(pedalling ? Math.min(0.07, 0.008 + speed * 0.002) : 0.006, t, 0.05)
  }

  crash(intensity = 1) {
    if (!this.context || !this.effects) return
    const osc = this.context.createOscillator()
    const gain = this.context.createGain()
    osc.type = 'square'
    osc.frequency.setValueAtTime(130, this.context.currentTime)
    osc.frequency.exponentialRampToValueAtTime(38, this.context.currentTime + 0.36)
    gain.gain.setValueAtTime(Math.min(0.32, 0.12 * intensity), this.context.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, this.context.currentTime + 0.42)
    osc.connect(gain).connect(this.effects)
    osc.start()
    osc.stop(this.context.currentTime + 0.44)
  }

  brake(intensity = 0.4) {
    if (!this.context || !this.effects || intensity < 0.2) return
    const osc = this.context.createOscillator()
    const gain = this.context.createGain()
    osc.type = 'triangle'
    osc.frequency.value = 820 + intensity * 480
    gain.gain.setValueAtTime(0.018 * intensity, this.context.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, this.context.currentTime + 0.08)
    osc.connect(gain).connect(this.effects)
    osc.start(); osc.stop(this.context.currentTime + 0.09)
  }
}

export const rideAudio = new RideAudio()
