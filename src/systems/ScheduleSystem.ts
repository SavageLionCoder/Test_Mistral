import { CONFIG } from '../core/GameConfig';
import { BalanceRules } from '../core/BalanceRules';
import { ScheduleTactics } from '../core/ScheduleTactics';
import { executeProactive, proactiveActionDef, proactiveQuestData } from '../core/ProactiveActions';
import { adjustedHours } from '../core/ProactiveActions';
import { LodgeUpgrades } from '../core/LodgeUpgrades';
import { GameManager } from '../core/GameManager';
import { GameRules } from '../core/GameRules';
import { callBridge } from '../ui/UiBridge';
import { specialQuest } from '../core/specialQuests';
import { sfx, haptic } from '../audio';
import { QuestSystem } from './QuestSystem';
import type { PlanningGrid, PlanningSlotId, QuestData, ScheduledEntry } from '../core/types';
import type { Apartment } from '../world/Apartment';

/**
 * Emploi du temps du concierge (agenda façon Outlook) : fenêtre de 3 jours (J..J+2),
 * créneaux Matin 4h / Après-midi 4h / Soir 2h. On peut aussi planifier dans le créneau
 * en cours tant qu'il reste assez d'heures avant la fin du créneau.
 */
export class ScheduleSystem {
  /** Chantier 04 — événements d'immeuble (coupure d'eau bloque un créneau) : injecté depuis main. */
  events: { isSlotBlocked(day: number, slot: PlanningSlotId, quest: QuestData): boolean } | null = null;

  private nowDay = 1;
  private nowHour = 8;

  constructor(private quests: QuestSystem) {}

  /** Chantier 16 — pion concierge : appartement de la dernière entrée exécutée du créneau (null = retour au hall). */
  onSlotResolved?: (apt: Apartment | null) => void;

  /** Heure de jeu courante (appelé à chaque frame depuis main). Déclenche les tâches planifiées dans le créneau en cours dès qu'elles arrivent à terme. */
  setNow(day: number, hour: number): void {
    this.nowDay = day;
    this.nowHour = hour;
    const gm = GameManager.instance;
    if (gm.paused || gm.gameOver) return;
    const ready = gm.schedule.filter((e) => e.resolveAtHour !== undefined && (e.day < day || (e.day === day && hour >= e.resolveAtHour)));
    if (!ready.length) return;
    for (const e of ready) this.executeEntry(e, day);
    gm.save();
  }

  entryFor(questId: string): ScheduledEntry | undefined {
    return GameManager.instance.schedule.find((e) => e.questId === questId);
  }

  /** Entrées planifiées pour un jour antérieur au jour courant (en retard). */
  overdue(): ScheduledEntry[] {
    const gm = GameManager.instance;
    return gm.schedule.filter((e) => e.day < gm.day);
  }

  /** Grille agenda : jours × créneaux avec heures occupées/restantes. */
  grid(horizon: number = CONFIG.planningDays): PlanningGrid {
    const gm = GameManager.instance;
    return GameRules.planningGrid(gm.schedule, gm.day, horizon);
  }

  private questDataOf(questId: string) {
    const gm = GameManager.instance;
    return gm.questById(questId) ?? gm.poolResidentQuests.find((q) => q.id === questId) ?? specialQuest(questId) ?? (proactiveActionDef(questId) ? proactiveQuestData(questId) : undefined);
  }

  /** Créneau courant à l'heure de jeu actuelle (null la nuit, hors créneaux). */
  nowSlot(): PlanningSlotId | null {
    return GameRules.slotOfHour(this.nowHour);
  }

  /**
   * « Traiter maintenant » : réserve `hours` dans le créneau courant UNIQUEMENT.
   * Retourne null la nuit (hors créneaux) ou si le temps restant du créneau courant est insuffisant.
   */
  placeNow(questId: string): { day: number; slot: PlanningSlotId } | null {
    const gm = GameManager.instance;
    const q = this.questDataOf(questId);
    if (!q) return null;
    const hours = GameRules.questHours(q);
    if (hours <= 0) return null;
    const slot = this.nowSlot();
    if (!slot) return null;
    if (!BalanceRules.canPlanInSlotAt(gm.schedule, this.nowDay, slot, hours, this.nowDay, this.nowHour)) return null;
    const pending = this.quests.queue.find((p) => p.data.id === questId);
    gm.schedule.push({ questId, day: this.nowDay, slot, hours, receivedDay: pending?.receivedDay ?? gm.day });
    gm.emit('schedule');
    return { day: this.nowDay, slot };
  }

