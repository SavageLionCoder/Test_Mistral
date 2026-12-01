import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { GameManager } from '../src/core/GameManager';
import { SaveSystem } from '../src/core/SaveSystem';
import { CONFIG } from '../src/core/GameConfig';

function stubLocalStorage(): void {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear()
  });
}

let gm: GameManager;

beforeEach(() => {
  stubLocalStorage();
  gm = new GameManager();
});
afterEach(() => vi.unstubAllGlobals());

describe('GameManager (état de la partie)', () => {
  it('démarre avec les jauges de départ', () => {
    expect(gm.money).toBe(CONFIG.startMoney);
    expect(gm.reputation).toBe(CONFIG.startReputation);
    expect(gm.day).toBe(1);
    expect(gm.questsResolved).toBe(0);
    expect(gm.gameOver).toBe(false);
  });

  it('applyDeltas applique, clamp à [0,100] et émet gauges + evolution', () => {
    const g = vi.fn();
    const e = vi.fn();
    gm.on('gauges', g);
    gm.on('evolution', e);
    gm.applyDeltas(10, -5);
    expect(gm.money).toBe(CONFIG.startMoney + 10);
    expect(gm.reputation).toBe(CONFIG.startReputation - 5);
    expect(g).toHaveBeenCalledTimes(1);
    expect(e).toHaveBeenCalledTimes(1);
    gm.applyDeltas(1000, 1000);
    expect(gm.money).toBe(100);
    gm.applyDeltas(-1000, -1000);
    expect(gm.reputation).toBe(0);
  });

  it('game over quand une jauge tombe à 0 : émis une seule fois, record persisté', () => {
    const over = vi.fn();
    gm.on('gameover', over);
    gm.applyDeltas(0, -50);
    expect(gm.gameOver).toBe(true);
    expect(over).toHaveBeenCalledTimes(1);
    gm.applyDeltas(0, 0);
    expect(over).toHaveBeenCalledTimes(1);
    expect(Number(localStorage.getItem('leconcierge_best'))).toBe(gm.day);
  });

  it('game over : la sauvegarde est supprimée et jamais réécrite (pas de Continuer sur une partie morte)', () => {
    gm.save();
    expect(localStorage.getItem('leconcierge_save')).not.toBeNull();
    gm.applyDeltas(0, -50);
    expect(gm.gameOver).toBe(true);
    expect(localStorage.getItem('leconcierge_save')).toBeNull();
    gm.save();
    expect(localStorage.getItem('leconcierge_save')).toBeNull();
  });

  it('confiance des voisins bornée à [-2, 3] et émet evolution', () => {
    const e = vi.fn();
    gm.on('evolution', e);
    gm.adjustTrust('lucas', 10);
    expect(gm.getTrust('lucas')).toBe(3);
    gm.adjustTrust('lucas', -10);
    expect(gm.getTrust('lucas')).toBe(-2);
    expect(gm.getTrust('inconnu')).toBe(0);
    expect(e).toHaveBeenCalledTimes(2);
  });

  it('nextDay incrémente le jour, émet day et sauvegarde', () => {
    const d = vi.fn();
    gm.on('day', d);
    gm.nextDay();
    expect(gm.day).toBe(2);
    expect(d).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('leconcierge_save')).toContain('"day":2');
  });

  it('save/load : roundtrip complet (jauges, jour, quêtes, confiance, conseil)', () => {
    gm.money = 12;
    gm.reputation = 34;
    gm.day = 8;
    gm.questsResolved = 9;
    gm.trust = { lucas: 2, karim: -1 };
    gm.council = { lastMeetingDay: 7, owned: ['eclairage_led'], meetingsHeld: 1 };
    gm.save();
    const gm2 = new GameManager();
    gm2.load();
    expect(gm2.money).toBe(12);
    expect(gm2.reputation).toBe(34);
    expect(gm2.day).toBe(8);
    expect(gm2.questsResolved).toBe(9);
    expect(gm2.trust).toEqual({ lucas: 2, karim: -1 });
    expect(gm2.council).toEqual({ lastMeetingDay: 7, owned: ['eclairage_led'], meetingsHeld: 1 });
  });

  it('load sans sauvegarde ne change rien ; sauvegarde sans conseil -> conseil par défaut', () => {
    const gm2 = new GameManager();
    gm2.load();
    expect(gm2.day).toBe(1);
    SaveSystem.save({ money: 5, reputation: 6, day: 2, questsResolved: 0 });
    const gm3 = new GameManager();
    gm3.load();
    expect(gm3.day).toBe(2);
    expect(gm3.council).toEqual({ lastMeetingDay: 0, owned: [], meetingsHeld: 0 });
  });

  it('save/load : roundtrip niveau de l’immeuble, propreté et résidents installés', () => {
    gm.buildingLevel = 3;
    gm.cleanliness = 55;
    gm.residents = [{ id: 'martin', name: 'Martin', color: '#fff', apartment: 2 }];
    gm.save();
    const gm2 = new GameManager();
    gm2.load();
    expect(gm2.buildingLevel).toBe(3);
    expect(gm2.cleanliness).toBe(55);
    expect(gm2.residents.map((r) => r.id)).toEqual(['martin']);
  });

  it('load sans buildingLevel (vieille save) : niveau migré depuis les étages occupés', () => {
    SaveSystem.save({ money: 5, reputation: 6, day: 2, questsResolved: 0, apartments: { '0': { status: 'present' }, '5': { status: 'present' } } });
    const gm2 = new GameManager();
    gm2.building = { id: 'b', name: 'b', columns: 2, floors: 4, residents: [], quests: [], cases: [] };
    gm2.load();
    expect(gm2.buildingLevel).toBe(3); // apt 5 = étage 2 (2 colonnes) => niveau 3
    expect(gm2.cleanliness).toBe(CONFIG.cleanlinessStart);
  });

  it('getBuildingTier suit la réputation (évolution visuelle de l’immeuble)', () => {
    gm.reputation = 20;
    expect(gm.getBuildingTier()).toBe(0);
    gm.reputation = 50;
    expect(gm.getBuildingTier()).toBe(1);
    gm.reputation = 90;
    expect(gm.getBuildingTier()).toBe(3);
  });
});

