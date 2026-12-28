type NoiseColor = 'white' | 'pink' | 'brown';

/**
 * Lightweight procedural soundscape built entirely with the Web Audio API.
 * Nothing plays until the user explicitly turns sound on.
 */
export class Soundscape {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private lowpass: BiquadFilterNode | null = null;
  private surfaceBus: GainNode | null = null;
  private underwaterGain: GainNode | null = null;
  private cricketLevel: GainNode | null = null;
  private sources: AudioScheduledSourceNode[] = [];
  private birdTimer: number | null = null;
  private initialized = false;
  private enabled = false;
  private underwater = false;
  private night = 0.05;

  isEnabled(): boolean {
    return this.enabled;
  }

  async init(): Promise<void> {
    if (this.initialized) {
      await this.resume();
      return;
    }

    const AudioCtor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return;

    const ctx = new AudioCtor();
    this.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = 0.0001;
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 16000;
    lowpass.Q.value = 0.35;
    master.connect(lowpass);
    lowpass.connect(ctx.destination);
    this.master = master;
    this.lowpass = lowpass;

    const surfaceBus = ctx.createGain();
    surfaceBus.gain.value = 1;
    surfaceBus.connect(master);
    this.surfaceBus = surfaceBus;

    const brown = this.createNoiseBuffer(ctx, 'brown', 6);
    const pink = this.createNoiseBuffer(ctx, 'pink', 6);
    const white = this.createNoiseBuffer(ctx, 'white', 4);

    // Rolling surf — two decorrelated layers.
    const waveALow = ctx.createBiquadFilter();
    waveALow.type = 'lowpass';
    waveALow.frequency.value = 520;
    waveALow.Q.value = 0.6;
    const waveAGain = ctx.createGain();
    waveAGain.gain.value = 0.24;
    const waveAPan = ctx.createStereoPanner();
    waveAPan.pan.value = -0.28;
    this.createLoop(ctx, brown, waveALow);
    waveALow.connect(waveAGain);
    waveAGain.connect(waveAPan);
    waveAPan.connect(surfaceBus);
    this.createLfo(ctx, 0.065, 0.1, waveAGain.gain);

    const waveBBand = ctx.createBiquadFilter();
    waveBBand.type = 'bandpass';
    waveBBand.frequency.value = 820;
    waveBBand.Q.value = 0.55;
    const waveBGain = ctx.createGain();
    waveBGain.gain.value = 0.085;
    const waveBPan = ctx.createStereoPanner();
    waveBPan.pan.value = 0.32;
    this.createLoop(ctx, pink, waveBBand);
    waveBBand.connect(waveBGain);
    waveBGain.connect(waveBPan);
    waveBPan.connect(surfaceBus);
    this.createLfo(ctx, 0.09, 0.04, waveBGain.gain);

    // Waterfall rush.
    const fallBand = ctx.createBiquadFilter();
    fallBand.type = 'bandpass';
    fallBand.frequency.value = 1350;
    fallBand.Q.value = 0.55;
    const fallGain = ctx.createGain();
    fallGain.gain.value = 0.055;
    const fallPan = ctx.createStereoPanner();
    fallPan.pan.value = 0.14;
    this.createLoop(ctx, pink, fallBand);
    fallBand.connect(fallGain);
    fallGain.connect(fallPan);
    fallPan.connect(surfaceBus);
    this.createLfo(ctx, 0.37, 0.012, fallGain.gain);

    const fallAir = ctx.createBiquadFilter();
    fallAir.type = 'highpass';
    fallAir.frequency.value = 2400;
    const fallAirGain = ctx.createGain();
    fallAirGain.gain.value = 0.018;
    this.createLoop(ctx, white, fallAir);
    fallAir.connect(fallAirGain);
    fallAirGain.connect(surfaceBus);

    // Breeze through leaves.
    const windBand = ctx.createBiquadFilter();
    windBand.type = 'bandpass';
    windBand.frequency.value = 680;
    windBand.Q.value = 0.8;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.055;
    this.createLoop(ctx, pink, windBand);
    windBand.connect(windGain);
    windGain.connect(surfaceBus);
    this.createLfo(ctx, 0.12, 0.028, windGain.gain);

    const leafBand = ctx.createBiquadFilter();
    leafBand.type = 'bandpass';
    leafBand.frequency.value = 2400;
    leafBand.Q.value = 0.6;
    const leafGain = ctx.createGain();
    leafGain.gain.value = 0.014;
    this.createLoop(ctx, pink, leafBand);
    leafBand.connect(leafGain);
    leafGain.connect(surfaceBus);
    this.createLfo(ctx, 0.095, 0.008, leafGain.gain);

    // Night crickets: a narrow pulsing band of noise, silent by day.
    const cricketBand = ctx.createBiquadFilter();
    cricketBand.type = 'bandpass';
    cricketBand.frequency.value = 4600;
    cricketBand.Q.value = 12;
    const cricketMod = ctx.createGain();
    cricketMod.gain.value = 0.008;
    const cricketLevel = ctx.createGain();
    cricketLevel.gain.value = 0;
    this.createLoop(ctx, pink, cricketBand);
    cricketBand.connect(cricketMod);
    cricketMod.connect(cricketLevel);
    cricketLevel.connect(surfaceBus);
    this.createLfo(ctx, 11.5, 0.006, cricketMod.gain);
    this.cricketLevel = cricketLevel;

    // Muffled low-frequency bed while diving.
    const underwaterGain = ctx.createGain();
    underwaterGain.gain.value = 0.0001;
    const underwaterFilter = ctx.createBiquadFilter();
    underwaterFilter.type = 'lowpass';
    underwaterFilter.frequency.value = 170;
    underwaterGain.connect(underwaterFilter);
    underwaterFilter.connect(master);
    this.underwaterGain = underwaterGain;

    const humA = ctx.createOscillator();
    humA.type = 'sine';
    humA.frequency.value = 54;
    const humAGain = ctx.createGain();
    humAGain.gain.value = 0.6;
    humA.connect(humAGain);
    humAGain.connect(underwaterGain);
    humA.start();
    this.sources.push(humA);

    const humB = ctx.createOscillator();
    humB.type = 'triangle';
    humB.frequency.value = 91;
    const humBGain = ctx.createGain();
    humBGain.gain.value = 0.22;
    humB.connect(humBGain);
    humBGain.connect(underwaterGain);
    humB.start();
    this.sources.push(humB);

    this.initialized = true;
    this.setUnderwater(this.underwater);
    this.setNight(this.night);
    this.scheduleChirp();
  }