  /** Planifie une quête de la file dans (day, slot) : autorise le créneau en cours si les heures restantes suffisent. */
  plan(questId: string, day: number, slotId?: PlanningSlotId): boolean {
    const gm = GameManager.instance;
    const pending = this.quests.queue.find((p) => p.data.id === questId);
    if (!pending) {
      callBridge('toast', 'Quête introuvable dans la file.');
      return false;
    }
    const existing = this.entryFor(questId);
    if (existing) {
      callBridge('toast', '« ' + pending.data.title + ' » est déjà planifiée (J' + existing.day + ') et ne peut plus être modifiée.');
      sfx.error();
      return false;
    }
    if (day < gm.day || day > gm.day + CONFIG.planningDays) {
      callBridge('toast', 'On ne peut planifier que sur les ' + (CONFIG.planningDays + 1) + ' prochains jours (J' + gm.day + ' à J' + (gm.day + CONFIG.planningDays) + ').');
      sfx.error();
      return false;
    }
    let baseHours = adjustedHours(pending.data, pending.selfDone ? null : pending.chosenChoice, gm.skillLevel('bricolage'));
    // Chantier 08 — chariot d'entretien pro : -1h (min 1h) sur les tâches d'entretien.
    if (pending.data.maintenance !== undefined && baseHours >= 2 && LodgeUpgrades.hasUpgrade(gm.lodgeUpgrades, 'chariot_pro')) baseHours -= 1;
    const today = day === gm.day;
    const baseSchedule = gm.schedule;
    const floorOf = (e: ScheduledEntry): number | null =>
      this.quests.queue.find((x) => x.data.id === e.questId)?.apartment?.floor ?? null;
    const questFloor = pending.apartment?.floor ?? null;
    const resident = pending.apartment?.resident ?? null;
    const trust = resident ? gm.getTrust(resident.id) : 0;
    const urgence = pending.data.urgence ?? 1;
    const slotHours = (sl: PlanningSlotId): number =>
      ScheduleTactics.applySlotSynergy(
        baseHours,
        ScheduleTactics.hasSlotSynergy(baseSchedule, day, sl, questFloor, floorOf)
      ).hours;
    const slotAccessible = (sl: PlanningSlotId): boolean =>
      ScheduleTactics.canAccessApartmentInSlot(resident, trust, sl, urgence, LodgeUpgrades.trustKeyThreshold(gm.lodgeUpgrades));
    if (!slotId) {
      const fit = CONFIG.planningSlots.find(
        (sl) =>
          slotAccessible(sl.id) &&
          !(this.events?.isSlotBlocked(day, sl.id, pending.data) ?? false) &&
          BalanceRules.canPlanInSlotAt(baseSchedule, day, sl.id, slotHours(sl.id), gm.day, this.nowHour, undefined, gm.overtimePenaltyDays, gm.lodgeUpgrades, gm.scenarioId)
      );
      if (!fit) {
        callBridge(
          'toast',
          (today ? "Aucun créneau restant aujourd'hui (J" + day + ', il est ' + Math.floor(this.nowHour) + 'h) ' : 'Aucun créneau disponible le J' + day + ' ') +
            'pour « ' + pending.data.title + ' » (' + baseHours + 'h requis) : choisissez un autre jour ou refusez la quête (malus).'
        );
        sfx.error();
        return false;
      }
      slotId = fit.id;
    }
    if (today && BalanceRules.slotClockRemaining(this.nowHour, slotId) <= 0) {
      callBridge('toast', 'Le créneau « ' + GameRules.slotDef(slotId).label + ' » est déjà terminé aujourd’hui (il est ' + Math.floor(this.nowHour) + 'h) : prenez un créneau disponible.');
      sfx.error();
      return false;
    }
    if (this.events?.isSlotBlocked(day, slotId, pending.data)) {
      callBridge('toast', 'Créneau bloqué par un événement d\u2019immeuble (coupure d\u2019eau) : planifiez un autre créneau.');
      sfx.error();
      return false;
    }
    if (!slotAccessible(slotId)) {
      callBridge('toast', 'Locataire absent sur ' + GameRules.slotDef(slotId).label + ' (confiance 2 requise pour le double des clés).');
      sfx.error();
      return false;
    }
    const synergy = ScheduleTactics.hasSlotSynergy(baseSchedule, day, slotId, questFloor, floorOf);
    const effect = ScheduleTactics.applySlotSynergy(baseHours, synergy);
    const hours = effect.hours;
    const effRem = BalanceRules.slotEffectiveRemaining(baseSchedule, day, slotId, gm.day, this.nowHour, undefined, gm.overtimePenaltyDays, gm.lodgeUpgrades, gm.scenarioId);
    let overtime = false;
    if (hours > 0 && effRem < hours) {
      // Les heures sup ne s'appliquent qu'aux créneaux entiers des jours à venir (jamais au créneau en cours).
      if (!(day > gm.day) || !ScheduleTactics.canPlanOvertime(effRem, hours)) {
        callBridge('toast', 'Temps insuffisant : il reste ' + effRem + 'h disponibles sur ' + GameRules.slotDef(slotId).label + ' J' + day + ' (' + hours + 'h requis).');
        sfx.error();
        return false;
      }
      overtime = true;
    }
    const foundIdx = pending.chosenChoice
      ? pending.data.choices.findIndex((x) => x === pending.chosenChoice || x.label === pending.chosenChoice?.label)
      : -1;
    const choiceIndex = foundIdx >= 0 ? foundIdx : -1;
    const selfDone = pending.selfDone ?? false;
    const s = GameRules.slotDef(slotId);
    const inCurrentSlot = today && this.nowSlot() === slotId;
    const resolveAtHour = inCurrentSlot
      ? Math.min(s.startHour + s.hours - 0.05, this.nowHour + Math.max(0.5, hours))
      : undefined;
    gm.schedule.push({
      questId,
      day,
      slot: slotId,
      hours,
      receivedDay: pending.receivedDay ?? gm.day,
      ...(choiceIndex >= 0 ? { choiceIndex } : {}),
      ...(selfDone ? { selfDone: true } : {}),
      ...(synergy ? { synergy: true } : {}),
      ...(effect.moneyBonus > 0 ? { synergyBonus: 'money' as const } : {}),
      ...(overtime ? { overtime: true } : {}),
      ...(resolveAtHour !== undefined ? { resolveAtHour } : {})
    });
    if (overtime) {
      gm.overtimePenaltyDays.push(day + 1);
      callBridge('toast', 'Heures sup acceptées : le créneau Matin J' + (day + 1) + ' est réduit de 1h.');
    }
    if (synergy) {
      callBridge('toast', effect.moneyBonus > 0 ? '⚡ Tournée (+2 F, +1 rép.)' : '⚡ Tournée (-1h)');
    }
    if (pending.apartment) pending.apartment.criticality = 0;
    pending.criticality = 0;
    callBridge('toast', '« ' + pending.data.title + ' » planifiée J' + day + ' · ' + s.label + ' (' + hours + 'h, ' + s.startHour + 'h–' + (s.startHour + s.hours) + 'h).');
    sfx.tap();
    haptic(10);
    gm.emit('schedule');
    gm.save();
    return true;
  }

