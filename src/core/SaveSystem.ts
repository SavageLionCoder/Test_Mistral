import type { SaveData } from './types';

const KEY = 'leconcierge_save';
const BEST_KEY = 'leconcierge_best';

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

  static getBest(): number {
    try {
      return Number(localStorage.getItem(BEST_KEY)) || 0;
    } catch {
      return 0;
    }
  }

  /** Enregistre le score si c'est un record. Retourne true si nouveau record. */
  static submitScore(days: number): boolean {
    if (days > SaveSystem.getBest()) {
      try {
        localStorage.setItem(BEST_KEY, String(days));
      } catch {
        /* ignore */
      }
      return true;
    }
    return false;
  }
}
