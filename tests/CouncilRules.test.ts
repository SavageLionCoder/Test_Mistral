import { describe, it, expect } from 'vitest';
import { GameRules } from '../src/core/GameRules';
import { CONFIG } from '../src/core/GameConfig';
import type { CouncilProposalData } from '../src/core/types';

const proposals: CouncilProposalData[] = [
  {
    id: 'a',
    kind: 'improvement',
    title: 'A',
    description: '',
    cost: 10,
    reputation: 5,
    moneyPerDay: 2,
    calm: false,
    trustAll: 0,
    accepted: '',
    rejected: ''
  },
  {
    id: 'b',
    kind: 'rule',
    title: 'B',
    description: '',
    cost: 0,
    reputation: 2,
    moneyPerDay: 1,
    calm: true,
    trustAll: 1,
    accepted: '',
    rejected: ''
  },
  {
    id: 'c',
    kind: 'rule',
    title: 'C',
    description: '',
    cost: 0,
    reputation: 0,
    moneyPerDay: 0,
    calm: true,
    trustAll: 0,
    accepted: '',
    rejected: ''
  }
];

describe('Conseil syndical (GameRules)', () => {
  it('se réunit tous les 7 jours (J7, J14…) selon CONFIG.councilInterval', () => {
    expect(CONFIG.councilInterval).toBe(7);
    expect(GameRules.isCouncilDay(7)).toBe(true);
    expect(GameRules.isCouncilDay(14)).toBe(true);
    expect(GameRules.isCouncilDay(21)).toBe(true);
    expect(GameRules.isCouncilDay(6)).toBe(false);
    expect(GameRules.isCouncilDay(1)).toBe(false);
    expect(GameRules.isCouncilDay(0)).toBe(false);
  });

  it('nextCouncilDay donne la prochaine réunion strictement après le jour courant', () => {
    expect(GameRules.nextCouncilDay(1)).toBe(7);
    expect(GameRules.nextCouncilDay(6)).toBe(7);
    expect(GameRules.nextCouncilDay(7)).toBe(14);
    expect(GameRules.nextCouncilDay(13)).toBe(14);
    expect(GameRules.nextCouncilDay(14)).toBe(21);
  });

  it('councilAcceptChance reste bornée et croît avec la réputation et la confiance', () => {
    expect(GameRules.councilAcceptChance(0, -2)).toBeCloseTo(0.06);
    expect(GameRules.councilAcceptChance(100, 3)).toBe(0.95);
    expect(GameRules.councilAcceptChance(80, 2)).toBeGreaterThan(GameRules.councilAcceptChance(20, -1));
    expect(GameRules.councilAcceptChance(50, 0)).toBeCloseTo(0.5);
    for (const rep of [0, 25, 50, 75, 100]) {
      for (const t of [-2, 0, 3]) {
        const p = GameRules.councilAcceptChance(rep, t);
        expect(p).toBeGreaterThanOrEqual(0.05);
        expect(p).toBeLessThanOrEqual(0.95);
      }
    }
  });

  it('councilDailyIncome somme le revenu/jour des propositions adoptées uniquement', () => {
    expect(GameRules.councilDailyIncome(proposals, [])).toBe(0);
    expect(GameRules.councilDailyIncome(proposals, ['a'])).toBe(2);
    expect(GameRules.councilDailyIncome(proposals, ['a', 'b'])).toBe(3);
    expect(GameRules.councilDailyIncome(proposals, ['a', 'b', 'inconnu'])).toBe(3);
    expect(GameRules.councilDailyIncome(proposals, ['c'])).toBe(0);
  });

  it('escalationFactor ralentit l’escalade avec les règles apaisantes, borné à 0.4', () => {
    expect(GameRules.escalationFactor(0)).toBe(1);
    expect(GameRules.escalationFactor(1)).toBeCloseTo(0.8);
    expect(GameRules.escalationFactor(3)).toBeCloseTo(0.4);
    expect(GameRules.escalationFactor(10)).toBe(0.4);
  });
});
