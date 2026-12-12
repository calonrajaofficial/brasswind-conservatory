// Tiny WebAudio garden sounds: footsteps, seed chime, gate creak, fanfare.
// One shared context, unlocked by the first key press or click.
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

function tone(freq, start, length, type = 'sine', gain = 0.08) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  const at = ctx.currentTime + start;
  osc.type = type; osc.frequency.setValueAtTime(freq, at);
  amp.gain.setValueAtTime(gain, at);
  amp.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(amp).connect(ctx.destination);
  osc.start(at); osc.stop(at + length + 0.02);
}

export const sounds = {
  step() { tone(180 + Math.random() * 40, 0, 0.07, 'triangle', 0.03); },
  bump() { tone(90, 0, 0.12, 'square', 0.04); },
  seed() { tone(880, 0, 0.18); tone(1318, 0.09, 0.24); },
  thorn() { tone(220, 0, 0.2, 'sawtooth', 0.05); tone(165, 0.1, 0.25, 'sawtooth', 0.05); },
  gate() { tone(140, 0, 0.35, 'sawtooth', 0.03); tone(196, 0.12, 0.3, 'triangle', 0.04); },
  cut() { tone(1200, 0, 0.06, 'square', 0.05); tone(700, 0.05, 0.12, 'triangle', 0.06); },
  gust() { tone(330, 0, 0.4, 'sine', 0.05); tone(495, 0.15, 0.4, 'sine', 0.05); },
  unlock() { [523, 659, 784].forEach((f, i) => tone(f, i * 0.12, 0.3)); },
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, i * 0.14, 0.45, 'triangle', 0.09)); },
};
