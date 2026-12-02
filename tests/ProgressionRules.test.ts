import { describe, it, expect } from 'vitest';
import { GameRules } from '../src/core/GameRules';
import { CONFIG } from '../src/core/GameConfig';
import { specialQuest } from '../src/core/specialQuests';
import contractsJson from '../public/data/contracts.json';
import skillsJson from '../public/data/skills.json';
import poolJson from '../public/data/residents_pool.json';
import residentsJson from '../public/data/residents.json';
import casesJson from '../public/data/cases.json';
import buildingJson from '../public/data/building.json';
import { questsJson } from './helpers/quests';
import type {
  CaseData,
  ContractData,
  QuestData,
  ResidentData,
  SkillTrackData,
  BuildingData
} from '../src/core/types';

const quests = questsJson as unknown as QuestData[];
const residents = residentsJson as unknown as ResidentData[];
const cases = casesJson as unknown as CaseData[];
const building = buildingJson as unknown as BuildingData;
const contracts = contractsJson as unknown as ContractData[];
const skills = skillsJson as unknown as SkillTrackData[];
const pool = poolJson as unknown as ResidentData[];

describe('V1 : points d\u2019action, urgence, reporter, cascades', () => {
  it('questApCost : ap explicite, sinon urgence, sinon 1', () => {
    expect(GameRules.questApCost({ ap: 2 } as QuestData)).toBe(2);
    expect(GameRules.questApCost({ urgence: 3 } as QuestData)).toBe(3);
    expect(GameRules.questApCost({} as QuestData)).toBe(1);
  });

  it('toutes les qu\u00eates du data ont urgence/ap/xpTrack renseign\u00e9s', () => {
    for (const q of quests) {
      expect([1, 2, 3]).toContain(q.urgence);
      expect(q.ap).toBe(q.urgence);
      expect(['bricolage', 'mediation', 'enquete']).toContain(q.xpTrack);
    }
  });

  it('canPostpone : confiance >= postponeTrustMin', () => {
    expect(GameRules.canPostpone(CONFIG.postponeTrustMin)).toBe(true);
    expect(GameRules.canPostpone(CONFIG.postponeTrustMin - 1)).toBe(false);
  });

  it('pardonneEscalade : un voisin de confiance (>= 2) ne perd pas de confiance', () => {
    expect(GameRules.pardonneEscalade(2)).toBe(true);
    expect(GameRules.pardonneEscalade(3)).toBe(true);
    expect(GameRules.pardonneEscalade(1)).toBe(false);
  });

  it('cascade : la fuite a une cible de cascade resolvable (qu\u00eate sp\u00e9ciale)', () => {
    const fuite = quests.find((q) => q.id === 'fuite')!;
    expect(fuite.cascade).toBe('fuite_propagee');
    expect(specialQuest(fuite.cascade!, 'mme_dubois')?.id).toBe('fuite_propagee');
    expect(GameRules.cascadeTarget(quests, fuite)).toBeUndefined();
  });

  it('choiceApCost : 2 si positif pour tous, 1 si mixte, 0 si purement n\u00e9gatif ou neutre', () => {
    expect(GameRules.choiceApCost({ money: 5, reputation: 3 })).toBe(2);
    expect(GameRules.choiceApCost({ money: 5, reputation: 0 })).toBe(2);
    expect(GameRules.choiceApCost({ money: 0, reputation: 4 })).toBe(2);
    expect(GameRules.choiceApCost({ money: 5, reputation: -2 })).toBe(1);
    expect(GameRules.choiceApCost({ money: -5, reputation: 2 })).toBe(1);
    expect(GameRules.choiceApCost({ money: -5, reputation: -2 })).toBe(0);
    expect(GameRules.choiceApCost({ money: 0, reputation: -2 })).toBe(0);
    expect(GameRules.choiceApCost({ money: 0, reputation: 0 })).toBe(0);
  });

  it('questSpawnedOnDay / chainStarted / arcSpawnsToday', () => {
    expect(GameRules.questSpawnedOnDay({ q1: 3 }, 'q1', 3)).toBe(true);
    expect(GameRules.questSpawnedOnDay({ q1: 3 }, 'q1', 4)).toBe(false);
    expect(GameRules.questSpawnedOnDay({}, 'q1', 1)).toBe(false);
    expect(GameRules.chainStarted('a', ['a'])).toBe(true);
    expect(GameRules.chainStarted('a', ['b'])).toBe(false);
    expect(GameRules.chainStarted(undefined, ['a'])).toBe(false);
    expect(GameRules.arcSpawnsToday('a', { a: 2 })).toBe(2);
    expect(GameRules.arcSpawnsToday('a', {})).toBe(0);
    expect(GameRules.arcSpawnsToday(undefined, { a: 2 })).toBe(0);
  });

  it('canSpawnPoolQuest : anti-doublon du jour, arc unique, quota d\u2019arc/jour', () => {
    expect(CONFIG.maxArcQuestsPerDay).toBe(2);
    const ctx = { day: 2, spawnedOn: { q1: 2 }, arcsStarted: ['arcA'], arcToday: { arcA: 1 }, maxArcPerDay: CONFIG.maxArcQuestsPerDay };
    expect(GameRules.canSpawnPoolQuest({ id: 'q1' }, ctx)).toBe(false); // d\u00e9j\u00e0 sortie aujourd\u2019hui
    expect(GameRules.canSpawnPoolQuest({ id: 'q2', chain: 'arcA' }, ctx)).toBe(false); // arc d\u00e9j\u00e0 lanc\u00e9
    expect(GameRules.canSpawnPoolQuest({ id: 'q2', chain: 'arcB' }, ctx)).toBe(true); // arcB libre
    const full = { ...ctx, arcToday: { arcB: 2 } };
    expect(GameRules.canSpawnPoolQuest({ id: 'q2', chain: 'arcB' }, full)).toBe(false); // quota arcB atteint
  });

  it('canSpawnFollowup : la suite d\u2019un arc lanc\u00e9 reste \u00e9ligible tant que le quota du jour n\u2019est pas atteint', () => {
    const ctx = { day: 2, spawnedOn: { p2: 2 }, arcToday: { arcA: 1 }, maxArcPerDay: CONFIG.maxArcQuestsPerDay };
    expect(GameRules.canSpawnFollowup({ id: 'p2', chain: 'arcA' }, ctx)).toBe(false); // d\u00e9j\u00e0 sortie aujourd\u2019hui
    expect(GameRules.canSpawnFollowup({ id: 'p3', chain: 'arcA' }, ctx)).toBe(true); // quota 1 < 2
    expect(GameRules.canSpawnFollowup({ id: 'p3' }, ctx)).toBe(true); // pas d\u2019arc
    const full = { ...ctx, arcToday: { arcA: 2 } };
    expect(GameRules.canSpawnFollowup({ id: 'p3', chain: 'arcA' }, full)).toBe(false); // quota atteint
  });
});

