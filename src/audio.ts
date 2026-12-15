const MARCH_NOTES = [110, 98, 87.31, 82.41]; // Classic 4-note descending bass ostinato

export class InvadersAudio {
  private ctx: AudioContext | null = null;
  private enabled = true;

  public toggle(): boolean {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === "undefined") return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public playMarchStep(stepIndex: number): void {
    const freq = MARCH_NOTES[stepIndex % MARCH_NOTES.length] ?? 98;
    this.tone(freq, 0.065, "sawtooth", 0.08);
  }

  public playLaser(): void {
    this.tone(680, 0.06, "square", 0.06);
  }

  public playAlienHit(): void {
    this.tone(320, 0.08, "triangle", 0.08);
  }

  public playUfoHit(): void {
    this.tone(860, 0.16, "sine", 0.09);
  }

  public playPlayerHit(): void {
    this.tone(115, 0.24, "sawtooth", 0.11);
  }

  private tone(freq: number, dur: number, type: OscillatorType, peak: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur);
  }
}
