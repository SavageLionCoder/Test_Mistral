import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { GameManager } from '../src/core/GameManager';
import { GameRules } from '../src/core/GameRules';
import { SaveSystem } from '../src/core/SaveSystem';
import { CONFIG, loadSettings, saveSettings, applySettings } from '../src/core/GameConfig';
import { specialQuest } from '../src/core/specialQuests';
import type { SaveData } from '../src/core/types';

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

afterEach(() => vi.unstubAllGlobals());

describe('GameManager (skills, alliances, indices, pause/vitesse, jour suivant)', () => {
  beforeEach(() => vi.stubGlobal('localStorage', memStorage()));

  it('addClue : dédoublonne et émet clues', () => {
    const gm = new GameManager();
    const events: string[] = [];
    gm.on('clues', () => events.push('clues'));
    gm.addClue('i1');
    gm.addClue('i1');
    expect(gm.clues).toEqual(['i1']);
    expect(events).toEqual(['clues']);
  });

  it('addXp / skillLevel : niveaux selon les seuils CONFIG.skillXpThresholds', () => {
    const gm = new GameManager();
    expect(CONFIG.skillXpThresholds).toEqual([5, 12, 20]);
    expect(gm.skillLevel('bricolage')).toBe(0);
    gm.addXp('bricolage', 5);
    expect(gm.skillLevel('bricolage')).toBe(1);
    gm.addXp('bricolage', 7);
    expect(gm.skillLevel('bricolage')).toBe(2);
    gm.addXp('enquete', 20);
    expect(gm.skillLevel('enquete')).toBe(3);
    expect(gm.skills.bricolage).toBe(12);
  });

  it('useFreeSkillToday : une seule fois par jour', () => {
    const gm = new GameManager();
    expect(gm.useFreeSkillToday()).toBe(true);
    expect(gm.useFreeSkillToday()).toBe(false);
    gm.nextDay();
    expect(gm.useFreeSkillToday()).toBe(true);
  });

  it('adjustAlliance : borné à [-3, 3] et émet alliances', () => {
    const gm = new GameManager();
    const events: string[] = [];
    gm.on('alliances', () => events.push('alliances'));
    gm.adjustAlliance('a', 'b', 10);
    expect(gm.alliances['a|b']).toBe(3);
    gm.adjustAlliance('b', 'a', -10); // pairKey ordonne a|b
    expect(gm.alliances['a|b']).toBe(-3);
    expect(events.length).toBe(2);
  });

  it('setPaused / setSpeed / nextDay : état + reset des PA + sauvegarde', () => {
    const gm = new GameManager();
    gm.setPaused(true);
    gm.setSpeed(3);
    expect(gm.paused).toBe(true);
    expect(gm.speed).toBe(3);
    gm.actionPoints = 2;
    gm.nextDay();
    expect(gm.day).toBe(2);
    expect(gm.actionPoints).toBe(CONFIG.actionPointsPerDay);
    const saved = SaveSystem.load();
    expect(saved?.day).toBe(2);
  });

  it('save/load : aller-retour complet de l’état', () => {
    const gm = new GameManager();
    gm.money = 42;
    gm.reputation = 33;
    gm.adjustTrust('r1', 2);
    gm.addClue('i1');
    gm.addXp('mediation', 7);
    gm.setApartmentStatus(3, 'vacant', 4);
    gm.loan = { remaining: 12, perDay: 3 };
    gm.contract.active = { id: 'c1', weekStart: 1, progress: 2 };
    gm.questSpawnedOn = { q1: 2 };
    gm.arcsStarted = ['arcA'];
    gm.arcToday = { arcA: 1 };
    gm.save();
    const gm2 = new GameManager();
    gm2.load();
    expect(gm2.money).toBe(42);
    expect(gm2.reputation).toBe(33);
    expect(gm2.getTrust('r1')).toBe(2);
    expect(gm2.clues).toEqual(['i1']);
    expect(gm2.skills.mediation).toBe(7);
    expect(gm2.getApartmentStatus(3)).toBe('vacant');
    expect(gm2.loan).toEqual({ remaining: 12, perDay: 3 });
    expect(gm2.contract.active).toEqual({ id: 'c1', weekStart: 1, progress: 2 });
    expect(gm2.questSpawnedOn).toEqual({ q1: 2 });
    expect(gm2.arcsStarted).toEqual(['arcA']);
    expect(gm2.arcToday).toEqual({ arcA: 1 });
  });

  it('nextDay : reset des PA, de questSpawnedOn et arcToday (arcsStarted conservé)', () => {
    const gm = new GameManager();
    gm.questSpawnedOn = { q1: 1 };
    gm.arcToday = { arcA: 2 };
    gm.arcsStarted = ['arcA'];
    gm.nextDay();
    expect(gm.questSpawnedOn).toEqual({});
    expect(gm.arcToday).toEqual({});
    expect(gm.arcsStarted).toEqual(['arcA']);
  });

  it('load sans sauvegarde => état inchangé', () => {
    const gm = new GameManager();
    gm.money = 77;
    gm.load();
    expect(gm.money).toBe(77);
  });
});

