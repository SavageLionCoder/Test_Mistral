import { CONFIG } from '../core/GameConfig';
import { GameManager } from '../core/GameManager';
import { UI } from '../ui/UI';
import { InvestigationController } from './InvestigationController';
import { Building } from '../world/Building';
import type { Apartment } from '../world/Apartment';
import type { QuestChoice, QuestData } from '../core/types';

export interface PendingQuest {
  data: QuestData;
  apartment: Apartment | null;
  cardEl: HTMLElement | null;
}

export class QuestSystem {
  queue: PendingQuest[] = [];
  private timer = 0;

  constructor(private building: Building) {}

  update(dt: number): void {
    const gm = GameManager.instance;
    if (gm.paused || gm.gameOver) return;
    this.timer += dt;
    if (this.timer >= CONFIG.questInterval) {
      this.timer = 0;
      this.trySpawn();
    }
  }

  private trySpawn(): void {
    const gm = GameManager.instance;
    if (this.queue.length >= CONFIG.maxQueue) return;
    if (!gm.quests.length) return;
    const q = gm.quests[Math.floor(Math.random() * gm.quests.length)];
    let apt = this.building.apartmentOfResident(q.residentId);
    if (!apt || apt.activeQuest) apt = this.building.firstFree();
    if (!apt) return;
    void apt.setQuest(q);
    const pending: PendingQuest = { data: q, apartment: apt, cardEl: null };
    pending.cardEl = UI.instance.spawnCard(q, apt.resident?.name ?? '?', () => this.open(pending));
    this.queue.push(pending);
  }

  open(p: PendingQuest | null): void {
    if (!p) return;
    GameManager.instance.setPaused(true);
    UI.instance.showSheet(p, p.apartment?.resident?.name ?? '?');
  }

  openFromApartment(apt: Apartment): void {
    this.open(this.queue.find((p) => p.apartment === apt) ?? null);
  }

  resolveChoice(p: PendingQuest, c: QuestChoice): void {
    const gm = GameManager.instance;
    gm.applyDeltas(c.money, c.reputation, c.suspicion);
    gm.questsResolved++;
    UI.instance.toast(c.result);
    this.finish(p);
  }

  escalate(apt: Apartment): void {
    const p = this.queue.find((x) => x.apartment === apt);
    if (!p) return;
    GameManager.instance.applyDeltas(0, -5, 2);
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
    GameManager.instance.save();
    GameManager.instance.setPaused(false);
  }
}
