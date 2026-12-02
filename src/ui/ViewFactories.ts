import { GameRules } from '../core/GameRules';
import { CONFIG } from '../core/GameConfig';
import type { GameManager } from '../core/GameManager';
import type { ContractData, ScheduledEntry } from '../core/types';
import type { ScheduleSystem } from '../systems/ScheduleSystem';
import type { QuestSystem, PendingQuest } from '../systems/QuestSystem';
import type { ContractSystem } from '../systems/ContractSystem';
import type { ContractView, PlanningDayView, ScheduleEntryView } from './viewModels';

export interface PlanningViewDeps {
  gm: GameManager;
  scheduler: ScheduleSystem;
  questSystem: QuestSystem;
  questOwner: (p: PendingQuest) => string;
  progress: () => number;
}

/** Fabrique les vues agenda (grille jours x créneaux, retards) hors de main.ts (limite 700 lignes). */
export function makePlanningViews(deps: PlanningViewDeps) {
  const { gm, scheduler, questSystem, questOwner } = deps;
  const progress = () => deps.progress();

  function entryView(e: ScheduledEntry): ScheduleEntryView {
    const p = questSystem.queue.find((x) => x.data.id === e.questId);
    const q = p?.data ?? gm.questById(e.questId) ?? gm.poolResidentQuests.find((x) => x.id === e.questId);
    const daysDelayed = GameRules.daysDelayed(e.receivedDay, gm.day);
    const best = q && q.choices.length ? GameRules.bestChoice(q.choices) : null;
    const def = GameRules.slotDef(e.slot);
    return {
      questId: e.questId,
      title: q?.title ?? e.questId,
      who: p ? questOwner(p) : '?',
      day: e.day,
      slot: e.slot,
      slotLabel: def.label,
      hours: e.hours,
      receivedDay: e.receivedDay,
      daysDelayed,
      repAfterDelay: best ? GameRules.reputationAfterDelay(best.reputation, daysDelayed) : null,
      overdue: e.day < gm.day
    };
  }

  function overdueView(): ScheduleEntryView[] {
    return scheduler.overdue().map(entryView);
  }

  /** Grille agenda façon Outlook : jours J..J+4 x créneaux (matin 4h / aprem 4h / soir 2h). */
  function planningView(): PlanningDayView[] {
    const grid = scheduler.grid(CONFIG.planningDays);
    return grid.days.map((d) => ({
      day: d.day,
      isToday: d.day === gm.day,
      specialists: gm.specialists.filter((s) => s.arrivalDay === d.day),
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
          current: d.day === gm.day && GameRules.currentSlotId(progress()) === s.id,
          entries: s.entries.map(entryView)
        };
      })
    }));
  }

  return { entryView, overdueView, planningView };
}

/** Vue contrat (offerts + actif avec progression). */
export function contractView(
  gm: GameManager,
  contracts: ContractSystem,
  contractList: ContractData[]
): ContractView {
  const offered = gm.contract.offered
    .map((id) => contractList.find((c) => c.id === id))
    .filter((c): c is ContractData => !!c);
  const active = gm.contract.active;
  const activeDef = active ? contractList.find((c) => c.id === active.id) : undefined;
  return {
    offered,
    active: active && activeDef ? { def: activeDef, progress: contracts.currentProgress() } : null
  };
}
