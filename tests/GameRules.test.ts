import { describe, it, expect, afterEach, vi } from 'vitest';
import { GameRules } from '../src/core/GameRules';
import { TimeSystem } from '../src/core/TimeSystem';
import { CONFIG } from '../src/core/GameConfig';
import type { QuestData, ResidentData, SpecialistSave } from '../src/core/types';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('GameRules', () => {
  it('clamp limite à [0, 100]', () => {
    expect(GameRules.clamp(-5)).toBe(0);
    expect(GameRules.clamp(150)).toBe(100);
    expect(GameRules.clamp(50)).toBe(50);
  });

  it('game over si argent ou réputation à 0', () => {
    expect(GameRules.isGameOver(0, 50)).toBe(true);
    expect(GameRules.isGameOver(50, 0)).toBe(true);
    expect(GameRules.isGameOver(50, 50)).toBe(false);
  });

  it('applyDeltas applique et clamp', () => {
    const r = GameRules.applyDeltas(95, 5, 10, -10);
    expect(r.money).toBe(100);
    expect(r.reputation).toBe(0);
  });

  it('clampTrust limite l’affinité des voisins à [-2, 3]', () => {
    expect(GameRules.clampTrust(-10)).toBe(-2);
    expect(GameRules.clampTrust(10)).toBe(3);
    expect(GameRules.clampTrust(2)).toBe(2);
    expect(GameRules.trustLabel(3)).toBe('Allié fidèle');
    expect(GameRules.trustLabel(-2)).toBe('Hostile');
  });

  it('apartmentLabel nomme les appartements (2A, 2B…)', () => {
    expect(GameRules.apartmentLabel(2, 0)).toBe('2A');
    expect(GameRules.apartmentLabel(2, 1)).toBe('2B');
    expect(GameRules.apartmentLabel(0, 0)).toBe('0A');
    expect(GameRules.apartmentLabel(3, 1)).toBe('3B');
  });

  it('buildingTier calcule le niveau visuel de l’immeuble', () => {
    expect(GameRules.buildingTier(20, 5, 10)).toBe(0);
    expect(GameRules.buildingTier(50, 1, 0)).toBe(1);
    expect(GameRules.buildingTier(65, 1, 0)).toBe(2);
    expect(GameRules.buildingTier(50, 3, 2)).toBe(2);
    expect(GameRules.buildingTier(82, 2, 3)).toBe(3);
    expect(GameRules.buildingTier(70, 5, 6)).toBe(3);
  });

  it('questById retrouve une quete par son id', () => {
    const quests = [{ id: 'a' }, { id: 'b' }] as QuestData[];
    expect(GameRules.questById(quests, 'b')?.id).toBe('b');
    expect(GameRules.questById(quests, 'zzz')).toBeUndefined();
  });

  it('poolQuests ne garde que les quetes libres et les tetes de chaine (partie 1)', () => {
    const quests = [
      { id: 'libre' },
      { id: 'c_p1', chain: 'c', part: 1, parts: 5, next: 'c_p2' },
      { id: 'c_p2', chain: 'c', part: 2, parts: 5, next: 'c_p3' },
      { id: 'c_p5', chain: 'c', part: 5, parts: 5 }
    ] as QuestData[];
    expect(GameRules.poolQuests(quests).map((q) => q.id)).toEqual(['libre', 'c_p1']);
  });
});

describe('TimeSystem cycle jour/nuit', () => {
  it('retourne jour plein en milieu de journée, crépuscule au coucher, nuit le soir', () => {
    const day = TimeSystem.computeCycleWeights(0.32);
    expect(day.day).toBe(1);
    expect(day.night).toBe(0);
    expect(day.phase).toBe('day');

    const dusk = TimeSystem.computeCycleWeights(0.59);
    expect(dusk.dusk).toBeCloseTo(1, 2);
    expect(dusk.phase).toBe('dusk');

    const night = TimeSystem.computeCycleWeights(0.8);
    expect(night.night).toBe(1);
    expect(night.day).toBe(0);
    expect(night.phase).toBe('night');
  });
});

