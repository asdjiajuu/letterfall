// LETTERFALL — synthesized WebAudio SFX. No audio files: every sound is
// an oscillator (or filtered noise for the bomb) built on first use.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      return null;
    }
    return ctx;
  }

  function tone(freq, dur, type = 'sine', vol = 0.16, when = 0, slideTo = null) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    try {
      if (ac.state === 'suspended') void ac.resume();
      const t0 = ac.currentTime + when;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain).connect(ac.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch {
      // Headless / no-audio environments: stay silent, never throw.
    }
  }

  function noise(dur, vol = 0.2, freq = 800) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    try {
      if (ac.state === 'suspended') void ac.resume();
      const t0 = ac.currentTime;
      const len = Math.max(1, Math.floor(ac.sampleRate * dur));
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ac.createBufferSource();
      src.buffer = buf;
      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = freq;
      const gain = ac.createGain();
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(filter).connect(gain).connect(ac.destination);
      src.start(t0);
    } catch {
      // Silent fallback.
    }
  }

  return {
    unlock() {
      ensure();
    },
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    // Pitch climbs with the combo so streaks sound like they climb.
    catch(combo) {
      const base = 520 + Math.min(combo, 12) * 28;
      tone(base, 0.12, 'sine', 0.18);
      tone(base * 1.5, 0.1, 'sine', 0.1, 0.03);
    },
    wrong() {
      tone(180, 0.22, 'sawtooth', 0.14, 0, 110);
    },
    bomb() {
      noise(0.35, 0.25, 500);
      tone(90, 0.3, 'sine', 0.2, 0, 45);
    },
    complete() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, 'triangle', 0.16, i * 0.07));
    },
    miss() {
      tone(320, 0.18, 'sine', 0.12, 0, 190);
    },
    tick() {
      tone(880, 0.06, 'square', 0.06);
    },
    over() {
      [392, 330, 262, 196].forEach((f, i) => tone(f, 0.28, 'triangle', 0.15, i * 0.14));
    },
    start() {
      [262, 392, 523].forEach((f, i) => tone(f, 0.12, 'triangle', 0.14, i * 0.06));
    },
  };
}
