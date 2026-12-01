import { CONFIG } from '../core/GameConfig';
import { GameManager } from '../core/GameManager';
import { GameRules } from '../core/GameRules';
import { callBridge } from '../ui/UiBridge';
import { specialQuest } from '../core/specialQuests';
import { sfx, haptic } from '../audio';
import { QuestSystem } from './QuestSystem';
import type { PlanningGrid, PlanningSlotId, ScheduledEntry } from '../core/types';

/**
 * Emploi du temps du concierge (agenda fa\u00e7on Outlook) : chaque qu\u00eate re\u00e7ue peut \u00eatre
 * trait\u00e9e \u00ab maintenant \u00bb (elle occupe des heures dans le cr\u00e9neau courant, ou le suivant
 * s'il est plein) ou planifi\u00e9e dans un cr\u00e9neau d'un des prochains jours (matin 4h /
 * apr\u00e8s-midi 4h / soir 2h). \u00c0 l'arriv\u00e9e d'un cr\u00e9neau, les qu\u00eates planifi\u00e9es sont
 * r\u00e9solues automatiquement (meilleur choix) avec un bonus de r\u00e9putation d\u00e9croissant
 * avec le retard. Une qu\u00eate jamais trait\u00e9e finit par s'\u00e9chelonner (malus, voir QuestSystem.escalate).
 */
export class ScheduleSystem {
  private nowDay = 1;
  private nowHour = 12;

  constructor(private quests: QuestSystem) {}

  /** Heure de jeu courante (appel\u00e9 \u00e0 chaque frame depuis main). */
  setNow(day: number, hour: number): void {
    this.nowDay = day;
    this.nowHour = hour;
  }

  entryFor(questId: string): ScheduledEntry | undefined {
    return GameManager.instance.schedule.find((e) => e.questId === questId);
  }

  /** Entr\u00e9es planifi\u00e9es pour un jour ant\u00e9rieur au jour courant (en retard). */
  overdue(): ScheduledEntry[] {
    const gm = GameManager.instance;
    return gm.schedule.filter((e) => e.day < gm.day);
  }

  /** Grille agenda : jours \u00d7 cr\u00e9neaux avec heures occup\u00e9es/restantes. */
  grid(horizon: number = CONFIG.planningDays): PlanningGrid {
    const gm = GameManager.instance;
    return GameRules.planningGrid(gm.schedule, gm.day, horizon);
  }

  private questDataOf(questId: string) {
    const gm = GameManager.instance;
    return gm.questById(questId) ?? gm.poolResidentQuests.find((q) => q.id === questId) ?? specialQuest(questId);
  }

  /** Cr\u00e9neau courant \u00e0 l'heure de jeu actuelle (null la nuit, hors cr\u00e9neaux). */
  nowSlot(): PlanningSlotId | null {
    return GameRules.slotOfHour(this.nowHour);
  }

  /**
   * \u00ab Traiter maintenant \u00bb : r\u00e9serve `hours` dans le cr\u00e9neau courant UNIQUEMENT.
   * Retourne null la nuit (hors cr\u00e9neaux) ou si le cr\u00e9neau courant est plein :
   * il faut alors planifier la qu\u00eate dans un autre cr\u00e9neau / jour.
   */
  placeNow(questId: string): { day: number; slot: PlanningSlotId } | null {
    const gm = GameManager.instance;
    const q = this.questDataOf(questId);
    if (!q) return null;
    const hours = GameRules.questHours(q);
    if (hours <= 0) return null;
    const slot = this.nowSlot();
    if (!slot) return null;
    if (!GameRules.canFitSlot(gm.schedule, this.nowDay, slot, hours)) return null;
    const pending = this.quests.queue.find((p) => p.data.id === questId);
    gm.schedule.push({ questId, day: this.nowDay, slot, hours, receivedDay: pending?.receivedDay ?? gm.day });
    gm.emit('schedule');
    return { day: this.nowDay, slot };
  }