describe('V1 : occupancy (horaires, vacances, vacance)', () => {
  it('statusForSchedule : day -> work le jour, present sinon ; night -> work la nuit', () => {
    expect(GameRules.statusForSchedule('day', 'day')).toBe('work');
    expect(GameRules.statusForSchedule('day', 'night')).toBe('present');
    expect(GameRules.statusForSchedule('night', 'night')).toBe('work');
    expect(GameRules.statusForSchedule('night', 'day')).toBe('present');
    expect(GameRules.statusForSchedule('home', 'day')).toBe('present');
    expect(GameRules.statusForSchedule(undefined, 'day')).toBe('present');
  });

  it('randDays reste dans [min, max]', () => {
    for (let i = 0; i < 50; i++) {
      const d = GameRules.randDays(CONFIG.vacationMinDays, CONFIG.vacationMaxDays);
      expect(d).toBeGreaterThanOrEqual(CONFIG.vacationMinDays);
      expect(d).toBeLessThanOrEqual(CONFIG.vacationMaxDays);
    }
  });

  it('les 8 r\u00e9sidents ont un horaire, un \u00e2ge et une richesse (base des alliances)', () => {
    for (const r of residents) {
      expect(['day', 'night', 'home']).toContain(r.schedule);
      expect(typeof r.age).toBe('number');
      expect(['poor', 'mid', 'rich']).toContain(r.wealth);
    }
  });

  it('le pool de nouveaux r\u00e9sidents est valide et disjoint des r\u00e9sidents actuels', () => {
    expect(pool.length).toBeGreaterThanOrEqual(3);
    const ids = new Set(residents.map((r) => r.id));
    for (const r of pool) {
      expect(ids.has(r.id)).toBe(false);
      expect(r.schedule).toBeDefined();
      expect(r.lore!.length).toBeGreaterThan(20);
    }
  });
});

