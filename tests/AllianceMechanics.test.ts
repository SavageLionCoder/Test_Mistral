// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import {
  AllianceRules,
  conflictStage,
  conflictStageName,
  dominoAllies,
  floorBondPairs,
  historicReconciliation,
  mediationTargets,
  petitionNeeded,
  residentVoteStance,
  vacationAlly
} from '../src/core/AllianceRules';
import type { ResidentData } from '../src/core/types';

const res = (id: string, apartment: number): ResidentData =>
  ({ id, name: id, apartment, color: '#fff', trait: 'gentil', job: 'ouvrier', rhythm: 'matinal', budget: 2, lore: '' } as unknown as ResidentData);

const rA = res('alice', 0);
const rB = res('bob', 1);
const rC = res('celine', 2);
const rD = res('dora', 4);

describe('Chantier 17 — alliances et conflits visibles', () => {
  it('residentVoteStance : le bloc vote pour, les hostiles contre, les autres hésitent', () => {
    expect(residentVoteStance('alice', 'rule', 1, ['alice', 'bob'])).toBe('pour');
    expect(residentVoteStance('celine', 'improvement', 0, ['alice', 'bob'])).toBe('indecis');
    expect(residentVoteStance('dora', 'rule', -1, [])).toBe('contre');
    expect(residentVoteStance('celine', 'rule', 1, [])).toBe('pour');
  });

  it('entraide vacances : un allié >= 2 présent évite la corvée plantes/courrier', () => {
    const alliances = { 'alice|bob': 2, 'alice|celine': 1 };
    expect(vacationAlly(alliances, [rA, rB, rC], 'alice', ['bob', 'celine'])?.id).toBe('bob');
    expect(vacationAlly(alliances, [rA, rB, rC], 'alice', ['celine'])).toBeNull();
  });

  it('palier soudé : deux voisins du même étage avec alliance >= 2', () => {
    const alliances = { 'alice|bob': 2, 'alice|celine': 3, 'celine|dora': 3 };
    expect(floorBondPairs(alliances, [rA, rB, rC, rD], 2)).toEqual([['alice', 'bob']]);
    expect(floorBondPairs({ 'alice|bob': 1 }, [rA, rB], 2)).toEqual([]);
  });

  it('pétition de bloc : >= 3 alliés mécontents (confiance moyenne < 0)', () => {
    expect(petitionNeeded(['a', 'b', 'c'], -1)).toBe(true);
    expect(petitionNeeded(['a', 'b'], -1)).toBe(false);
    expect(petitionNeeded(['a', 'b', 'c'], 0)).toBe(false);
  });

  it('effet domino : alliés >= 2 du résident touché', () => {
    const alliances = { 'alice|bob': 2, 'alice|celine': 3, 'bob|celine': 1 };
    expect(dominoAllies(alliances, [rA, rB, rC], 'celine').sort()).toEqual(['alice']);
  });

  it('escalade en 3 stades puis réconciliation historique', () => {
    expect(conflictStage(0)).toBe(0);
    expect(conflictStage(-1)).toBe(1);
    expect(conflictStage(-2)).toBe(2);
    expect(conflictStage(-3)).toBe(3);
    expect(conflictStageName(2)).toContain('Guerre froide');
    expect(historicReconciliation(-2, 1)).toBe(true);
    expect(historicReconciliation(-1, 1)).toBe(false);
    expect(historicReconciliation(-2, 0)).toBe(false);
  });

  it('médiation : cibles = paires en guerre froide (stade >= 2)', () => {
    const alliances = { 'alice|bob': -2, 'celine|dora': -1 };
    expect(mediationTargets(alliances, [rA, rB, rC, rD])).toEqual([['alice', 'bob']]);
  });

  it('AllianceRules.pairScore lit la clé normalisée pairKey', () => {
    expect(AllianceRules.pairScore({ 'alice|bob': -3 }, 'bob', 'alice')).toBe(-3);
  });
});
