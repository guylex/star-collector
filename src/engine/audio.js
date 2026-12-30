// Lo-Fi Minecraft-inspired generative ambient soundscape + independent star-chime toggle + Voice narration

export class CosmicAudio {
  constructor() {
    this.ctx = null;
    this.musicBus = null;
    this.sfxBus = null;
    this.delay = null;
    this.musicEnabled = true;
    this.collectSfxEnabled = true;
    this.voiceEnabled = true;
    this.ambientStarted = false;
    this.scale = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99];
    // Warm C418-inspired slow lo-fi voicings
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
        this.musicBus = this.ctx.createGain();
        this.musicBus.gain.value = this.musicEnabled ? 0.72 : 0;
        this.sfxBus = this.ctx.createGain();
        this.sfxBus.gain.value = this.collectSfxEnabled ? 0.65 : 0;

        // Warm lo-fi tape low-pass & dreamy echo tail
        this.delay = this.ctx.createDelay(1.4);
        this.delay.delayTime.value = 0.48;
        const fb = this.ctx.createGain();
        fb.gain.value = 0.36;
        const lofiFilter = this.ctx.createBiquadFilter();
        lofiFilter.type = 'lowpass';
        lofiFilter.frequency.value = 1050;

        this.delay.connect(lofiFilter);
        lofiFilter.connect(fb);
        fb.connect(this.delay);
        lofiFilter.connect(this.musicBus);

        this.musicBus.connect(this.ctx.destination);
        this.sfxBus.connect(this.ctx.destination);

        this.startLofiWarmthFloor();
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

  startLofiWarmthFloor() {
    if (!this.ctx || !this.musicBus) return;
    // Ultra-gentle brownian-filtered tape hiss / cosmic room tone
    const bufferSize = this.ctx.sampleRate * 3;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 0.6;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    const g = this.ctx.createGain();
    g.gain.value = 0.014;
    noise.connect(lp);
    lp.connect(g);
    g.connect(this.musicBus);
    noise.start();
  }

  toggleMusic() {
    this.musicEnabled = !this.musicEnabled;
    if (this.musicBus && this.ctx) {
      this.musicBus.gain.setTargetAtTime(this.musicEnabled ? 0.72 : 0, this.ctx.currentTime, 0.2);
    }
    return this.musicEnabled;
  }

  toggleCollectSfx() {
    this.collectSfxEnabled = !this.collectSfxEnabled;
    if (this.sfxBus && this.ctx) {
      this.sfxBus.gain.setTargetAtTime(this.collectSfxEnabled ? 0.65 : 0, this.ctx.currentTime, 0.08);
    }
    return this.collectSfxEnabled;
  }

  toggleVoice() {
    this.voiceEnabled = !this.voiceEnabled;
    if (!this.voiceEnabled) this.stopSpeech();
    return this.voiceEnabled;
  }

  speak(text, force = false) {
    if ((!this.voiceEnabled && !force) || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 0.92;
      utter.pitch = 0.96;
      utter.volume = 0.85;
      const voices = window.speechSynthesis.getVoices();
      const preferred = voices.find((v) => /en[-_](US|GB)/i.test(v.lang) && /(Natural|Samantha|Daniel|Google|Aria)/i.test(v.name))
        || voices.find((v) => /^en/i.test(v.lang));
      if (preferred) utter.voice = preferred;
      window.speechSynthesis.speak(utter);
    } catch (_) {}
  }

  stopSpeech() {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch (_) {}
  }

  scheduleAmbientLoop() {
    const playStep = () => {
      if (this.musicEnabled && this.ctx && this.ctx.state === 'running') {
        // Warm slow pad chord
        this.playWarmPad(this.padChords[this.chordIndex]);
        this.chordIndex = (this.chordIndex + 1) % this.padChords.length;

        // 1-2 sparse lo-fi felt-piano melody notes drifting in
        const notesToPlay = Math.random() < 0.55 ? 2 : 1;
        for (let i = 0; i < notesToPlay; i++) {
          setTimeout(() => {
            if (this.musicEnabled && this.ctx && this.ctx.state === 'running') {
              const note = this.scale[Math.floor(Math.random() * 6)];
              this.playFeltNote(note, 0.052, 3.2, this.musicBus);
            }
          }, 1100 + i * 2100 + Math.random() * 1100);
        }
      }
      setTimeout(playStep, 5800 + Math.random() * 3400);
    };
    playStep();
  }

  playWarmPad(freqs) {
    if (!this.ctx || !this.musicBus) return;
    const now = this.ctx.currentTime;
    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const lpf = this.ctx.createBiquadFilter();
      osc.type = 'sine';
      // Slight lo-fi analog detune warmth
      osc.frequency.setValueAtTime(f + (idx % 2 === 0 ? 0.35 : -0.35), now);
      lpf.type = 'lowpass';
      lpf.frequency.value = 540;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.024, now + 2.4);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 7.2);
      osc.connect(lpf);
      lpf.connect(gain);
      gain.connect(this.musicBus);
      osc.start(now);
      osc.stop(now + 7.5);
    });
  }

  playFeltNote(freq, volume = 0.05, dur = 1.6, targetBus = null) {
    if (!this.ctx) return;
    const bus = targetBus || this.sfxBus;
    if (!bus) return;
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
    lpf.frequency.setValueAtTime(1150, now);
    lpf.frequency.exponentialRampToValueAtTime(340, now + dur);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(lpf);
    osc2.connect(lpf);
    lpf.connect(gain);
    gain.connect(bus);
    if (this.delay && bus === this.musicBus) gain.connect(this.delay);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + dur + 0.08);
    osc2.stop(now + dur + 0.08);
  }

  playHarvest(step = 0) {
    if (!this.collectSfxEnabled || !this.ctx) return;
    const idx = Math.floor(step + Math.random() * 2) % this.scale.length;
    this.playFeltNote(this.scale[idx], 0.042, 0.95, this.sfxBus);
  }

  playUpgrade() {
    if (!this.collectSfxEnabled || !this.ctx) return;
    [369.99, 440.0, 587.33].forEach((f, i) => {
      setTimeout(() => this.playFeltNote(f, 0.045, 1.1, this.sfxBus), i * 90);
    });
  }

  playDiscovery() {
    if (!this.musicEnabled && !this.collectSfxEnabled) return;
    const bus = this.musicEnabled ? this.musicBus : this.sfxBus;
    [440.0, 587.33, 739.99].forEach((f, i) => {
      setTimeout(() => this.playFeltNote(f, 0.05, 2.0, bus), i * 140);
    });
  }

  playBigBang() {
    if (!this.ctx || !this.musicBus) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(73.42, now);
    osc.frequency.exponentialRampToValueAtTime(587.33, now + 1.9);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.45);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);
    osc.connect(gain);
    gain.connect(this.musicBus);
    if (this.delay) gain.connect(this.delay);
    osc.start(now);
    osc.stop(now + 2.7);
  }
}
