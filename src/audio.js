/**
 * #17 Zero-Asset Procedural Winter Synthesizer (Web Audio API) & #18 Mobile Micro-Haptics.
 * Generates dry snow crunch, wind gusts, avalanche rumble, crystal chimes, and
 * stereo-panned Doppler sleigh bells with 0 external audio files.
 */

let lastHapticMs = 0;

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
    this.windGain = null;
    this.windFilter = null;
    this.enabled = false;
    this.lastCrunchTime = 0;
    this.lastChirpTime = 0;
    this.bellTick = 0;
  }

  setEnabled(on) {
    this.enabled = Boolean(on);
    if (!this.enabled && this.windGain && this.ctx) {
      try {
        this.windGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      } catch (_) {}
    } else if (this.enabled) {
      this.unlock();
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
    return Boolean(this.ctx && this.ctx.state === "running");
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

    // Stereo-panned sleigh bells when Santa flies across viewport!
    if (santaFlight && !santaFlight.done && santaFlight.x > -80 && santaFlight.x < viewportW + 80) {
      this.bellTick++;
      const cadence = santaFlight.speedMult >= 5 ? 5 : 10;
      if (this.bellTick % cadence === 0) {
        const pan = (santaFlight.x / Math.max(1, viewportW)) * 2 - 1;
        const doppler = 1 + (santaFlight.dir * (0.5 - santaFlight.x / Math.max(1, viewportW))) * 0.08;
        this.playSleighBell(pan, doppler);
      }
    }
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
      osc.start(now + i * 0.03);
      osc.stop(now + i * 0.03 + 0.3);
    }
  }

  playSleighBell(pan = 0, doppler = 1) {
    if (!this.enabled || !this.ctx || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    const dest = this._panNode(pan);
    const freqs = [2637 * doppler, 3520 * doppler, 4698 * doppler];

    for (let i = 0; i < freqs.length; i++) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.value = freqs[i];
      gain.gain.setValueAtTime(0.014, now);
      gain.gain.exponentialRampToValueAtTime(0.0004, now + 0.09);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.095);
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
    if (this.ctx) {
      try {
        this.ctx.close();
      } catch (_) {}
      this.ctx = null;
    }
    this.noiseBuf = null;
    this.windGain = null;
    this.windFilter = null;
    this.lastCrunchTime = 0;
    this.lastChirpTime = 0;
  }
}
