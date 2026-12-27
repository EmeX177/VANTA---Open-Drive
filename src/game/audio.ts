import type { CarSpec } from './types';

/**
 * Lightweight procedural Web Audio engine synthesizer.
 * Gives each vehicle a distinct tone: rich GT purr, exotic V10 howl, sporty coupe, or smooth electric hum.
 */
export class EngineAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private muted = false;
  private started = false;

  public unlock(): void {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.16;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Engine harmonic pair through warm lowpass
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 260;
      filter.Q.value = 1.4;
      filter.connect(master);
      this.filter = filter;

      const engGain = ctx.createGain();
      engGain.gain.value = 0.0;
      engGain.connect(filter);
      this.engineGain = engGain;

      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.value = 55;
      osc1.connect(engGain);

      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.value = 110;
      const subGain = ctx.createGain();
      subGain.gain.value = 0.45;
      osc2.connect(subGain);
      subGain.connect(engGain);

      osc1.start();
      osc2.start();
      this.engineOsc1 = osc1;
      this.engineOsc2 = osc2;

      // Subtle filtered wind/road noise bed
      const bufSize = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;

      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 380;
      windFilter.Q.value = 0.8;

      const windGain = ctx.createGain();
      windGain.gain.value = 0;
      noise.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(master);
      noise.start();
      this.windGain = windGain;

      this.started = true;
    } catch {
      // Gracefully ignore audio errors on restricted devices
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.16, this.ctx.currentTime, 0.08);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public update(
    spec: CarSpec,
    rpmRatio: number,
    throttle: number,
    speedRatio: number,
    active: boolean,
  ): void {
    if (!this.started || !this.ctx || !this.engineOsc1 || !this.engineOsc2 || !this.engineGain || !this.filter || !this.windGain) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.15);
      this.windGain.gain.setTargetAtTime(0, now, 0.15);
      return;
    }

    if (spec.isElectric) {
      this.engineOsc1.type = 'sine';
      this.engineOsc2.type = 'triangle';
    } else {
      this.engineOsc1.type = 'sawtooth';
      this.engineOsc2.type = 'triangle';
    }

    const base = spec.audioBaseFreq;
    const top = spec.audioTopFreq;
    const freq = base + (top - base) * (spec.isElectric ? speedRatio : rpmRatio);

    this.engineOsc1.frequency.setTargetAtTime(freq, now, 0.05);
    this.engineOsc2.frequency.setTargetAtTime(freq * (spec.isElectric ? 2.01 : 0.5), now, 0.05);

    const targetCutoff = spec.isElectric
      ? 480 + speedRatio * 900
      : 220 + rpmRatio * 980 + throttle * 360;
    this.filter.frequency.setTargetAtTime(targetCutoff, now, 0.07);

    const targetVol = spec.isElectric
      ? 0.05 + speedRatio * 0.14 + throttle * 0.05
      : 0.16 + throttle * 0.18 + rpmRatio * 0.12;
    this.engineGain.gain.setTargetAtTime(targetVol, now, 0.06);

    const targetWind = Math.min(0.22, speedRatio * speedRatio * 0.2);
    this.windGain.gain.setTargetAtTime(targetWind, now, 0.12);
  }

  public dispose(): void {
    try {
      this.engineOsc1?.stop();
      this.engineOsc2?.stop();
      this.ctx?.close();
    } catch {
      // ignore
    }
    this.started = false;
  }
}