describe('V1 : contrats du syndic', () => {
  it('contracts.json : cibles valides, r\u00e9compenses coh\u00e9rentes', () => {
    expect(contracts.length).toBeGreaterThanOrEqual(6);
    const types = ['quests', 'reputation', 'money', 'investigations', 'commonCondition'];
    for (const c of contracts) {
      expect(types).toContain(c.target.type);
      expect(c.target.value).toBeGreaterThan(0);
      expect(c.rewardMoney).toBeGreaterThanOrEqual(0);
      expect(c.failReputation).toBeLessThan(0);
    }
  });

  it('contractProgress / contractDone', () => {
    const gm = { questsResolved: 12, day: 7, reputation: 70, money: 80, weekStartQuests: 5, investigations: 2, commonMin: 55 };
    expect(GameRules.contractProgress({ type: 'quests', value: 10 }, gm)).toBe(7);
    expect(GameRules.contractProgress({ type: 'investigations', value: 3 }, gm)).toBe(2);
    expect(GameRules.contractProgress({ type: 'reputation', value: 65 }, gm)).toBe(70);
    expect(GameRules.contractDone({ type: 'quests', value: 7 }, 7)).toBe(true);
    expect(GameRules.contractDone({ type: 'quests', value: 8 }, 7)).toBe(false);
  });
});

describe('V2 : \u00e9conomie', () => {
  it('rentFor : 0 si vacant ou confiance <= -1, sinon rentPerApartment', () => {
    expect(GameRules.rentFor('present', 0)).toBe(CONFIG.rentPerApartment);
    expect(GameRules.rentFor('vacant', 3)).toBe(0);
    expect(GameRules.rentFor('present', -1)).toBe(0);
    expect(GameRules.rentWithheld('present', -1)).toBe(true);
    expect(GameRules.rentWithheld('present', 0)).toBe(false);
  });

  it('loanRepayToday : jamais plus que le restant d\u00fb', () => {
    expect(GameRules.loanRepayToday(null)).toBe(0);
    expect(GameRules.loanRepayToday({ remaining: 30, perDay: 3 })).toBe(3);
    expect(GameRules.loanRepayToday({ remaining: 2, perDay: 3 })).toBe(2);
    expect(GameRules.loanRepayToday({ remaining: 0, perDay: 3 })).toBe(0);
  });
});

