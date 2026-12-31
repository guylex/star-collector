// CosmicAudio — Brown-Noise Base Layer + Generative 74 BPM Warm Rhodes Lo-Fi + Studio Web Audio Voices
// Zero browser TTS; C418-style breathing silences so long sessions feel effortless and never repetitive.

const CHIME_SCALES = [
  [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25],
  [220.00, 261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33],
  [293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25, 783.99]
];

// Lush jazz-voiced extended lo-fi chord progressions (Dm9, G13, Cmaj9, Am11, Fmaj9, Em9)
const LOFI_PROGRESSIONS = [
  [
    [146.83, 220.00, 261.63, 329.63, 349.23], // Dm9
    [196.00, 246.94, 329.63, 349.23, 440.00], // G13
    [130.81, 196.00, 246.94, 293.66, 329.63], // Cmaj9
    [110.00, 196.00, 246.94, 261.63, 329.63]  // Am9
  ],
  [
    [174.61, 220.00, 261.63, 329.63, 392.00], // Fmaj9
    [164.81, 196.00, 246.94, 293.66, 329.63], // Em7
    [146.83, 220.00, 261.63, 329.63, 349.23], // Dm9
    [130.81, 196.00, 246.94, 293.66, 329.63]  // Cmaj9
  ],
  [
    [130.81, 196.00, 246.94, 293.66, 329.63], // Cmaj9
    [110.00, 164.81, 196.00, 246.94, 293.66], // Am11
    [174.61, 220.00, 261.63, 329.63, 392.00], // Fmaj9
    [146.83, 207.65, 246.94, 293.66, 349.23]  // Dm6/9
  ]
];

const MIXER_STORAGE_KEY = 'star_collector_audio_mixer_v1';
const SILENT_MEDIA_WAV_URI = 'data:audio/wav;base64,UklGRmQGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YUAGAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA';


function dataUriToArrayBuffer(src) {
  if (src.startsWith('data:')) {
    const base64 = src.split(',')[1] || '';
    const bin = atob(base64);
    const len = bin.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return Promise.resolve(bytes.buffer);
  }
  return fetch(src).then((r) => r.arrayBuffer());
}

