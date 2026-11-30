import { CONFIG } from '../core/GameConfig';
import { GameManager } from '../core/GameManager';
import { GameRules } from '../core/GameRules';
import { callBridge } from '../ui/UiBridge';
import { QuestSystem } from './QuestSystem';
import { sfx, haptic } from '../audio';
import type { MaintenanceTaskData } from '../core/types';

/**
 * Parties communes (hall, paliers, cave, toit) : condition 0-100 qui décroit lentement chaque jour.
 * Ronde proactive = PA + argent -> +condition. Sous le seuil : quête d'état des lieux ;
 * sous 10 : incident grave (-8 réputation).
 * Tâches d'entretien (maintenance.json) : le concierge les fait pendant son temps libre
 * (aucune quête en attente) pour garder l'immeuble en bon état, avec un bonus de restauration.
 */
export class CommonAreaSystem {
  private tasks: MaintenanceTaskData[] = [];

  constructor(private quests: QuestSystem) {}

  setTasks(tasks: MaintenanceTaskData[]): void {
    this.tasks = tasks;
  }

  get taskList(): MaintenanceTaskData[] {
    return this.tasks;
  }

  init(): void {
    const gm = GameManager.instance;
    for (const area of gm.building.commonAreas ?? []) {
      if (gm.commonAreas[area.id] === undefined) gm.commonAreas[area.id] = area.condition;
    }
  }

  onNewDay(): void {
    const gm = GameManager.instance;
    if (gm.gameOver) return;
    let worst = 100;
    for (const id of Object.keys(gm.commonAreas)) {
      gm.commonAreas[id] = GameRules.decayCommon(gm.commonAreas[id]);
      worst = Math.min(worst, gm.commonAreas[id]);
    }
    if (worst < 10) {
      gm.applyDeltas(0, -8);
      callBridge('toast', '\u26a0\ufe0f Incident dans les parties communes (état critique) ! -8 \u2b50');
      sfx.error();
      haptic([40, 40]);
    } else if (worst < CONFIG.commonWarnThreshold || Math.random() < CONFIG.inspectionChance) {
      if (!this.quests.queue.some((p) => p.data.id === 'etat_des_lieux')) {
        this.quests.spawnSpecial('etat_des_lieux');
      }
    }
    gm.emit('common');
    gm.save();
  }

  doRound(areaId: string): boolean {
    const gm = GameManager.instance;
    if (gm.commonAreas[areaId] === undefined) return false;
    if (!gm.spendAp(CONFIG.roundCostAp)) {
      callBridge('toast', 'Pas assez de points d\u2019action pour une ronde.');
      sfx.error();
      return false;
    }
    gm.applyDeltas(-CONFIG.roundCostMoney, 0);
    gm.commonAreas[areaId] = GameRules.clamp(gm.commonAreas[areaId] + CONFIG.roundRestore);
    callBridge('floatText', '-' + CONFIG.roundCostMoney + ' \ud83d\udcb0', 'neg');
    callBridge('toast', 'Ronde effectuée : condition +' + CONFIG.roundRestore + '.');
    sfx.tap();
    haptic(10);
    gm.emit('common');
    gm.save();
    return true;
  }

  /** Tâche d'entretien du concierge : -PA (-argent si fournitures) -> +condition (bonus si temps libre) + XP bricolage. */
  doTask(taskId: string, freeTime: boolean): boolean {
    const gm = GameManager.instance;
    const t = this.tasks.find((x) => x.id === taskId);
    if (!t) return false;
    const targets = t.allAreas ? Object.keys(gm.commonAreas) : [t.areaId];
    if (targets.length === 0 || targets.some((id) => gm.commonAreas[id] === undefined)) return false;
    if (gm.actionPoints < t.ap || gm.money < t.money) {
      callBridge(
        'toast',
        'Pas assez de ' + (gm.actionPoints < t.ap ? 'points d’action' : 'argent') + ' pour « ' + t.name + ' ».'
      );
      sfx.error();
      return false;
    }
    gm.spendAp(t.ap);
    if (t.money > 0) {
      gm.applyDeltas(-t.money, 0);
      callBridge('floatText', '-' + t.money + ' 💰', 'neg');
    }
    const amount = GameRules.taskRestore(t.restore, freeTime);
    for (const id of targets) gm.commonAreas[id] = GameRules.clamp(gm.commonAreas[id] + amount);
    gm.addXp('bricolage', t.xp);
    callBridge(
      'toast',
      t.icon + ' ' + t.name + ' : +' + amount + ' entretien' + (freeTime ? ' (temps libre +' + CONFIG.freeTimeRestoreBonus + ')' : '') + '.'
    );
    sfx.tap();
    haptic(10);
    gm.emit('common');
    gm.save();
    return true;
  }
}
