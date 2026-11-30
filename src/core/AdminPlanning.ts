import { CONFIG } from './GameConfig';
import { GameRules } from './GameRules';
import type { PlanningSlotDef, PlanningSlotId, QuestData, ScheduledEntry, SpecialistSave } from './types';

/**
 * Modèle de l'onglet admin « Planning » : grille de l'emploi du temps (jours × créneaux)
 * avec les quêtes planifiées, les heures occupées/restantes, le retard et le bonus de
 * réputation après décroissance. Logique PURE (core/) : testable en Node, aucun DOM.
 */

export interface AdminPlanningEntryRow {
  questId: string;
  title: string;
  who: string;
  day: number;
  slot: PlanningSlotId;
  slotLabel: string;
  hours: number;
  receivedDay: number;
  daysDelayed: number;
  repAfterDelay: number | null;
  overdue: boolean;
}

export interface AdminPlanningSlotRow {
  id: PlanningSlotId;
  label: string;
  icon: string;
  startHour: number;
  capacity: number;
  used: number;
  remaining: number;
  entries: AdminPlanningEntryRow[];
}

export interface AdminPlanningDayRow {
  day: number;
  isToday: boolean;
  slots: AdminPlanningSlotRow[];
  specialists: SpecialistSave[];
}

export interface AdminPlanningSection {
  slots: PlanningSlotDef[];
  days: AdminPlanningDayRow[];
  overdue: AdminPlanningEntryRow[];
}

export function buildPlanningSection(
  schedule: ScheduledEntry[],
  day: number,
  data: { quests: QuestData[]; poolResidentQuests?: QuestData[]; queue?: { id: string; title: string; who: string }[] },
  specialists: SpecialistSave[] = []
): AdminPlanningSection {
  const findQuest = (id: string): QuestData | undefined =>
    data.quests.find((q) => q.id === id) ?? (data.poolResidentQuests ?? []).find((q) => q.id === id);
  const entryRow = (e: ScheduledEntry): AdminPlanningEntryRow => {
    const q = findQuest(e.questId);
    const qi = (data.queue ?? []).find((x) => x.id === e.questId);
    const daysDelayed = GameRules.daysDelayed(e.receivedDay, day);
    const best = q && q.choices.length ? GameRules.bestChoice(q.choices) : null;
    const def = GameRules.slotDef(e.slot);
    return {
      questId: e.questId,
      title: qi?.title ?? q?.title ?? e.questId,
      who: qi?.who ?? '?',
      day: e.day,
      slot: e.slot,
      slotLabel: def.label,
      hours: e.hours,
      receivedDay: e.receivedDay,
      daysDelayed,
      repAfterDelay: best ? GameRules.reputationAfterDelay(best.reputation, daysDelayed) : null,
      overdue: e.day < day
    };
  };
  const grid = GameRules.planningGrid(schedule, day, CONFIG.planningDays);
  return {
    slots: CONFIG.planningSlots,
    days: grid.days.map((d) => ({
      day: d.day,
      isToday: d.day === day,
      specialists: specialists.filter((s) => s.arrivalDay === d.day),
      slots: d.slots.map((s) => {
        const def = GameRules.slotDef(s.id);
        return {
          id: s.id,
          label: def.label,
          icon: def.icon,
          startHour: def.startHour,
          capacity: s.capacity,
          used: s.used,
          remaining: s.remaining,
          entries: s.entries.map(entryRow)
        };
      })
    })),
    overdue: schedule.filter((e) => e.day < day).map(entryRow)
  };
}
