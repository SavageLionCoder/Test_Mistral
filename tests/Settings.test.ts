import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { applySettings, loadSettings, saveSettings } from '../src/core/GameConfig';
import type { Settings } from '../src/core/GameConfig';
import { SaveSystem } from '../src/core/SaveSystem';
import type { SaveData } from '../src/core/types';
import tutorialJson from '../public/data/tutorial.json';
import type { TutorialStepData } from '../src/core/types';

const STEPS = tutorialJson as TutorialStepData[];

function memStorage(): Storage {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => (m.has(k) ? (m.get(k) as string) : null),
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() {
      return m.size;
    }
  } as Storage;
}

beforeEach(() => {
  vi.stubGlobal('localStorage', memStorage());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Réglages — valeurs par défaut', () => {
  it('sfx/haptics actifs, texte M, animations conservées (hors prefers-reduced-motion)', () => {
    expect(loadSettings()).toEqual({ sfx: true, haptics: true, textSize: 'M', reducedMotion: false });
  });

  it('prefers-reduced-motion: reduce ⇒ reducedMotion par défaut à true', () => {
    vi.stubGlobal('window', {
      matchMedia: (q: string) => ({ matches: q === '(prefers-reduced-motion: reduce)' })
    });
    expect(loadSettings().reducedMotion).toBe(true);
  });

  it('prefers-reduced-motion absent ⇒ reducedMotion false', () => {
    vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
    expect(loadSettings().reducedMotion).toBe(false);
  });

  it('stockage corrompu ⇒ valeurs par défaut sans lever d’erreur', () => {
    localStorage.setItem('leconcierge_settings', '{oops');
    expect(loadSettings()).toEqual({ sfx: true, haptics: true, textSize: 'M', reducedMotion: false });
  });

  it('stockage indisponible (getItem qui lève) ⇒ défauts, sans exception', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      }
    });
    expect(loadSettings().sfx).toBe(true);
    expect(() => saveSettings({ sfx: false, haptics: false, textSize: 'S', reducedMotion: true })).not.toThrow();
  });
});

describe('Réglages — persistance et application au DOM', () => {
  it('saveSettings puis loadSettings : aller-retour fidèle (localStorage leconcierge_settings)', () => {
    const s: Settings = { sfx: false, haptics: false, textSize: 'L', reducedMotion: true };
    saveSettings(s);
    expect(loadSettings()).toEqual(s);
    expect(localStorage.getItem('leconcierge_settings')).toBe(JSON.stringify(s));
  });

  it('applySettings pose data-textsize et data-reducedmotion sur <html>', () => {
    const dataset: Record<string, string> = {};
    vi.stubGlobal('document', { documentElement: { dataset } });
    applySettings({ sfx: true, haptics: true, textSize: 'L', reducedMotion: true });
    expect(dataset.textsize).toBe('L');
    expect(dataset.reducedmotion).toBe('1');
    applySettings({ sfx: true, haptics: true, textSize: 'S', reducedMotion: false });
    expect(dataset.textsize).toBe('S');
    expect(dataset.reducedmotion).toBe('0');
  });
});

describe('Sauvegarde — SaveSystem (localStorage)', () => {
  const sample: SaveData = {
    money: 42,
    reputation: 33,
    day: 7,
    questsResolved: 5,
    trust: { leon: 2 },
    council: { lastMeetingDay: 7, owned: ['p1'], meetingsHeld: 1 }
  };

  it('load() retourne null sans sauvegarde', () => {
    expect(SaveSystem.load()).toBeNull();
  });

  it('save/load : aller-retour fidèle de la partie', () => {
    SaveSystem.save(sample);
    expect(SaveSystem.load()).toEqual(sample);
  });

  it('JSON corrompu ⇒ load() null sans exception', () => {
    localStorage.setItem('leconcierge_save', 'not json');
    expect(SaveSystem.load()).toBeNull();
  });

  it('clear() supprime la sauvegarde', () => {
    SaveSystem.save(sample);
    SaveSystem.clear();
    expect(SaveSystem.load()).toBeNull();
  });

  it('record (leconcierge_best) : 0 par défaut, submitScore ne bat que les records', () => {
    expect(SaveSystem.getBest()).toBe(0);
    expect(SaveSystem.submitScore(5)).toBe(true);
    expect(SaveSystem.getBest()).toBe(5);
    expect(SaveSystem.submitScore(3)).toBe(false);
    expect(SaveSystem.submitScore(5)).toBe(false);
    expect(SaveSystem.submitScore(8)).toBe(true);
    expect(SaveSystem.getBest()).toBe(8);
  });
});

describe('Tutoriel — 3 étapes contextuelles persistées', () => {
  it('3 étapes, chacune avec titre et texte', () => {
    expect(STEPS).toHaveLength(3);
    for (const s of STEPS) {
      expect(s.title.length).toBeGreaterThan(0);
      expect(s.text.length).toBeGreaterThan(0);
    }
  });

  it('les étapes couvrent les mécaniques clés (finances/réputation, enquête)', () => {
    expect(STEPS[0].text).toContain('carte');
    expect(STEPS[1].text).toContain('finances');
    expect(STEPS[1].text).toContain('réputation');
    expect(STEPS[2].title).toContain('mystères');
    expect(STEPS[2].text).toContain('3 indices');
  });

  it('flag leconcierge_tuto persisté via SaveSystem (Tutorial.isDone le délègue)', () => {
    expect(SaveSystem.getFlag('leconcierge_tuto')).toBe(false);
    SaveSystem.setFlag('leconcierge_tuto');
    expect(SaveSystem.getFlag('leconcierge_tuto')).toBe(true);
  });
});
