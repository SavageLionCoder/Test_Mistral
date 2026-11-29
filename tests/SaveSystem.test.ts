import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { SaveSystem } from '../src/core/SaveSystem';
import { loadSettings, saveSettings, applySettings } from '../src/core/GameConfig';
import type { SaveData } from '../src/core/types';

function stubLocalStorage(): Map<string, string> {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear()
  });
  return store;
}

beforeEach(() => stubLocalStorage());
afterEach(() => vi.unstubAllGlobals());

describe('SaveSystem (sauvegarde auto localStorage + record)', () => {
  it('save/load : roundtrip complet', () => {
    const d: SaveData = {
      money: 42,
      reputation: 66,
      day: 3,
      questsResolved: 7,
      trust: { lucas: 2 },
      council: { lastMeetingDay: 7, owned: ['eclairage_led'], meetingsHeld: 1 }
    };
    SaveSystem.save(d);
    expect(SaveSystem.load()).toEqual(d);
  });

  it('load retourne null sans sauvegarde ou si le JSON est corrompu', () => {
    expect(SaveSystem.load()).toBeNull();
    localStorage.setItem('leconcierge_save', '{oops');
    expect(SaveSystem.load()).toBeNull();
  });

  it('clear supprime la sauvegarde', () => {
    SaveSystem.save({ money: 1, reputation: 1, day: 1, questsResolved: 0 });
    SaveSystem.clear();
    expect(SaveSystem.load()).toBeNull();
  });

  it('record : submitScore ne garde que le meilleur score (jours)', () => {
    expect(SaveSystem.getBest()).toBe(0);
    expect(SaveSystem.submitScore(3)).toBe(true);
    expect(SaveSystem.getBest()).toBe(3);
    expect(SaveSystem.submitScore(2)).toBe(false);
    expect(SaveSystem.submitScore(3)).toBe(false);
    expect(SaveSystem.submitScore(10)).toBe(true);
    expect(SaveSystem.getBest()).toBe(10);
  });
});

describe('Réglages (GameConfig : sfx, haptique, taille de texte, mouvement réduit)', () => {
  it('valeurs par défaut', () => {
    expect(loadSettings()).toEqual({ sfx: true, haptics: true, textSize: 'M', reducedMotion: false });
  });

  it('sauvegarde/chargement roundtrip, JSON corrompu -> défauts', () => {
    saveSettings({ sfx: false, haptics: false, textSize: 'L', reducedMotion: true });
    expect(loadSettings()).toEqual({ sfx: false, haptics: false, textSize: 'L', reducedMotion: true });
    localStorage.setItem('leconcierge_settings', 'nope');
    expect(loadSettings().textSize).toBe('M');
    expect(loadSettings().sfx).toBe(true);
  });

  it('applySettings pose les data-attributes sur <html>', () => {
    const dataset: Record<string, string> = {};
    vi.stubGlobal('document', { documentElement: { dataset } });
    applySettings({ sfx: true, haptics: true, textSize: 'S', reducedMotion: true });
    expect(dataset.textsize).toBe('S');
    expect(dataset.reducedmotion).toBe('1');
    applySettings({ sfx: true, haptics: true, textSize: 'M', reducedMotion: false });
    expect(dataset.reducedmotion).toBe('0');
  });
});
