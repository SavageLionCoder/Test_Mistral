import { describe, it, expect } from 'vitest';
import { GameRules } from '../src/core/GameRules';
import { CONFIG } from '../src/core/GameConfig';
import type { CouncilProposalData, WorkElement } from '../src/core/types';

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
  it('se réunit tous les 4 jours (J4, J8…) selon CONFIG.councilInterval', () => {
    expect(CONFIG.councilInterval).toBe(4);
    expect(GameRules.isCouncilDay(4)).toBe(true);
    expect(GameRules.isCouncilDay(8)).toBe(true);
    expect(GameRules.isCouncilDay(12)).toBe(true);
    expect(GameRules.isCouncilDay(3)).toBe(false);
    expect(GameRules.isCouncilDay(1)).toBe(false);
    expect(GameRules.isCouncilDay(0)).toBe(false);
  });

  it('nextCouncilDay donne la prochaine réunion strictement après le jour courant', () => {
    expect(GameRules.nextCouncilDay(1)).toBe(4);
    expect(GameRules.nextCouncilDay(3)).toBe(4);
    expect(GameRules.nextCouncilDay(4)).toBe(8);
    expect(GameRules.nextCouncilDay(7)).toBe(8);
    expect(GameRules.nextCouncilDay(8)).toBe(12);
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

const workProposal = (id: string, element: WorkElement, level: number, asset?: string): CouncilProposalData => ({
  id,
  kind: 'improvement',
  title: id,
  description: '',
  cost: 10 * level,
  reputation: level,
  moneyPerDay: 0,
  calm: false,
  trustAll: 0,
  accepted: '',
  rejected: '',
  work: asset ? { element, level, asset } : { element, level }
});

const works: CouncilProposalData[] = [
  workProposal('escalier_n1', 'escalier', 1, 'stair_lvl1'),
  workProposal('escalier_n2', 'escalier', 2, 'stair_lvl2'),
  workProposal('escalier_n3', 'escalier', 3, 'stair_lvl3'),
  workProposal('lumieres_n1', 'lumieres', 1, 'light_lvl1'),
  workProposal('lumieres_n2', 'lumieres', 2, 'light_lvl2'),
  workProposal('lumieres_n3', 'lumieres', 3, 'light_lvl3'),
  workProposal('toit_n1', 'toit', 1, 'roof_lvl1'),
  workProposal('toit_n2', 'toit', 2, 'roof_lvl2'),
  workProposal('toit_n3', 'toit', 3, 'roof_lvl3'),
  workProposal('isolation_n1', 'isolation', 1),
  workProposal('isolation_n2', 'isolation', 2),
  workProposal('isolation_n3', 'isolation', 3)
];

describe('Travaux du conseil (niveaux visuels par élément)', () => {
  it('workLevels : niveau max adopté par élément, 0 si aucun', () => {
    expect(GameRules.workLevels(works, [])).toEqual({ escalier: 0, lumieres: 0, toit: 0, isolation: 0 });
    expect(GameRules.workLevels(works, ['escalier_n1', 'escalier_n3', 'toit_n2'])).toEqual({
      escalier: 3,
      lumieres: 0,
      toit: 2,
      isolation: 0
    });
    expect(GameRules.workLevels(works, ['isolation_n1', 'inconnu'])).toEqual({
      escalier: 0,
      lumieres: 0,
      toit: 0,
      isolation: 1
    });
    expect(GameRules.workLevels([], ['escalier_n1'])).toEqual({ escalier: 0, lumieres: 0, toit: 0, isolation: 0 });
  });

  it('canProposeWork : niveau 1 toujours proposable, niveau n exige le niveau n-1 adopté', () => {
    expect(GameRules.canProposeWork(works, [], 'escalier_n1')).toBe(true);
    expect(GameRules.canProposeWork(works, [], 'escalier_n2')).toBe(false);
    expect(GameRules.canProposeWork(works, [], 'escalier_n3')).toBe(false);
    expect(GameRules.canProposeWork(works, ['escalier_n1'], 'escalier_n2')).toBe(true);
    expect(GameRules.canProposeWork(works, ['escalier_n1'], 'escalier_n3')).toBe(false);
    expect(GameRules.canProposeWork(works, ['escalier_n1', 'escalier_n2'], 'escalier_n3')).toBe(true);
    expect(GameRules.canProposeWork(works, ['escalier_n2'], 'escalier_n3')).toBe(true); // n-1 (n2) adopté
    expect(GameRules.canProposeWork(works, ['toit_n1'], 'isolation_n1')).toBe(true);
  });

  it('canProposeWork : proposition sans champ work (règle) ou id inconnu -> true', () => {
    expect(GameRules.canProposeWork(proposals, [], 'a')).toBe(true);
    expect(GameRules.canProposeWork(works, [], 'inconnu')).toBe(true);
  });
});
