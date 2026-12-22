// Tiny WebAudio synth: engine hum that follows speed and tilt, plus named
// blips for pickups, boosts, spins and the finish. No audio files, no network.

let ctx = null, engineOsc = null, engineGain = null, muted = false;

export function initAudio() {
  if (ctx) { ctx.resume?.(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth';
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 700;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
  } catch { ctx = null; }
}

export function engineSound(speedRatio, tiltDeg, racing) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(55 + speedRatio * 165 + Math.abs(tiltDeg) * 1.4, t, 0.06);
  engineGain.gain.setTargetAtTime(racing ? 0.028 + speedRatio * 0.03 : 0, t, 0.1);
}

function blip(freq, dur, type = 'square', vol = 0.08, slide = 0) {
  if (!ctx || muted) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur);
}

export const sfx = {
  pickup: () => { blip(880, 0.09); setTimeout(() => blip(1320, 0.12), 70); },
  boost: () => blip(320, 0.35, 'sawtooth', 0.07, 620),
  drift: () => blip(190, 0.2, 'triangle', 0.05, 120),
  spin: () => blip(700, 0.5, 'square', 0.07, -560),
  bump: () => blip(120, 0.16, 'triangle', 0.12, -50),
  gate: () => { blip(660, 0.1); setTimeout(() => blip(990, 0.16), 90); },
  count: (go) => blip(go ? 1046 : 523, go ? 0.4 : 0.18, 'square', 0.09),
  finish: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.32, 'triangle', 0.1), i * 150)),
  select: () => blip(740, 0.07, 'triangle', 0.06),
};

export function toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; }
