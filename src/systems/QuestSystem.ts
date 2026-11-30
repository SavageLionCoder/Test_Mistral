import { CONFIG } from '../core/GameConfig';
import { GameManager } from '../core/GameManager';
import { GameRules } from '../core/GameRules';
import { callBridge } from '../ui/UiBridge';
import type { Building } from '../world/Building';
import { specialQuest } from '../core/specialQuests';
import { sfx, haptic } from '../audio';
import type { DayPhase } from '../core/TimeSystem';
import type { Apartment } from '../world/Apartment';
import type { QuestChoice, QuestData } from '../core/types';

export interface PendingQuest {
  data: QuestData;
  apartment: Apartment | null;
  cardEl: HTMLElement | null;
  bubbleEl: HTMLElement | null;
  postponed?: boolean;
}

interface ScheduledFollowup {
  questId: string;
  apartmentIndex?: number;
  residentId?: string;
}

export class QuestSystem {
  queue: PendingQuest[] = [];
  onQueueChanged: (() => void) | null = null;
  onFirstQuest: (() => void) | null = null;
  onQuestResolved: ((p: PendingQuest, c: QuestChoice | null) => void) | null = null;
  private timer = Math.max(0, CONFIG.questInterval - 2);
  private firstSpawned = false;
  private followups: QuestData[] = [];
  private followupsNextDay: ScheduledFollowup[] = [];
  private phase: DayPhase = 'day';
  private phaseQueue: { q: QuestData; apt?: Apartment; residentId?: string }[] = [];

  constructor(private building: Building) {}

  update(dt: number, phase: DayPhase = 'day'): void {
    const gm = GameManager.instance;
    if (gm.paused || gm.gameOver) return;
    this.phase = phase;
    if (this.followups.length && this.queue.length < CONFIG.maxQueue) {
      this.spawn(this.followups.shift()!);
    }
    for (let i = this.phaseQueue.length - 1; i >= 0; i--) {
      const f = this.phaseQueue[i];
      if (this.queue.length >= CONFIG.maxQueue) break;
      if (!GameRules.questAllowedInPhase(f.q, phase)) continue;
      this.phaseQueue.splice(i, 1);
      if (f.apt) {
        if (!f.apt.activeQuest) this.spawnAt(f.q, f.apt);
      } else {
        this.spawn(f.q);
      }
    }
    this.timer += dt;
    if (this.timer >= GameRules.questIntervalForPhase(phase)) {
      this.timer = 0;
      this.trySpawn();
    }
  }

  /** Appelé au changement de jour : cascades et quêtes reportées. */
  onNewDay(): void {
    for (const f of this.followupsNextDay) {
      const q = specialQuest(f.questId, f.residentId) ?? GameManager.instance.questById(f.questId);
      if (!q) continue;
      if (f.apartmentIndex !== undefined) {
        const apt = this.building.apartments[f.apartmentIndex];
        if (apt && !apt.activeQuest) this.spawnAt(q, apt);
      } else {
        this.spawn(q);
      }
    }
    this.followupsNextDay = [];
  }

  /** Le résident est-il disponible pour une quête maintenant ? */
  private residentAvailable(residentId: string, urgence: number): boolean {
    const gm = GameManager.instance;
    const apt = this.building.apartmentOfResident(residentId);
    if (!apt) return false;
    const status = gm.getApartmentStatus(apt.index);
    if (status === 'vacant') return false;
    if (status === 'work') return urgence >= 3;
    if (status === 'vacation') return false;
    return true;
  }

  private trySpawn(): void {
    const gm = GameManager.instance;
    const pool = gm.poolQuests.length ? gm.poolQuests : gm.quests;
    if (!pool.length) return;
    const candidates = pool.filter(
      (q) => GameRules.questAllowedInPhase(q, this.phase) && this.residentAvailable(q.residentId, q.urgence ?? 1)
    );
    if (!candidates.length) return;
    this.spawn(candidates[Math.floor(Math.random() * candidates.length)]);
  }

  private spawn(q: QuestData): void {
    const gm = GameManager.instance;
    if (this.queue.length >= CONFIG.maxQueue) return;
    let apt = this.building.apartmentOfResident(q.residentId);
    if (!apt || apt.activeQuest) apt = this.building.firstFree();
    if (!apt) return;
    this.spawnAt(q, apt);
    void gm;
  }

