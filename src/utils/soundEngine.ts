// Web Audio API synthesizer for pleasant UI click/hover SFX and low-volume ambient lo-fi jazz.
// Zero external audio files required, keeping static deployment lightweight and instant.

class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxEnabled = true;
  private jazzEnabled = false;
  private jazzTimer: number | null = null;
  private masterGain: GainNode | null = null;
  private jazzGain: GainNode | null = null;
  private chordIndex = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.85;
      this.masterGain.connect(this.ctx.destination);

      this.jazzGain = this.ctx.createGain();
      this.jazzGain.gain.value = 0.19; // Pleasant low-medium background jazz volume
      this.jazzGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public isSfxEnabled() {
    return this.sfxEnabled;
  }

  public isJazzEnabled() {
    return this.jazzEnabled;
  }

  public setSfxEnabled(enabled: boolean) {
    this.sfxEnabled = enabled;
    if (enabled) this.playClick();
  }

  public playHover() {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.045);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.032, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.06);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playClick() {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    // Soft warm tactile chime + subtle woody transient
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.055);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.065, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.075);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playDrawerToggle(open: boolean) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const freqs = open ? [392, 523.25, 659.25] : [659.25, 523.25, 392];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.035;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.04, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.14);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.15);
    });
  }

  public playKeystroke() {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280 + Math.random() * 140, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.025);
    gain.gain.setValueAtTime(0.022, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.03);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  private lastImpactAt = 0;

  public playImpact(strength = 0.65) {
    if (!this.sfxEnabled) return;
    const nowMs = performance.now();
    if (nowMs - this.lastImpactAt < 48) return;
    this.lastImpactAt = nowMs;

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const vol = Math.min(0.11, Math.max(0.02, strength * 0.085));
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115 + Math.random() * 45, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.09);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.11);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public toggleJazz(): boolean {
    if (this.jazzEnabled) {
      this.stopJazz();
      return false;
    } else {
      this.startJazz();
      return true;
    }
  }

  private playCurrentBar: (() => void) | null = null;

  public resumeIfUnlocked() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (!this.jazzEnabled) {
      this.startJazz();
      return;
    }
    if (ctx.state === 'suspended') {
      ctx
        .resume()
        .then(() => {
          this.playCurrentBar?.();
        })
        .catch(() => {});
    }
  }

  public startJazz() {
    const ctx = this.ensureContext();
    if (!ctx || !this.jazzGain || this.jazzEnabled) return;
    this.jazzEnabled = true;

    // Warm ii-V-I-vi lo-fi Rhodes jazz progression (Dm9 -> G13 -> Cmaj9 -> A7alt)
    const progression: Array<{ bass: number; notes: number[] }> = [
      { bass: 73.42, notes: [146.83, 174.61, 220.0, 261.63, 329.63] }, // Dm9
      { bass: 98.0, notes: [174.61, 220.0, 246.94, 293.66, 329.63] },  // G13
      { bass: 65.41, notes: [130.81, 164.81, 196.0, 246.94, 293.66] }, // Cmaj9
      { bass: 110.0, notes: [138.59, 174.61, 196.0, 261.63, 311.13] }, // A7alt
    ];

    const playBar = () => {
      if (!this.jazzEnabled || !this.ctx || !this.jazzGain) return;
      if (this.ctx.state === 'suspended') return;
      const now = this.ctx.currentTime;
      const chord = progression[this.chordIndex % progression.length];
      this.chordIndex++;

      // Warm walking bass root + fifth
      this.triggerBassNote(chord.bass, now, 1.35);
      this.triggerBassNote(chord.bass * 1.498, now + 1.4, 0.9);

      // Soft electric piano Rhodes voicing with gentle strum
      chord.notes.forEach((freq, i) => {
        this.triggerRhodesNote(freq, now + i * 0.045, 2.35);
      });

      // Occasional delicate top-note improvisation sparkle
      if (Math.random() > 0.3) {
        const lickNote = chord.notes[2 + Math.floor(Math.random() * 3)] * 2;
        this.triggerRhodesNote(lickNote, now + 1.15, 0.75, 0.25);
      }

      // Soft brushed jazz ride / hi-hat pulse (4 beats across 2.4s bar)
      [0, 0.6, 1.2, 1.6, 1.8].forEach((offset, idx) => {
        this.triggerBrushHit(now + offset, idx === 0 || idx === 2 ? 0.05 : 0.03);
      });
    };

    this.playCurrentBar = playBar;
    playBar();
    this.jazzTimer = window.setInterval(playBar, 2400);
  }

  public stopJazz() {
    this.jazzEnabled = false;
    this.playCurrentBar = null;
    if (this.jazzTimer !== null) {
      clearInterval(this.jazzTimer);
      this.jazzTimer = null;
    }
  }

  private triggerRhodesNote(freq: number, startTime: number, duration: number, level = 0.35) {
    if (!this.ctx || !this.jazzGain) return;
    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);

    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1100, startTime);
    filter.frequency.exponentialRampToValueAtTime(420, startTime + duration);

    const overtoneGain = this.ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.08, startTime);
    overtoneGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.25);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(level * 0.28, startTime + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.0005, startTime + duration);

    osc.connect(filter);
    overtone.connect(overtoneGain);
    overtoneGain.connect(filter);
    filter.connect(gain);
    gain.connect(this.jazzGain);

    osc.start(startTime);
    overtone.start(startTime);
    osc.stop(startTime + duration + 0.05);
    overtone.stop(startTime + duration + 0.05);
  }

  private triggerBassNote(freq: number, startTime: number, duration: number) {
    if (!this.ctx || !this.jazzGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(320, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(0.32, startTime + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.jazzGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.04);
  }

  private triggerBrushHit(startTime: number, volume: number) {
    if (!this.ctx || !this.jazzGain) return;
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.055);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(5200, startTime);
    filter.Q.value = 1.4;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0005, startTime + 0.055);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.jazzGain);
    noise.start(startTime);
  }
}

export const soundEngine = new SoundEngine();