describe('GameManager (moral et aimé des voisins)', () => {
  it('défaut à CONFIG.gaugeStart, clamp [0,100], émet residents + moraleZero/likedZero à 0', () => {
    const mz = vi.fn();
    const lz = vi.fn();
    const res = vi.fn();
    gm.on('moraleZero', mz);
    gm.on('likedZero', lz);
    gm.on('residents', res);
    expect(gm.getMorale('lucas')).toBe(CONFIG.gaugeStart);
    expect(gm.getLiked('lucas')).toBe(CONFIG.gaugeStart);
    gm.adjustMorale('lucas', 10);
    expect(gm.getMorale('lucas')).toBe(60);
    gm.adjustMorale('lucas', 1000);
    expect(gm.getMorale('lucas')).toBe(100);
    gm.adjustMorale('lucas', -1000);
    expect(gm.getMorale('lucas')).toBe(0);
    expect(mz).toHaveBeenCalledWith('lucas');
    expect(res).toHaveBeenCalled();
    expect(lz).not.toHaveBeenCalled();
    gm.adjustLiked('lucas', -1000);
    expect(gm.getLiked('lucas')).toBe(0);
    expect(lz).toHaveBeenCalledWith('lucas');
  });

  it('save/load : roundtrip moral + liked, défaut pour les absents', () => {
    gm.adjustMorale('lucas', -20); // 30
    gm.adjustLiked('karim', -45); // 5
    gm.save();
    const gm2 = new GameManager();
    gm2.load();
    expect(gm2.getMorale('lucas')).toBe(30);
    expect(gm2.getLiked('karim')).toBe(5);
    expect(gm2.getMorale('inconnu')).toBe(CONFIG.gaugeStart);
    expect(gm2.getLiked('inconnu')).toBe(CONFIG.gaugeStart);
  });
});
