// audio.js — every sound is synthesized with WebAudio; no audio files, no network.

let context = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (AudioCtor) context = new AudioCtor();
  }
  if (context && context.state === 'suspended') context.resume();
  return context;
}

function tone(freq, dur, type, gain, slideTo, delay) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const t0 = ctx.currentTime + (delay || 0);
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  amp.gain.setValueAtTime(gain || 0.08, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.05); },
  move() { tone(300, 0.12, 'sine', 0.045, 420); },
  sword() { tone(900, 0.14, 'sawtooth', 0.05, 240); tone(1400, 0.08, 'square', 0.025, 700, 0.02); },
  bow() { tone(1200, 0.16, 'triangle', 0.05, 500); },
  fire() { tone(220, 0.32, 'sawtooth', 0.06, 90); tone(520, 0.22, 'triangle', 0.04, 180, 0.03); },
  heal() { tone(523, 0.18, 'sine', 0.055); tone(784, 0.24, 'sine', 0.05, null, 0.1); },
  hurt() { tone(180, 0.16, 'square', 0.055, 110); },
  miss() { tone(800, 0.1, 'sine', 0.035, 1150); },
  levelUp() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.2, 'triangle', 0.06, null, i * 0.09)); },
  turnStart() { tone(392, 0.14, 'triangle', 0.05); tone(587, 0.18, 'triangle', 0.05, null, 0.11); },
  enemyTurn() { tone(233, 0.2, 'triangle', 0.055); tone(174, 0.26, 'triangle', 0.055, null, 0.13); },
  victory() { [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.065, null, i * 0.13)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.36, 'triangle', 0.06, null, i * 0.16)); },
  click() { tone(520, 0.05, 'triangle', 0.04); },
};
