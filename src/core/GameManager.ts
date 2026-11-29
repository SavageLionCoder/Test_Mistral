import { CONFIG } from './GameConfig';
import { GameRules } from './GameRules';
import { SaveSystem } from './SaveSystem';
import type { BuildingData, BuildingTier, CaseData, QuestData, ResidentData } from './types';

type Handler = () => void;

export class GameManager {
  static instance: GameManager;

  money = CONFIG.startMoney;
  reputation = CONFIG.startReputation;
  suspicion = CONFIG.startSuspicion;
  day = 1;
  questsResolved = 0;
  paused = false;
  speed = 1;
  gameOver = false;
  trust: Record<string, number> = {};

  building!: BuildingData;
  residents: ResidentData[] = [];
  quests: QuestData[] = [];
  poolQuests: QuestData[] = [];
  cases: CaseData[] = [];

  private handlers: Record<string, Handler[]> = {};

  constructor() {
    GameManager.instance = this;
  }

  on(evt: string, h: Handler): void {
    (this.handlers[evt] ??= []).push(h);
  }

  emit(evt: string): void {
    (this.handlers[evt] ?? []).forEach((h) => h());
  }

  getTrust(residentId: string): number {
    return this.trust[residentId] ?? 0;
  }

  adjustTrust(residentId: string, delta: number): number {
    const next = GameRules.clampTrust(this.getTrust(residentId) + delta);
    this.trust[residentId] = next;
    this.emit('evolution');
    return next;
  }

  getBuildingTier(): BuildingTier {
    return GameRules.buildingTier(this.reputation, this.day, this.questsResolved);
  }

  questById(id: string): QuestData | undefined {
    return GameRules.questById(this.quests, id);
  }

  applyDeltas(dm: number, dr: number, ds: number): void {
    const r = GameRules.applyDeltas(this.money, this.reputation, this.suspicion, dm, dr, ds);
    this.money = r.money;
    this.reputation = r.reputation;
    this.suspicion = r.suspicion;
    this.emit('gauges');
    this.emit('evolution');
    this.checkGameOver();
  }

  checkGameOver(): void {
    if (!this.gameOver && GameRules.isGameOver(this.money, this.reputation)) {
      this.gameOver = true;
      SaveSystem.submitScore(this.day);
      this.emit('gameover');
    }
  }

  setPaused(p: boolean): void {
    this.paused = p;
  }

  setSpeed(s: number): void {
    this.speed = s;
  }

  nextDay(): void {
    this.day++;
    this.emit('day');
    this.emit('evolution');
    this.save();
  }

  save(): void {
    SaveSystem.save({
      money: this.money,
      reputation: this.reputation,
      suspicion: this.suspicion,
      day: this.day,
      questsResolved: this.questsResolved,
      trust: this.trust
    });
  }

  load(): void {
    const d = SaveSystem.load();
    if (!d) return;
    this.money = d.money;
    this.reputation = d.reputation;
    this.suspicion = d.suspicion;
    this.day = d.day;
    this.questsResolved = d.questsResolved;
    this.trust = d.trust ? { ...d.trust } : {};
    this.emit('gauges');
    this.emit('day');
    this.emit('evolution');
  }
}

