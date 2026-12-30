// Generative ambient soundscape (C418 / Minecraft-inspired sparse warm felt-piano & pads)
// Every star harvest plays a harmonic note locked to the F-Lydian / D-minor pentatonic scale.

export class CosmicAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.delay = null;
    this.muted = false;
    this.ambientStarted = false;
    this.ambientTimer = null;
    // Warm dreamy D-major / B-minor / F# pentatonic frequencies (Hz)
    this.scale = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99, 880.0];
    this.padChords = [
      [146.83, 220.0, 293.66, 369.99],  // Dmaj7
      [123.47, 185.0, 246.94, 329.63],  // Bm9
      [196.0, 246.94, 293.66, 369.99],  // Gmaj7
      [164.81, 246.94, 329.63, 369.99]  // Em9
    ];
    this.chordIndex = 0;
  }

  unlock() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.7;

        // Soft stereo-feel echo tail for spaciousness
        this.delay = this.ctx.createDelay(1.2);
        this.delay.delayTime.value = 0.42;
        const fb = this.ctx.createGain();
        fb.gain.value = 0.34;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 1400;

        this.delay.connect(filter);
        filter.connect(fb);
        fb.connect(this.delay);
        filter.connect(this.master);
        this.master.connect(this.ctx.destination);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx && !this.ambientStarted) {
      this.ambientStarted = true;
      this.scheduleAmbientLoop();
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.7, this.ctx.currentTime, 0.15);
    }
    return this.muted;
  }

  scheduleAmbientLoop() {
    const playStep = () => {
      if (!this.muted && this.ctx && this.ctx.state === 'running') {
        if (Math.random() < 0.65) {
          this.playWarmPad(this.padChords[this.chordIndex]);
          this.chordIndex = (this.chordIndex + 1) % this.padChords.length;
        }
        // Sparse melancholic piano note 1-2s later
        setTimeout(() => {
          if (!this.muted && this.ctx && this.ctx.state === 'running') {
            const note = this.scale[Math.floor(Math.random() * 6)];
            this.playFeltNote(note, 0.055, 2.8);
          }
        }, 1200 + Math.random() * 1800);
      }
      this.ambientTimer = setTimeout(playStep, 5200 + Math.random() * 3800);
    };
    playStep();
  }

  playWarmPad(freqs) {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    freqs.forEach((f) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const lpf = this.ctx.createBiquadFilter();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      lpf.type = 'lowpass';
      lpf.frequency.value = 650;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.022, now + 2.2);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 6.5);
      osc.connect(lpf);
      lpf.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 6.8);
    });
  }

  playFeltNote(freq, volume = 0.06, dur = 1.6) {
    if (this.muted || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const lpf = this.ctx.createBiquadFilter();

    osc.type = 'sine';
    osc2.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2, now);

    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(1600, now);
    lpf.frequency.exponentialRampToValueAtTime(420, now + dur);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(lpf);
    osc2.connect(lpf);
    lpf.connect(gain);
    gain.connect(this.master);
    if (this.delay) gain.connect(this.delay);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + dur + 0.08);
    osc2.stop(now + dur + 0.08);
  }

  playHarvest(step = 0) {
    const idx = Math.floor(step + Math.random() * 2) % this.scale.length;
    this.playFeltNote(this.scale[idx], 0.05, 1.15);
  }

  playUpgrade() {
    if (this.muted || !this.ctx) return;
    [369.99, 440.0, 587.33].forEach((f, i) => {
      setTimeout(() => this.playFeltNote(f, 0.055, 1.4), i * 95);
    });
  }

  playDiscovery() {
    if (this.muted || !this.ctx) return;
    [440.0, 587.33, 739.99, 880.0].forEach((f, i) => {
      setTimeout(() => this.playFeltNote(f, 0.06, 2.2), i * 130);
    });
  }

  playBigBang() {
    if (this.muted || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(73.42, now);
    osc.frequency.exponentialRampToValueAtTime(587.33, now + 1.8);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.4);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);
    osc.connect(gain);
    gain.connect(this.master);
    if (this.delay) gain.connect(this.delay);
    osc.start(now);
    osc.stop(now + 2.5);
  }
}
