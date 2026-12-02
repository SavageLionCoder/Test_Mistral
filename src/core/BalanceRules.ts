import { CONFIG } from './GameConfig';
import { LodgeUpgrades } from './LodgeUpgrades';
import { ScenarioRules } from './ScenarioRules';
import { GameRules } from './GameRules';
import type { PlanningSlotDef, PlanningSlotId, QuestChoice, QuestData, ScheduledEntry } from './types';

export interface TaskRewardContext {
  daysDelayed: number;
  trust: number;
  selfDone: boolean;
}

/**
 * Règles pures d'équilibrage v2 :
 * - planification sur le créneau en cours selon le temps réellement restant,
 * - indemnité / pourboire versé à la résidence pour chaque tâche accomplie,
 * - prime de journée parfaite à minuit,
 * - risque de récidive lorsqu'on bricole soi-même une panne de spécialiste,
 * - quota de vacances adapté à la taille occupée de l'immeuble.
 */
export class BalanceRules {
  /** Heures entières encore disponibles à l'horloge dans un créneau d'aujourd'hui (0 si créneau terminé). */
  static slotClockRemaining(hour: number, slotId: PlanningSlotId, slots: PlanningSlotDef[] = CONFIG.planningSlots): number {
    const s = GameRules.slotDef(slotId, slots);
    const end = s.startHour + s.hours;
    if (hour <= s.startHour + 1e-6) return s.hours;
    if (hour >= end - 1e-6) return 0;
    return Math.max(0, Math.floor(end - hour + 1e-6));
  }

  /** Heures planifiables restantes dans (day, slotId) en tenant compte de l'heure courante si day === currentDay. */
  static slotEffectiveRemaining(
    schedule: ScheduledEntry[],
    day: number,
    slotId: PlanningSlotId,
    currentDay: number,
    nowHour: number,
    slots: PlanningSlotDef[] = CONFIG.planningSlots,
    overtimePenaltyDays: number[] = [],
    lodgeUpgrades: string[] = [],
    scenarioId = 'lilas_classic'
  ): number {
    const used = GameRules.hoursUsedInSlot(schedule, day, slotId);
    const penalty = slotId === 'matin' && overtimePenaltyDays.includes(day) ? 1 : 0;
    const cap = Math.max(0, GameRules.slotCapacity(slotId, slots) + (slotId === 'matin' ? LodgeUpgrades.morningBonusHours(lodgeUpgrades) : 0) + (slotId === 'soir' ? ScenarioRules.soirExtraHours(scenarioId) : 0) - penalty);
    if (day > currentDay) return Math.max(0, cap - used);
    if (day < currentDay) return 0;
    const clockLeft = BalanceRules.slotClockRemaining(nowHour, slotId, slots);
    return Math.max(0, Math.min(cap - used, clockLeft - used));
  }

  /** Vrai si une tâche de `hours` heures peut être planifiée dans (day, slotId) à l'instant (currentDay, nowHour). */
  static canPlanInSlotAt(
    schedule: ScheduledEntry[],
    day: number,
    slotId: PlanningSlotId,
    hours: number,
    currentDay: number,
    nowHour: number,
    slots: PlanningSlotDef[] = CONFIG.planningSlots,
    overtimePenaltyDays: number[] = [],
    lodgeUpgrades: string[] = [],
    scenarioId = 'lilas_classic'
  ): boolean {
    if (day < currentDay) return false;
    if (day === currentDay && BalanceRules.slotClockRemaining(nowHour, slotId, slots) <= 0) return false;
    return hours <= 0 || BalanceRules.slotEffectiveRemaining(schedule, day, slotId, currentDay, nowHour, slots, overtimePenaltyDays, lodgeUpgrades, scenarioId) >= hours;
  }

  /**
   * Indemnité / pourboire versé à la caisse de l'immeuble lorsqu'une tâche est accomplie positivement.
   * Calibrée pour équilibrer la trésorerie sans annuler le coût des choix payants.
   */
  static taskRewardMoney(q: QuestData, c: QuestChoice, ctx: TaskRewardContext, lodgeUpgrades: string[] = []): number {
    if (c.reputation <= 0) return 0;
    const h = GameRules.choiceHours(q, c);
    // Choix payant : pas de remboursement déguisé, seule une urgence majeure donne un petit dédommagement syndic.
    if (c.money < 0) return (q.urgence ?? 1) >= 3 && !ctx.selfDone ? 2 : 0;
    // Tâche d'entretien des parties communes faite soi-même : prime de propreté du syndic.
    if (q.maintenance !== undefined) return h >= 2 ? 3 : 2;
    let bonus = h >= 2 ? 3 : h >= 1 ? 2 : 1;
    if ((q.urgence ?? 1) >= 2) bonus += 1;
    if (ctx.daysDelayed === 0 && h >= 1) bonus += 1;
    if (ctx.trust >= 2) bonus += 1;
    if (ctx.selfDone) bonus = Math.max(1, Math.floor(bonus * 0.5));
    // Chantier 08 — trousseau passe-partout : +1 F sur les indemnités de tâche.
    if (LodgeUpgrades.hasUpgrade(lodgeUpgrades, 'passe_partout')) bonus += 1;
    return Math.min(5, bonus);
  }

  /** Probabilité de récidive le lendemain si le concierge bricole lui-même une panne nécessitant un spécialiste. */
  static selfDoneRelapseChance(bricolageLevel: number, lodgeUpgrades: string[] = []): number {
    const table = [0.45, 0.3, 0.15, 0];
    return table[Math.max(0, Math.min(table.length - 1, bricolageLevel))] * LodgeUpgrades.relapseMultiplier(lodgeUpgrades);
  }

  /** Prime de fin de journée si au moins 2 tâches ont été accomplies sans refus ni escalade. */
  static perfectDayBonus(resolvedToday: number, refusedToday: number, escalatedToday: number): { money: number; reputation: number } | null {
    if (resolvedToday >= 2 && refusedToday === 0 && escalatedToday === 0) {
      return { money: 5, reputation: 2 };
    }
    return null;
  }

  /** Plafond d'appartements pouvant être en vacances simultanément (0 au niveau 1 / <= 2 locataires). */
  static maxVacationsAllowed(occupiedCount: number): number {
    if (occupiedCount <= 2) return 0;
    return Math.max(1, Math.floor(occupiedCount * 0.25));
  }
}
