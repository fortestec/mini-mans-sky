// Synthesized retro Web Audio API sound effects (zero external assets, mobile-friendly)

class RetroAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private volume = 0.85;
  private lastMineTick = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted || this.volume <= 0.001) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.volume;
        this.masterGain.connect(this.ctx.destination);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getOutput(ctx: AudioContext): AudioNode {
    if (!this.masterGain) {
      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(ctx.destination);
    }
    return this.masterGain;
  }

  public setMuted(m: boolean) {
    this.muted = m;
    if (this.masterGain) {
      this.masterGain.gain.value = m ? 0 : this.volume;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.masterGain) {
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
    }
  }

  public getVolume(): number {
    return this.volume;
  }

  public playMineTick() {
    const now = performance.now();
    if (now - this.lastMineTick < 95) return;
    this.lastMineTick = now;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190 + Math.random() * 55, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(110, ctx.currentTime + 0.06);

    gain.gain.setValueAtTime(0.045, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.065);

    osc.connect(gain);
    gain.connect(this.getOutput(ctx));
    osc.start();
    osc.stop(ctx.currentTime + 0.07);
  }

  public playLaserBolt() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.09);

    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

    osc.connect(gain);
    gain.connect(this.getOutput(ctx));
    osc.start();
    osc.stop(now + 0.1);
  }

  public playMobHit() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(85, now + 0.08);

    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    osc.connect(gain);
    gain.connect(this.getOutput(ctx));
    osc.start();
    osc.stop(now + 0.09);
  }

  public playPlayerHurt() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.linearRampToValueAtTime(65, now + 0.16);

    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(gain);
    gain.connect(this.getOutput(ctx));
    osc.start();
    osc.stop(now + 0.19);
  }

  public playPickup() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.045);
      gain.gain.setValueAtTime(0.07, now + idx * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.11);
      osc.connect(gain);
      gain.connect(this.getOutput(ctx));
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 0.12);
    });
  }

  public playChestOpen() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now + i * 0.065);
      gain.gain.setValueAtTime(0.055, now + i * 0.065);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.065 + 0.2);
      osc.connect(gain);
      gain.connect(this.getOutput(ctx));
      osc.start(now + i * 0.065);
      osc.stop(now + i * 0.065 + 0.22);
    });
  }

  public playPortal() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.22);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain);
    gain.connect(this.getOutput(ctx));
    osc.start();
    osc.stop(now + 0.28);
  }

  public playScanPulse() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.24);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(this.getOutput(ctx));
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playVisorToggle(on: boolean) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(on ? 440 : 720, now);
    osc.frequency.exponentialRampToValueAtTime(on ? 880 : 380, now + 0.11);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain);
    gain.connect(this.getOutput(ctx));
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playDirectionalPing(strength: number, isRare: boolean) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isRare ? 'triangle' : 'sine';
    const baseFreq = isRare ? 660 : 520;
    const freq = baseFreq + Math.max(0, Math.min(1, strength)) * 360;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.12, now + 0.06);
    gain.gain.setValueAtTime(0.028 + strength * 0.018, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(gain);
    gain.connect(this.getOutput(ctx));
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playDiscovery() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const chord = [440, 554.37, 659.25, 880];
    chord.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      gain.gain.setValueAtTime(0.08, now + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.3);
      osc.connect(gain);
      gain.connect(this.getOutput(ctx));
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.32);
    });
  }

  public playLaunchOrLand(isLaunch: boolean) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc2.type = 'triangle';

    if (isLaunch) {
      osc.frequency.setValueAtTime(75, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 1.4);
      osc2.frequency.setValueAtTime(110, now);
      osc2.frequency.exponentialRampToValueAtTime(520, now + 1.4);
    } else {
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(68, now + 1.3);
      osc2.frequency.setValueAtTime(480, now);
      osc2.frequency.exponentialRampToValueAtTime(95, now + 1.3);
    }

    gain.gain.setValueAtTime(0.06, now);
    gain.gain.linearRampToValueAtTime(0.085, now + 0.55);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.5);

    osc.connect(gain);
    osc2.connect(gain);
    gain.connect(this.getOutput(ctx));
    osc.start(now);
    osc2.start(now);
    osc.stop(now + 1.55);
    osc2.stop(now + 1.55);
  }

  public playPulseEngage() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.35);

    gain.gain.setValueAtTime(0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    osc.connect(gain);
    gain.connect(this.getOutput(ctx));
    osc.start(now);
    osc.stop(now + 0.44);
  }

  public playWarp() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Deep cinematic hyperspace chord sweep
    const freqs = [110, 165, 220];
    freqs.forEach((base, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i === 0 ? 'sawtooth' : 'sine';
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 4.5, now + 1.4);
      osc.frequency.exponentialRampToValueAtTime(base * 1.3, now + 2.7);

      gain.gain.setValueAtTime(0.005, now);
      gain.gain.linearRampToValueAtTime(i === 0 ? 0.045 : 0.055, now + 0.7);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 2.8);

      osc.connect(gain);
      gain.connect(this.getOutput(ctx));
      osc.start(now);
      osc.stop(now + 2.85);
    });
  }

  public playAtmosphereReentry() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Filtered plasma wind noise burst for atmospheric friction
    const bufferSize = Math.floor(ctx.sampleRate * 2.9);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.7;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(180, now);
    filter.frequency.exponentialRampToValueAtTime(780, now + 1.35);
    filter.frequency.exponentialRampToValueAtTime(140, now + 2.8);
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.005, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 1.25);
    gain.gain.linearRampToValueAtTime(0.07, now + 2.2);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 2.9);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.getOutput(ctx));
    noise.start(now);
    noise.stop(now + 2.95);

    // Sub-bass retro-thruster descent hum
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(64, now + 2.6);
    oscGain.gain.setValueAtTime(0.04, now);
    oscGain.gain.linearRampToValueAtTime(0.06, now + 1.6);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 2.9);
    osc.connect(oscGain);
    oscGain.connect(this.getOutput(ctx));
    osc.start(now);
    osc.stop(now + 2.95);
  }

  public playWeatherAlert() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [520, 680, 520];
    notes.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.14);
      gain.gain.setValueAtTime(0.06, now + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.12);
      osc.connect(gain);
      gain.connect(this.getOutput(ctx));
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 0.13);
    });
  }

  public playThunderOrImpact() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.45);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.14));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(340, now);
    filter.frequency.exponentialRampToValueAtTime(70, now + 0.42);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.getOutput(ctx));
    noise.start(now);
    noise.stop(now + 0.45);
  }

  public playEngineIgnition() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Turbine spin-up + deep ignition rumble + lock chime
    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    sub.type = 'triangle';

    osc.frequency.setValueAtTime(58, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.72);
    osc.frequency.exponentialRampToValueAtTime(145, now + 1.12);

    sub.frequency.setValueAtTime(42, now);
    sub.frequency.exponentialRampToValueAtTime(110, now + 0.8);

    gain.gain.setValueAtTime(0.015, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.65);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.18);

    osc.connect(gain);
    sub.connect(gain);
    gain.connect(this.getOutput(ctx));
    osc.start(now);
    sub.start(now);
    osc.stop(now + 1.2);
    sub.stop(now + 1.2);

    // Ready confirmation chime at end of ignition
    const chime = ctx.createOscillator();
    const cGain = ctx.createGain();
    chime.type = 'sine';
    chime.frequency.setValueAtTime(587.33, now + 0.92);
    chime.frequency.setValueAtTime(880, now + 1.04);
    cGain.gain.setValueAtTime(0.001, now + 0.9);
    cGain.gain.linearRampToValueAtTime(0.075, now + 0.94);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 1.28);
    chime.connect(cGain);
    cGain.connect(this.getOutput(ctx));
    chime.start(now + 0.91);
    chime.stop(now + 1.3);
  }

  public playEngineFail() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Sputtering dry-tank starter sound
    [0, 0.16, 0.34].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(115, now + offset);
      osc.frequency.linearRampToValueAtTime(55, now + offset + 0.11);
      gain.gain.setValueAtTime(0.075, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.12);
      osc.connect(gain);
      gain.connect(this.getOutput(ctx));
      osc.start(now + offset);
      osc.stop(now + offset + 0.13);
    });
  }

  public playLandmarkDiscovery(isDungeon: boolean) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Jubilant, exciting exploration discovery fanfare!
    const melody = isDungeon
      ? [392.0, 493.88, 587.33, 783.99, 987.77, 1174.66]
      : [440.0, 554.37, 659.25, 880.0, 1108.73];

    melody.forEach((freq, i) => {
      const t = now + i * 0.085;
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc2.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc2.frequency.setValueAtTime(freq * 1.5, t);

      const dur = i === melody.length - 1 ? 0.65 : 0.24;
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.095, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

      osc.connect(gain);
      osc2.connect(gain);
      gain.connect(this.getOutput(ctx));
      osc.start(t);
      osc2.start(t);
      osc.stop(t + dur + 0.03);
      osc2.stop(t + dur + 0.03);
    });
  }

  public playRareLoot() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [659.25, 880, 1046.5, 1318.51];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.085, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(this.getOutput(ctx));
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playDecorPlace() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.09);
    gain.gain.setValueAtTime(0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(this.getOutput(ctx));
    osc.start(now);
    osc.stop(now + 0.12);
  }
}

export const audio = new RetroAudio();

