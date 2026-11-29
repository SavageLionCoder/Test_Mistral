import { loadSettings } from './core/GameConfig';

let ctx: AudioContext | null = null;
let enabled = true;

export function setSfxEnabled(on: boolean): void {
  enabled = on;
}

function ac(): AudioContext | null {
  if (!enabled) return null;
  if (!ctx) {
    try {
      ctx = new AudioContext();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.12, delay = 0): void {
  const c = ac();
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  const t = c.currentTime + delay;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

export const sfx = {
  tap: () => tone(620, 0.06, 'triangle', 0.07),
  newQuest: () => tone(880, 0.07, 'triangle', 0.06),
  clue: () => tone(700, 0.05, 'square', 0.045),
  success: () => {
    tone(523, 0.1);
    tone(784, 0.16, 'sine', 0.12, 0.08);
  },
  win: () => {
    tone(523, 0.1);
    tone(659, 0.1, 'sine', 0.12, 0.08);
    tone(784, 0.22, 'sine', 0.12, 0.16);
  },
  error: () => {
    tone(220, 0.16, 'sawtooth', 0.07);
    tone(155, 0.22, 'sawtooth', 0.07, 0.07);
  },
  gameover: () => {
    tone(392, 0.2);
    tone(311, 0.25, 'sine', 0.12, 0.15);
    tone(233, 0.45, 'sine', 0.12, 0.3);
  }
};

export function haptic(pattern: number | number[]): void {
  try {
    const s = loadSettings();
    if (s.haptics && typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(pattern);
  } catch {
    /* ignore */
  }
}