  /** Planifie une qu\u00eate de la file dans (day, slot) : le cr\u00e9neau doit avoir assez d'heures restantes. */
  plan(questId: string, day: number, slotId?: PlanningSlotId): boolean {
    const gm = GameManager.instance;
    const pending = this.quests.queue.find((p) => p.data.id === questId);
    if (!pending) {
      callBridge('toast', 'Qu\u00eate introuvable dans la file.');
      return false;
    }
    const existing = this.entryFor(questId);
    if (existing && existing.day >= gm.day) {
      callBridge('toast', '\u00ab ' + pending.data.title + ' \u00bb est d\u00e9j\u00e0 planifi\u00e9e (J' + existing.day + ').');
      return false;
    }
    if (day < gm.day || day > gm.day + CONFIG.planningDays) {
      callBridge('toast', 'On ne peut planifier que sur les ' + (CONFIG.planningDays + 1) + ' prochains jours (J' + gm.day + ' \u00e0 J' + (gm.day + CONFIG.planningDays) + ').');
      sfx.error();
      return false;
    }
    const hours = GameRules.questHours(pending.data);
    // Aujourd'hui, seuls les cr\u00e9neaux encore \u00e0 venir sont planifiables (un cr\u00e9neau pass\u00e9 ne s'ex\u00e9cutera jamais).
    const today = day === gm.day;
    const baseSchedule = existing ? gm.schedule.filter((e) => e.questId !== questId) : gm.schedule;
    if (!slotId) {
      const fit = CONFIG.planningSlots.find(
        (sl) => (!today || GameRules.slotIsUpcoming(this.nowHour, sl.id)) && GameRules.canFitSlot(baseSchedule, day, sl.id, hours)
      );
      if (!fit) {
        callBridge(
          'toast',
          (today ? "Aucun cr\u00e9neau restant aujourd'hui (J" + day + ', il est ' + Math.floor(this.nowHour) + 'h) ' : 'Aucun cr\u00e9neau disponible le J' + day + ' ') +
            'pour \u00ab ' + pending.data.title + ' \u00bb (' + hours + 'h requis) : choisissez un autre jour, annulez un cr\u00e9neau pris (malus) ou refusez la qu\u00eate (malus).'
        );
        sfx.error();
        return false;
      }
      slotId = fit.id;
    }
    if (today && !GameRules.slotIsUpcoming(this.nowHour, slotId)) {
      callBridge('toast', 'Le cr\u00e9neau \u00ab ' + GameRules.slotDef(slotId).label + ' \u00bb est d\u00e9j\u00e0 pass\u00e9 aujourd\u2019hui (il est ' + Math.floor(this.nowHour) + 'h) : prenez un cr\u00e9neau \u00e0 venir ou un autre jour.');
      sfx.error();
      return false;
    }
    if (!GameRules.canFitSlot(baseSchedule, day, slotId, hours)) {
      callBridge('toast', 'Cr\u00e9neau plein : il reste ' + GameRules.slotRemaining(baseSchedule, day, slotId) + 'h sur ' + GameRules.slotCapacity(slotId) + 'h (' + GameRules.slotDef(slotId).label + ' J' + day + ').');
      sfx.error();
      return false;
    }
    if (existing) gm.schedule = baseSchedule;
    // Choix s\u00e9lectionn\u00e9 via le s\u00e9lecteur radio de la fiche : m\u00e9moris\u00e9, appliqu\u00e9 \u00e0 l'ex\u00e9cution du cr\u00e9neau.
    const choiceIndex = pending.chosenChoice ? pending.data.choices.indexOf(pending.chosenChoice) : -1;
    gm.schedule.push({
      questId,
      day,
      slot: slotId,
      hours,
      receivedDay: existing?.receivedDay ?? pending.receivedDay ?? gm.day,
      ...(choiceIndex >= 0 ? { choiceIndex } : {}),
      ...(pending.selfDone ? { selfDone: true } : {})
    });
    if (pending.apartment) pending.apartment.criticality = 0; // planifi\u00e9e : le compte \u00e0 rebours dispara\u00eet
    const s = GameRules.slotDef(slotId);
    const verb = existing ? 'replanifi\u00e9e' : 'planifi\u00e9e';
    callBridge('toast', '\u00ab ' + pending.data.title + ' \u00bb ' + verb + ' J' + day + ' \u00b7 ' + s.label + ' (' + hours + 'h, ' + s.startHour + 'h\u2013' + (s.startHour + s.hours) + 'h).');
    sfx.tap();
    haptic(10);
    gm.emit('schedule');
    gm.save();
    return true;
  }