describe('V2 : alliances dynamiques', () => {
  it('pairKey est sym\u00e9trique', () => {
    expect(GameRules.pairKey('a', 'b')).toBe(GameRules.pairKey('b', 'a'));
  });

  it('baseAffinity : d\u00e9clar\u00e9 + \u00e2ge proche + richesse identique + m\u00eame palier', () => {
    const a = { id: 'a', name: 'a', color: '#fff', apartment: 0, age: 30, wealth: 'poor' } as ResidentData;
    const b = { id: 'b', name: 'b', color: '#fff', apartment: 1, age: 35, wealth: 'poor', affinities: { a: 1 } } as ResidentData;
    const c = { id: 'c', name: 'c', color: '#fff', apartment: 6, age: 70, wealth: 'rich' } as ResidentData;
    expect(GameRules.baseAffinity(a, b, 2)).toBeGreaterThan(GameRules.baseAffinity(a, c, 2));
  });

  it('biggestBloc : les alliances d\u2019historique cr\u00e9ent les blocs (cas synth\u00e9tiques)', () => {
    const mk = (id: string, apt: number, age: number): ResidentData => ({ id, name: id, color: '#fff', apartment: apt, age, wealth: 'mid' });
    const rs = [mk('a', 0, 20), mk('b', 2, 40), mk('c', 4, 60), mk('d', 6, 80)];
    expect(GameRules.biggestBloc(rs, {}, 2)).toBe(1);
    expect(GameRules.biggestBloc(rs, { 'a|b': 2 }, 2)).toBe(2);
    expect(GameRules.biggestBloc(rs, { 'a|b': 2, 'b|c': 2, 'c|d': 2 }, 2)).toBe(4);
    expect(GameRules.biggestBloc(residents, {}, 2)).toBeGreaterThanOrEqual(2);
  });

  it('councilVoteChance >= councilAcceptChance quand le bloc est uni', () => {
    const base = GameRules.councilAcceptChance(50, 1);
    expect(GameRules.councilVoteChance(50, 1, 2)).toBeGreaterThan(base);
    expect(GameRules.councilVoteChance(50, 1, 0)).toBe(base);
  });
});

describe('V3 : myst\u00e8re global et comp\u00e9tences', () => {
  it('accusationSuccessChance cro\u00eet avec les indices et reste clamp\u00e9e', () => {
    expect(GameRules.accusationSuccessChance(0)).toBeCloseTo(0.3);
    expect(GameRules.accusationSuccessChance(3)).toBeCloseTo(0.95);
    expect(GameRules.accusationSuccessChance(10)).toBeLessThanOrEqual(0.95);
    expect(GameRules.accusationSuccessChance(1)).toBeGreaterThan(GameRules.accusationSuccessChance(0));
  });

  it('liesWhen : faux t\u00e9moignages sous le seuil de r\u00e9putation', () => {
    expect(GameRules.liesWhen(CONFIG.liesReputationBelow - 1)).toBe(true);
    expect(GameRules.liesWhen(CONFIG.liesReputationBelow)).toBe(false);
  });

  it('Chantier 15 : les cas statiques ont un indice global complet, les dynamiques un r\u00e9sum\u00e9', () => {
    for (const c of cases) {
      expect(typeof c.clue).toBe('string');
      if (c.dynamic) continue;
      expect(c.cluePointsTo!.length).toBe(2);
      expect(residents.some((r) => r.id === c.clueExonerates)).toBe(true);
    }
  });

  it('skillLevel suit les seuils de CONFIG', () => {
    expect(CONFIG.skillXpThresholds).toEqual([8, 18, 32]);
    expect(GameRules.skillLevel(0)).toBe(0);
    expect(GameRules.skillLevel(8)).toBe(1);
    expect(GameRules.skillLevel(18)).toBe(2);
    expect(GameRules.skillLevel(32)).toBe(3);
    expect(GameRules.skillLevel(99)).toBe(3);
  });

  it('skills.json : 3 pistes, 3 niveaux dont les seuils = CONFIG', () => {
    expect(skills.length).toBe(3);
    for (const t of skills) {
      expect(t.levels.length).toBe(3);
      expect(t.levels.map((l) => l.xp)).toEqual(CONFIG.skillXpThresholds);
    }
  });
});

describe('V3 : parties communes', () => {
  it('building.json d\u00e9finit les parties communes', () => {
    expect(building.commonAreas!.length).toBe(4);
    for (const a of building.commonAreas!) {
      expect(a.condition).toBeGreaterThan(0);
      expect(a.condition).toBeLessThanOrEqual(100);
    }
  });

  it('decayCommon d\u00e9croit sans passer sous 0 ; seuil d\u2019inspection', () => {
    expect(GameRules.decayCommon(50)).toBe(50 - CONFIG.commonDecayPerDay);
    expect(GameRules.decayCommon(1)).toBe(0);
    expect(GameRules.commonNeedsInspection(CONFIG.commonWarnThreshold - 1)).toBe(true);
    expect(GameRules.commonNeedsInspection(CONFIG.commonWarnThreshold)).toBe(false);
  });
});
