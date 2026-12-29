class SoundManager {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainVal = 0.08,
    delay = 0,
    endFreq?: number
  ): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playCard(): void {
    this.tone(720, 0.055, 'triangle', 0.05, 0, 260);
  }

  playChip(): void {
    this.tone(1850, 0.045, 'sine', 0.06, 0, 1400);
    this.tone(2420, 0.04, 'sine', 0.04, 0.03, 1900);
  }

  playCheck(): void {
    this.tone(360, 0.06, 'triangle', 0.06, 0, 240);
  }

  playFold(): void {
    this.tone(290, 0.11, 'sine', 0.05, 0, 140);
  }

  playAllIn(): void {
    this.tone(110, 0.45, 'sawtooth', 0.11, 0, 55);
    this.tone(440, 0.22, 'triangle', 0.08, 0.04, 880);
    this.tone(660, 0.3, 'triangle', 0.07, 0.12, 1320);
  }

  playWin(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.tone(n, 0.24, 'triangle', 0.08, idx * 0.075);
    });
  }

  playBust(): void {
    this.tone(220, 0.25, 'sawtooth', 0.09, 0, 110);
    this.tone(146, 0.45, 'sawtooth', 0.09, 0.18, 65);
  }
}

export const sound = new SoundManager();
