// 4-Track Lo-Fi Minecraft-inspired generative soundscape + independent chimes
// + Human-cadence queued voice narration prioritizing Neural/Online/Natural voices with M/F alternation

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

const FEMALE_HINTS = /(Ava|Aria|Jenny|Emma|Sonia|Libby|Samantha|Serena|Allison|Moira|Karen|Tessa|Michelle|Natasha|Clara|Neerja|Maisie|Google US English|Google UK English Female|Female)/i;
const MALE_HINTS = /(Andrew|Brian|Guy|Ryan|Christopher|Eric|Steffan|Daniel|Oliver|Arthur|William|Liam|Thomas|Google UK English Male|Male)/i;
const ROBOTIC_HINTS = /(Compact|eSpeak|Fred|Albert|Bells|Boing|Whisper|Zarvox|Trinoids|Cellos|Bad News|Good News|Bahh|Jester|Organ|Superstar|Ralph|Kathy|Bruce|Junior|Princess|Microsoft David|Microsoft Zira|Microsoft Mark)/i;

export class CosmicAudio {
  constructor() {
    this.ctx = null;
    this.musicBus = null;
    this.sfxBus = null;
    this.delay = null;
    this.musicEnabled = true;
    this.collectSfxEnabled = true;
    this.voiceEnabled = true;
    this.voiceMode = 'alternate'; // 'alternate' | 'female' | 'male'
    this.customVoiceName = 'auto';
    this.languageCode = 'en-US';
    this.nextGender = 'female';
    this.speechQueue = [];
    this.isSpeaking = false;
    this.speechGapTimer = null;
    this.cachedVoices = [];
    this.ambientStarted = false;
    this.trackIndex = 0;
    this.chordIndex = 0;
    this.stepsInTrack = 0;
    this.onTrackChange = null;
    this.onSpeechStateChange = null;
    this.onVoicesLoaded = null;

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const refresh = () => {
        try {
          this.cachedVoices = window.speechSynthesis.getVoices() || [];
          if (this.onVoicesLoaded) this.onVoicesLoaded(this.getRankedEnglishVoices());
        } catch (_) {}
      };
      refresh();
      try { window.speechSynthesis.addEventListener('voiceschanged', refresh); } catch (_) {}
      setTimeout(refresh, 600);
    }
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

  setVoiceMode(mode) {
    if (['alternate', 'female', 'male'].includes(mode)) {
      this.voiceMode = mode;
    }
    return this.voiceMode;
  }

  setCustomVoice(name) {
    this.customVoiceName = name || 'auto';
  }

  setLanguage(langCode) {
    this.languageCode = langCode || 'en-US';
    this.stopSpeech();
  }

  _voiceHumanScore(v, desiredGender = null) {
    let s = 0;
    const n = v.name || '';
    if (/en[-_](US|GB|AU|IE|CA)/i.test(v.lang)) s += 12;
    // Strong preference for modern cloud/neural/enhanced human voices
    if (/(Natural|Neural|Online|Studio|Wavenet|Siri)/i.test(n)) s += 55;
    if (/(Enhanced|Premium)/i.test(n)) s += 42;
    if (/Google/i.test(n)) s += 36;
    if (v.localService === false) s += 20;
    if (ROBOTIC_HINTS.test(n)) s -= 65;

    if (desiredGender === 'female') {
      if (FEMALE_HINTS.test(n)) s += 30;
      else if (MALE_HINTS.test(n)) s -= 28;
    } else if (desiredGender === 'male') {
      if (MALE_HINTS.test(n)) s += 30;
      else if (FEMALE_HINTS.test(n)) s -= 28;
    }
    return s;
  }

  getRankedEnglishVoices() {
    const voices = (this.cachedVoices && this.cachedVoices.length)
      ? this.cachedVoices
      : (typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis.getVoices() : []);
    const en = voices.filter((v) => /^en/i.test(v.lang) && !/(Bells|Boing|Zarvox|Trinoids|Cellos|Organ|Whisper)/i.test(v.name));
    return [...en].sort((a, b) => this._voiceHumanScore(b) - this._voiceHumanScore(a));
  }

