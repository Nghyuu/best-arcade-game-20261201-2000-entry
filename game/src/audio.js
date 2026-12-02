// VEIN RUSH — audio.js
// All sound is synthesized with WebAudio: no audio files, no network.
// The context is created lazily on the first user gesture (browsers block
// audio before one) and every effect is a short oscillator/noise burst.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
  }

  /** Create the context. Call from a user gesture (click / keydown). */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.22;
    this.master.connect(this.ctx.destination);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.22;
    return this.muted;
  }

  _tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  _noise(dur, vol, lowFreq) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  /** Nugget pickup: a bright blip whose pitch climbs with the combo. */
  pickup(combo) {
    const base = 520 + Math.min(combo, 5) * 90;
    this._tone(base, 0.12, 'sine', 0.5, base * 1.6);
    this._tone(base * 2, 0.08, 'triangle', 0.18, base * 2.4);
  }

  /** Golden nugget: a quick rising fanfare arpeggio. */
  golden() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((f, i) => {
      setTimeout(() => this._tone(f, 0.22, 'triangle', 0.45), i * 70);
    });
    setTimeout(() => this._tone(1319, 0.3, 'sine', 0.3), 300);
  }

  /** Boulder crash: a low thud plus a burst of rubble noise. */
  crash() {
    this._tone(90, 0.35, 'sine', 0.9, 38);
    this._noise(0.28, 0.7, 900);
  }

  /** Rail-switch click. */
  click() {
    this._tone(340, 0.05, 'square', 0.16, 260);
  }

  /** New wave: a two-note chime. */
  waveUp() {
    this._tone(392, 0.16, 'triangle', 0.35);
    setTimeout(() => this._tone(587, 0.24, 'triangle', 0.35), 110);
  }

  /** Game over: a short descending phrase. */
  gameOver() {
    const notes = [392, 330, 262, 196];
    notes.forEach((f, i) => {
      setTimeout(() => this._tone(f, 0.3, 'triangle', 0.4), i * 160);
    });
  }
}