  private createNoiseBuffer(ctx: AudioContext, color: NoiseColor, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    if (color === 'white') {
      for (let i = 0; i < length; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
      return buffer;
    }

    if (color === 'brown') {
      let last = 0;
      for (let i = 0; i < length; i += 1) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.2;
      }
      return buffer;
    }

    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      const output = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
      b6 = white * 0.115926;
      data[i] = output * 0.11;
    }
    return buffer;
  }

  private createLoop(ctx: AudioContext, buffer: AudioBuffer, destination: AudioNode): void {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(destination);
    source.start();
    this.sources.push(source);
  }

  private createLfo(ctx: AudioContext, frequency: number, depth: number, target: AudioParam): void {
    const oscillator = ctx.createOscillator();
    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    const gain = ctx.createGain();
    gain.gain.value = depth;
    oscillator.connect(gain);
    gain.connect(target);
    oscillator.start();
    this.sources.push(oscillator);
  }

  private async resume(): Promise<void> {
    if (this.ctx && this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
  }

  async toggle(): Promise<boolean> {
    await this.init();
    await this.resume();
    this.setEnabled(!this.enabled);
    return this.enabled;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(enabled ? 0.62 : 0.0001, now, 0.25);
  }

  setUnderwater(underwater: boolean): void {
    this.underwater = underwater;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.lowpass) {
      this.lowpass.frequency.setTargetAtTime(underwater ? 360 : 16000, now, 0.32);
    }
    if (this.surfaceBus) {
      this.surfaceBus.gain.setTargetAtTime(underwater ? 0.16 : 1, now, 0.35);
    }
    if (this.underwaterGain) {
      this.underwaterGain.gain.setTargetAtTime(underwater ? 0.22 : 0.0001, now, 0.35);
    }
  }

  setNight(night: number): void {
    this.night = Math.max(0, Math.min(1, night));
    if (!this.ctx || !this.cricketLevel) return;
    this.cricketLevel.gain.setTargetAtTime(this.night * 0.8, this.ctx.currentTime, 0.8);
  }

  private scheduleChirp(): void {
    if (this.birdTimer !== null) window.clearTimeout(this.birdTimer);
    const delay = 3200 + Math.random() * 5200;
    this.birdTimer = window.setTimeout(() => {
      if (this.enabled && !this.underwater) {
        this.chirp();
        if (Math.random() < 0.4) {
          window.setTimeout(() => {
            if (this.enabled && !this.underwater) this.chirp();
          }, 220 + Math.random() * 180);
        }
      }
      this.scheduleChirp();
    }, delay);
  }

  private chirp(): void {
    if (!this.ctx || !this.master) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const notes = 2 + Math.floor(Math.random() * 3);
    const base = 1900 + Math.random() * 1400;
    const pan = Math.random() * 1.4 - 0.7;
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    panner.connect(this.master);

    for (let i = 0; i < notes; i += 1) {
      const start = now + i * (0.085 + Math.random() * 0.035);
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      const gain = ctx.createGain();
      const startFreq = base * (0.9 + Math.random() * 0.25);
      osc.frequency.setValueAtTime(startFreq, start);
      osc.frequency.exponentialRampToValueAtTime(startFreq * (1.2 + Math.random() * 0.3), start + 0.045);
      osc.frequency.exponentialRampToValueAtTime(startFreq * 0.94, start + 0.095);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.024, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.11);
      osc.connect(gain);
      gain.connect(panner);
      osc.start(start);
      osc.stop(start + 0.13);
    }
  }

  playClack(): void {
    if (!this.ctx || !this.master || !this.enabled) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const noiseBuffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.08), ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 820;
    band.Q.value = 3.2;
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.2, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    noise.connect(band);
    band.connect(noiseGain);
    noiseGain.connect(this.master);
    noise.start(now);

    const body = ctx.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(215, now);
    body.frequency.exponentialRampToValueAtTime(150, now + 0.055);
    const bodyGain = ctx.createGain();
    bodyGain.gain.setValueAtTime(0.1, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
    body.connect(bodyGain);
    bodyGain.connect(this.master);
    body.start(now);
    body.stop(now + 0.09);

    const top = ctx.createOscillator();
    top.type = 'sine';
    top.frequency.value = 680;
    const topGain = ctx.createGain();
    topGain.gain.setValueAtTime(0.04, now);
    topGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
    top.connect(topGain);
    topGain.connect(this.master);
    top.start(now);
    top.stop(now + 0.04);
  }

  playPop(): void {
    if (!this.ctx || !this.master || !this.enabled) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(540, now);
    osc.frequency.exponentialRampToValueAtTime(175, now + 0.085);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.19, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.125);

    const click = ctx.createOscillator();
    click.type = 'triangle';
    click.frequency.setValueAtTime(1250, now);
    click.frequency.exponentialRampToValueAtTime(650, now + 0.025);
    const clickGain = ctx.createGain();
    clickGain.gain.setValueAtTime(0.055, now);
    clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
    click.connect(clickGain);
    clickGain.connect(this.master);
    click.start(now);
    click.stop(now + 0.035);
  }

  dispose(): void {
    if (this.birdTimer !== null) window.clearTimeout(this.birdTimer);
    this.birdTimer = null;
    for (const source of this.sources) {
      try {
        source.stop();
      } catch {
        // Source was never started or has already stopped.
      }
    }
    this.sources = [];
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.initialized = false;
    this.enabled = false;
  }
}