export class CosmicAudio {
  constructor(musicTracks = []) {
    this.ctx = null;
    this.musicBus = null;
    this.musicWarmFilter = null;
    this.brownBus = null;
    this.vinylBus = null;
    this.voiceBus = null;
    this.sfxBus = null;

    // Default Track #0 is our non-repeating Generative Warm Rhodes Lo-Fi engine (zero loop fatigue!)
    this.musicTracks = [
      { id: 'gen_rhodes', name: 'Warm Rhodes & Brown Noise (Generative)', generative: true, file: '' },
      ...musicTracks
    ];
    this.trackIndex = 0;
    this.chordIndex = 0;
    this.progIndex = 0;
    this.stepsInTrack = 0;

    // Load saved mixer levels (Brown Noise strong warm base layer by default!)
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(MIXER_STORAGE_KEY) || '{}'); } catch (_) {}
    this.brownLevel = typeof saved.brownLevel === 'number' ? saved.brownLevel : 0.58;
    this.musicLevel = typeof saved.musicLevel === 'number' ? saved.musicLevel : 0.42;
    this.vinylLevel = typeof saved.vinylLevel === 'number' ? saved.vinylLevel : 0.22;
    this.chimeLevel = typeof saved.chimeLevel === 'number' ? saved.chimeLevel : 0.48;

    this.musicEnabled = true;
    this.collectSfxEnabled = true;
    this.voiceEnabled = true;
    this.voiceMode = 'alternate';
    this.customVoiceName = 'auto';
    this.languageCode = 'en-US';
    this.speechQueue = [];
    this.isSpeaking = false;
    this.currentVoiceSource = null;
    this.currentFallbackAudio = null;
    this.currentMusicSource = null;
    this.brownSource = null;
    this.vinylSource = null;
    this.genTimer = null;
    this.studioPauseTimer = null;
    this.bufferCache = new Map();
    this.musicLoadingToken = 0;
    this.onTrackChange = null;
    this.onSpeechStateChange = null;
    this._mediaChannelKeeper = null;
    this.isMobileSpeaker = (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || false;
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && this.ctx) {
          this.ctx.resume().catch(() => {});
          this._promoteMobileMediaSession();
        }
      });
    }
  }

  _promoteMobileMediaSession() {
    // 1. iOS 17+ Safari / WKWebView official API: switch audio session from 'ambient' (muted by ringer switch) to 'playback'
    try {
      if (typeof navigator !== 'undefined' && navigator.audioSession && navigator.audioSession.type !== 'playback') {
        navigator.audioSession.type = 'playback';
      }
    } catch (_) {}
    // 2. iOS 15-16 & Android WebView fallback: play a tiny silent looped HTML5 <audio> element inside user gesture
    //    so hardware volume buttons & phone speakers stay active even when the physical silent switch is on.
    try {
      if (typeof document !== 'undefined') {
        if (!this._mediaChannelKeeper) {
          const el = document.createElement('audio');
          el.setAttribute('playsinline', '');
          el.setAttribute('webkit-playsinline', '');
          el.loop = true;
          el.muted = false;
          el.volume = 0.01;
          el.src = SILENT_MEDIA_WAV_URI;
          this._mediaChannelKeeper = el;
        }
        if (this._mediaChannelKeeper.paused) {
          const p = this._mediaChannelKeeper.play();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        }
      }
    } catch (_) {}
  }

  _saveMixer() {
    try {
      localStorage.setItem(MIXER_STORAGE_KEY, JSON.stringify({
        brownLevel: this.brownLevel,
        musicLevel: this.musicLevel,
        vinylLevel: this.vinylLevel,
        chimeLevel: this.chimeLevel
      }));
    } catch (_) {}
  }

  setMusicTracks(tracks) {
    if (Array.isArray(tracks) && tracks.length) {
      this.musicTracks = [
        { id: 'gen_rhodes', name: 'Warm Rhodes & Brown Noise (Generative)', generative: true, file: '' },
        ...tracks
      ];
    }
  }

  setMixerLevel(channel, val) {
    const v = Math.max(0, Math.min(1, Number(val) || 0));
    if (channel === 'brown') {
      this.brownLevel = v;
      if (this.ctx && this.brownBus) {
        const bScale = this.isMobileSpeaker ? 0.56 : 0.42;
        this.brownBus.gain.setTargetAtTime(this.musicEnabled ? v * bScale : 0.0001, this.ctx.currentTime, 0.12);
      }
    } else if (channel === 'music') {
      this.musicLevel = v;
      if (this.ctx && this.musicBus) {
        const duck = this.isSpeaking ? 0.35 : 1.0;
        const mScale = this.isMobileSpeaker ? 0.56 : 0.46;
        this.musicBus.gain.setTargetAtTime(this.musicEnabled ? v * mScale * duck : 0.0001, this.ctx.currentTime, 0.12);
      }
    } else if (channel === 'vinyl') {
      this.vinylLevel = v;
      if (this.ctx && this.vinylBus) {
        this.vinylBus.gain.setTargetAtTime(this.musicEnabled ? v * 0.14 : 0.0001, this.ctx.currentTime, 0.12);
      }
    } else if (channel === 'chimes') {
      this.chimeLevel = v;
      if (this.ctx && this.sfxBus) {
        this.sfxBus.gain.setTargetAtTime(this.collectSfxEnabled ? v * 0.85 : 0.0001, this.ctx.currentTime, 0.10);
      }
    }
    this._saveMixer();
  }

  getCurrentTrack() {
    if (this.musicTracks.length) {
      return this.musicTracks[this.trackIndex % this.musicTracks.length];
    }
    return { id: 'gen_rhodes', name: 'Warm Rhodes & Brown Noise (Generative)', generative: true, file: '' };
  }

  nextTrack() {
    if (!this.musicTracks.length) return this.getCurrentTrack();
    this.trackIndex = (this.trackIndex + 1) % this.musicTracks.length;
    const t = this.getCurrentTrack();
    if (this.onTrackChange) this.onTrackChange(t);
    if (this.musicEnabled && this.ctx) {
      this._startCurrentMusicTrack();
    }
    return t;
  }

  setVoiceMode(mode) {
    if (['alternate', 'female', 'male'].includes(mode)) this.voiceMode = mode;
    return this.voiceMode;
  }

  setCustomVoice(name) {
    this.customVoiceName = name || 'auto';
  }

  setLanguage(langCode) {
    this.languageCode = langCode || 'en-US';
    this.stopSpeech();
  }

  ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    this.ctx = new AC();

    // Warm low-pass filter chain so lo-fi sits softly behind gameplay ("next room" warmth)
    this.musicWarmFilter = this.ctx.createBiquadFilter();
    this.musicWarmFilter.type = 'lowpass';
    this.musicWarmFilter.frequency.value = 2150;
    this.musicWarmFilter.Q.value = 0.65;

    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.value = this.musicEnabled ? this.musicLevel * (this.isMobileSpeaker ? 0.56 : 0.46) : 0.0001;
    this.musicWarmFilter.connect(this.musicBus);
    this.musicBus.connect(this.ctx.destination);

    // Velvety Brown Noise base bus
    this.brownBus = this.ctx.createGain();
    this.brownBus.gain.value = this.musicEnabled ? this.brownLevel * (this.isMobileSpeaker ? 0.56 : 0.42) : 0.0001;
    this.brownBus.connect(this.ctx.destination);

    // Soft Vinyl Dust bus
    this.vinylBus = this.ctx.createGain();
    this.vinylBus.gain.value = this.musicEnabled ? this.vinylLevel * 0.14 : 0.0001;
    this.vinylBus.connect(this.ctx.destination);

    this.voiceBus = this.ctx.createGain();
    this.voiceBus.gain.value = 1.0;
    this.voiceBus.connect(this.ctx.destination);

    this.sfxBus = this.ctx.createGain();
    this.sfxBus.gain.value = this.collectSfxEnabled ? this.chimeLevel * 0.85 : 0.0001;
    this.sfxBus.connect(this.ctx.destination);

    this._startAmbientTextures();
    return this.ctx;
  }

  _startAmbientTextures() {
    if (!this.ctx || this.brownSource) return;
    const sr = this.ctx.sampleRate;
    const len = sr * 10; // 10-second seamless stereo Brownian noise loop

    // 1. True Brownian (Red) Noise with smooth crossfade at loop seam
    const brownBuf = this.ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const data = brownBuf.getChannelData(ch);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.1;
      }
      // Smooth loop seam over 0.35s so zero clicks occur
      const fade = Math.floor(sr * 0.35);
      for (let i = 0; i < fade; i++) {
        const t = i / fade;
        data[len - fade + i] = data[len - fade + i] * (1 - t) + data[i] * t;
      }
    }
    const brownSrc = this.ctx.createBufferSource();
    brownSrc.buffer = brownBuf;
    brownSrc.loop = true;

    const brownLpf = this.ctx.createBiquadFilter();
    brownLpf.type = 'lowpass';
    brownLpf.frequency.value = this.isMobileSpeaker ? 340 : 235;
    brownLpf.Q.value = 0.7;

    // Gentle 0.055 Hz breathing LFO on brown-noise cutoff (feels like cosmic ocean surf)
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.055;
    lfoGain.gain.value = 48;
    lfo.connect(lfoGain);
    lfoGain.connect(brownLpf.frequency);
    lfo.start();

    brownSrc.connect(brownLpf);
    brownLpf.connect(this.brownBus);
    brownSrc.start();
    this.brownSource = brownSrc;

    // 2. Ultra-subtle warm vinyl dust crackle bed
    const vinylBuf = this.ctx.createBuffer(2, sr * 8, sr);
    for (let ch = 0; ch < 2; ch++) {
      const data = vinylBuf.getChannelData(ch);
      for (let i = 0; i < data.length; i++) {
        let s = (Math.random() * 2 - 1) * 0.015;
        if (Math.random() < 0.00038) {
          s += (Math.random() * 2 - 1) * (0.28 + Math.random() * 0.35);
        }
        data[i] = s;
      }
    }
    const vinylSrc = this.ctx.createBufferSource();
    vinylSrc.buffer = vinylBuf;
    vinylSrc.loop = true;
    const vinylBpf = this.ctx.createBiquadFilter();
    vinylBpf.type = 'bandpass';
    vinylBpf.frequency.value = 1450;
    vinylBpf.Q.value = 0.9;
    vinylSrc.connect(vinylBpf);
    vinylBpf.connect(this.vinylBus);
    vinylSrc.start();
    this.vinylSource = vinylSrc;
  }

  unlock() {
    this._promoteMobileMediaSession();
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (this.musicEnabled && !this.currentMusicSource && !this.genTimer) {
      this._startCurrentMusicTrack();
    }
  }

  async _decodeAudio(src) {
    if (!src) return null;
    if (this.bufferCache.has(src)) return this.bufferCache.get(src);
    const ctx = this.ensureContext();
    if (!ctx) return null;
    const arr = await dataUriToArrayBuffer(src);
    const decoded = await ctx.decodeAudioData(arr.slice(0));
    this.bufferCache.set(src, decoded);
    return decoded;
  }

  _playWarmRhodesChord(freqs, dur = 3.4) {
    if (!this.ctx || !this.musicWarmFilter || !this.musicEnabled) return;
    const now = this.ctx.currentTime;
    freqs.forEach((f, idx) => {
      // Slight human strum & velocity variation (classic lo-fi feel)
      const start = now + idx * (0.022 + Math.random() * 0.016);
      const detune = (Math.random() - 0.5) * 7;
      const osc = this.ctx.createOscillator();
      const overtone = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      overtone.type = 'triangle';
      osc.frequency.setValueAtTime(f, start);
      overtone.frequency.setValueAtTime(f * 2, start);
      osc.detune.setValueAtTime(detune, start);
      overtone.detune.setValueAtTime(detune + 2, start);

      const peak = (idx === 0 ? 0.085 : 0.048) * (0.85 + Math.random() * 0.28);
      const overG = this.ctx.createGain();
      overG.gain.setValueAtTime(0.14, start);
      overG.gain.exponentialRampToValueAtTime(0.001, start + 0.45);

      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(peak, start + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

      osc.connect(g);
      overtone.connect(overG);
      overG.connect(g);
      g.connect(this.musicWarmFilter);

      osc.start(start);
      overtone.start(start);
      osc.stop(start + dur + 0.1);
      overtone.stop(start + dur + 0.1);
    });
  }

  _scheduleGenerativeStep() {
    if (!this.musicEnabled || !this.ctx) return;
    const track = this.getCurrentTrack();
    if (!track || !track.generative) return;

    // C418-style breathing pause after every 8 chords (~26s): let pure Brown Noise carry the room for 14-20s!
    if (this.stepsInTrack >= 8) {
      this.stepsInTrack = 0;
      this.progIndex = (this.progIndex + 1) % LOFI_PROGRESSIONS.length;
      const pauseMs = 14000 + Math.floor(Math.random() * 7000);
      this.genTimer = setTimeout(() => this._scheduleGenerativeStep(), pauseMs);
      return;
    }

    const prog = LOFI_PROGRESSIONS[this.progIndex % LOFI_PROGRESSIONS.length];
    const chord = prog[this.chordIndex % prog.length];
    this._playWarmRhodesChord(chord, 3.6);

    // Occasional ultra-soft high felt note (sparse, never a repetitive earworm)
    if (Math.random() < 0.42) {
      const top = chord[chord.length - 1] * 2;
      setTimeout(() => {
        if (this.musicEnabled && this.ctx && this.getCurrentTrack().generative) {
          this._playWarmRhodesChord([top], 2.2);
        }
      }, 1550 + Math.floor(Math.random() * 350));
    }

    this.chordIndex = (this.chordIndex + 1) % prog.length;
    this.stepsInTrack++;
    // 74 BPM -> 4 beats ~ 3.24s per chord
    this.genTimer = setTimeout(() => this._scheduleGenerativeStep(), 3240);
  }

  async _startCurrentMusicTrack() {
    const track = this.getCurrentTrack();
    if (!track) return;
    const token = ++this.musicLoadingToken;
    this._stopMusicSource();

    if (track.generative) {
      this.stepsInTrack = 0;
      this._scheduleGenerativeStep();
      return;
    }
    if (!track.file) return;
    try {
      const buf = await this._decodeAudio(track.file);
      if (!buf || token !== this.musicLoadingToken || !this.musicEnabled || !this.ctx) return;
      if (this.ctx.state === 'suspended') {
        await this.ctx.resume().catch(() => {});
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      // Play once cleanly through warm LPF, then rest in Brown Noise for 16s before next cue!
      src.loop = false;
      src.connect(this.musicWarmFilter);
      src.onended = () => {
        if (this.currentMusicSource === src) this.currentMusicSource = null;
        if (token === this.musicLoadingToken && this.musicEnabled) {
          this.studioPauseTimer = setTimeout(() => {
            if (token === this.musicLoadingToken && this.musicEnabled) {
              this._startCurrentMusicTrack();
            }
          }, 16000);
        }
      };
      src.start(0);
      this.currentMusicSource = src;
    } catch (_) {}
  }

  _stopMusicSource() {
    if (this.genTimer) { clearTimeout(this.genTimer); this.genTimer = null; }
    if (this.studioPauseTimer) { clearTimeout(this.studioPauseTimer); this.studioPauseTimer = null; }
    if (this.currentMusicSource) {
      try { this.currentMusicSource.onended = null; this.currentMusicSource.stop(); } catch (_) {}
      try { this.currentMusicSource.disconnect(); } catch (_) {}
      this.currentMusicSource = null;
    }
  }

  _duckMusic(duck) {
    if (!this.ctx || !this.musicBus || !this.musicEnabled) return;
    const factor = duck ? 0.32 : 1.0;
    this.musicBus.gain.setTargetAtTime(this.musicLevel * 0.46 * factor, this.ctx.currentTime, 0.22);
  }

  toggleMusic() {
    this.musicEnabled = !this.musicEnabled;
    if (this.ctx) {
      const now = this.ctx.currentTime;
      if (this.musicBus) this.musicBus.gain.setTargetAtTime(this.musicEnabled ? this.musicLevel * 0.46 : 0.0001, now, 0.2);
      if (this.brownBus) this.brownBus.gain.setTargetAtTime(this.musicEnabled ? this.brownLevel * 0.42 : 0.0001, now, 0.2);
      if (this.vinylBus) this.vinylBus.gain.setTargetAtTime(this.musicEnabled ? this.vinylLevel * 0.14 : 0.0001, now, 0.2);
      if (this.musicEnabled && !this.currentMusicSource && !this.genTimer) {
        this._startCurrentMusicTrack();
      } else if (!this.musicEnabled) {
        this._stopMusicSource();
      }
    }
    return this.musicEnabled;
  }

  toggleCollectSfx() {
    this.collectSfxEnabled = !this.collectSfxEnabled;
    if (this.ctx && this.sfxBus) {
      this.sfxBus.gain.setTargetAtTime(this.collectSfxEnabled ? this.chimeLevel * 0.85 : 0.0001, this.ctx.currentTime, 0.12);
    }
    return this.collectSfxEnabled;
  }

  toggleVoice() {
    this.voiceEnabled = !this.voiceEnabled;
    if (!this.voiceEnabled) this.stopSpeech();
    return this.voiceEnabled;
  }

  playNarration(audioSrc, force = false, interrupt = false) {
    if ((!this.voiceEnabled && !force) || !audioSrc) return;
    if (interrupt) this.stopSpeech();
    this.speechQueue.push(audioSrc);
    if (!this.isSpeaking) {
      this._drainSpeechQueue();
    } else if (this.onSpeechStateChange) {
      this.onSpeechStateChange(true, this.speechQueue.length);
    }
  }

  speak(audioSrc, force = false, interrupt = false) {
    if (typeof audioSrc === 'string' && /^(assets\/|data:audio\/|https?:\/\/)/i.test(audioSrc)) {
      this.playNarration(audioSrc, force, interrupt);
    }
  }

  async _drainSpeechQueue() {
    if (!this.speechQueue.length) {
      this.isSpeaking = false;
      this._duckMusic(false);
      if (this.onSpeechStateChange) this.onSpeechStateChange(false, 0);
      return;
    }
    const nextSrc = this.speechQueue.shift();
    this.isSpeaking = true;
    this._duckMusic(true);
    if (this.onSpeechStateChange) this.onSpeechStateChange(true, this.speechQueue.length);

    try {
      const ctx = this.ensureContext();
      if (ctx) {
        if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
        const buf = await this._decodeAudio(nextSrc);
        if (buf && this.isSpeaking) {
          const srcNode = ctx.createBufferSource();
          srcNode.buffer = buf;
          srcNode.connect(this.voiceBus);
          this.currentVoiceSource = srcNode;
          srcNode.onended = () => {
            if (this.currentVoiceSource === srcNode) this.currentVoiceSource = null;
            if (this.isSpeaking) setTimeout(() => this._drainSpeechQueue(), 350);
          };
          srcNode.start(0);
          return;
        }
      }
    } catch (_) {}

    try {
      const el = new Audio(nextSrc);
      el.volume = 0.95;
      this.currentFallbackAudio = el;
      const done = () => {
        if (this.currentFallbackAudio === el) this.currentFallbackAudio = null;
        if (this.isSpeaking) setTimeout(() => this._drainSpeechQueue(), 350);
      };
      el.onended = done;
      el.onerror = done;
      el.play().catch(done);
    } catch (_) {
      this._drainSpeechQueue();
    }
  }

  stopSpeech() {
    this.speechQueue.length = 0;
    this.isSpeaking = false;
    if (this.currentVoiceSource) {
      try { this.currentVoiceSource.onended = null; this.currentVoiceSource.stop(); } catch (_) {}
      try { this.currentVoiceSource.disconnect(); } catch (_) {}
      this.currentVoiceSource = null;
    }
    if (this.currentFallbackAudio) {
      try { this.currentFallbackAudio.pause(); this.currentFallbackAudio.currentTime = 0; } catch (_) {}
      this.currentFallbackAudio = null;
    }
    this._duckMusic(false);
    if (this.onSpeechStateChange) this.onSpeechStateChange(false, 0);
  }

  playFeltNote(freq, volume = 0.04, dur = 0.95) {
    if (!this.ctx || !this.sfxBus || !this.collectSfxEnabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const lpf = this.ctx.createBiquadFilter();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(920, now);
    lpf.frequency.exponentialRampToValueAtTime(280, now + dur);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(lpf);
    lpf.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  }

  playHarvest(step = 0, chain = 1) {
    const scale = CHIME_SCALES[this.trackIndex % CHIME_SCALES.length];
    const idx = Math.min(scale.length - 1, (Math.max(0, chain - 1) + step) % scale.length);
    this.playFeltNote(scale[idx], 0.042, 0.85);
  }

  playSlingshot() {
    if (!this.ctx || !this.sfxBus || !this.collectSfxEnabled) return;
    const scale = CHIME_SCALES[0];
    [scale[0], scale[2], scale[4], scale[5]].forEach((f, i) => {
      setTimeout(() => this.playFeltNote(f, 0.052, 1.05), i * 65);
    });
  }

  playGasHarvest() {
    const scale = CHIME_SCALES[this.trackIndex % CHIME_SCALES.length];
    this.playFeltNote(scale[0] * 0.5, 0.05, 1.3);
    setTimeout(() => this.playFeltNote(scale[2], 0.038, 1.1), 110);
  }

  playBlackHoleHarvest() {
    if (!this.ctx || !this.sfxBus || !this.collectSfxEnabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.9);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.085, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 1.15);
  }

  playUpgrade() {
    const scale = CHIME_SCALES[this.trackIndex % CHIME_SCALES.length];
    [scale[0], scale[2], scale[4]].forEach((f, i) => {
      setTimeout(() => this.playFeltNote(f, 0.045, 0.95), i * 75);
    });
  }

  playDiscovery() {
    const scale = CHIME_SCALES[this.trackIndex % CHIME_SCALES.length];
    [scale[1], scale[3], scale[5]].forEach((f, i) => {
      setTimeout(() => this.playFeltNote(f, 0.05, 1.4), i * 115);
    });
  }

  playBigBang() {
    const scale = CHIME_SCALES[0];
    [scale[0] * 0.5, scale[0], scale[2], scale[4], scale[5]].forEach((f, i) => {
      setTimeout(() => this.playFeltNote(f, 0.065, 2.3), i * 135);
    });
  }
}
