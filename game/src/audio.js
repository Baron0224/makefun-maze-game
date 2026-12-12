// Original synthesized sound: soft steps, a hollow knock for dead ends,
// brass for keys and gates, a low shade-tone for wardens, and a small
// dawn arpeggio at the gate. No audio files, nothing borrowed.

let ctx = null;
let muted = false;

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, seconds, type, gainValue, slideTo) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  const now = ac.currentTime;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
  gain.gain.setValueAtTime(gainValue, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  osc.connect(gain).connect(ac.destination);
  osc.start(now);
  osc.stop(now + seconds);
}

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

export function soundStep() {
  tone(140, 0.05, 'sine', 0.03);
}

export function soundBump() {
  tone(90, 0.09, 'triangle', 0.06, 60);
}

export function soundDeadEnd() {
  tone(180, 0.35, 'sine', 0.07, 120);
  setTimeout(() => tone(120, 0.3, 'sine', 0.05, 90), 120);
}

export function soundKey() {
  tone(880, 0.12, 'triangle', 0.08);
  setTimeout(() => tone(1318, 0.18, 'triangle', 0.07), 90);
}

export function soundGate() {
  tone(220, 0.3, 'sawtooth', 0.04, 330);
  setTimeout(() => tone(440, 0.2, 'triangle', 0.06), 140);
}

export function soundStar() {
  tone(1568, 0.16, 'sine', 0.07);
  setTimeout(() => tone(2093, 0.22, 'sine', 0.05), 80);
}

export function soundSnare() {
  tone(300, 0.15, 'square', 0.05, 140);
}

export function soundWarden() {
  tone(110, 0.5, 'sawtooth', 0.07, 55);
}

export function soundBrazier() {
  tone(523, 0.25, 'sine', 0.06);
  setTimeout(() => tone(784, 0.3, 'sine', 0.05), 110);
}

export function soundChalk() {
  tone(600, 0.06, 'triangle', 0.04, 500);
}

export function soundWin() {
  const notes = [523, 659, 784, 1046, 1318];
  notes.forEach((freq, i) => setTimeout(() => tone(freq, 0.35, 'triangle', 0.08), i * 110));
}
