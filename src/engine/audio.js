// CosmicAudio — Pure Studio Web Audio Engine (Lyria Ambient Music + Decoded Studio Human Voices)
// Zero browser TTS; guaranteed playback via unlocked Web AudioContext

const CHIME_SCALES = [
  [261.63, 293.66, 329.63, 392.00, 440.00, 523.25],
  [220.00, 261.63, 293.66, 329.63, 392.00, 440.00],
  [293.66, 329.63, 392.00, 440.00, 523.25, 587.33]
];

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
    this.voiceBus = null;
    this.sfxBus = null;
    this.musicTracks = musicTracks;
    this.trackIndex = 0;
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
    this.bufferCache = new Map();
    this.musicLoadingToken = 0;
    this.onTrackChange = null;
    this.onSpeechStateChange = null;
  }

  setMusicTracks(tracks) {
    if (Array.isArray(tracks) && tracks.length) {
      this.musicTracks = tracks;
    }
  }

  getCurrentTrack() {
    if (this.musicTracks.length) {
      return this.musicTracks[this.trackIndex % this.musicTracks.length];
    }
    return { id: 'gravitys_pull', name: "Gravity's Gentle Pull", file: '' };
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

    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.value = this.musicEnabled ? 0.34 : 0.0001;
    this.musicBus.connect(this.ctx.destination);

    this.voiceBus = this.ctx.createGain();
    this.voiceBus.gain.value = 1.0;
    this.voiceBus.connect(this.ctx.destination);

    this.sfxBus = this.ctx.createGain();
    this.sfxBus.gain.value = this.collectSfxEnabled ? 0.55 : 0.0001;
    this.sfxBus.connect(this.ctx.destination);

    return this.ctx;
  }

  unlock() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (this.musicEnabled && !this.currentMusicSource && this.musicTracks.length) {
      this._startCurrentMusicTrack();
    }
  }

  async _decodeAudio(src) {
    if (!src) return null;
    if (this.bufferCache.has(src)) return this.bufferCache.get(src);
    const ctx = this.ensureContext();
    if (!ctx) return null;
    const arr = await dataUriToArrayBuffer(src);
    // Copy buffer for decodeAudioData safety across browsers
    const decoded = await ctx.decodeAudioData(arr.slice(0));
    this.bufferCache.set(src, decoded);
    return decoded;
  }

  async _startCurrentMusicTrack() {
    const track = this.getCurrentTrack();
    if (!track || !track.file) return;
    const token = ++this.musicLoadingToken;
    this._stopMusicSource();
    try {
      const buf = await this._decodeAudio(track.file);
      if (!buf || token !== this.musicLoadingToken || !this.musicEnabled || !this.ctx) return;
      if (this.ctx.state === 'suspended') {
        await this.ctx.resume().catch(() => {});
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.connect(this.musicBus);
      src.start(0);
      this.currentMusicSource = src;
    } catch (_) {}
  }

  _stopMusicSource() {
    if (this.currentMusicSource) {
      try { this.currentMusicSource.stop(); } catch (_) {}
      try { this.currentMusicSource.disconnect(); } catch (_) {}
      this.currentMusicSource = null;
    }
  }

  _duckMusic(duck) {
    if (!this.ctx || !this.musicBus || !this.musicEnabled) return;
    const target = duck ? 0.14 : 0.34;
    this.musicBus.gain.setTargetAtTime(target, this.ctx.currentTime, 0.22);
  }

  toggleMusic() {
    this.musicEnabled = !this.musicEnabled;
    if (this.ctx && this.musicBus) {
      this.musicBus.gain.setTargetAtTime(this.musicEnabled ? 0.34 : 0.0001, this.ctx.currentTime, 0.2);
      if (this.musicEnabled && !this.currentMusicSource) {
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
      this.sfxBus.gain.setTargetAtTime(this.collectSfxEnabled ? 0.55 : 0.0001, this.ctx.currentTime, 0.12);
    }
    return this.collectSfxEnabled;
  }

  toggleVoice() {
    this.voiceEnabled = !this.voiceEnabled;
    if (!this.voiceEnabled) this.stopSpeech();
    return this.voiceEnabled;
  }

  // FIFO Studio Human Narration Queue via Web Audio API (reliable, zero Microsoft Sam!)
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
            if (this.isSpeaking) {
              setTimeout(() => this._drainSpeechQueue(), 350);
            }
          };
          srcNode.start(0);
          return;
        }
      }
    } catch (_) {}

    // Fallback to HTML5 Audio element if AudioContext unavailable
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

  playFeltNote(freq, volume = 0.045, dur = 1.1) {
    if (!this.ctx || !this.sfxBus || !this.collectSfxEnabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const lpf = this.ctx.createBiquadFilter();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(1100, now);
    lpf.frequency.exponentialRampToValueAtTime(340, now + dur);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(lpf);
    lpf.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  }

  playHarvest(step = 0) {
    const scale = CHIME_SCALES[this.trackIndex % CHIME_SCALES.length];
    this.playFeltNote(scale[step % scale.length], 0.05, 0.85);
  }

  playGasHarvest() {
    const scale = CHIME_SCALES[this.trackIndex % CHIME_SCALES.length];
    this.playFeltNote(scale[0] * 0.5, 0.055, 1.4);
    setTimeout(() => this.playFeltNote(scale[2], 0.04, 1.2), 110);
  }

  playBlackHoleHarvest() {
    if (!this.ctx || !this.sfxBus || !this.collectSfxEnabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(98, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.9);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 1.15);
  }

  playUpgrade() {
    const scale = CHIME_SCALES[this.trackIndex % CHIME_SCALES.length];
    [scale[0], scale[2], scale[4]].forEach((f, i) => {
      setTimeout(() => this.playFeltNote(f, 0.05, 0.95), i * 80);
    });
  }

  playDiscovery() {
    const scale = CHIME_SCALES[this.trackIndex % CHIME_SCALES.length];
    [scale[1], scale[3], scale[5]].forEach((f, i) => {
      setTimeout(() => this.playFeltNote(f, 0.055, 1.5), i * 120);
    });
  }

  playBigBang() {
    const scale = CHIME_SCALES[0];
    [scale[0] * 0.5, scale[0], scale[2], scale[4], scale[5]].forEach((f, i) => {
      setTimeout(() => this.playFeltNote(f, 0.07, 2.4), i * 140);
    });
  }
}
