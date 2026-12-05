/**
 * 100% procedural Web Audio synthesizer for realistic wooden/brass peg clicks,
 * wheel launch whoosh, and celebratory chord chime. Zero external audio files.
 */
class SpinAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /**
   * Tactile flapper-against-brass-peg click scaled by wheel angular speed.
   */
  public playPegTick(angularSpeed: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const speedFactor = Math.min(1, Math.max(0.18, angularSpeed / 14));

    // Short wood-brass percussive transient
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc.type = 'triangle';
    const baseFreq = 580 + speedFactor * 360 + (Math.random() - 0.5) * 45;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.032);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100 + speedFactor * 600, now);
    filter.Q.setValueAtTime(2.4, now);

    const peakGain = 0.09 + speedFactor * 0.14;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.0025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.048);

    // Subtle crisp metallic ping overtone
    const ping = ctx.createOscillator();
    const pingGain = ctx.createGain();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(2200 + speedFactor * 700, now);
    pingGain.gain.setValueAtTime(peakGain * 0.22, now);
    pingGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);

    ping.connect(pingGain);
    pingGain.connect(ctx.destination);
    ping.start(now);
    ping.stop(now + 0.022);
  }

  /**
   * Soft mechanical launch impulse when initiating a spin.
   */
  public playSpinLaunch(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.14);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  /**
   * Warm studio vibraphone/brass celebratory arpeggio when a student is selected.
   */
  public playWinFanfare(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // C major 9 arpeggio (C5, E5, G5, B5, D6)
    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66];

    notes.forEach((freq, index) => {
      const start = now + index * 0.075;
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(freq * 2, start);

      const overtoneGain = ctx.createGain();
      overtoneGain.gain.setValueAtTime(0.18, start);

      const duration = index === notes.length - 1 ? 0.85 : 0.45;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.11, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

      osc.connect(gain);
      overtone.connect(overtoneGain);
      overtoneGain.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      overtone.start(start);
      osc.stop(start + duration + 0.05);
      overtone.stop(start + duration + 0.05);
    });
  }

  /**
   * Announces the selected student name(s) aloud via browser Web Speech API when enabled.
   */
  public announceStudent(text: string, voiceEnabled: boolean): void {
    if (!voiceEnabled || this.muted || typeof window === 'undefined') return;
    const synth = window.speechSynthesis;
    if (!synth || typeof SpeechSynthesisUtterance === 'undefined') return;

    try {
      synth.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.96;
      utterance.pitch = 1.02;
      utterance.volume = 0.95;

      const voices = synth.getVoices();
      const preferred =
        voices.find((v) => /en/i.test(v.lang) && /natural|google|samantha|daniel/i.test(v.name)) ??
        voices.find((v) => /en/i.test(v.lang));
      if (preferred) utterance.voice = preferred;

      synth.speak(utterance);
    } catch {
      // Ignore speech synthesis errors on restricted platforms
    }
  }

  public cancelSpeech(): void {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }
}

export const spinAudio = new SpinAudioEngine();
