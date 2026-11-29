import { CONFIG } from './GameConfig';
import { GameRules } from './GameRules';
import { SaveSystem } from './SaveSystem';
import type { BuildingData, CaseData, QuestData, ResidentData } from './types';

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

  building!: BuildingData;
  residents: ResidentData[] = [];
  quests: QuestData[] = [];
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

  applyDeltas(dm: number, dr: number, ds: number): void {
    const r = GameRules.applyDeltas(this.money, this.reputation, this.suspicion, dm, dr, ds);
    this.money = r.money;
    this.reputation = r.reputation;
    this.suspicion = r.suspicion;
    this.emit('gauges');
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
    this.save();
  }

  save(): void {
    SaveSystem.save({
      money: this.money,
      reputation: this.reputation,
      suspicion: this.suspicion,
      day: this.day,
      questsResolved: this.questsResolved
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
    this.emit('gauges');
    this.emit('day');
  }
}
