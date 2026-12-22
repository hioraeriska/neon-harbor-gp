// Neon Harbor GP — synthesized audio. No audio files: every sound is
// built from oscillators and filtered noise at runtime.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, dur, type = 'sine', vol = 0.25, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain); gain.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol = 0.2, freq = 900, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = freq; filter.Q.value = 0.8;
    const gain = this.ctx.createGain(); gain.gain.value = vol;
    src.connect(filter); filter.connect(gain); gain.connect(this.master);
    src.start(t0);
  }

  startEngine() {
    if (!this.ctx || this.engineOsc) return;
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.0;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 700;
    this.engineOsc.connect(filter); filter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc.start();
  }

  setEngine(speedRatio, boosting) {
    if (!this.engineOsc) return;
    const t = this.ctx.currentTime;
    this.engineOsc.frequency.setTargetAtTime(55 + speedRatio * 165 + (boosting ? 40 : 0), t, 0.08);
    this.engineGain.gain.setTargetAtTime(this.muted ? 0 : 0.035 + speedRatio * 0.05, t, 0.1);
  }

  stopEngine() {
    if (this.engineOsc) { try { this.engineOsc.stop(); } catch (e) { /* already stopped */ } }
    this.engineOsc = null; this.engineGain = null;
  }

  countBeep(final) { this.tone(final ? 880 : 440, final ? 0.45 : 0.18, 'square', 0.18); }
  pickup() { this.tone(660, 0.09, 'sine', 0.22); this.tone(990, 0.12, 'sine', 0.22, null, 0.07); }
  rouletteTick() { this.tone(1200, 0.04, 'square', 0.07); }
  boost() { this.noise(0.5, 0.28, 1400); this.tone(300, 0.45, 'sawtooth', 0.12, 900); }
  drift() { this.noise(0.16, 0.1, 2200); }
  bump() { this.tone(120, 0.16, 'triangle', 0.3, 60); this.noise(0.12, 0.18, 500); }
  spin() { this.tone(700, 0.55, 'sine', 0.22, 180); }
  shieldUp() { this.tone(520, 0.25, 'sine', 0.2, 1040); }
  starJingle() { [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.2, null, i * 0.09)); }
  seeker() { this.tone(1500, 0.3, 'sine', 0.16, 700); this.noise(0.25, 0.12, 2600); }
  lap() { this.tone(587, 0.14, 'triangle', 0.22); this.tone(880, 0.22, 'triangle', 0.22, null, 0.12); }
  fanfare() {
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) =>
      this.tone(f, 0.28, 'triangle', 0.24, null, i * 0.16));
    this.noise(0.7, 0.1, 3200, 0.2);
  }
}
