import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { GameManager } from '../src/core/GameManager';
import { ScenarioRules, type ScenarioData } from '../src/core/ScenarioRules';
import { PrestigeRules } from '../src/core/PrestigeRules';

const SCENARIOS: ScenarioData[] = [
  { id: 'lilas_classic', name: 'Résidence Les Lilas', difficulty: 'Normal', chips: [], modifiers: {} },
  { id: 'copro_faillite', name: 'Copro en faillite', difficulty: 'Difficile', chips: [], modifiers: { startMoney: 14, upkeepDelta: 2, rentDelta: 1, councilEveryDays: 2 } },
  { id: 'artistes_nuit', name: 'Maison des Artistes', difficulty: 'Moyen', chips: [], modifiers: { nightResidentRatio: 0.6, soirExtraHours: 1, conflictMultiplier: 1.3, tipBonus: 1 } },
  { id: 'grand_standing', name: 'Palais Haussmann', difficulty: 'Expert', chips: [], modifiers: { startMoney: 45, startReputation: 50, refuseEscalationMultiplier: 1.5, cleanMinForLevelUp: 75 } }
];
ScenarioRules.setData(SCENARIOS);

describe('Chantier 09 — public/data/scenarios.json', () => {
  const root = path.resolve(__dirname, '..');
  const data = JSON.parse(fs.readFileSync(path.join(root, 'public/data/scenarios.json'), 'utf-8')) as ScenarioData[];

  it('4 scénarios avec id, nom, difficulté et modificateurs cohérents', () => {
    expect(data.map((s) => s.id)).toEqual(['lilas_classic', 'copro_faillite', 'artistes_nuit', 'grand_standing']);
    for (const s of data) {
      expect(s.name).toBeTruthy();
      expect(['Normal', 'Moyen', 'Difficile', 'Expert']).toContain(s.difficulty);
      expect(s.modifiers).toBeTruthy();
      expect((s.chips ?? []).length).toBeGreaterThanOrEqual(2);
    }
    expect(data[1].modifiers.startMoney).toBe(14);
    expect(data[3].modifiers.startReputation).toBe(50);
  });
});

describe('Chantier 09 — ScenarioRules.applyOverrides (pur, immuable)', () => {
  const base = { startMoney: 32, startReputation: 40, dailyUpkeep: 4 };

  it('copro_faillite : argent de départ 14, charges +2 — sans muter la base', () => {
    const cfg = ScenarioRules.applyOverrides(base, 'copro_faillite');
    expect(cfg.startMoney).toBe(14);
    expect(cfg.startReputation).toBe(40);
    expect(base.startMoney).toBe(32); // CONFIG non muté
    expect(cfg).not.toBe(base);
  });

  it('lilas_classic : aucun changement ; scénario inconnu : base', () => {
    expect(ScenarioRules.applyOverrides(base, 'lilas_classic').startMoney).toBe(32);
    expect(ScenarioRules.applyOverrides(base, 'inconnu').startMoney).toBe(32);
  });

  it('helpers par scénario (entretien, loyers, conseil, soir, conflits, malus, propreté)', () => {
    expect(ScenarioRules.upkeepDelta('copro_faillite')).toBe(2);
    expect(ScenarioRules.rentDelta('copro_faillite')).toBe(1);
    expect(ScenarioRules.councilEveryDays('copro_faillite', 3)).toBe(2);
    expect(ScenarioRules.councilEveryDays('lilas_classic', 3)).toBe(3);
    expect(ScenarioRules.soirExtraHours('artistes_nuit')).toBe(1);
    expect(ScenarioRules.conflictMultiplier('artistes_nuit')).toBeCloseTo(1.3, 5);
    expect(ScenarioRules.tipBonus('artistes_nuit')).toBe(1);
    expect(ScenarioRules.refuseEscalationMultiplier('grand_standing')).toBeCloseTo(1.5, 5);
    expect(ScenarioRules.cleanMinForLevelUp('grand_standing')).toBe(75);
    expect(ScenarioRules.nightResidentRatio('artistes_nuit')).toBeCloseTo(0.6, 5);
  });
});

