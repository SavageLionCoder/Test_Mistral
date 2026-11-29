import { describe, it, expect } from 'vitest';
import { GameRules } from '../src/core/GameRules';
import { CONFIG } from '../src/core/GameConfig';
import { specialQuest } from '../src/core/specialQuests';
import questsJson from '../public/data/quests.json';
import type { DayPhase } from '../src/core/TimeSystem';
import type { QuestData } from '../src/core/types';

const quests = questsJson as unknown as QuestData[];
const PHASES: DayPhase[] = ['dawn', 'day', 'dusk', 'night'];

describe('rythme des quêtes selon la phase du jour', () => {
  it('intervalle de base hors nuit, multiplié la nuit', () => {
    expect(GameRules.questIntervalForPhase('dawn')).toBe(CONFIG.questInterval);
    expect(GameRules.questIntervalForPhase('day')).toBe(CONFIG.questInterval);
    expect(GameRules.questIntervalForPhase('dusk')).toBe(CONFIG.questInterval);
    expect(GameRules.questIntervalForPhase('night')).toBe(
      CONFIG.questInterval * CONFIG.nightQuestIntervalMultiplier
    );
    expect(CONFIG.nightQuestIntervalMultiplier).toBeGreaterThan(1);
  });

  it('questAllowedInPhase : sans tag = toujours, day = aube/jour, night = crépuscule/nuit', () => {
    for (const p of PHASES) {
      expect(GameRules.questAllowedInPhase({}, p)).toBe(true);
      expect(GameRules.questAllowedInPhase({ when: 'day' }, p)).toBe(p === 'dawn' || p === 'day');
      expect(GameRules.questAllowedInPhase({ when: 'night' }, p)).toBe(p === 'dusk' || p === 'night');
    }
  });

  it('quests.json : tags when valides, présents des deux côtés, et dans le pool de spawn', () => {
    for (const q of quests) {
      expect([undefined, 'day', 'night']).toContain(q.when);
    }
    const pool = GameRules.poolQuests(quests);
    expect(pool.filter((q) => q.when === 'night').length).toBeGreaterThan(5);
    expect(pool.filter((q) => q.when === 'day').length).toBeGreaterThan(5);
    expect(pool.filter((q) => !q.when).length).toBeGreaterThan(0);
  });

  it('quêtes spéciales adaptées à la phase : cambriolage la nuit, vacances/administratif le jour', () => {
    expect(specialQuest('cambriolage')?.when).toBe('night');
    expect(specialQuest('arroser_plantes')?.when).toBe('day');
    expect(specialQuest('recuperer_courrier')?.when).toBe('day');
    expect(specialQuest('loyer_impaye')?.when).toBe('day');
    expect(specialQuest('visite_appartement')?.when).toBe('day');
    expect(specialQuest('fuite_propagee')?.when).toBeUndefined();
  });
});
