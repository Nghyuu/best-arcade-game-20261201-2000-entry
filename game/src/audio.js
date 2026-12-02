// All sound is synthesized with WebAudio — short oscillator blips, no audio
// files, no network. The context is created on the first user gesture (a
// browser rule), so every method below is a no-op until then. A quiet bass
// line loops under play; it is scheduled a bar ahead, never with setInterval.
export function createAudio() {
  let ctx = null;
  let master = null;
  let musicTimer = null;
  let nextNoteTime = 0;
  let noteIndex = 0;
  // A minor-key bass walk, one note per beat at 112 BPM.
  const BASS = [110, 0, 130.81, 0, 98, 0, 146.83, 0, 110, 0, 130.81, 0, 164.81, 146.83, 130.81, 98];
  const BEAT = 60 / 112;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
    } catch {
      return false;
    }
    return true;
  }

  /** Call from any click / key press so sound is allowed afterwards. */
  function unlock() {
    if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || ctx.state !== 'playing') return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function scheduleBass() {
    if (!ctx) return;
    while (nextNoteTime < ctx.currentTime + 0.4) {
      const freq = BASS[noteIndex % BASS.length];
      if (freq > 0) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, nextNoteTime);
        gain.gain.linearRampToValueAtTime(0.07, nextNoteTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, nextNoteTime + BEAT * 0.95);
        osc.connect(gain);
        gain.connect(master);
        osc.start(nextNoteTime);
        osc.stop(nextNoteTime + BEAT);
      }
      nextNoteTime += BEAT;
      noteIndex += 1;
    }
  }

  return {
    unlock,
    paddle() { tone(220, 0.07, 'square', 0.12, 330); },
    wall() { tone(160, 0.05, 'square', 0.07); },
    /** Pitch climbs with the combo, so a hot streak sounds hot. */
    brick(combo) {
      const step = Math.min(combo, 12);
      tone(440 * Math.pow(1.0595, step), 0.09, 'sine', 0.16, 660 * Math.pow(1.0595, step));
    },
    laser() { tone(880, 0.08, 'sawtooth', 0.1, 220); },
    power() {
      tone(523, 0.09, 'sine', 0.15);
      setTimeout(() => tone(784, 0.12, 'sine', 0.15), 70);
    },
    life() { tone(660, 0.3, 'sine', 0.16, 110); },
    wave() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.14, 'triangle', 0.15), i * 90));
    },
    over() {
      [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.16), i * 160));
    },
    startMusic() {
      if (!ensure() || musicTimer !== null) return;
      nextNoteTime = ctx.currentTime + 0.05;
      noteIndex = 0;
      musicTimer = setInterval(scheduleBass, 120);
    },
    stopMusic() {
      if (musicTimer !== null) {
        clearInterval(musicTimer);
        musicTimer = null;
      }
    },
  };
}
