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

  /**
   * \u00ab Traiter maintenant \u00bb : r\u00e9serve `hours` dans le premier cr\u00e9neau disponible \u00e0 partir
   * du cr\u00e9neau courant (d\u00e9borde sur les suivants, puis les jours suivants). Retourne
   * null pour une action de 0h (aucun cr\u00e9neau consomm\u00e9).
   */
  placeNow(questId: string): { day: number; slot: PlanningSlotId; overflow: boolean } | null {
    const gm = GameManager.instance;
    const q = this.questDataOf(questId);
    if (!q) return null;
    const hours = GameRules.questHours(q);
    if (hours <= 0) return null;
    const pending = this.quests.queue.find((p) => p.data.id === questId);
    const receivedDay = pending?.receivedDay ?? gm.day;
    const fromSlot = GameRules.slotOfHour(this.nowHour);
    const found = GameRules.findSlotFor(gm.schedule, this.nowDay, fromSlot, hours, CONFIG.planningDays);
    if (found) {
      gm.schedule.push({ questId, day: found.day, slot: found.slot, hours, receivedDay });
      gm.emit('schedule');
      return { ...found, overflow: false };
    }
    const slot = fromSlot ?? CONFIG.planningSlots[0].id;
    gm.schedule.push({ questId, day: this.nowDay, slot, hours, receivedDay });
    gm.emit('schedule');
    return { day: this.nowDay, slot, overflow: true };
  }

  /** Planifie une qu\u00eate de la file dans (day, slot) : le cr\u00e9neau doit avoir assez d'heures restantes. */
  plan(questId: string, day: number, slotId: PlanningSlotId): boolean {
    const gm = GameManager.instance;
    const pending = this.quests.queue.find((p) => p.data.id === questId);
    if (!pending) {
      callBridge('toast', 'Qu\u00eate introuvable dans la file.');
      return false;
    }
    if (this.entryFor(questId)) {
      callBridge('toast', '\u00ab ' + pending.data.title + ' \u00bb est d\u00e9j\u00e0 planifi\u00e9e (J' + this.entryFor(questId)!.day + ').');
      return false;
    }
    if (day < gm.day || day > gm.day + CONFIG.planningDays) {
      callBridge('toast', 'On ne peut planifier que sur les ' + (CONFIG.planningDays + 1) + ' prochains jours (J' + gm.day + ' \u00e0 J' + (gm.day + CONFIG.planningDays) + ').');
      sfx.error();
      return false;
    }
    const hours = GameRules.questHours(pending.data);
    if (!GameRules.canFitSlot(gm.schedule, day, slotId, hours)) {
      callBridge('toast', 'Cr\u00e9neau plein : il reste ' + GameRules.slotRemaining(gm.schedule, day, slotId) + 'h sur ' + GameRules.slotCapacity(slotId) + 'h (' + GameRules.slotDef(slotId).label + ' J' + day + ').');
      sfx.error();
      return false;
    }
    gm.schedule.push({ questId, day, slot: slotId, hours, receivedDay: pending.receivedDay ?? gm.day });
    const s = GameRules.slotDef(slotId);
    callBridge('toast', '\ud83d\udcc5 \u00ab ' + pending.data.title + ' \u00bb planifi\u00e9e J' + day + ' \u00b7 ' + s.icon + ' ' + s.label + ' (' + hours + 'h, ' + s.startHour + 'h\u2013' + (s.startHour + s.hours) + 'h).');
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
    callBridge('toast', 'Planification annul\u00e9e : la qu\u00eate revient dans la file.');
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
        callBridge('toast', '\u23f0 ' + slot.icon + ' ' + slot.label + ' J' + day + ' : enqu\u00eate \u00ab ' + p.data.title + ' \u00bb \u00e0 mener maintenant (\ud83d\udd0d).');
        continue;
      }
      const delayed = GameRules.daysDelayed(e.receivedDay, day);
      const best = GameRules.bestChoice(p.data.choices);
      const effRep = GameRules.reputationAfterDelay(best.reputation, delayed);
      callBridge(
        'toast',
        '\u23f0 Cr\u00e9neau ' + slot.label + ' J' + day + ' : \u00ab ' + p.data.title + ' \u00bb trait\u00e9' +
          (delayed > 0 ? ' avec ' + delayed + ' j de retard (bonus \u2b51 ' + best.reputation + ' \u2192 ' + effRep + ')' : '') + '.'
      );
      this.quests.resolveChoice(p, best, { daysDelayed: delayed, skipHours: true });
    }
    gm.save();
  }

  /** Changement de jour : signale les qu\u00eates planifi\u00e9es en retard (elles restent r\u00e9solubles, avec le malus de d\u00e9lai). */
  onNewDay(): void {
    const gm = GameManager.instance;
    const late = this.overdue();
    if (late.length) {
      callBridge('toast', '\u23f0 ' + late.length + ' qu\u00eate(s) planifi\u00e9e(s) en retard : le bonus de r\u00e9putation continue de fondre.');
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