  /** Retire une qu\u00eate du planning (retour en file non planifi\u00e9e). */
  unschedule(questId: string): boolean {
    const gm = GameManager.instance;
    const before = gm.schedule.length;
    gm.schedule = gm.schedule.filter((e) => e.questId !== questId);
    if (gm.schedule.length === before) return false;
    gm.applyDeltas(0, -CONFIG.unscheduleMalus);
    callBridge('floatText', '-' + CONFIG.unscheduleMalus + ' \u2b51', 'neg');
    callBridge('toast', 'Planification annul\u00e9e (\u2212' + CONFIG.unscheduleMalus + ' \u2b51) : la qu\u00eate revient dans la file.');
    sfx.tap();
    gm.emit('schedule');
    gm.save();
    return true;
  }

  /** Suppression silencieuse (qu\u00eate r\u00e9solue ou \u00e9chelonn\u00e9e). */
  remove(questId: string): void {
    const gm = GameManager.instance;
    gm.schedule = gm.schedule.filter((e) => e.questId !== questId);
    gm.emit('schedule');
  }

  /** Arriv\u00e9e d'un cr\u00e9neau : r\u00e9sout automatiquement les qu\u00eates planifi\u00e9es dessus (bonus d\u00e9croissant avec le retard). */
  onSlotReached(day: number, slotId: PlanningSlotId): void {
    const gm = GameManager.instance;
    if (gm.paused || gm.gameOver) return;
    const due = gm.schedule.filter((e) => e.day === day && e.slot === slotId);
    if (!due.length) return;
    const slot = GameRules.slotDef(slotId);
    for (const e of due) {
      const p = this.quests.queue.find((x) => x.data.id === e.questId);
      if (!p) {
        this.remove(e.questId);
        continue;
      }
      if (p.data.mystery) {
        callBridge('toast', slot.label + ' J' + day + ' : enqu\u00eate \u00ab ' + p.data.title + ' \u00bb \u00e0 mener maintenant.');
        continue;
      }
      const delayed = GameRules.daysDelayed(e.receivedDay, day);
      const best = e.choiceIndex !== undefined && p.data.choices[e.choiceIndex] ? p.data.choices[e.choiceIndex] : GameRules.bestChoice(p.data.choices);
      const effRep = GameRules.reputationAfterDelay(best.reputation, delayed);
      callBridge(
        'toast',
        'Cr\u00e9neau ' + slot.label + ' J' + day + ' : \u00ab ' + p.data.title + ' \u00bb trait\u00e9' +
          (delayed > 0 ? ' avec ' + delayed + ' j de retard (bonus rep. ' + best.reputation + ' \u2192 ' + effRep + ')' : '') + '.'
      );
      this.quests.resolveChoice(p, best, { daysDelayed: delayed, skipHours: true, selfDone: !!e.selfDone });
    }
    gm.save();
  }

  /** Changement de jour : signale les qu\u00eates planifi\u00e9es en retard (elles restent r\u00e9solubles, avec le malus de d\u00e9lai). */
  onNewDay(): void {
    const gm = GameManager.instance;
    const late = this.overdue();
    if (late.length) {
      callBridge('toast', late.length + ' qu\u00eate(s) planifi\u00e9e(s) en retard : le bonus de r\u00e9putation continue de fondre.');
    }
    gm.emit('schedule');
  }

  /** Apr\u00e8s chargement : respawn les qu\u00eates planifi\u00e9es dans la file (la file elle-m\u00eame n'est pas persist\u00e9e). */
  rehydrate(): void {
    const gm = GameManager.instance;
    for (const e of [...gm.schedule]) {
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
    }
    gm.emit('schedule');
  }
}