  /** Spawn forcé sur un appartement précis (quêtes spéciales : cascades, vacances, communs...). */
  spawnAt(q: QuestData, apt: Apartment): void {
    const gm = GameManager.instance;
    if (this.queue.length >= CONFIG.maxQueue) return;
    if (apt.activeQuest) return;
    void apt.setQuest(q);
    const pending: PendingQuest = { data: q, apartment: apt, cardEl: null, bubbleEl: null };
    const who = apt.resident?.name ?? '?';
    const resId = apt.resident?.id ?? q.residentId;
    pending.cardEl = callBridge('spawnCard', q, who, () => this.open(pending));
    pending.bubbleEl = callBridge('spawnBubble', q, who, resId, () => this.open(pending));
    this.queue.push(pending);
    sfx.newQuest();
    if (!this.firstSpawned) {
      this.firstSpawned = true;
      this.onFirstQuest?.();
    }
    this.onQueueChanged?.();
  }

  /** Spawn direct d'une quête fournie (ex. tâche d'entretien générée depuis maintenance.json). */
  spawnQuest(q: QuestData): void {
    this.spawn(q);
  }

  /** Spawn d'une quête spéciale générée côté code ; différée à sa phase si `when` ne correspond pas. */
  spawnSpecial(id: string, apt?: Apartment, residentId?: string): void {
    const q = specialQuest(id, residentId);
    if (!q) return;
    if (q.when && !GameRules.questAllowedInPhase(q, this.phase)) {
      this.phaseQueue.push({ q, apt, residentId });
      return;
    }
    if (apt) this.spawnAt(q, apt);
    else this.spawn(q);
  }

  open(p: PendingQuest | null): void {
    if (!p) return;
    sfx.tap();
    GameManager.instance.setPaused(true);
    callBridge('showSheet', p, p.apartment?.resident?.name ?? '?');
  }

  dismissSheet(): void {
    callBridge('hideSheet');
    GameManager.instance.setPaused(false);
  }

  openFromApartment(apt: Apartment): void {
    this.open(this.queue.find((p) => p.apartment === apt) ?? null);
  }

  /** Coût PA effectif d'une quête (skills bricolage inclus). */
  apCostFor(q: QuestData): number {
    const gm = GameManager.instance;
    let cost = GameRules.questApCost(q);
    if ((q.xpTrack ?? 'bricolage') === 'bricolage' && gm.skillLevel('bricolage') >= 2) cost = Math.max(1, cost - 1);
    if ((q.xpTrack ?? 'bricolage') === 'bricolage' && gm.skillLevel('bricolage') >= 3 && gm.useFreeSkillToday()) cost = 0;
    return cost;
  }

  resolveChoice(p: PendingQuest, c: QuestChoice): void {
    const gm = GameManager.instance;
    const isMaintenanceDo = p.data.maintenance !== undefined && c === p.data.choices[0];
    if (isMaintenanceDo && !GameRules.canDoMaintenance(gm.maintenanceDoneToday)) {
      callBridge(
        'toast',
        'Maximum ' + CONFIG.maintenanceMaxPerDay + ' tâches d\u2019entretien par jour : reportez-la ou appelez une société de nettoyage (Standard).'
      );
      sfx.error();
      return;
    }
    const cost = this.apCostFor(p.data);
    if (!gm.spendAp(cost)) {
      callBridge('toast', `Pas assez de points d'action (${cost} PA requis, ${gm.actionPoints} restants) : reporter ou laisser échelonner.`);
      sfx.error();
      return;
    }
    let money = c.money;
    if (money < 0 && (p.data.xpTrack ?? 'bricolage') === 'bricolage' && gm.skillLevel('bricolage') >= 1) money += 1;
    gm.applyDeltas(money, c.reputation);
    gm.questsResolved++;
    if (isMaintenanceDo) gm.registerMaintenanceDone();
    if (p.data.xpTrack) gm.addXp(p.data.xpTrack, 1);

    const resId = p.apartment?.resident?.id;
    if (resId) {
      let dt = c.reputation > 0 ? 1 : c.reputation < 0 ? -1 : 0;
      if ((p.data.xpTrack ?? '') === 'mediation' && gm.skillLevel('mediation') >= 1 && dt > 0) dt += 1;
      if (dt !== 0) gm.adjustTrust(resId, dt);
    }

    const allNegative = money < 0 && c.reputation < 0;
    if (allNegative) sfx.error();
    else sfx.success();
    haptic(15);
    this.showDeltas({ ...c, money });
    p.apartment?.residentObj?.setMood(c.reputation < 0 ? 'angry' : 'happy');
    callBridge('toast', c.result);
    callBridge('hideSheet');
    this.onQuestResolved?.(p, c);
    this.finish(p);
    const nextId = p.data.next;
    if (nextId) {
      const next = gm.questById(nextId);
      if (next) this.followups.push(next);
    }
  }

