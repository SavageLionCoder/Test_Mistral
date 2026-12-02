import { describe, it, expect, beforeEach, vi } from 'vitest';
import { GameManager } from '../src/core/GameManager';
import { effectiveRiskChance, isChoiceUnlocked, resolveChoiceOutcome } from '../src/core/ChoiceRules';
import type { QuestChoice } from '../src/core/types';

function memStorage(): Storage {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => (m.has(k) ? (m.get(k) as string) : null),
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() { return m.size; }
  } as Storage;
}

describe('Chantier 13 \u2014 ChoiceRules : d\u00e9blocage des choix bonus', () => {
  let gm: GameManager;
  beforeEach(() => {
    vi.stubGlobal('localStorage', memStorage());
    gm = new GameManager();
  });

  it('requiresSkill : d\u00e9bloqu\u00e9 seulement au niveau requis', () => {
    const c: QuestChoice = { label: 'L', money: 0, reputation: 0, result: 'r', requiresSkill: { track: 'bricolage', level: 2 } };
    expect(isChoiceUnlocked(c, gm)).toBe(false);
    gm.addXp('bricolage', 50);
    expect(isChoiceUnlocked(c, gm)).toBe(true);
  });

  it('requiresUpgrade : d\u00e9bloqu\u00e9 si l\u2019\u00e9quipement de loge est install\u00e9', () => {
    const c: QuestChoice = { label: 'L', money: 0, reputation: 0, result: 'r', requiresUpgrade: 'caisse_outils' };
    expect(isChoiceUnlocked(c, gm)).toBe(false);
    gm.lodgeUpgrades.push('caisse_outils');
    expect(isChoiceUnlocked(c, gm)).toBe(true);
  });

  it('choix sans pr\u00e9requis toujours d\u00e9bloqu\u00e9', () => {
    expect(isChoiceUnlocked({ label: 'L', money: 0, reputation: 1, result: 'r' }, gm)).toBe(true);
  });
});

describe('Chantier 13 \u2014 ChoiceRules : prises de risque', () => {
  let gm: GameManager;
  beforeEach(() => {
    vi.stubGlobal('localStorage', memStorage());
    gm = new GameManager();
  });

  it('effectiveRiskChance : bonus de confiance + plafond [0.1, 0.95]', () => {
    const risk = { chance: 0.7, trustBonus: 0.08, failReputation: -4, failResult: 'rat\u00e9' };
    expect(effectiveRiskChance(risk, 0, 0)).toBe(0.7);
    expect(effectiveRiskChance(risk, 2, 0)).toBeCloseTo(0.86);
    expect(effectiveRiskChance({ chance: 1.5, failReputation: -1, failResult: 'x' }, 0, 0)).toBe(0.95);
    expect(effectiveRiskChance({ chance: 0.01, failReputation: -1, failResult: 'x' }, -5, 0)).toBe(0.1);
  });

  it('resolveChoiceOutcome : succ\u00e8s \u2192 deltas du choix ; \u00e9chec \u2192 failMoney/failReputation/failResult', () => {
    const c: QuestChoice = {
      label: 'Tenter le r\u00e9parateur', money: -5, reputation: 6, result: 'R\u00e9ussi.',
      risk: { chance: 0.7, failMoney: -8, failReputation: -4, failResult: '\u00c7a casse davantage.', failCascade: 'incident_agrave' }
    };
    const ok = resolveChoiceOutcome(c, 0, 0, () => 0.5);
    expect(ok.failed).toBe(false);
    expect(ok.money).toBe(-5);
    expect(ok.reputation).toBe(6);
    expect(ok.cascadeId).toBeUndefined();
    const fail = resolveChoiceOutcome(c, 0, 0, () => 0.9);
    expect(fail.failed).toBe(true);
    expect(fail.money).toBe(-8);
    expect(fail.reputation).toBe(-4);
    expect(fail.result).toBe('\u00c7a casse davantage.');
    expect(fail.cascadeId).toBe('incident_agrave');
  });

  it('resolveChoiceOutcome sans risk : choix appliqu\u00e9 tel quel + cascade du choix', () => {
    const c: QuestChoice = { label: 'L', money: -2, reputation: 3, result: 'r', cascade: 'plainte_etage' };
    const out = resolveChoiceOutcome(c, 1, 0, () => 0.99);
    expect(out.failed).toBe(false);
    expect(out.cascadeId).toBe('plainte_etage');
    expect(out.money).toBe(-2);
  });
});