describe('SaveSystem (stockage indisponible ou corrompu)', () => {
  it('sans localStorage : aucune méthode ne lève, load => null, getBest => 0, flags => false', () => {
    vi.unstubAllGlobals(); // env node : pas de localStorage
    const d: SaveData = { money: 1, reputation: 2, day: 3, questsResolved: 0 };
    expect(() => SaveSystem.save(d)).not.toThrow();
    expect(SaveSystem.load()).toBeNull();
    expect(() => SaveSystem.clear()).not.toThrow();
    expect(SaveSystem.getBest()).toBe(0);
    expect(SaveSystem.getFlag('x')).toBe(false);
    expect(() => SaveSystem.setFlag('x')).not.toThrow();
    expect(SaveSystem.submitScore(5)).toBe(true); // getBest 0 => record, setItem ignoré
  });

  it('localStorage qui lève : save/load/clear/getBest/getFlag/submitScore restent sûrs', () => {
    const boom = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
      removeItem: () => {
        throw new Error('denied');
      }
    };
    vi.stubGlobal('localStorage', boom);
    expect(() => SaveSystem.save({ money: 1, reputation: 2, day: 1, questsResolved: 0 })).not.toThrow();
    expect(SaveSystem.load()).toBeNull();
    expect(() => SaveSystem.clear()).not.toThrow();
    expect(SaveSystem.getBest()).toBe(0);
    expect(SaveSystem.getFlag('x')).toBe(false);
    expect(SaveSystem.submitScore(3)).toBe(true);
  });

  it('JSON corrompu => load null ; best non numérique => 0 ; submitScore : record ou non', () => {
    const s = memStorage();
    vi.stubGlobal('localStorage', s);
    s.setItem('leconcierge_save', '{bad');
    expect(SaveSystem.load()).toBeNull();
    s.setItem('leconcierge_best', 'abc');
    expect(SaveSystem.getBest()).toBe(0);
    expect(SaveSystem.submitScore(4)).toBe(true);
    expect(SaveSystem.getBest()).toBe(4);
    expect(SaveSystem.submitScore(2)).toBe(false);
  });
});

describe('GameRules / specialQuests (cas limites)', () => {
  it('contractProgress : type de cible inconnu => 0', () => {
    expect(
      GameRules.contractProgress({ type: 'inconnu' as any, value: 5 }, {
        questsResolved: 9,
        day: 1,
        reputation: 50,
        money: 50,
        weekStartQuests: 0,
        investigations: 1,
        commonMin: 80
      })
    ).toBe(0);
  });

  it('quête spéciale etat_des_lieux (syndic) : 3 choix ; specialQuest id inconnu => undefined', () => {
    const q = specialQuest('etat_des_lieux')!;
    expect(q.id).toBe('etat_des_lieux');
    expect(q.choices.length).toBe(3);
    expect(specialQuest('etat_des_lieux')?.id).toBe('etat_des_lieux');
    expect(specialQuest('inconnu')).toBeUndefined();
  });
});

describe('GameConfig (settings hors navigateur / corrompues)', () => {
  it('loadSettings sans localStorage ni window => valeurs par défaut', () => {
    vi.unstubAllGlobals();
    expect(loadSettings()).toEqual({ sfx: true, haptics: true, textSize: 'M', reducedMotion: false });
  });

  it('loadSettings avec JSON corrompu => par défaut (catch) ; saveSettings sans localStorage => no-op', () => {
    const s = memStorage();
    vi.stubGlobal('localStorage', s);
    s.setItem('leconcierge_settings', '{bad');
    expect(loadSettings().sfx).toBe(true);
    vi.unstubAllGlobals();
    expect(() => saveSettings({ sfx: false, haptics: false, textSize: 'L', reducedMotion: true })).not.toThrow();
  });

  it('applySettings sans document => no-op', () => {
    vi.unstubAllGlobals();
    expect(() => applySettings({ sfx: true, haptics: true, textSize: 'L', reducedMotion: true })).not.toThrow();
  });
});
