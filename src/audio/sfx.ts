/**
 * Minimal-Audio (Phase 3): kurze, synthetisch erzeugte Effekte per WebAudio – keine Dateien.
 * Der AudioContext entsteht erst bei der ersten Nutzeraktion (Browser-Autoplay-Regel).
 */
export type Sfx = 'mine' | 'place' | 'ui' | 'craft';

interface Voice {
  freq: number;
  dur: number;
  gain: number;
  filter: BiquadFilterType;
}

const VOICES: Record<Sfx, Voice> = {
  mine: { freq: 900, dur: 0.09, gain: 0.25, filter: 'bandpass' },
  place: { freq: 220, dur: 0.07, gain: 0.3, filter: 'lowpass' },
  ui: { freq: 1400, dur: 0.03, gain: 0.12, filter: 'highpass' },
  craft: { freq: 660, dur: 0.18, gain: 0.2, filter: 'bandpass' },
};

export class Sounds {
  private ctx: AudioContext | null = null;
  muted = false;

  /** Ohne AudioContext (z. B. in Tests oder alten Browsern) passiert einfach nichts. */
  play(name: Sfx): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const v = VOICES[name];
    const now = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * v.dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      // Rauschen mit abfallender Hüllkurve – klingt nach Block-Klack.
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = v.filter;
    filter.frequency.value = v.freq;
    const gain = ctx.createGain();
    gain.gain.value = v.gain;
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now);
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const Ctor = (globalThis as { AudioContext?: typeof AudioContext }).AudioContext;
    if (!Ctor) return null;
    try {
      this.ctx = new Ctor();
    } catch {
      return null;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }
}
