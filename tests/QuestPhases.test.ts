import { describe, it, expect } from 'vitest';
import { GameRules } from '../src/core/GameRules';
import { CONFIG } from '../src/core/GameConfig';
import { specialQuest } from '../src/core/specialQuests';
import { questsJson } from './helpers/quests';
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

  it('questNextDelay : délai tiré entre 50 % et 150 % du créneau "réparti sur la journée" (doublé la nuit)', () => {
    const daySlot = Math.max(CONFIG.questInterval, CONFIG.dayDuration / CONFIG.maxQueue);
    expect(daySlot).toBeGreaterThan(CONFIG.questInterval); // le créneau étale au-delà de l'intervalle de base
    expect(GameRules.questNextDelay('day', 0)).toBe(daySlot * 0.5);
    expect(GameRules.questNextDelay('day', 1)).toBe(daySlot * 1.5);
    expect(GameRules.questNextDelay('dawn', 0)).toBe(daySlot * 0.5);
    expect(GameRules.questNextDelay('dusk', 1)).toBe(daySlot * 1.5);
    const nightSlot = Math.max(
      CONFIG.questInterval * CONFIG.nightQuestIntervalMultiplier,
      (CONFIG.dayDuration / CONFIG.maxQueue) * CONFIG.nightQuestIntervalMultiplier
    );
    expect(GameRules.questNextDelay('night', 0)).toBe(nightSlot * 0.5);
    expect(GameRules.questNextDelay('night', 1)).toBe(nightSlot * 1.5);
    for (let i = 0; i < 50; i++) {
      const d = GameRules.questNextDelay('day');
      expect(d).toBeGreaterThanOrEqual(daySlot * 0.5);
      expect(d).toBeLessThanOrEqual(daySlot * 1.5);
    }
  });

  it('questAllowedInPhase : sans tag = toujours, day = aube/jour, night = crépuscule/nuit', () => {
    for (const p of PHASES) {
      expect(GameRules.questAllowedInPhase({}, p)).toBe(true);
      expect(GameRules.questAllowedInPhase({ when: 'day' }, p)).toBe(p === 'dawn' || p === 'day');
      expect(GameRules.questAllowedInPhase({ when: 'night' }, p)).toBe(p === 'dusk' || p === 'night');
    }
  });

  it('quests/ : tags when valides, présents des deux côtés, et dans le pool de spawn', () => {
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