  /**
   * Chantier 05 — planifie une action proactive (max 1 à la fois) dans (day, slotId)
   * en consommant le même budget d'heures que les quêtes.
   */
  planProactive(questId: string, day: number, slotId?: PlanningSlotId): boolean {
    const gm = GameManager.instance;
    const def = proactiveActionDef(questId);
    if (!def) return false;
    if (gm.schedule.some((e) => proactiveActionDef(e.questId))) {
      callBridge('toast', 'Une action proactive est déjà planifiée : terminez-la d\u2019abord.');
      sfx.error();
      return false;
    }
    if (day < gm.day || day > gm.day + CONFIG.planningDays) return false;
    const slot = slotId ?? CONFIG.planningSlots.find((sl) => BalanceRules.canPlanInSlotAt(gm.schedule, day, sl.id, def.hours, gm.day, this.nowHour))?.id;
    if (!slot) {
      callBridge('toast', 'Aucun créneau de ' + def.hours + 'h libre pour « ' + def.label + ' » le J' + day + '.');
      sfx.error();
      return false;
    }
    const effRem = BalanceRules.slotEffectiveRemaining(gm.schedule, day, slot, gm.day, this.nowHour, undefined, gm.overtimePenaltyDays, gm.lodgeUpgrades, gm.scenarioId);
    if (effRem < def.hours) {
      callBridge('toast', 'Temps insuffisant sur ' + GameRules.slotDef(slot).label + ' J' + day + ' pour « ' + def.label + ' ».');
      sfx.error();
      return false;
    }
    gm.schedule.push({ questId, day, slot, hours: def.hours, receivedDay: gm.day });
    callBridge('toast', '« ' + def.label + ' » planifiée J' + day + ' · ' + GameRules.slotDef(slot).label + ' (' + def.hours + 'h).');
    sfx.tap();
    haptic(10);
    gm.emit('schedule');
    gm.save();
    return true;
  }