describe('Règles des spécialistes (prix = délai, planning)', () => {
  it('specialistTierCost lit le palier dans CONFIG', () => {
    expect(GameRules.specialistTierCost('eco')).toBe(CONFIG.specialistTiers.eco.cost);
    expect(GameRules.specialistTierCost('standard')).toBe(CONFIG.specialistTiers.standard.cost);
    expect(GameRules.specialistTierCost('urgence')).toBe(CONFIG.specialistTiers.urgence.cost);
    expect(GameRules.specialistTierCost('urgence')).toBeGreaterThan(GameRules.specialistTierCost('standard'));
    expect(GameRules.specialistTierCost('standard')).toBeGreaterThan(GameRules.specialistTierCost('eco'));
  });

  it('specialistDelay : urgence = 0 (dans la journée), standard/eco bornés par leur plage', () => {
    expect(GameRules.specialistDelay('urgence')).toBe(0);
    vi.spyOn(Math, 'random').mockReturnValue(0);
    expect(GameRules.specialistDelay('standard')).toBe(1);
    expect(GameRules.specialistDelay('eco')).toBe(3);
    vi.spyOn(Math, 'random').mockReturnValue(0.999);
    expect(GameRules.specialistDelay('standard')).toBe(2);
    expect(GameRules.specialistDelay('eco')).toBe(4);
  });

  it('specialistPlanning : horizon jours J+1..J+horizon, interventions au bon jour', () => {
    const specs: SpecialistSave[] = [
      { kind: 'plombier', arrivalDay: 2, tier: 'standard', questId: 'fuite' },
      { kind: 'serrurier', arrivalDay: 5, tier: 'eco' },
      { kind: 'detective', arrivalDay: 5, tier: 'standard' }
    ];
    const p = GameRules.specialistPlanning(specs, 1, CONFIG.planningDays);
    expect(p.map((d) => d.day)).toEqual([2, 3, 4, 5]);
    expect(p[0].items).toEqual([specs[0]]);
    expect(p[1].items).toEqual([]);
    expect(p[2].items).toEqual([]);
    expect(p[3].items).toEqual([specs[1], specs[2]]);
    expect(GameRules.specialistPlanning([], 7, 4).every((d) => d.items.length === 0)).toBe(true);
  });
});

describe('Médaille de fin de partie', () => {
  it('🥉 à partir de 3 jours, 🥈 à 5, 🥇 à 10, sinon 🎟️', () => {
    expect(GameRules.medal(1)).toBe('🎟️');
    expect(GameRules.medal(2)).toBe('🎟️');
    expect(GameRules.medal(3)).toBe('🥉');
    expect(GameRules.medal(4)).toBe('🥉');
    expect(GameRules.medal(5)).toBe('🥈');
    expect(GameRules.medal(9)).toBe('🥈');
    expect(GameRules.medal(10)).toBe('🥇');
    expect(GameRules.medal(30)).toBe('🥇');
  });
});


describe('GameRules (moral / aimé / social)', () => {
  const res = (id: string, apartment: number, extra: Partial<ResidentData> = {}): ResidentData => ({
    id,
    name: id,
    color: '#fff',
    apartment,
    ...extra
  });

  it('moraleLabel / likedLabel : paliers 70 / 40 / 20', () => {
    expect(GameRules.moraleLabel(80)).toBe('Heureux');
    expect(GameRules.moraleLabel(50)).toBe('Stable');
    expect(GameRules.moraleLabel(25)).toBe('Fragile');
    expect(GameRules.moraleLabel(5)).toBe('Au fond du gouffre');
    expect(GameRules.likedLabel(80)).toBe('Adoré de tous');
    expect(GameRules.likedLabel(50)).toBe('Apprécié');
    expect(GameRules.likedLabel(25)).toBe('En froid');
    expect(GameRules.likedLabel(0)).toBe('Détesté');
  });

  it('socialBaseline : 50 + somme (affinités + alliances) x facteur, clampé [0,100]', () => {
    const a = res('a', 0, { affinities: { b: 2, c: -2 } });
    const b = res('b', 1);
    const c = res('c', 2);
    // a-b : 2 déclarée + 1 même étage = 3 ; a-c : -2 (étages différents) => somme 1 => 52
    expect(GameRules.socialBaseline(a, [b, c], {}, 2)).toBe(52);
    // alliance a|b +2 => (3+2-2) => 50 + 6 = 56... somme = 3+2 + (-2) = 3 => 56
    expect(GameRules.socialBaseline(a, [b, c], { 'a|b': 2 }, 2)).toBe(56);
    expect(GameRules.socialBaseline(a, [], {}, 2)).toBe(50);
    const x = res('x', 4, { affinities: { a: -3 } }); // étage différent : -3 seul
    expect(GameRules.socialBaseline(a, [x], {}, 2)).toBe(44); // 50 - 6
  });

  it('socialDriftDelta : au plus `drift` vers la baseline, 0 si égal', () => {
    expect(GameRules.socialDriftDelta(50, 60, 2)).toBe(2);
    expect(GameRules.socialDriftDelta(50, 51, 2)).toBe(1);
    expect(GameRules.socialDriftDelta(60, 50, 2)).toBe(-2);
    expect(GameRules.socialDriftDelta(50, 50, 2)).toBe(0);
    expect(GameRules.socialDriftDelta(50, 90)).toBe(CONFIG.likedDriftPerDay);
  });
});