  pickHumanVoice(desiredGender) {
    const rawVoices = (this.cachedVoices && this.cachedVoices.length)
      ? this.cachedVoices
      : (typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis.getVoices() : []);
    const allVoices = rawVoices.filter((v) => !/(Bells|Boing|Zarvox|Trinoids|Cellos|Organ|Whisper)/i.test(v.name));
    if (!allVoices.length) return null;

    const targetLang = this.languageCode || 'en-US';
    const baseLang = targetLang.split('-')[0].toLowerCase();

    // Respect approved persona gender/accent if user picked one of the 8 curated options
    let effGender = desiredGender;
    let effLocale = targetLang;
    if (this.customVoiceName && this.customVoiceName !== 'auto') {
      if (/^(leda|despina)/i.test(this.customVoiceName)) effGender = 'female';
      else if (/^(algieba|umbriel)/i.test(this.customVoiceName)) effGender = 'male';
      if (/_uk$/i.test(this.customVoiceName) && baseLang === 'en') effLocale = 'en-GB';
      else if (/_us$/i.test(this.customVoiceName) && baseLang === 'en') effLocale = 'en-US';
    }

    const exactLocalePool = allVoices.filter((v) => (v.lang || '').toLowerCase().replace('_', '-') === effLocale.toLowerCase());
    const langPool = allVoices.filter((v) => (v.lang || '').toLowerCase().startsWith(baseLang));
    const pool = exactLocalePool.length ? exactLocalePool : (langPool.length ? langPool : allVoices);

    const sorted = [...pool].sort((a, b) => this._voiceHumanScore(b, effGender) - this._voiceHumanScore(a, effGender));
    return sorted[0] || pool[0];
  }

  // Natural sentence chunking prevents flat robotic monotone delivery
  _splitIntoNaturalPhrases(text) {
    const clean = String(text).replace(/\s+/g, ' ').trim();
    const parts = clean.match(/[^.!?]+[.!?]*/g) || [clean];
    return parts.map((p) => p.trim()).filter(Boolean);
  }

  // Enqueues narration without cutting off currently playing facts unless interrupt=true
  speak(text, force = false, interrupt = false) {
    if ((!this.voiceEnabled && !force) || !text || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const cleanText = String(text).replace(/\s+/g, ' ').trim();
    if (!cleanText) return;

    if (interrupt) {
      this.stopSpeech();
    } else if (this.speechQueue.some((item) => item.fullText === cleanText)) {
      return;
    }

    const gender = this.voiceMode === 'alternate' ? this.nextGender : this.voiceMode;
    if (this.voiceMode === 'alternate') {
      this.nextGender = this.nextGender === 'female' ? 'male' : 'female';
    }

    this.speechQueue.push({
      fullText: cleanText,
      phrases: this._splitIntoNaturalPhrases(cleanText),
      gender
    });
    if (!this.isSpeaking) {
      this._drainSpeechQueue();
    } else if (this.onSpeechStateChange) {
      this.onSpeechStateChange(true, this.speechQueue.length);
    }
  }

  _drainSpeechQueue() {
    if (this.isSpeaking || !this.speechQueue.length) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    const job = this.speechQueue.shift();
    const chosenVoice = this.pickHumanVoice(job.gender);
    this.isSpeaking = true;
    if (this.onSpeechStateChange) this.onSpeechStateChange(true, this.speechQueue.length);

    let phraseIdx = 0;
    const speakNextPhrase = () => {
      if (!this.isSpeaking) return;
      if (phraseIdx >= job.phrases.length) {
        this.isSpeaking = false;
        if (this.onSpeechStateChange) this.onSpeechStateChange(false, this.speechQueue.length);
        if (this.speechQueue.length > 0) {
          this.speechGapTimer = setTimeout(() => this._drainSpeechQueue(), 580);
        }
        return;
      }

      const phrase = job.phrases[phraseIdx++];
      try {
        const utter = new SpeechSynthesisUtterance(phrase);
        if (chosenVoice) utter.voice = chosenVoice;
        // Keep pitch/rate close to 1.0 so neural voices stay warm and human without DSP artifacts
        utter.rate = 0.96;
        utter.pitch = job.gender === 'male' ? 0.97 : 1.0;
        utter.volume = 0.9;
        utter.onend = () => {
          this.speechGapTimer = setTimeout(speakNextPhrase, 240);
        };
        utter.onerror = () => {
          this.speechGapTimer = setTimeout(speakNextPhrase, 120);
        };
        window.speechSynthesis.speak(utter);
      } catch (_) {
        this.isSpeaking = false;
      }
    };

    speakNextPhrase();
  }

  stopSpeech() {
    this.speechQueue = [];
    this.isSpeaking = false;
    if (this.speechGapTimer) {
      clearTimeout(this.speechGapTimer);
      this.speechGapTimer = null;
    }
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch (_) {}
    if (this.onSpeechStateChange) this.onSpeechStateChange(false, 0);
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
    this.playFeltNote(t.scale[idx], 0.038, 0.9, this.sfxBus, t);
  }

  playGasHarvest() {
    if (!this.collectSfxEnabled || !this.ctx) return;
    const t = this.getCurrentTrack();
    this.playFeltNote(t.scale[0] * 0.5, 0.045, 1.5, this.sfxBus, t);
    setTimeout(() => this.playFeltNote(t.scale[2], 0.032, 1.3, this.sfxBus, t), 120);
  }

  playBlackHoleHarvest() {
    if (!this.collectSfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 1.1);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.08, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 1.25);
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
