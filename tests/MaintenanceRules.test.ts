import { describe, it, expect, afterEach, vi } from 'vitest';
import { GameRules } from '../src/core/GameRules';
import { GameManager } from '../src/core/GameManager';
import { CONFIG } from '../src/core/GameConfig';
import { maintenanceQuest } from '../src/core/specialQuests';
import type { MaintenanceTaskData } from '../src/core/types';

const TASKS: MaintenanceTaskData[] = [
  { id: 'balayer', icon: '🧹', name: 'Balayer le hall', description: 'd', areaId: 'hall', ap: 1, money: 0, restore: 20, xp: 1 },
  { id: 'laver_paliers', icon: '🪣', name: 'Laver les paliers', description: 'd', areaId: 'paliers', ap: 1, money: 1, restore: 20, xp: 1 },
  { id: 'grand_menage', icon: '✨', name: 'Grand ménage', description: 'd', areaId: '*', allAreas: true, ap: 3, money: 4, restore: 15, xp: 3 }
];

describe('GameRules — entretien de l’immeuble', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('buildingUpkeep : 100 sans zone, moyenne arrondie des conditions sinon, clampée 0-100', () => {
    expect(GameRules.buildingUpkeep({})).toBe(100);
    expect(GameRules.buildingUpkeep({ hall: 80, cave: 70 })).toBe(75);
    expect(GameRules.buildingUpkeep({ a: 33, b: 34 })).toBe(34);
    expect(GameRules.buildingUpkeep({ a: 0, b: 0 })).toBe(0);
    expect(GameRules.buildingUpkeep({ a: -5, b: 200 })).toBe(98);
  });

  it('canDoMaintenance : max 2 tâches d’entretien traitées par jour', () => {
    expect(GameRules.canDoMaintenance(0)).toBe(true);
    expect(GameRules.canDoMaintenance(CONFIG.maintenanceMaxPerDay - 1)).toBe(true);
    expect(GameRules.canDoMaintenance(CONFIG.maintenanceMaxPerDay)).toBe(false);
    expect(GameRules.canDoMaintenance(5)).toBe(false);
    expect(GameRules.canDoMaintenance(1, 3)).toBe(true);
    expect(GameRules.canDoMaintenance(3, 3)).toBe(false);
  });

  it('pickMaintenanceTask : undefined si tout est à 100 ou liste vide', () => {
    expect(GameRules.pickMaintenanceTask([], { hall: 50 })).toBeUndefined();
    expect(GameRules.pickMaintenanceTask(TASKS, { hall: 100, paliers: 100 })).toBeUndefined();
  });

  it('pickMaintenanceTask : zone inconnue ignorée ; tâche globale éligible si une zone < 100', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const t = GameRules.pickMaintenanceTask([{ ...TASKS[0], areaId: 'inconnue' }, TASKS[2]], { hall: 100, paliers: 100, cave: 40 });
    expect(t?.id).toBe('grand_menage');
  });

  it('pickMaintenanceTask : préfère les zones sous le seuil d’alerte (random 0 => 1re urgente)', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const t = GameRules.pickMaintenanceTask(TASKS, { hall: 90, paliers: 20 });
    expect(t?.id).toBe('laver_paliers'); // paliers < 30, prioritaire sur hall
  });

  it('pickMaintenanceTask : sinon n’importe quelle zone éligible < 100', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const t = GameRules.pickMaintenanceTask(TASKS, { hall: 90, paliers: 80 });
    expect(t?.id).toBe('balayer');
  });
});

describe('maintenanceQuest (factory) — la tâche arrive comme une quête indépendante des locataires', () => {
  it('QuestData avec champ maintenance, marker facture, areaId, sans résident, 2 choix (faire / ignorer)', () => {
    const q = maintenanceQuest(TASKS[0], 'Hall', 'j1');
    expect(q.maintenance).toBe('balayer');
    expect(q.id).toBe('maint_balayer_j1');
    expect(q.marker).toBe('facture');
    expect(q.residentId).toBe('');
    expect(q.areaId).toBe('hall');
    expect(q.mystery).toBe(false);
    expect(q.ap).toBe(1);
    expect(q.choices.length).toBe(2);
    expect(q.choices[0].money).toBe(-TASKS[0].money); // « faire » = fournitures
    expect(q.choices[0].reputation).toBeGreaterThan(0);
    expect(q.choices[1].reputation).toBeLessThan(0); // « ignorer » => dégradation
    expect(q.description).toContain('Hall');
  });
});

describe('GameManager — compteur de tâches d’entretien du jour', () => {
  it('registerMaintenanceDone incrémente + émet ; nextDay remet à zéro', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
      removeItem: () => undefined,
      clear: () => undefined
    });
    const gm = new GameManager();
    const events: string[] = [];
    gm.on('maintenance', () => events.push('maintenance'));
    gm.maintenanceDoneToday = CONFIG.maintenanceMaxPerDay - 1;
    expect(GameRules.canDoMaintenance(gm.maintenanceDoneToday)).toBe(true);
    gm.registerMaintenanceDone();
    expect(gm.maintenanceDoneToday).toBe(CONFIG.maintenanceMaxPerDay);
    expect(GameRules.canDoMaintenance(gm.maintenanceDoneToday)).toBe(false);
    expect(events).toEqual(['maintenance']);
    gm.nextDay();
    expect(gm.maintenanceDoneToday).toBe(0);
    expect(gm.maintenanceDay).toBe(gm.day);
    vi.unstubAllGlobals();
  });

  it('save/load : le compteur du jour est persisté avec son jour', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
      setItem: (k: string, v: string) => void store.set(k, String(v)),
      removeItem: (k: string) => void store.delete(k),
      clear: () => store.clear()
    });
    const gm = new GameManager();
    gm.maintenanceDay = gm.day;
    gm.maintenanceDoneToday = 2;
    gm.save();
    const gm2 = new GameManager();
    gm2.load();
    expect(gm2.maintenanceDoneToday).toBe(2);
    expect(gm2.maintenanceDay).toBe(gm.day);
    vi.unstubAllGlobals();
  });
});
