/**
 * Offline-ready Web Audio API sound engine for the Brand Launch & Tiger Roar.
 * Zero external audio assets required — works instantaneously even with no internet.
 */
class RoarAudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.compressor = null;
    this.reverbNode = null;
    this.noiseBuffer = null;
    this.chargeNodes = null;
    this.muted = false;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(18, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.004, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.22, this.ctx.currentTime);

      this.master = this.ctx.createGain();
      this.master.gain.setValueAtTime(this.muted ? 0 : 0.92, this.ctx.currentTime);

      this.reverbNode = this.createReverb(1.85, 2.8);
      const reverbWet = this.ctx.createGain();
      reverbWet.gain.setValueAtTime(0.32, this.ctx.currentTime);

      this.compressor.connect(this.master);
      this.compressor.connect(this.reverbNode);
      this.reverbNode.connect(reverbWet);
      reverbWet.connect(this.master);
      this.master.connect(this.ctx.destination);

      this.noiseBuffer = this.createNoiseBuffer(3.5);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  unlock() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    // Silent warm-up buffer for iOS Safari audio unlock
    try {
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
    } catch (_) {
      // Ignore
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.92, this.ctx.currentTime, 0.03);
    }
  }

  createNoiseBuffer(durationSec) {
    const sampleRate = this.ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  createReverb(duration, decay) {
    const sampleRate = this.ctx.sampleRate;
    const length = Math.floor(sampleRate * duration);
    const impulse = this.ctx.createBuffer(2, length, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const channelData = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        channelData[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
      }
    }
    const convolver = this.ctx.createConvolver();
    convolver.buffer = impulse;
    return convolver;
  }

  playBiometricLock() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Crisp futuristic two-step lock ping
    [523.25, 783.99, 1046.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.16, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
      osc.connect(gain);
      gain.connect(this.compressor);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  playChargedChime() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [587.33, 880, 1174.66].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.04;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      osc.connect(gain);
      gain.connect(this.compressor);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }

  startChargeHum() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.stopChargeHum(true);

    const now = ctx.currentTime;
    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0.0001, now);
    bus.gain.linearRampToValueAtTime(0.32, now + 0.25);
    bus.connect(this.compressor);

    const subOsc = ctx.createOscillator();
    subOsc.type = 'sawtooth';
    subOsc.frequency.setValueAtTime(52, now);

    const fifthOsc = ctx.createOscillator();
    fifthOsc.type = 'triangle';
    fifthOsc.frequency.setValueAtTime(78, now);

    const shimmerOsc = ctx.createOscillator();
    shimmerOsc.type = 'sine';
    shimmerOsc.frequency.setValueAtTime(220, now);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(180, now);
    filter.Q.setValueAtTime(4.5, now);

    const subGain = ctx.createGain();
    subGain.gain.value = 0.5;
    const fifthGain = ctx.createGain();
    fifthGain.gain.value = 0.35;
    const shimmerGain = ctx.createGain();
    shimmerGain.gain.value = 0.14;

    subOsc.connect(subGain);
    fifthOsc.connect(fifthGain);
    subGain.connect(filter);
    fifthGain.connect(filter);
    filter.connect(bus);

    shimmerOsc.connect(shimmerGain);
    shimmerGain.connect(bus);

    subOsc.start(now);
    fifthOsc.start(now);
    shimmerOsc.start(now);

    this.chargeNodes = { bus, subOsc, fifthOsc, shimmerOsc, filter };
  }

  updateChargeHum(progress) {
    if (!this.chargeNodes || !this.ctx) return;
    const p = Math.max(0, Math.min(1, progress));
    const now = this.ctx.currentTime;
    const { subOsc, fifthOsc, shimmerOsc, filter, bus } = this.chargeNodes;

    subOsc.frequency.setTargetAtTime(52 + p * 68, now, 0.06);
    fifthOsc.frequency.setTargetAtTime(78 + p * 102, now, 0.06);
    shimmerOsc.frequency.setTargetAtTime(220 + p * 660, now, 0.06);
    filter.frequency.setTargetAtTime(180 + p * 1650, now, 0.06);
    bus.gain.setTargetAtTime(0.24 + p * 0.28, now, 0.06);
  }

  stopChargeHum(immediate = false) {
    if (!this.chargeNodes || !this.ctx) return;
    const now = this.ctx.currentTime;
    const { bus, subOsc, fifthOsc, shimmerOsc } = this.chargeNodes;
    const stopDelay = immediate ? 0.03 : 0.18;
    try {
      bus.gain.cancelScheduledValues(now);
      bus.gain.setTargetAtTime(0.0001, now, immediate ? 0.01 : 0.045);
      subOsc.stop(now + stopDelay);
      fifthOsc.stop(now + stopDelay);
      shimmerOsc.stop(now + stopDelay);
    } catch (_) {
      // Ignore already stopped
    }
    this.chargeNodes = null;
  }

  playTigerRoar() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.stopChargeHum(true);

    const now = ctx.currentTime;
    const duration = 3.1;

    // 1. Sub-impact cinematic boom when hand lifts off
    const boomOsc = ctx.createOscillator();
    const boomGain = ctx.createGain();
    boomOsc.type = 'sine';
    boomOsc.frequency.setValueAtTime(128, now);
    boomOsc.frequency.exponentialRampToValueAtTime(34, now + 0.55);
    boomGain.gain.setValueAtTime(0.001, now);
    boomGain.gain.linearRampToValueAtTime(0.75, now + 0.02);
    boomGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);
    boomOsc.connect(boomGain);
    boomGain.connect(this.compressor);
    boomOsc.start(now);
    boomOsc.stop(now + 0.9);

    // 2. Vocal-cord flutter LFO (gives the guttural big-cat rasp)
    const flutterLfo = ctx.createOscillator();
    flutterLfo.type = 'sawtooth';
    flutterLfo.frequency.setValueAtTime(34, now);
    flutterLfo.frequency.linearRampToValueAtTime(24, now + 1.8);
    flutterLfo.frequency.linearRampToValueAtTime(16, now + duration);

    const flutterFmGain = ctx.createGain();
    flutterFmGain.gain.setValueAtTime(24, now);
    flutterFmGain.gain.linearRampToValueAtTime(10, now + duration);

    // 3. Dual detuned throat oscillators
    const throatA = ctx.createOscillator();
    const throatB = ctx.createOscillator();
    throatA.type = 'sawtooth';
    throatB.type = 'sawtooth';

    // Realistic roar pitch envelope: aggressive rise, roaring peak, deep menacing tail
    [throatA, throatB].forEach((osc, i) => {
      const detuneFactor = i === 0 ? 1 : 1.018;
      osc.frequency.setValueAtTime(92 * detuneFactor, now);
      osc.frequency.exponentialRampToValueAtTime(148 * detuneFactor, now + 0.16);
      osc.frequency.exponentialRampToValueAtTime(126 * detuneFactor, now + 0.72);
      osc.frequency.exponentialRampToValueAtTime(76 * detuneFactor, now + 1.85);
      osc.frequency.exponentialRampToValueAtTime(46 * detuneFactor, now + duration);
    });

    flutterLfo.connect(flutterFmGain);
    flutterFmGain.connect(throatA.frequency);
    flutterFmGain.connect(throatB.frequency);

    // 4. Formant filters for open-jaw tiger mouth resonance
    const formant1 = ctx.createBiquadFilter();
    formant1.type = 'bandpass';
    formant1.frequency.setValueAtTime(420, now);
    formant1.frequency.linearRampToValueAtTime(520, now + 0.25);
    formant1.frequency.linearRampToValueAtTime(240, now + 2.4);
    formant1.Q.setValueAtTime(2.6, now);

    const formant2 = ctx.createBiquadFilter();
    formant2.type = 'bandpass';
    formant2.frequency.setValueAtTime(980, now);
    formant2.frequency.linearRampToValueAtTime(1180, now + 0.22);
    formant2.frequency.linearRampToValueAtTime(560, now + 2.4);
    formant2.Q.setValueAtTime(3.2, now);

    // Low-end chest body
    const chestFilter = ctx.createBiquadFilter();
    chestFilter.type = 'lowpass';
    chestFilter.frequency.setValueAtTime(340, now);
    chestFilter.frequency.linearRampToValueAtTime(180, now + duration);

    // 5. Saturation waveshaper for ferocious growl grit
    const shaper = ctx.createWaveShaper();
    shaper.curve = this.makeDistortionCurve(45);
    shaper.oversample = '2x';

    // 6. Breathy snarl noise layer
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = this.noiseBuffer;
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.setValueAtTime(1100, now);
    noiseFilter.frequency.linearRampToValueAtTime(1450, now + 0.25);
    noiseFilter.frequency.linearRampToValueAtTime(480, now + duration);
    noiseFilter.Q.setValueAtTime(1.1, now);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.001, now);
    noiseGain.gain.linearRampToValueAtTime(0.68, now + 0.14);
    noiseGain.gain.setValueAtTime(0.62, now + 0.65);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    // Master roar envelope
    const roarBus = ctx.createGain();
    roarBus.gain.setValueAtTime(0.001, now);
    roarBus.gain.linearRampToValueAtTime(0.95, now + 0.12);
    roarBus.gain.setValueAtTime(0.88, now + 0.7);
    roarBus.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    throatA.connect(shaper);
    throatB.connect(shaper);
    shaper.connect(formant1);
    shaper.connect(formant2);
    shaper.connect(chestFilter);

    const f1Gain = ctx.createGain();
    f1Gain.gain.value = 0.9;
    const f2Gain = ctx.createGain();
    f2Gain.gain.value = 0.55;
    const chestGain = ctx.createGain();
    chestGain.gain.value = 0.7;

    formant1.connect(f1Gain);
    formant2.connect(f2Gain);
    chestFilter.connect(chestGain);

    f1Gain.connect(roarBus);
    f2Gain.connect(roarBus);
    chestGain.connect(roarBus);

    noiseSrc.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(roarBus);

    roarBus.connect(this.compressor);

    flutterLfo.start(now);
    throatA.start(now);
    throatB.start(now);
    noiseSrc.start(now);

    flutterLfo.stop(now + duration + 0.05);
    throatA.stop(now + duration + 0.05);
    throatB.stop(now + duration + 0.05);
    noiseSrc.stop(now + duration + 0.05);
  }

  makeDistortionCurve(amount) {
    const k = typeof amount === 'number' ? amount : 50;
    const nSamples = 44100;
    const curve = new Float32Array(nSamples);
    const deg = Math.PI / 180;
    for (let i = 0; i < nSamples; ++i) {
      const x = (i * 2) / nSamples - 1;
      curve[i] = ((3 + k) * x * 20 * deg) / (Math.PI + k * Math.abs(x));
    }
    return curve;
  }
}

window.RoarAudioEngine = RoarAudioEngine;
