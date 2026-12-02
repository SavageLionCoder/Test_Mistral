import type { PlanningSlotId, ResidentData, ScheduledEntry } from './types';

export interface SynergyEffect {
  hours: number;
  moneyBonus: number;
  repBonus: number;
}

/**
 * Tactique d'agenda (chantier 02) — règles pures :
 * - tournée optimisée : regrouper des tâches du même étage (ou parties communes) sur un créneau ;
 * - double des clés : confiance >= 2 permet d'intervenir chez un locataire absent ;
 * - heures supplémentaires : 1h de dépassement autorisé, payée le lendemain matin.
 */
export class ScheduleTactics {
  /** Vrai si le créneau (day, slot) contient déjà une tâche du même étage ou des parties communes. */
  static hasSlotSynergy(
    schedule: ScheduledEntry[],
    day: number,
    slot: PlanningSlotId,
    questFloor: number | null,
    floorOf: (e: ScheduledEntry) => number | null
  ): boolean {
    return schedule.some((e) => {
      if (e.day !== day || e.slot !== slot) return false;
      const f = floorOf(e);
      return f === null || (questFloor !== null && f === questFloor);
    });
  }

  /** Applique le bonus « tournée » : -1h (plancher 1h), ou +2 F / +1 rép. si la tâche dure déjà 1h. */
  static applySlotSynergy(baseHours: number, synergy: boolean): SynergyEffect {
    if (!synergy) return { hours: baseHours, moneyBonus: 0, repBonus: 0 };
    if (baseHours > 1) return { hours: baseHours - 1, moneyBonus: 0, repBonus: 0 };
    return { hours: baseHours, moneyBonus: 2, repBonus: 1 };
  }

  /** Double des clés : le locataire doit être présent sur le créneau, ou confiance >= 2, ou urgence >= 3 / parties communes. */
  static canAccessApartmentInSlot(
    resident: ResidentData | null | undefined,
    trust: number,
    slot: PlanningSlotId,
    urgence = 1,
    trustThreshold = 2
  ): boolean {
    if (!resident) return true;
    if (urgence >= 3) return true;
    if (trust >= trustThreshold) return true;
    const sched = resident.schedule ?? 'home';
    if (sched === 'home') return true;
    if (sched === 'day') return slot === 'soir';
    return slot !== 'soir'; // 'night' : absent le soir uniquement
  }

  /** Heures sup : autorisées seulement s'il manque exactement 1h au créneau. */
  static canPlanOvertime(effectiveRemaining: number, hours: number): boolean {
    return hours > 1 && effectiveRemaining === hours - 1;
  }
}