describe('Chantier 09 — PrestigeRules (titres, score, Hall of Fame)', () => {
  const stats = (over: Partial<Parameters<typeof PrestigeRules.titleFor>[0]>) => ({
    day: 10, reputation: 60, buildingLevel: 3, questsResolved: 12, investigationsResolved: 1,
    investigationFailures: 0, councilOwned: 0, avgTrust: 1, money: 30, loanActive: false,
    bricolageLevel: 0, maintenanceDone: 0, refusals: 0, escalations: 0, ...over
  });

  it('Détective de la Loge : >= 3 enquêtes et >= 75 % de réussite', () => {
    expect(PrestigeRules.titleFor(stats({ investigationsResolved: 3, investigationFailures: 1 }))).toBe('Détective de la Loge');
  });

  it('Éminence Grise : >= 4 propositions adoptées et confiance moyenne >= 1.5', () => {
    expect(PrestigeRules.titleFor(stats({ councilOwned: 4, avgTrust: 1.6 }))).toBe('Éminence Grise');
  });

  it('Mécène de la Résidence : >= 90 F sans crédit actif', () => {
    expect(PrestigeRules.titleFor(stats({ money: 95 }))).toBe('Mécène de la Résidence');
  });

  it('Main d\u2019Or : bricolage >= 2 et >= 8 entretiens', () => {
    expect(PrestigeRules.titleFor(stats({ bricolageLevel: 2, maintenanceDone: 9 }))).toBe('Main d\u2019Or');
  });

  it('Ange Gardien : 0 refus, 0 escalade sur >= 5 jours', () => {
    expect(PrestigeRules.titleFor(stats({ day: 6 }))).toBe('Ange Gardien');
  });

  it('Concierge des Lilas par défaut', () => {
    expect(PrestigeRules.titleFor(stats({ day: 4, refusals: 1 }))).toBe('Concierge des Lilas');
  });

  it('Score de Prestige : jours x10 + rép x2 + niveau x50 + quêtes x8 + enquêtes x25 - escalades x15', () => {
    const s = stats({ day: 10, reputation: 60, buildingLevel: 3, questsResolved: 12, investigationsResolved: 1, escalations: 2 });
    expect(PrestigeRules.scoreFor(s)).toBe(10 * 10 + 60 * 2 + 3 * 50 + 12 * 8 + 1 * 25 - 2 * 15);
  });

  it('Hall of Fame : top 5 persistant avec scénario, titre, jours, score', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => (store.has(k) ? (store.get(k) as string) : null),
      setItem: (k: string, v: string) => void store.set(k, String(v)),
      removeItem: (k: string) => store.delete(k),
      clear: () => store.clear()
    });
    localStorage.clear();
    PrestigeRules.submitToHallOfFame({ scenarioId: 'lilas_classic', title: 'Ange Gardien', day: 10, score: 400 });
    PrestigeRules.submitToHallOfFame({ scenarioId: 'copro_faillite', title: 'Concierge des Lilas', day: 8, score: 300 });
    const hof = PrestigeRules.getHallOfFame();
    expect(hof.length).toBe(2);
    expect(hof[0]).toMatchObject({ scenarioId: 'lilas_classic', score: 400 }); // trié par score décroissant
    for (let i = 0; i < 6; i++) PrestigeRules.submitToHallOfFame({ scenarioId: 'x', title: 't', day: 1, score: 100 + i });
    expect(PrestigeRules.getHallOfFame().length).toBe(5); // plafonné au top 5
    vi.unstubAllGlobals();
  });
});

describe('Chantier 09 — persistance scenarioId', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => (store.has(k) ? (store.get(k) as string) : null),
      setItem: (k: string, v: string) => void store.set(k, String(v)),
      removeItem: (k: string) => store.delete(k),
      clear: () => store.clear()
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('scenarioId sauvegardé et rechargé (défaut lilas_classic)', () => {
    const gm = new GameManager();
    expect(gm.scenarioId).toBe('lilas_classic');
    gm.scenarioId = 'grand_standing';
    gm.save();
    const gm2 = new GameManager();
    gm2.load();
    expect(gm2.scenarioId).toBe('grand_standing');
    localStorage.clear();
    const gm3 = new GameManager();
    gm3.load();
    expect(gm3.scenarioId).toBe('lilas_classic');
  });
});
