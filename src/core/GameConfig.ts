export const CONFIG = {
  isFullVersion: false,
  dayDuration: 180,
  questInterval: 8,
  councilInterval: 7,
  maxQueue: 5,
  startMoney: 50,
  startReputation: 50
};

export type TextSize = 'S' | 'M' | 'L';

export interface Settings {
  sfx: boolean;
  haptics: boolean;
  textSize: TextSize;
  reducedMotion: boolean;
}

const SETTINGS_KEY = 'leconcierge_settings';

export function loadSettings(): Settings {
  const base: Settings = {
    sfx: true,
    haptics: true,
    textSize: 'M',
    reducedMotion:
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
  };
  try {
    const s = localStorage.getItem(SETTINGS_KEY);
    if (s) Object.assign(base, JSON.parse(s));
  } catch {
    /* ignore */
  }
  return base;
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}

export function applySettings(s: Settings): void {
  const el = document.documentElement;
  el.dataset.textsize = s.textSize;
  el.dataset.reducedmotion = s.reducedMotion ? '1' : '0';
}
