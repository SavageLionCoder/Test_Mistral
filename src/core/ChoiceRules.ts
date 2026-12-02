import type { GameManager } from './GameManager';
import type { QuestChoice, QuestRisk } from './types';

/** Chantier 13 — équilibrage des choix : déblocage bonus, prises de risque, issues. */

/** Le choix bonus est-il débloqué (compétence ou équipement de la loge) ? */
export function isChoiceUnlocked(c: QuestChoice, gm: GameManager): boolean {
  if (c.requiresSkill && gm.skillLevel(c.requiresSkill.track) < c.requiresSkill.level) return false;
  if (c.requiresUpgrade && !gm.lodgeUpgrades.includes(c.requiresUpgrade)) return false;
  return true;
}

/** Probabilité finale d'un choix risqué, clampée [0.1, 0.95] (+ bonus de confiance du plaignant). */
export function effectiveRiskChance(risk: QuestRisk, trust: number, _skillLevel: number): number {
  const chance = risk.chance + (risk.trustBonus ?? 0) * Math.max(0, trust);
  return Math.max(0.1, Math.min(0.95, chance));
}

export interface ChoiceOutcome {
  money: number;
  reputation: number;
  result: string;
  cascadeId?: string;
  failed: boolean;
}

/**
 * Résout l'issue d'un choix : jet de risque le cas échéant (succès = deltas du choix,
 * échec = failMoney/failReputation/failResult + failCascade), sinon application directe.
 */
export function resolveChoiceOutcome(
  c: QuestChoice,
  trust: number,
  skillLevel: number,
  rng: () => number = Math.random
): ChoiceOutcome {
  if (c.risk) {
    const success = rng() < effectiveRiskChance(c.risk, trust, skillLevel);
    if (!success) {
      return {
        money: c.risk.failMoney ?? c.money,
        reputation: c.risk.failReputation,
        result: c.risk.failResult,
        cascadeId: c.risk.failCascade,
        failed: true
      };
    }
    return {
      money: c.risk.money ?? c.money,
      reputation: c.risk.reputation ?? c.reputation,
      result: c.risk.result ?? c.result,
      cascadeId: c.cascade,
      failed: false
    };
  }
  return { money: c.money, reputation: c.reputation, result: c.result, cascadeId: c.cascade, failed: false };
}
