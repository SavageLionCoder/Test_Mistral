import type { SaveData } from './types';

const KEY = 'leconcierge_save';
const BEST_KEY = 'leconcierge_best';

function storage(): Storage | null {
  return typeof localStorage === 'undefined' ? null : localStorage;
}

export class SaveSystem {
  static save(d: SaveData): void {
    try {
      storage()?.setItem(KEY, JSON.stringify(d));
    } catch {
      /* stockage indisponible */
    }
  }

  static load(): SaveData | null {
    try {
      const s = storage()?.getItem(KEY);
      return s ? (JSON.parse(s) as SaveData) : null;
    } catch {
      return null;
    }
  }

  static clear(): void {
    try {
      storage()?.removeItem(KEY);
    } catch {
      /* ignore */
    }
  }

  static getBest(): number {
    try {
      return Number(storage()?.getItem(BEST_KEY)) || 0;
    } catch {
      return 0;
    }
  }

  static getFlag(k: string): boolean {
    try {
      return !!storage()?.getItem(k);
    } catch {
      return false;
    }
  }

  static setFlag(k: string): void {
    try {
      storage()?.setItem(k, '1');
    } catch {
      /* ignore */
    }
  }

  /** Enregistre le score si c'est un record. Retourne true si nouveau record. */
  static submitScore(days: number): boolean {
    if (days > SaveSystem.getBest()) {
      try {
        storage()?.setItem(BEST_KEY, String(days));
      } catch {
        /* ignore */
      }
      return true;
    }
    return false;
  }
}
