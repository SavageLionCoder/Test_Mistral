import { BalanceLogger } from '../core/BalanceLogger';
import { GameManager } from '../core/GameManager';
import { clockText } from '../ui/ux';
import { exportJsonFile } from '../utils/fileExport';
import type { DayPhase } from '../core/TimeSystem';
import type { QuestSystem } from './QuestSystem';

export interface BalanceStatus {
  recording: boolean;
  count: number;
}

export class BalanceSession {
  readonly logger = new BalanceLogger();
  private onChange?: (st: BalanceStatus) => void;

  constructor(
    private gm: GameManager,
    private quests: QuestSystem,
    private getTime: () => { progress: number; phase: DayPhase }
  ) {
    this.quests.onBalanceEvent = (type, detail) => this.record(type, detail);
    this.gm.on('day', () =>
      this.record('new_day', {
        day: this.gm.day,
        loanRemaining: this.gm.loan?.remaining ?? 0,
        specialists: this.gm.specialists.length,
        commonAreas: { ...this.gm.commonAreas }
      })
    );
    this.gm.on('level', () => this.record('building_level_up', { level: this.gm.buildingLevel }));
    this.gm.on('gameover', () =>
      this.record('game_over', {
        day: this.gm.day,
        questsResolved: this.gm.questsResolved,
        money: this.gm.money,
        reputation: this.gm.reputation
      })
    );
  }

  subscribe(cb: (st: BalanceStatus) => void): void {
    this.onChange = cb;
    cb(this.status());
  }

  status(): BalanceStatus {
    return { recording: this.logger.isRecording(), count: this.logger.eventCount };
  }

  record(type: string, detail?: Record<string, unknown>): void {
    if (!this.logger.isRecording()) return;
    const { progress, phase } = this.getTime();
    this.logger.log(type, detail, this.gm, this.quests.queue.length, clockText(progress), phase);
    this.onChange?.(this.status());
  }

  async toggle(notify: (msg: string) => void): Promise<void> {
    const { progress, phase } = this.getTime();
    const hour = clockText(progress);
    if (!this.logger.isRecording()) {
      this.logger.start(this.gm, this.quests.queue.length, hour, phase);
      this.onChange?.(this.status());
      notify('Enregistrement des logs d’équilibrage activé.');
      return;
    }
    const report = this.logger.stop(this.gm, this.quests.queue.length, hour, phase);
    this.onChange?.(this.status());
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const filename = `leconcierge-balance-j${this.gm.day}-${stamp}.json`;
    const mode = await exportJsonFile(filename, JSON.stringify(report, null, 2));
    if (mode === 'shared') notify('Logs d’équilibrage partagés : ' + filename);
    else if (mode === 'downloaded') notify('Logs d’équilibrage sauvegardés : ' + filename);
    else notify('Logs d’équilibrage copiés dans le presse-papier.');
  }
}
