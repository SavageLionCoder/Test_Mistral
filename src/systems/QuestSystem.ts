import { CONFIG } from '../core/GameConfig';
import { GameManager } from '../core/GameManager';
import { UI } from '../ui/UI';
import { InvestigationController } from './InvestigationController';
import { Building } from '../world/Building';
import { sfx, haptic } from '../audio';
import type { Apartment } from '../world/Apartment';
import type { QuestChoice, QuestData } from '../core/types';

export interface PendingQuest {
  data: QuestData;
  apartment: Apartment | null;
  cardEl: HTMLElement | null;
  bubbleEl: HTMLElement | null;
}

export class QuestSystem {
  queue: PendingQuest[] = [];
  onQueueChanged: (() => void) | null = null;
  onFirstQuest: (() => void) | null = null;
  private timer = Math.max(0, CONFIG.questInterval - 2);
  private firstSpawned = false;
  private followups: QuestData[] = [];

  constructor(private building: Building) {}

  update(dt: number): void {
    const gm = GameManager.instance;
    if (gm.paused || gm.gameOver) return;
    if (this.followups.length && this.queue.length < CONFIG.maxQueue) {
      this.spawn(this.followups.shift()!);
    }
    this.timer += dt;
    if (this.timer >= CONFIG.questInterval) {
      this.timer = 0;
      this.trySpawn();
    }
  }

  private trySpawn(): void {
    const gm = GameManager.instance;
    const pool = gm.poolQuests.length ? gm.poolQuests : gm.quests;
    if (!pool.length) return;
    this.spawn(pool[Math.floor(Math.random() * pool.length)]);
  }

  private spawn(q: QuestData): void {
    if (this.queue.length >= CONFIG.maxQueue) return;
    let apt = this.building.apartmentOfResident(q.residentId);
    if (!apt || apt.activeQuest) apt = this.building.firstFree();
    if (!apt) return;
    void apt.setQuest(q);
    const pending: PendingQuest = { data: q, apartment: apt, cardEl: null, bubbleEl: null };
    const who = apt.resident?.name ?? '?';
    const resId = apt.resident?.id ?? q.residentId;
    pending.cardEl = UI.instance.spawnCard(q, who, () => this.open(pending));
    pending.bubbleEl = UI.instance.spawnBubble(q, who, resId, () => this.open(pending));
    this.queue.push(pending);
    sfx.newQuest();
    if (!this.firstSpawned) {
      this.firstSpawned = true;
      this.onFirstQuest?.();
    }
    this.onQueueChanged?.();
  }

  open(p: PendingQuest | null): void {
    if (!p) return;
    sfx.tap();
    GameManager.instance.setPaused(true);
    UI.instance.showSheet(p, p.apartment?.resident?.name ?? '?');
  }

  dismissSheet(): void {
    UI.instance.hideSheet();
    GameManager.instance.setPaused(false);
  }

  openFromApartment(apt: Apartment): void {
    this.open(this.queue.find((p) => p.apartment === apt) ?? null);
  }

  resolveChoice(p: PendingQuest, c: QuestChoice): void {
    const gm = GameManager.instance;
    gm.applyDeltas(c.money, c.reputation, c.suspicion);
    gm.questsResolved++;

    const resId = p.apartment?.resident?.id;
    if (resId) {
      if (c.reputation > 0) gm.adjustTrust(resId, 1);
      else if (c.reputation < 0) gm.adjustTrust(resId, -1);
    }

    const allNegative = c.money < 0 && c.reputation < 0 && c.suspicion >= 0;
    if (allNegative) sfx.error();
    else sfx.success();
    haptic(15);
    this.showDeltas(c);
    p.apartment?.residentObj?.setMood(c.reputation < 0 ? 'angry' : 'happy');
    UI.instance.toast(c.result);
    UI.instance.hideSheet();
    this.finish(p);
    const nextId = p.data.next;
    if (nextId) {
      const next = gm.questById(nextId);
      if (next) this.followups.push(next);
    }
  }

  private showDeltas(c: QuestChoice): void {
    const ui = UI.instance;
    if (c.money !== 0) ui.floatText((c.money > 0 ? '+' : '') + c.money + ' 💰', c.money > 0 ? 'pos' : 'neg');
    if (c.reputation !== 0) ui.floatText((c.reputation > 0 ? '+' : '') + c.reputation + ' ⭐', c.reputation > 0 ? 'pos' : 'neg');
    if (c.suspicion !== 0) ui.floatText((c.suspicion > 0 ? '+' : '') + c.suspicion + ' 👁', c.suspicion > 0 ? 'neg' : 'pos');
  }

  escalate(apt: Apartment): void {
    const p = this.queue.find((x) => x.apartment === apt);
    if (!p) return;
    const gm = GameManager.instance;
    gm.applyDeltas(0, -5, 2);
    if (apt.resident?.id) gm.adjustTrust(apt.resident.id, -1);
    sfx.error();
    haptic([40, 40]);
    UI.instance.floatText('-5 ⭐', 'neg');
    apt.residentObj?.setMood('angry');
    UI.instance.toast('Trop tard... le voisin est mécontent. (-5 réputation)');
    this.finish(p);
  }

  startInvestigation(p: PendingQuest): void {
    UI.instance.hideSheet();
    InvestigationController.instance.begin(p);
  }

  finish(p: PendingQuest): void {
    this.queue = this.queue.filter((x) => x !== p);
    void p.apartment?.setQuest(null);
    if (p.cardEl) UI.instance.removeCard(p.cardEl);
    if (p.bubbleEl) UI.instance.removeBubble(p.bubbleEl);
    GameManager.instance.save();
    GameManager.instance.setPaused(false);
    this.onQueueChanged?.();
  }
}
