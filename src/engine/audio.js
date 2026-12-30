// 4-Track Lo-Fi Minecraft-inspired generative soundscape + independent chimes + read-once voice

export const LOFI_TRACKS = [
  {
    id: 'quiet_orbit',
    name: 'Quiet Orbit',
    key: 'D Major',
    wave: 'sine',
    overtone: 'triangle',
    cutoff: 1050,
    tempoMs: 5600,
    scale: [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25],
    chords: [
      [146.83, 220.0, 293.66, 369.99],
      [123.47, 185.0, 246.94, 329.63],
      [196.0, 246.94, 293.66, 369.99],
      [164.81, 246.94, 329.63, 369.99]
    ]
  },
  {
    id: 'nebula_rain',
    name: 'Nebula Rain',
    key: 'F Lydian',
    wave: 'triangle',
    overtone: 'sine',
    cutoff: 920,
    tempoMs: 6200,
    scale: [349.23, 392.0, 440.0, 493.88, 523.25, 659.25, 783.99],
    chords: [
      [174.61, 220.0, 261.63, 329.63],
      [196.0, 246.94, 293.66, 392.0],
      [164.81, 196.0, 246.94, 329.63],
      [146.83, 220.0, 261.63, 349.23]
    ]
  },
  {
    id: 'pale_blue_drift',
    name: 'Pale Blue Drift',
    key: 'C Minor',
    wave: 'sine',
    overtone: 'sine',
    cutoff: 820,
    tempoMs: 6800,
    scale: [261.63, 311.13, 349.23, 392.0, 466.16, 523.25, 622.25],
    chords: [
      [130.81, 196.0, 233.08, 311.13],
      [155.56, 233.08, 293.66, 392.0],
      [174.61, 207.65, 261.63, 349.23],
      [116.54, 174.61, 233.08, 293.66]
    ]
  },
  {
    id: 'midnight_voyager',
    name: 'Midnight Voyager',
    key: 'A Minor',
    wave: 'triangle',
    overtone: 'triangle',
    cutoff: 980,
    tempoMs: 5200,
    scale: [220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25],
    chords: [
      [110.0, 164.81, 220.0, 261.63],
      [130.81, 196.0, 246.94, 329.63],
      [174.61, 220.0, 261.63, 329.63],
      [146.83, 220.0, 261.63, 329.63]
    ]
  }
];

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
    this.trackIndex = 0;
    this.chordIndex = 0;
    this.stepsInTrack = 0;
    this.onTrackChange = null;
  }

  getCurrentTrack() {
    return LOFI_TRACKS[this.trackIndex] || LOFI_TRACKS[0];
  }

  nextTrack() {
    this.trackIndex = (this.trackIndex + 1) % LOFI_TRACKS.length;
    this.chordIndex = 0;
    this.stepsInTrack = 0;
    if (this.onTrackChange) this.onTrackChange(this.getCurrentTrack());
    return this.getCurrentTrack();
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

        this.delay = this.ctx.createDelay(1.4);
        this.delay.delayTime.value = 0.48;
        const fb = this.ctx.createGain();
        fb.gain.value = 0.36;
        const lofiFilter = this.ctx.createBiquadFilter();
        lofiFilter.type = 'lowpass';
        lofiFilter.frequency.value = 1020;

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
    g.gain.value = 0.013;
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
      const track = this.getCurrentTrack();
      if (this.musicEnabled && this.ctx && this.ctx.state === 'running') {
        this.playWarmPad(track.chords[this.chordIndex], track);
        this.chordIndex = (this.chordIndex + 1) % track.chords.length;
        this.stepsInTrack++;

        const notesToPlay = Math.random() < 0.6 ? 2 : 1;
        for (let i = 0; i < notesToPlay; i++) {
          setTimeout(() => {
            if (this.musicEnabled && this.ctx && this.ctx.state === 'running') {
              const t = this.getCurrentTrack();
              const note = t.scale[Math.floor(Math.random() * t.scale.length)];
              this.playFeltNote(note, 0.048, 3.2, this.musicBus, t);
            }
          }, 1100 + i * 2000 + Math.random() * 1100);
        }

        // Smoothly rotate to the next lo-fi track every ~12 bars (~75-90s)
        if (this.stepsInTrack >= 12) {
          this.nextTrack();
        }
      }
      setTimeout(playStep, track.tempoMs + Math.random() * 2400);
    };
    playStep();
  }

  playWarmPad(freqs, track) {
    if (!this.ctx || !this.musicBus) return;
    const now = this.ctx.currentTime;
    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const lpf = this.ctx.createBiquadFilter();
      osc.type = track.wave;
      osc.frequency.setValueAtTime(f + (idx % 2 === 0 ? 0.35 : -0.35), now);
      lpf.type = 'lowpass';
      lpf.frequency.value = Math.min(580, track.cutoff * 0.6);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.022, now + 2.4);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 7.2);
      osc.connect(lpf);
      lpf.connect(gain);
      gain.connect(this.musicBus);
      osc.start(now);
      osc.stop(now + 7.5);
    });
  }

  playFeltNote(freq, volume = 0.048, dur = 1.6, targetBus = null, track = null) {
    if (!this.ctx) return;
    const bus = targetBus || this.sfxBus;
    if (!bus) return;
    const t = track || this.getCurrentTrack();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const lpf = this.ctx.createBiquadFilter();

    osc.type = t.wave;
    osc2.type = t.overtone;
    osc.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2, now);

    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(t.cutoff, now);
    lpf.frequency.exponentialRampToValueAtTime(320, now + dur);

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
    const t = this.getCurrentTrack();
    const idx = Math.floor(step + Math.random() * 2) % t.scale.length;
    this.playFeltNote(t.scale[idx], 0.04, 0.9, this.sfxBus, t);
  }

  playUpgrade() {
    if (!this.collectSfxEnabled || !this.ctx) return;
    const t = this.getCurrentTrack();
    [t.scale[0], t.scale[2], t.scale[4]].forEach((f, i) => {
      setTimeout(() => this.playFeltNote(f, 0.042, 1.1, this.sfxBus, t), i * 90);
    });
  }

  playDiscovery() {
    if (!this.musicEnabled && !this.collectSfxEnabled) return;
    const t = this.getCurrentTrack();
    const bus = this.musicEnabled ? this.musicBus : this.sfxBus;
    [t.scale[1], t.scale[3], t.scale[5]].forEach((f, i) => {
      setTimeout(() => this.playFeltNote(f, 0.048, 2.0, bus, t), i * 140);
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
