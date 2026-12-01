// audio.js — every sound in STAR SALVAGE, synthesised live with WebAudio.
// No audio files, no network: each effect is a small oscillator/noise recipe.
// The context is created lazily on the first user gesture (browsers block
// audio before one), and every call is guarded so a missing context —
// screenshots, headless runs — can never break the game.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (ctx !== null) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
    } catch (err) {
      ctx = null;
    }
    return ctx;
  }

  // Resume (and create) the context from a user gesture.
  function unlock() {
    const c = ensure();
    if (c !== null && c.state === 'suspended') c.resume().catch(() => {});
  }

  // A short oscillator blip: frequency slides from `from` to `to`.
  function blip({ type = 'sine', from = 440, to = 440, duration = 0.12, volume = 0.5, when = 0 }) {
    const c = ensure();
    if (c === null || master === null || muted) return;
    try {
      const t0 = c.currentTime + when;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(from, t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + duration);
      gain.gain.setValueAtTime(volume, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t0);
      osc.stop(t0 + duration + 0.02);
    } catch (err) {
      /* a failed blip must never stop the game */
    }
  }

  // Filtered noise burst: the crunch of an explosion or a rock splitting.
  function noise({ duration = 0.3, volume = 0.5, lowpass = 1200, when = 0 }) {
    const c = ensure();
    if (c === null || master === null || muted) return;
    try {
      const t0 = c.currentTime + when;
      const len = Math.max(1, Math.floor(c.sampleRate * duration));
      const buffer = c.createBuffer(1, len, c.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = c.createBufferSource();
      src.buffer = buffer;
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      const gain = c.createGain();
      gain.gain.setValueAtTime(volume, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start(t0);
    } catch (err) {
      /* a failed burst must never stop the game */
    }
  }

  return {
    unlock,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    // Harpoon launch: a short bright zap.
    shoot() {
      blip({ type: 'square', from: 880, to: 220, duration: 0.09, volume: 0.25 });
    },
    // Cargo grabbed: a warm two-note chime, higher with the combo.
    pickup(combo = 1) {
      const base = 520 + Math.min(combo, 5) * 60;
      blip({ type: 'sine', from: base, to: base, duration: 0.1, volume: 0.4 });
      blip({ type: 'sine', from: base * 1.5, to: base * 1.5, duration: 0.14, volume: 0.35, when: 0.07 });
    },
    // Golden pod: a little arpeggio.
    golden() {
      [660, 880, 1320].forEach((f, i) => blip({ type: 'triangle', from: f, to: f, duration: 0.12, volume: 0.35, when: i * 0.06 }));
    },
    // Rock split by a bolt: crunch plus a low thud.
    rockBreak() {
      noise({ duration: 0.22, volume: 0.4, lowpass: 900 });
      blip({ type: 'sine', from: 160, to: 50, duration: 0.2, volume: 0.4 });
    },
    // Near miss: a quick rising whistle — the reward for flying close.
    nearMiss() {
      blip({ type: 'sine', from: 700, to: 1400, duration: 0.16, volume: 0.3 });
    },
    // Hull hit: a heavy boom and a falling tone.
    explosion() {
      noise({ duration: 0.5, volume: 0.7, lowpass: 700 });
      blip({ type: 'sawtooth', from: 220, to: 40, duration: 0.45, volume: 0.5 });
    },
    // Wave cleared: a bright major climb.
    waveClear() {
      [523, 659, 784, 1047].forEach((f, i) => blip({ type: 'triangle', from: f, to: f, duration: 0.16, volume: 0.35, when: i * 0.09 }));
    },
    // Game over: three slow descending notes.
    gameOver() {
      [392, 311, 233].forEach((f, i) => blip({ type: 'triangle', from: f, to: f * 0.94, duration: 0.4, volume: 0.4, when: i * 0.22 }));
    },
    // Title start: a single hopeful ping.
    start() {
      blip({ type: 'sine', from: 440, to: 880, duration: 0.18, volume: 0.4 });
    },
  };
}
