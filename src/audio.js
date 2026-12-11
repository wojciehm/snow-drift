/**
 * #17 Zero-Asset Procedural Winter Synthesizer (Web Audio API) & #18 Mobile Micro-Haptics.
 * Generates dry snow crunch, wind gusts, avalanche rumble, crystal chimes,
 * warm celesta Jingle Bells music-box, organic brass sleigh-bell jingles & hooves,
 * Rudolph defrost steam/crumble foley, and optional custom `santa-audio-src` playback.
 */

let lastHapticMs = 0;

// Public-domain Jingle Bells chorus (James Lord Pierpont, 1857) in C major [freqHz, beats, harmonyHz]
const JINGLE_BELLS_MELODY = [
  [659.25, 1.0, 261.63], // E5 + C4
  [659.25, 1.0, 0],      // E5
  [659.25, 2.0, 392.0],  // E5 + G4
  [659.25, 1.0, 261.63], // E5 + C4
  [659.25, 1.0, 0],      // E5
  [659.25, 2.0, 392.0],  // E5 + G4
  [659.25, 1.0, 261.63], // E5 + C4
  [783.99, 1.0, 329.63], // G5 + E4
  [523.25, 1.5, 392.0],  // C5 + G4
  [587.33, 0.5, 0],      // D5
  [659.25, 3.5, 261.63], // E5 + C4
  [0, 0.5, 0],           // breath
  [698.46, 1.0, 349.23], // F5 + F4
  [698.46, 1.0, 0],      // F5
  [698.46, 1.5, 440.0],  // F5 + A4
  [698.46, 0.5, 0],      // F5
  [698.46, 1.0, 261.63], // F5 + C4
  [659.25, 1.0, 392.0],  // E5 + G4
  [659.25, 1.0, 0],      // E5
  [659.25, 0.5, 0],      // E5
  [659.25, 0.5, 0],      // E5
  [659.25, 1.0, 196.0],  // E5 + G3
  [587.33, 1.0, 493.88], // D5 + B4
  [587.33, 1.0, 0],      // D5
  [659.25, 1.0, 392.0],  // E5 + G4
  [587.33, 2.0, 196.0],  // D5 + G3
  [783.99, 2.0, 493.88], // G5 + B4
];

export function triggerMicroHaptic(enabled, ms = 8) {
  if (!enabled || typeof navigator === "undefined" || typeof navigator.vibrate !== "function") {
    return;
  }
  const now = Date.now();
  if (now - lastHapticMs < 95) return;
  lastHapticMs = now;
  try {
    navigator.vibrate(ms);
  } catch (_) {}
}

export class WinterAudioSynth {
  constructor() {
    this.ctx = null;
    this.noiseBuf = null;
    this.brightNoiseBuf = null;
    this.windGain = null;
    this.windFilter = null;
    this.echoIn = null;
    this.enabled = false;
    this.lastCrunchTime = 0;
    this.lastChirpTime = 0;
    this.lastMeltTime = 0;

    // Santa flight music-box + gallop sync state
    this._flightRef = null;
    this._noteIdx = 0;
    this._nextNoteTime = 0;
    this._lastStrideIdx = -1;

    // Optional user-supplied Santa audio sample (santa-audio-src)
    this._customSrcUrl = "";
    this._customBuffer = null;
    this._customLoadingUrl = "";
    this._customNode = null;
    this._customGain = null;
    this._customPan = null;
  }

  setSantaAudioSrc(url) {
    const clean = typeof url === "string" ? url.trim() : "";
    if (clean === this._customSrcUrl) return;
    this._stopCustomSanta(true);
    this._customSrcUrl = clean;
    this._customBuffer = null;
    this._customLoadingUrl = "";
    if (clean && this.enabled && this.ctx) {
      this._ensureCustomBufferLoaded();
    }
  }

  setEnabled(on) {
    this.enabled = Boolean(on);
    if (!this.enabled) {
      this._stopCustomSanta(false);
      if (this.windGain && this.ctx) {
        try {
          this.windGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
        } catch (_) {}
      }
    } else {
      this.unlock();
      if (this._customSrcUrl) {
        this._ensureCustomBufferLoaded();
      }
    }
  }

