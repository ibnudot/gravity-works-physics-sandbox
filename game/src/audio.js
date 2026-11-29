// audio.js — Gravity Works: tiny WebAudio synth, no audio files.
// Short blips for spawn, pop, thud, win arpeggio and bomb boom. Created
// lazily on first user gesture so browsers allow it; silent until then.

'use strict';

const AudioFX = (() => {
  let ctx = null;
  let enabled = true;

  function ensure() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); }
      catch { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!enabled) return;
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol || 0.12, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain); gain.connect(ac.destination);
    osc.start(t0); osc.stop(t0 + dur);
  }

  function noise(dur, vol, low) {
    if (!enabled) return;
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime;
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filt = ac.createBiquadFilter();
    filt.type = 'lowpass'; filt.frequency.value = low || 900;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(vol || 0.2, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filt); filt.connect(gain); gain.connect(ac.destination);
    src.start(t0);
  }

  return {
    unlock() { ensure(); },
    setEnabled(v) { enabled = v; },
    isEnabled() { return enabled; },
    spawn() { tone(520, 0.09, 'triangle', 0.10, 760); },
    pop() { tone(300, 0.08, 'square', 0.06, 180); },
    thud(v) { if (v > 120) noise(0.09, Math.min(0.18, v / 3000), 500); },
    bomb() { noise(0.5, 0.35, 300); tone(90, 0.5, 'sine', 0.25, 40); },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => {
        setTimeout(() => tone(f, 0.22, 'triangle', 0.14), i * 110);
      });
    },
    click() { tone(700, 0.05, 'square', 0.05); },
  };
})();
