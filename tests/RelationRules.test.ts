import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { RelationRules } from '../src/core/RelationRules';
import type { QuestChoice, QuestData, ResidentData } from '../src/core/types';

const resident = (id: string, apartment: number, extra: Partial<ResidentData> = {}): ResidentData => ({
  id,
  name: 'Voisin ' + id,
  color: '#fff',
  apartment,
  ...extra
});

const quest = (id: string, extra: Partial<QuestData> = {}): QuestData => ({
  id,
  title: id,
  description: 'd',
  residentId: 'r1',
  mystery: false,
  caseId: '',
  choices: [],
  ...extra
});

const choice = (label: string, extra: Partial<QuestChoice> = {}): QuestChoice => ({
  label,
  money: 0,
  reputation: 2,
  result: '',
  ...extra
});

describe('RelationRules — chantier 01 : dilemmes diplomatiques', () => {
  const residents = [
    resident('r1', 0),
    resident('r2', 1),
    resident('r3', 2),
    resident('r4', 3)
  ];
  const callerApt = { floor: 0, resident: residents[0] };

  it('relations explicites : cible caller / involves / floor / all résolues et cumulées', () => {
    const q = quest('d1', { residentId: 'r1', involves: 'r2' });
    const c = choice('Arbitrer', {
      relations: [
        { target: 'caller', trust: 1, liked: 2 },
        { target: 'involves', trust: -1, liked: -2 },
        { target: 'floor', liked: 1 },
        { target: 'all', trust: 0, liked: 1 }
      ]
    });
    // 'floor' : mêmes voisins d'étage que le demandeur (r1, r2 sur l'étage 0 via apartment 0/1, 2 colonnes)
    const deltas = RelationRules.resolveChoiceRelations(q, c, residents, { floor: 0, resident: residents[0], columns: 2 });
    const by = (id: string) => deltas.find((d) => d.residentId === id);
    expect(by('r1')).toMatchObject({ trust: 1, liked: 4 }); // caller(+2) + floor(+1) + all(+1)
    expect(by('r2')).toMatchObject({ trust: -1, liked: 0 }); // involves(-2) + floor(+1) + all(+1)
    expect(by('r3')).toMatchObject({ trust: 0, liked: 1 }); // all
    expect(deltas.every((d) => d.name.startsWith('Voisin '))).toBe(true);
  });

  it('fallback dispute — choix rapide gratuit : demandeur +1/+4, impliqué -1/-4', () => {
    const q = quest('d2', { residentId: 'r1', involves: 'r2' });
    const c = choice('Régler en 2 minutes', { money: 0, reputation: 2, hours: 0 });
    const deltas = RelationRules.resolveChoiceRelations(q, c, residents, callerApt);
    expect(deltas).toEqual([
      { residentId: 'r1', name: 'Voisin r1', trust: 1, liked: 4 },
      { residentId: 'r2', name: 'Voisin r2', trust: -1, liked: -4 }
    ]);
  });

  it('fallback dispute — médiation (>= 2h) ou payant : les deux parties gagnent +1/+3', () => {
    const q = quest('d3', { residentId: 'r1', involves: 'r2' });
    const med = choice('Médiation approfondie', { hours: 2, money: 0, reputation: 1 });
    expect(RelationRules.resolveChoiceRelations(q, med, residents, callerApt)).toEqual([
      { residentId: 'r1', name: 'Voisin r1', trust: 1, liked: 3 },
      { residentId: 'r2', name: 'Voisin r2', trust: 1, liked: 3 }
    ]);
    const paid = choice('Dédommager', { hours: 0, money: -5, reputation: 1 });
    expect(RelationRules.resolveChoiceRelations(q, paid, residents, callerApt)).toEqual([
      { residentId: 'r1', name: 'Voisin r1', trust: 1, liked: 3 },
      { residentId: 'r2', name: 'Voisin r2', trust: 1, liked: 3 }
    ]);
  });

  it('fallback dispute — choix négatif : demandeur -1/-5, impliqué +2 aimé', () => {
    const q = quest('d4', { residentId: 'r1', involves: 'r2' });
    const c = choice('Ignorer', { reputation: -3 });
    expect(RelationRules.resolveChoiceRelations(q, c, residents, callerApt)).toEqual([
      { residentId: 'r1', name: 'Voisin r1', trust: -1, liked: -5 },
      { residentId: 'r2', name: 'Voisin r2', trust: 0, liked: 2 }
    ]);
  });

  it('sans involves ni relations : aucune variation', () => {
    const q = quest('solo', { residentId: 'r1' });
    expect(RelationRules.resolveChoiceRelations(q, choice('A'), residents, callerApt)).toEqual([]);
  });

  it('choice.relations prioritaire sur le fallback', () => {
    const q = quest('d5', { residentId: 'r1', involves: 'r2' });
    const c = choice('Explicite', { relations: [{ target: 'involves', trust: 2 }] });
    const deltas = RelationRules.resolveChoiceRelations(q, c, residents, callerApt);
    expect(deltas).toEqual([{ residentId: 'r2', name: 'Voisin r2', trust: 2, liked: 0 }]);
  });
});