  unlock() {
    if (!this.enabled || typeof window === "undefined") return false;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
        const sr = this.ctx.sampleRate;
        const len = sr * 2;

        // Warm pink noise buffer (wind, snow crunch, avalanches, hooves)
        this.noiseBuf = this.ctx.createBuffer(1, len, sr);
        const data = this.noiseBuf.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0;
        for (let i = 0; i < len; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99765 * b0 + white * 0.099046;
          b1 = 0.963 * b1 + white * 0.2965164;
          b2 = 0.57 * b2 + white * 1.0526913;
          data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.18;
        }

        // Crisp white noise buffer (metallic brass sleigh-bell jingles & steam hiss)
        this.brightNoiseBuf = this.ctx.createBuffer(1, sr, sr);
        const wData = this.brightNoiseBuf.getChannelData(0);
        for (let i = 0; i < sr; i++) {
          wData[i] = Math.random() * 2 - 1;
        }

        // Shared warm winter hall echo bus for celesta music-box & chimes
        const delay = this.ctx.createDelay(0.6);
        delay.delayTime.value = 0.21;
        const lp = this.ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = 2300;
        const fb = this.ctx.createGain();
        fb.gain.value = 0.28;
        const wet = this.ctx.createGain();
        wet.gain.value = 0.26;
        delay.connect(lp);
        lp.connect(fb);
        fb.connect(delay);
        lp.connect(wet);
        wet.connect(this.ctx.destination);
        this.echoIn = delay;

        // Continuous ambient wind gust node
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        src.loop = true;

        this.windFilter = this.ctx.createBiquadFilter();
        this.windFilter.type = "bandpass";
        this.windFilter.frequency.value = 340;
        this.windFilter.Q.value = 2.8;

        this.windGain = this.ctx.createGain();
        this.windGain.gain.value = 0;

        src.connect(this.windFilter);
        this.windFilter.connect(this.windGain);
        this.windGain.connect(this.ctx.destination);
        src.start();
      } catch (_) {
        this.ctx = null;
        return false;
      }
    }

    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    if (this._customSrcUrl && !this._customBuffer) {
      this._ensureCustomBufferLoaded();
    }
    return Boolean(this.ctx && this.ctx.state === "running");
  }

  _ensureCustomBufferLoaded() {
    const url = this._customSrcUrl;
    if (!url || !this.ctx || typeof fetch !== "function") return;
    if (this._customBuffer || this._customLoadingUrl === url) return;
    this._customLoadingUrl = url;
    fetch(url)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((buf) => (buf && this.ctx ? this.ctx.decodeAudioData(buf) : null))
      .then((decoded) => {
        if (decoded && this._customSrcUrl === url) {
          this._customBuffer = decoded;
        }
      })
      .catch(() => {
        // Gracefully fall back to built-in Web Audio synthesis
      });
  }

  _startCustomSanta(pan) {
    if (!this.ctx || !this._customBuffer || this._customNode) return false;
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = this._customBuffer;
      src.loop = true;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.32, this.ctx.currentTime + 0.35);

      if (typeof this.ctx.createStereoPanner === "function") {
        const panner = this.ctx.createStereoPanner();
        panner.pan.value = Math.max(-1, Math.min(1, pan || 0));
        src.connect(gain);
        gain.connect(panner);
        panner.connect(this.ctx.destination);
        this._customPan = panner;
      } else {
        src.connect(gain);
        gain.connect(this.ctx.destination);
        this._customPan = null;
      }

      src.start(this.ctx.currentTime);
      this._customNode = src;
      this._customGain = gain;
      return true;
    } catch (_) {
      return false;
    }
  }

  _stopCustomSanta(immediate = false) {
    const node = this._customNode;
    const gain = this._customGain;
    this._customNode = null;
    this._customGain = null;
    this._customPan = null;
    if (!node) return;
    try {
      if (!immediate && gain && this.ctx && this.ctx.state === "running") {
        const now = this.ctx.currentTime;
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
        gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.28);
        node.stop(now + 0.3);
      } else {
        node.stop();
      }
    } catch (_) {}
  }

  _panNode(panVal) {
    if (!this.ctx) return null;
    if (typeof this.ctx.createStereoPanner === "function") {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, panVal || 0));
      p.connect(this.ctx.destination);
      return p;
    }
    return this.ctx.destination;
  }

  stepAmbient(windCurrent, santaFlight, viewportW) {
    if (!this.enabled || !this.ctx || this.ctx.state !== "running") return;

    const now = this.ctx.currentTime;
    const absW = Math.abs(windCurrent);
    const targetGain = Math.min(0.055, absW * 0.014);
    const targetFreq = 260 + Math.min(680, absW * 185);

    this.windGain.gain.setTargetAtTime(targetGain, now, 0.12);
    this.windFilter.frequency.setTargetAtTime(targetFreq, now, 0.15);

    const santaVisible = Boolean(
      santaFlight &&
        !santaFlight.done &&
        santaFlight.x > -90 &&
        santaFlight.x < viewportW + 90
    );

    if (!santaVisible) {
      if (this._customNode) this._stopCustomSanta(false);
      if (!santaFlight || santaFlight.done) {
        this._flightRef = null;
      }
      return;
    }

    const normX = Math.max(0, Math.min(1, santaFlight.x / Math.max(1, viewportW)));
    const pan = normX * 2 - 1;
    // Smooth distance envelope: fades in softly at screen edge, peaks at center, fades out on exit
    const distEnv = Math.max(0.18, Math.sin(normX * Math.PI));

    if (this._flightRef !== santaFlight) {
      this._flightRef = santaFlight;
      this._noteIdx = 0;
      this._nextNoteTime = now + 0.05;
      this._lastStrideIdx = Math.floor((santaFlight.gallopPhase || 0) / Math.PI);
      if (this._customSrcUrl) {
        this._ensureCustomBufferLoaded();
      }
    }

    // 1. Optional custom audio sample (santa-audio-src) with stereo pan & distance envelope
    if (this._customSrcUrl && this._customBuffer) {
      if (!this._customNode) {
        this._startCustomSanta(pan);
      }
      if (this._customPan) {
        this._customPan.pan.setTargetAtTime(pan, now, 0.06);
      }
      if (this._customGain) {
        this._customGain.gain.setTargetAtTime(0.32 * distEnv, now, 0.08);
      }
    } else {
      // 2. Built-in musical Santa soundscape: warm Celesta Jingle Bells + brass jingles + soft hooves
      if (now >= this._nextNoteTime) {
        const [freq, beats, harm] =
          JINGLE_BELLS_MELODY[this._noteIdx % JINGLE_BELLS_MELODY.length];
        const spd = Math.max(0.5, Math.min(2.2, santaFlight.speedMult || 1));
        const beatSec = Math.max(0.22, Math.min(0.4, 0.34 / Math.pow(spd, 0.25)));
        if (freq > 0) {
          this.playCelestaNote(freq, harm, pan, distEnv, beats * beatSec);
        }
        this._nextNoteTime = now + beats * beatSec;
        this._noteIdx++;
      }

      // Organic brass sleigh-bell jingles & subtle snow hooves synced to reindeer gallop stride
      const strideIdx = Math.floor((santaFlight.gallopPhase || 0) / Math.PI);
      if (strideIdx !== this._lastStrideIdx) {
        this._lastStrideIdx = strideIdx;
        const accent = strideIdx % 2 === 0;
        this.playSleighJingle(pan, distEnv * (accent ? 1.0 : 0.58));
        if (accent) {
          this.playHoofStep(pan, distEnv);
        }
      }
    }

    // 3. Rudolph thermal plow steam hiss / mole-tunnel snow crumble foley
    if (
      santaFlight.defrost &&
      santaFlight.defrost !== "off" &&
      (santaFlight.meltingNow || 0) > 0.22 &&
      now - this.lastMeltTime > 0.14
    ) {
      this.lastMeltTime = now;
      this.playRudolphFoley(pan, santaFlight.defrost === "plow", distEnv);
    }
  }

  playCelestaNote(freq, harmonyFreq = 0, pan = 0, level = 1, durSec = 0.45) {
    if (!this.enabled || !this.ctx || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    const dest = this._panNode(pan);
    const decay = Math.max(0.32, Math.min(0.95, durSec * 1.45));

    const playVoice = (f, vol, dec, addTine) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.009);
      gain.gain.exponentialRampToValueAtTime(0.0004, now + dec);
      osc.connect(gain);
      gain.connect(dest);
      if (this.echoIn) gain.connect(this.echoIn);
      osc.start(now);
      osc.stop(now + dec + 0.02);

      // Delicate music-box tine overtone (soft 2nd harmonic with quick shimmer decay)
      if (addTine) {
        const over = this.ctx.createOscillator();
        const oGain = this.ctx.createGain();
        over.type = "sine";
        over.frequency.setValueAtTime(f * 2, now);
        oGain.gain.setValueAtTime(0.0001, now);
        oGain.gain.linearRampToValueAtTime(vol * 0.2, now + 0.005);
        oGain.gain.exponentialRampToValueAtTime(0.0003, now + 0.14);
        over.connect(oGain);
        oGain.connect(dest);
        over.start(now);
        over.stop(now + 0.16);
      }
    };

    playVoice(freq, 0.044 * level, decay, true);
    if (harmonyFreq > 0) {
      playVoice(harmonyFreq, 0.018 * level, decay * 0.9, false);
    }
  }

  playSleighJingle(pan = 0, level = 1) {
    if (!this.enabled || !this.ctx || this.ctx.state !== "running" || !this.brightNoiseBuf) {
      return;
    }
    const now = this.ctx.currentTime;
    const dest = this._panNode(pan);
    // Cluster of 5 micro-scattered high-frequency metallic noise grains (realistic harness jingles)
    const freqs = [6200, 7450, 8600, 9700, 10800];
    for (let i = 0; i < freqs.length; i++) {
      const t0 = now + i * 0.008 + Math.random() * 0.012;
      const src = this.ctx.createBufferSource();
      src.buffer = this.brightNoiseBuf;

      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = freqs[i] * (0.94 + Math.random() * 0.12);
      bp.Q.value = 6.5;

      const gain = this.ctx.createGain();
      const peak = (0.011 + Math.random() * 0.006) * level;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(peak, t0 + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0003, t0 + 0.042);

      src.connect(bp);
      bp.connect(gain);
      gain.connect(dest);
      src.start(t0, Math.random() * 0.6, 0.05);
    }
  }

  playHoofStep(pan = 0, level = 1) {
    if (!this.enabled || !this.ctx || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    const dest = this._panNode(pan);
    // Double soft muffled hoofbeat (ta-dum)
    for (let k = 0; k < 2; k++) {
      const t0 = now + k * 0.068;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(k === 0 ? 125 : 105, t0);
      osc.frequency.exponentialRampToValueAtTime(48, t0 + 0.042);
      gain.gain.setValueAtTime(0.018 * level * (k === 0 ? 1 : 0.7), t0);
      gain.gain.exponentialRampToValueAtTime(0.0004, t0 + 0.046);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.05);
    }
  }

  playRudolphFoley(pan = 0, isPlow = true, level = 1) {
    if (!this.enabled || !this.ctx || this.ctx.state !== "running") return;
    const buf = isPlow ? this.brightNoiseBuf : this.noiseBuf;
    if (!buf) return;
    const now = this.ctx.currentTime;
    const dest = this._panNode(pan);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const flt = this.ctx.createBiquadFilter();
    flt.type = "bandpass";
    flt.frequency.value = isPlow ? 2800 : 420;
    flt.Q.value = isPlow ? 1.6 : 1.2;

    const gain = this.ctx.createGain();
    const vol = (isPlow ? 0.016 : 0.032) * level;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0004, now + 0.16);

    src.connect(flt);
    flt.connect(gain);
    gain.connect(dest);
    src.start(now, Math.random() * 0.5, 0.18);
  }

  playCrunch(pan = 0, intensity = 1) {
    if (!this.enabled || !this.ctx || this.ctx.state !== "running" || !this.noiseBuf) return;
    const now = this.ctx.currentTime;
    if (now - this.lastCrunchTime < 0.055) return;
    this.lastCrunchTime = now;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.playbackRate.value = 1.2 + Math.random() * 0.5;

    const hp = this.ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 1550;

    const gain = this.ctx.createGain();
    const vol = Math.min(0.08, 0.032 * intensity);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.048);

    const dest = this._panNode(pan);
    src.connect(hp);
    hp.connect(gain);
    gain.connect(dest);
    src.start(now, Math.random() * 1.2, 0.055);
  }

  playAvalanche(pan = 0) {
    if (!this.enabled || !this.ctx || this.ctx.state !== "running" || !this.noiseBuf) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;

    const lp = this.ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(190, now);
    lp.frequency.exponentialRampToValueAtTime(65, now + 0.38);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    const dest = this._panNode(pan);
    src.connect(lp);
    lp.connect(gain);
    gain.connect(dest);
    src.start(now, Math.random() * 0.8, 0.45);
  }

  playChime(pan = 0, high = false) {
    if (!this.enabled || !this.ctx || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    const freqs = high ? [1760, 2637] : [1174.66, 1567.98, 2349.32];
    const dest = this._panNode(pan);

    for (let i = 0; i < freqs.length; i++) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freqs[i], now + i * 0.03);
      gain.gain.setValueAtTime(0.032, now + i * 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + i * 0.03 + 0.28);
      osc.connect(gain);
      gain.connect(dest);
      if (this.echoIn) gain.connect(this.echoIn);
      osc.start(now + i * 0.03);
      osc.stop(now + i * 0.03 + 0.3);
    }
  }

  playBirdChirp(pan = 0) {
    if (!this.enabled || !this.ctx || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    if (now - this.lastChirpTime < 0.22) return;
    this.lastChirpTime = now;

    const dest = this._panNode(pan);
    for (let n = 0; n < 2; n++) {
      const t0 = now + n * 0.055;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(2850 + n * 320, t0);
      osc.frequency.exponentialRampToValueAtTime(3950 + n * 280, t0 + 0.038);
      gain.gain.setValueAtTime(0.024, t0);
      gain.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.042);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.045);
    }
  }

  destroy() {
    this._stopCustomSanta(true);
    if (this.ctx) {
      try {
        this.ctx.close();
      } catch (_) {}
      this.ctx = null;
    }
    this.noiseBuf = null;
    this.brightNoiseBuf = null;
    this.windGain = null;
    this.windFilter = null;
    this.echoIn = null;
    this._flightRef = null;
    this._customBuffer = null;
    this._customLoadingUrl = "";
    this.lastCrunchTime = 0;
    this.lastChirpTime = 0;
    this.lastMeltTime = 0;
  }
}
