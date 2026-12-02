import { GameManager } from '../core/GameManager';
import { GameRules } from '../core/GameRules';
import { callBridge } from '../ui/UiBridge';
import { sfx, haptic } from '../audio';
import type { ContractData } from '../core/types';

/**
 * Contrats du syndic : au jour de conseil (tous les CONFIG.councilInterval jours), 3 objectifs sont proposés,
 * le joueur en choisit 1. Évalué à la réunion suivante : réussi = récompense, raté = malus.
 */
export class ContractSystem {
  contracts: ContractData[] = [];
  onChanged: (() => void) | null = null;

  setData(contracts: ContractData[]): void {
    this.contracts = contracts;
  }

  onNewDay(): void {
    const gm = GameManager.instance;
    if (gm.gameOver) return;
    if (!GameRules.isCouncilDay(gm.day)) return;
    this.evaluateActive();
    if (!gm.contract.active && gm.contract.offered.length === 0) {
      const minCommon = this.commonMin();
      const unfulfilled = this.contracts.filter((c) => {
        if (c.target.type === 'reputation') return c.target.value >= gm.reputation + 5;
        if (c.target.type === 'money') return c.target.value >= gm.money + 10;
        if (c.target.type === 'commonCondition') return minCommon < c.target.value;
        return true;
      });
      const pool = unfulfilled.length >= 3 ? unfulfilled : this.contracts;
      gm.contract.offered = [...pool]
        .sort(() => Math.random() - 0.5)
        .slice(0, 3)
        .map((c) => c.id);
      callBridge('toast', 'Le syndic propose 3 contrats pour la semaine (voir Agenda).');
      sfx.newQuest();
    }
    gm.save();
    this.onChanged?.();
  }

  choose(id: string): void {
    const gm = GameManager.instance;
    const c = this.contracts.find((x) => x.id === id);
    if (!c || !gm.contract.offered.includes(id)) return;
    gm.contract.active = { id, weekStart: gm.day, progress: 0 };
    gm.contract.offered = [];
    this.weekStartQuests = gm.questsResolved;
    callBridge('toast', 'Contrat accepté : ' + c.title);
    sfx.tap();
    haptic(10);
    gm.save();
    this.onChanged?.();
  }

  /** Progression en direct (quêtes résolues cette semaine, etc.). */
  currentProgress(): number {
    const gm = GameManager.instance;
    const active = gm.contract.active;
    if (!active) return 0;
    const c = this.contracts.find((x) => x.id === active.id);
    if (!c) return 0;
    return GameRules.contractProgress(
      c.target,
      {
        questsResolved: gm.questsResolved,
        day: gm.day,
        reputation: gm.reputation,
        money: gm.money,
        weekStartQuests: this.weekStartQuests,
        investigations: gm.investigationsResolved,
        commonMin: this.commonMin()
      }
    );
  }

  private weekStartQuests = 0;

  private commonMin(): number {
    const gm = GameManager.instance;
    const vals = Object.values(gm.commonAreas);
    return vals.length ? Math.min(...vals) : 100;
  }

  onQuestResolved(): void {
    const gm = GameManager.instance;
    if (gm.contract.active) {
      gm.contract.active.progress = this.currentProgress();
      this.onChanged?.();
    }
  }

  private evaluateActive(): void {
    const gm = GameManager.instance;
    const active = gm.contract.active;
    if (!active) return;
    const c = this.contracts.find((x) => x.id === active.id);
    if (!c) {
      gm.contract.active = null;
      return;
    }
    const progress = this.currentProgress();
    const done = GameRules.contractDone(c.target, progress);
    if (done) {
      gm.applyDeltas(c.rewardMoney, c.rewardReputation);
      callBridge('toast', 'Contrat réussi : ' + c.title + ' (+' + c.rewardMoney + ' F, +' + c.rewardReputation + ' rép.)');
      sfx.win();
      haptic(30);
    } else {
      gm.applyDeltas(0, c.failReputation);
      callBridge('toast', 'Contrat raté : ' + c.title + ' (' + progress + '/' + c.target.value + ') — ' + c.failReputation + ' rép.');
      sfx.error();
      haptic([40, 40]);
    }
    gm.contract.active = null;
    this.weekStartQuests = gm.questsResolved;
  }
}
