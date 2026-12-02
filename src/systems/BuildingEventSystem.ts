import { GameManager } from '../core/GameManager';
import { GameRules } from '../core/GameRules';
import { callBridge } from '../ui/UiBridge';
import { sfx } from '../audio';
import type { BuildingEventCondition, BuildingEventData, PlanningSlotId, QuestData, WorkElement } from '../core/types';
import type { QuestSystem } from './QuestSystem';

/**
 * Événements d'immeuble annoncés à l'avance (chantier 04) :
 * un événement est annoncé J et exécuté J+noticeDays ; le joueur peut
 * anticiper (budget, propreté, créneaux). Cooldown de 4 jours entre deux tirages.
 */
export class BuildingEventSystem {
  private events: BuildingEventData[] = [];
  private lastId = '';
  onBalanceEvent: ((type: string, detail?: Record<string, unknown>) => void) | null = null;

  constructor(private quests: QuestSystem) {}

  setData(events: BuildingEventData[]): void {
    this.events = events;
  }

  /** Créneaux bloqués par un événement actif (ex. coupure d'eau : plomberie/entretien le matin du jour cible). */
  isSlotBlocked(day: number, slot: PlanningSlotId, quest: QuestData): boolean {
    const gm = GameManager.instance;
    const up = gm.upcomingEvent;
    if (!up) return false;
    const ev = this.events.find((e) => e.id === up.id);
    if (!ev || ev.kind !== 'water_cut') return false;
    if (day !== up.triggerDay || slot !== ev.condition.blockedSlot) return false;
    return quest.specialist === 'plombier' || quest.maintenance !== undefined;
  }

  private meetsCondition(cond: BuildingEventCondition): boolean {
    const gm = GameManager.instance;
    switch (cond.type) {
      case 'commonMin': {
        const min = cond.minValue ?? 0;
        if (cond.areaId) return (gm.commonAreas[cond.areaId] ?? 0) >= min;
        return Object.keys(gm.commonAreas).length > 0 && Object.values(gm.commonAreas).every((v) => v >= min);
      }
      case 'workLevel': {
        const min = cond.minValue ?? 1;
        return gm.council.owned.some((id) => {
          const def = gm.councilProposals.find((p) => p.id === id);
          return def?.work?.element === (cond.element as WorkElement | undefined) && (def?.work?.level ?? 0) >= min;
        });
      }
      case 'noOverdue':
        return !gm.schedule.some((e) => e.day < gm.day);
      case 'moneyReserve':
        return gm.money >= (cond.minValue ?? 0);
      case 'trustMin': {
        const min = cond.minValue ?? 1;
        return gm.residents.every((r) => gm.getTrust(r.id) >= min);
      }
      case 'slotBlock':
        return true;
    }
  }

  /** Résumé lisible de l'exigence, pour le bandeau d'annonce. */
  requirementLabel(ev: BuildingEventData): string {
    const c = ev.condition;
    switch (c.type) {
      case 'commonMin':
        return (c.areaId ? 'Zone « ' + c.areaId + ' » >= ' : 'Parties communes >= ') + (c.minValue ?? 0);
      case 'workLevel':
        return 'Travaux ' + (c.element ?? '') + ' niv. ' + (c.minValue ?? 1) + '+';
      case 'noOverdue':
        return 'Aucune quête en retard';
      case 'moneyReserve':
        return 'Trésorerie >= ' + (c.minValue ?? 0) + ' F';
      case 'trustMin':
        return 'Aucun voisin sous ' + (c.minValue ?? 1) + ' confiance';
      case 'slotBlock':
        return 'Créneau ' + (c.blockedSlot ?? '') + ' bloqué (plomberie/entretien)';
    }
  }

  /** Vrai si la condition est déjà remplie à l'instant t (bandeau vert / orange). */
  isReadyNow(): boolean {
    const gm = GameManager.instance;
    if (!gm.upcomingEvent) return false;
    const ev = this.events.find((e) => e.id === gm.upcomingEvent!.id);
    return !!ev && this.meetsCondition(ev.condition);
  }

  onNewDay(): void {
    const gm = GameManager.instance;
    const up = gm.upcomingEvent;
    if (up) {
      if (gm.day >= up.triggerDay) this.resolve(up);
      return;
    }
    if (gm.day >= 3 && gm.day - gm.lastEventDay >= 4) this.scheduleNew();
  }

  private scheduleNew(): void {
    const gm = GameManager.instance;
    const pool = this.events.filter((e) => e.id !== this.lastId);
    if (!pool.length) return;
    const ev = pool[Math.floor(Math.random() * pool.length)];
    this.lastId = ev.id;
    gm.upcomingEvent = { id: ev.id, announcedDay: gm.day, triggerDay: gm.day + ev.noticeDays };
    gm.lastEventDay = gm.day;
    callBridge('toast', '⏳ Dans ' + ev.noticeDays + 'j · ' + ev.title + ' : ' + this.requirementLabel(ev));
    sfx.tap();
    gm.save();
  }

  private resolve(up: { id: string; announcedDay: number; triggerDay: number }): void {
    const gm = GameManager.instance;
    const ev = this.events.find((e) => e.id === up.id);
    gm.upcomingEvent = null;
    gm.lastEventDay = gm.day;
    if (!ev) return;
    const success = this.meetsCondition(ev.condition);
    const outcome = success ? ev.success : ev.failure;
    gm.applyDeltas(outcome.money, outcome.reputation);
    if (outcome.trustAll) {
      for (const r of gm.residents) gm.adjustTrust(r.id, outcome.trustAll);
    }
    if (outcome.degradeArea) {
      const id = outcome.degradeArea.id;
      if (gm.commonAreas[id] !== undefined) {
        gm.commonAreas[id] = GameRules.clamp(gm.commonAreas[id] + outcome.degradeArea.amount);
        gm.emit('occupancy');
      }
    }
    for (const qid of outcome.spawnQuests ?? []) {
      const q = gm.questById(qid);
      if (q) this.quests.spawnQuest(q);
    }
    callBridge('toast', ev.title + (success ? ' ✔ ' : ' ✖ ') + outcome.toast);
    if (success) sfx.success();
    else sfx.error();
    this.onBalanceEvent?.('event_resolved', {
      id: ev.id, kind: ev.kind, success, money: outcome.money, reputation: outcome.reputation
    });
    gm.save();
  }
}
