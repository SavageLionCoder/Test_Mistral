import { CONFIG } from '../core/GameConfig';
import { GameManager } from '../core/GameManager';
import { GameRules } from '../core/GameRules';
import { maintenanceQuest } from '../core/specialQuests';
import { callBridge } from '../ui/UiBridge';
import { QuestSystem } from './QuestSystem';
import { sfx, haptic } from '../audio';
import type { MaintenanceTaskData } from '../core/types';

/**
 * Parties communes (hall, paliers, cave, toit) : condition 0-100 qui décroit lentement chaque jour.
 * Ronde proactive = PA + argent -> +condition. Sous le seuil : quête d'état des lieux ;
 * sous 10 : incident grave (-8 réputation).
 * Tâches d'entretien (maintenance.json) : chaque jour, une tâche arrive dans la file comme une
 * quête (reportable au lendemain, max CONFIG.maintenanceMaxPerDay traitées soi-même par jour) ;
 * si elle est ignorée ou expire, la zone perd CONFIG.maintenanceMissPenalty. Pour le reste,
 * appeler une société de nettoyage via le Standard (coûteux).
 */
export class CommonAreaSystem {
  /** Hook : restaure la propreté de l'immeuble (niveau) après une ronde / un entretien fait soi-même. */
  cleanBonus: ((n: number) => void) | null = null;
  private tasks: MaintenanceTaskData[] = [];

  constructor(private quests: QuestSystem) {}

  setTasks(tasks: MaintenanceTaskData[]): void {
    this.tasks = tasks;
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
      callBridge('toast', '⚠️ Incident dans les parties communes (état critique) ! -8 ⭐');
      sfx.error();
      haptic([40, 40]);
    } else if (worst < CONFIG.commonWarnThreshold || Math.random() < CONFIG.inspectionChance) {
      if (!this.quests.queue.some((p) => p.data.id === 'etat_des_lieux')) {
        this.quests.spawnSpecial('etat_des_lieux');
      }
    }
    this.spawnMaintenanceTask();
    gm.emit('common');
    gm.save();
  }

  /** Une tâche d'entretien par jour arrive dans la file des quêtes (tant qu'aucune n'est en attente). */
  private spawnMaintenanceTask(): void {
    const gm = GameManager.instance;
    if (this.quests.queue.some((p) => p.data.maintenance !== undefined)) return;
    const task = GameRules.pickMaintenanceTask(this.tasks, gm.commonAreas);
    if (!task) return;
    const areaName = task.allAreas
      ? 'tout l’immeuble'
      : (gm.building.commonAreas?.find((a) => a.id === task.areaId)?.name ?? task.areaId);
    this.quests.spawnQuest(maintenanceQuest(task, areaName, 'j' + gm.day));
  }

  doRound(areaId: string): boolean {
    const gm = GameManager.instance;
    if (gm.commonAreas[areaId] === undefined) return false;
    if (!gm.spendAp(CONFIG.roundCostAp)) {
      callBridge('toast', 'Pas assez de points d’action pour une ronde.');
      sfx.error();
      return false;
    }
    gm.applyDeltas(-CONFIG.roundCostMoney, 0);
    gm.commonAreas[areaId] = GameRules.clamp(gm.commonAreas[areaId] + CONFIG.roundRestore);
    this.cleanBonus?.(CONFIG.cleanPerRound);
    callBridge('floatText', '-' + CONFIG.roundCostMoney + ' 💰', 'neg');
    callBridge('toast', 'Ronde effectuée : condition +' + CONFIG.roundRestore + ', propreté +' + CONFIG.cleanPerRound + '.');
    sfx.tap();
    haptic(10);
    gm.emit('common');
    gm.save();
    return true;
  }

  /** Tâche d'entretien résolue par un choix : `didIt` = le concierge l'a faite (choices[0]), sinon ignorée. */
  onMaintenanceResolved(taskId: string, didIt: boolean): void {
    const gm = GameManager.instance;
    const t = this.tasks.find((x) => x.id === taskId);
    if (!t) return;
    const targets = t.allAreas ? Object.keys(gm.commonAreas) : [t.areaId];
    if (didIt) {
      for (const id of targets) {
        if (gm.commonAreas[id] !== undefined) gm.commonAreas[id] = GameRules.clamp(gm.commonAreas[id] + t.restore);
      }
      gm.addXp('bricolage', t.xp);
      this.cleanBonus?.(CONFIG.cleanPerMaintenance);
      callBridge('toast', t.icon + ' ' + t.name + ' : +' + t.restore + ' 🧹' + (t.allAreas ? ' partout' : '') + ', propreté +' + CONFIG.cleanPerMaintenance + '.');
      sfx.success();
    } else {
      this.applyMissPenalty(targets);
      callBridge('toast', '⚠️ Entretien ignoré : l’immeuble se dégrade (-' + CONFIG.maintenanceMissPenalty + ' 🧹).');
      sfx.error();
    }
    haptic(10);
    gm.emit('common');
    gm.save();
  }

  /** Tâche d'entretien expirée sans être traitée : la zone se dégrade. */
  onMaintenanceMissed(taskId: string): void {
    const gm = GameManager.instance;
    const t = this.tasks.find((x) => x.id === taskId);
    if (!t) return;
    this.applyMissPenalty(t.allAreas ? Object.keys(gm.commonAreas) : [t.areaId]);
    callBridge('toast', '⚠️ ' + t.icon + ' ' + t.name + ' non faite : l’immeuble se dégrade (-' + CONFIG.maintenanceMissPenalty + ' 🧹).');
    sfx.error();
    haptic([40, 40]);
    gm.emit('common');
    gm.save();
  }

  private applyMissPenalty(targets: string[]): void {
    const gm = GameManager.instance;
    for (const id of targets) {
      if (gm.commonAreas[id] !== undefined) {
        gm.commonAreas[id] = GameRules.clamp(gm.commonAreas[id] - CONFIG.maintenanceMissPenalty);
      }
    }
  }
}