  /** Reporter la quête au lendemain : possible si le voisin nous fait confiance (ou skill médiateur niv. 3). */
  postpone(p: PendingQuest): void {
    const gm = GameManager.instance;
    const resId = p.apartment?.resident?.id;
    const trust = resId ? gm.getTrust(resId) : 0;
    const freeSkill = gm.skillLevel('mediation') >= 3 && gm.useFreeSkillToday();
    if (p.postponed) {
      callBridge('toast', 'Déjà reportée.');
      return;
    }
    const isMaintenance = p.data.maintenance !== undefined;
    if (!isMaintenance && !GameRules.canPostpone(trust) && !freeSkill) {
      sfx.error();
      callBridge('toast', 'Ce voisin ne vous fait pas confiance : impossible de reporter. La quête va échelonner.');
      return;
    }
    p.postponed = true;
    if (p.apartment) p.apartment.criticality = 0.4;
    sfx.tap();
    haptic(10);
    callBridge('toast', isMaintenance ? 'Tâche d\u2019entretien reportée à demain.' : 'Reportée à demain. Le voisin vous fait confiance.');
    callBridge('hideSheet');
    gm.setPaused(false);
    gm.save();
  }

  private showDeltas(c: QuestChoice): void {
    if (c.money !== 0) callBridge('floatText', (c.money > 0 ? '+' : '') + c.money + ' \ud83d\udcb0', c.money > 0 ? 'pos' : 'neg');
    if (c.reputation !== 0) callBridge('floatText', (c.reputation > 0 ? '+' : '') + c.reputation + ' \u2b50', c.reputation > 0 ? 'pos' : 'neg');
  }

  escalate(apt: Apartment): void {
    const p = this.queue.find((x) => x.apartment === apt);
    if (!p) return;
    const gm = GameManager.instance;
    let dr = -5;
    if (gm.skillLevel('mediation') >= 2) dr += 2;
    gm.applyDeltas(0, dr);
    const resId = apt.resident?.id;
    if (resId && !GameRules.pardonneEscalade(gm.getTrust(resId))) gm.adjustTrust(resId, -1);
    sfx.error();
    haptic([40, 40]);
    callBridge('floatText', dr + ' \u2b50', 'neg');
    apt.residentObj?.setMood('angry');
    callBridge('toast', 'Trop tard... le voisin est mécontent. (' + dr + ' réputation)');
    if (p.data.cascade) {
      const below = this.apartmentBelow(apt);
      this.followupsNextDay.push({
        questId: p.data.cascade,
        apartmentIndex: below?.index,
        residentId: below?.resident?.id ?? p.data.residentId
      });
      callBridge('toast', 'La fuite s\u2019est propagée en dessous ! (quête demain)');
    }
    this.onQuestResolved?.(p, null);
    this.finish(p);
  }

  private apartmentBelow(apt: Apartment): Apartment | undefined {
    const cols = GameManager.instance.building.columns || 2;
    const idx = apt.index - cols;
    return idx >= 0 ? this.building.apartments[idx] : undefined;
  }

  startInvestigation(p: PendingQuest): void {
    const gm = GameManager.instance;
    const cost = this.apCostFor(p.data);
    if (!gm.spendAp(cost)) {
      callBridge('toast', `Pas assez de points d'action (${cost} PA requis).`);
      sfx.error();
      return;
    }
    callBridge('hideSheet');
    gm.emit('startInvestigation', p);
  }

  finish(p: PendingQuest): void {
    this.queue = this.queue.filter((x) => x !== p);
    void p.apartment?.setQuest(null);
    if (p.cardEl) callBridge('removeCard', p.cardEl);
    if (p.bubbleEl) callBridge('removeBubble', p.bubbleEl);
    GameManager.instance.save();
    GameManager.instance.setPaused(false);
    this.onQueueChanged?.();
  }
}