  /** Suppression silencieuse (quête résolue ou échelonnée). */
  remove(questId: string): void {
    const gm = GameManager.instance;
    gm.schedule = gm.schedule.filter((e) => e.questId !== questId);
    gm.emit('schedule');
  }

  private executeEntry(e: ScheduledEntry, day: number): Apartment | null {
    const slot = GameRules.slotDef(e.slot);
    // Chantier 05 — action proactive : effet immédiat à l'heure du créneau, pas de quête en file.
    if (proactiveActionDef(e.questId)) {
      if (executeProactive(e.questId)) {
        callBridge('toast', slot.label + ' J' + day + ' : action proactive menée à bien.');
        this.remove(e.questId);
        GameManager.instance.save();
      }
      return null;
    }
    const p = this.quests.queue.find((x) => x.data.id === e.questId);
    if (!p) {
      this.remove(e.questId);
      return null;
    }
    const apt = p.apartment ?? null;
    if (p.data.mystery) {
      callBridge('toast', slot.label + ' J' + day + ' : enquête « ' + p.data.title + ' » à mener maintenant.');
      return apt;
    }
    const delayed = GameRules.daysDelayed(e.receivedDay, day);
    const chosen =
      e.choiceIndex !== undefined && p.data.choices[e.choiceIndex]
        ? p.data.choices[e.choiceIndex]
        : p.chosenChoice ?? GameRules.bestChoice(p.data.choices);
    const effRep = GameRules.reputationAfterDelay(chosen.reputation, delayed);
    callBridge(
      'toast',
      'Créneau ' + slot.label + ' J' + day + ' : « ' + p.data.title + ' » traité' +
        (delayed > 0 ? ' avec ' + delayed + ' j de retard (bonus rep. ' + chosen.reputation + ' → ' + effRep + ')' : '') + '.'
    );
    this.quests.resolveChoice(p, chosen, { daysDelayed: delayed, skipHours: true, selfDone: !!(e.selfDone || p.selfDone) });
    if (e.synergyBonus === 'money') {
      GameManager.instance.applyDeltas(2, 1);
      callBridge('toast', '⚡ Tournée optimisée : +2 F, +1 réputation.');
    }
    return apt;
  }

  /** Arrivée d'un créneau : résout automatiquement les quêtes planifiées dessus (bonus décroissant avec le retard). */
  onSlotReached(day: number, slotId: PlanningSlotId): void {
    const gm = GameManager.instance;
    if (gm.paused || gm.gameOver) return;
    const due = gm.schedule.filter((e) => e.day === day && e.slot === slotId && e.resolveAtHour === undefined);
    if (!due.length) { this.onSlotResolved?.(null); return; }
    let last: Apartment | null = null;
    for (const e of due) last = this.executeEntry(e, day) ?? last;
    this.onSlotResolved?.(last);
    gm.save();
  }

  /** Changement de jour : signale les quêtes planifiées en retard et résout celles dont le créneau a été dépassé. */
  onNewDay(): void {
    const gm = GameManager.instance;
    const late = this.overdue();
    if (late.length) {
      const n = late.length;
      callBridge('toast', n + (n > 1 ? ' quêtes planifiées en retard' : ' quête planifiée en retard') + ' : le bonus de réputation continue de fondre.');
    }
    gm.emit('schedule');
  }

  /** Après chargement : respawn les quêtes planifiées dans la file (la file elle-même n'est pas persistée). */
  rehydrate(): void {
    const gm = GameManager.instance;
    for (const e of [...gm.schedule]) {
      if (proactiveActionDef(e.questId)) continue; // action proactive : pas de respawn dans la file
      if (this.quests.queue.some((p) => p.data.id === e.questId)) continue;
      const q = this.questDataOf(e.questId);
      if (!q) {
        this.remove(e.questId);
        continue;
      }
      delete gm.questSpawnedOn[e.questId];
      this.quests.spawnQuest(q);
      const p = this.quests.queue.find((x) => x.data.id === e.questId);
      if (!p) {
        this.remove(e.questId);
        continue;
      }
      p.receivedDay = e.receivedDay;
      if (e.choiceIndex !== undefined && p.data.choices[e.choiceIndex]) p.chosenChoice = p.data.choices[e.choiceIndex];
      if (e.selfDone) p.selfDone = true;
    }
    gm.emit('schedule');
  }
}
