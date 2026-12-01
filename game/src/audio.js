// Small procedural sounds, made with the Web Audio API and nothing else:
// no audio files, no network, just oscillators and filtered noise. The
// context only starts after the player's first gesture, as browsers ask.

let ctx = null;
let master = null;
let crackleTimer = null;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.16;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
  }
}

function blip(freqA, freqB, dur, type = 'sine', vol = 1) {
  if (!ctx || !master) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqA, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqB), t + dur);
  gain.gain.setValueAtTime(0.6 * vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noiseBurst(dur, filterFreq, vol = 1) {
  if (!ctx || !master) return;
  const t = ctx.currentTime;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.value = 0.5 * vol;
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start(t);
}

export const sfx = {
  chop() { noiseBurst(0.09, 900, 0.9); blip(160, 70, 0.09, 'triangle', 0.8); },
  pickup() { blip(660, 990, 0.12, 'sine', 0.7); },
  eat() { blip(420, 620, 0.1, 'sine', 0.6); setTimeout(() => blip(520, 760, 0.1, 'sine', 0.5), 90); },
  build() { noiseBurst(0.16, 500, 0.8); blip(220, 330, 0.14, 'triangle', 0.7); },
  hurt() { blip(220, 90, 0.25, 'sawtooth', 0.8); },
  howl() { blip(300, 520, 0.9, 'sine', 0.35); setTimeout(() => blip(480, 260, 0.8, 'sine', 0.3), 500); },
  denied() { blip(180, 140, 0.12, 'square', 0.4); },
};

// A campfire crackles while it burns: soft random pops on a slow timer.
export function startCrackle() {
  if (crackleTimer || !ctx) return;
  crackleTimer = setInterval(() => {
    if (Math.random() < 0.6) noiseBurst(0.03 + Math.random() * 0.04, 1400 + Math.random() * 1200, 0.25);
  }, 260);
}
