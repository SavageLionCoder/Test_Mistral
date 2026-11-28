import type { SaveData } from './types';

const KEY = 'leconcierge_save';

export class SaveSystem {
  static save(d: SaveData): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(d));
    } catch {
      /* stockage indisponible */
    }
  }

  static load(): SaveData | null {
    try {
      const s = localStorage.getItem(KEY);
      return s ? (JSON.parse(s) as SaveData) : null;
    } catch {
      return null;
    }
  }

  static clear(): void {
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
  }
}
