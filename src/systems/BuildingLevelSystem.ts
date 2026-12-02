import { CONFIG } from '../core/GameConfig';
import { GameManager } from '../core/GameManager';
import { GameRules } from '../core/GameRules';
import { ScenarioRules } from '../core/ScenarioRules';
import { callBridge } from '../ui/UiBridge';
import { sfx, haptic } from '../audio';

export interface NextLevelInfo {
  level: number;
  reputation: number;
  improvements: number;
  haveReputation: number;
  haveImprovements: number;
  canUp: boolean;
}

/**
 * Niveau de l'immeuble (1..5) + propreté (0..maxClean(niveau), max = 20 x niveau).
 * Au départ l'immeuble est insalubre (niveau 1, propreté max 20) : seul le RDC est ouvert.
 * Chaque passage de niveau exige une bonne réputation + des améliorations votées au conseil
 * syndical ; il augmente la propreté max (40/60/80/100) et débloque l'étage suivant (40=1er, 60=2e, 80=3e).
 * La propreté décroit chaque jour (contrat de nettoyage, entretien, société de nettoyage
 * la remontent) ; à 0 l'immeuble est insalubre (-réputation, -moral des voisins).
 */
export class BuildingLevelSystem {
  /** Appelé après chaque passage de niveau (déblocage des étages, visuels, UI). */
  onLevelUp: ((level: number) => void) | null = null;

  init(): void {
    const gm = GameManager.instance;
    gm.buildingLevel = GameRules.clampLevel(gm.buildingLevel || 1);
    gm.cleanliness = GameRules.clampClean(gm.cleanliness ?? CONFIG.cleanlinessStart, gm.buildingLevel);
  }

  /** Ajoute de la propreté (tâche d'entretien faite, société de nettoyage...), plafonnée au max du niveau. */
  addClean(n: number): void {
    const gm = GameManager.instance;
    gm.cleanliness = GameRules.clampClean(gm.cleanliness + n, gm.buildingLevel);
    gm.emit('clean');
  }

  ownedImprovements(): number {
    const gm = GameManager.instance;
    return GameRules.ownedImprovementsCount(gm.councilProposals, gm.council.owned);
  }

  canLevelUp(): boolean {
    const gm = GameManager.instance;
    const minClean = ScenarioRules.cleanMinForLevelUp(gm.scenarioId);
    if (minClean > 0 && gm.cleanliness < minClean) return false;
    return GameRules.canLevelUp(gm.buildingLevel, gm.reputation, this.ownedImprovements());
  }

  nextLevelInfo(): NextLevelInfo | null {
    const gm = GameManager.instance;
    if (gm.buildingLevel >= CONFIG.buildingMaxLevel) return null;
    const next = GameRules.clampLevel(gm.buildingLevel + 1);
    const req = GameRules.levelRequirement(next);
    const haveImprovements = this.ownedImprovements();
    return {
      level: next,
      reputation: req.reputation,
      improvements: req.improvements,
      haveReputation: gm.reputation,
      haveImprovements,
      canUp: GameRules.canLevelUp(gm.buildingLevel, gm.reputation, haveImprovements)
    };
  }

  /** Passe les niveaux tant que réputation + améliorations du conseil le permettent. */
  checkLevelUp(): boolean {
    const gm = GameManager.instance;
    if (gm.gameOver) return false;
    let up = false;
    while (GameRules.canLevelUp(gm.buildingLevel, gm.reputation, this.ownedImprovements())) {
      gm.buildingLevel = GameRules.clampLevel(gm.buildingLevel + 1);
      up = true;
    }
    if (!up) return false;
    gm.cleanliness = GameRules.clampClean(gm.cleanliness, gm.buildingLevel);
    const max = GameRules.maxCleanForLevel(gm.buildingLevel);
    callBridge(
      'toast',
      'L\u2019immeuble passe niveau ' + gm.buildingLevel + ' \u2014 ' + GameRules.levelName(gm.buildingLevel) +
        ' ! Propret\u00e9 max : ' + max + '. Nouvel \u00e9tage d\u00e9bloqu\u00e9 si applicable.'
    );
    callBridge('floatText', 'Niv. ' + gm.buildingLevel, 'pos');
    sfx.win();
    haptic([20, 40, 20]);
    this.onLevelUp?.(gm.buildingLevel);
    gm.emit('level');
    gm.emit('clean');
    gm.save();
    return true;
  }

  onNewDay(): void {
    const gm = GameManager.instance;
    if (gm.gameOver) return;
    gm.cleanliness = GameRules.decayClean(gm.cleanliness, gm.buildingLevel);
    const cleanPerDay = GameRules.councilCleanPerDay(gm.councilProposals, gm.council.owned);
    if (cleanPerDay > 0) gm.cleanliness = GameRules.clampClean(gm.cleanliness + cleanPerDay, gm.buildingLevel);
    if (GameRules.isInsalubrious(gm.cleanliness)) {
      gm.applyDeltas(0, -CONFIG.insalubrityRepPenalty);
      for (const r of gm.residents) gm.adjustMorale(r.id, -CONFIG.insalubrityMoralePenalty);
      callBridge(
        'toast',
        'Immeuble insalubre (propret\u00e9 0/' + GameRules.maxCleanForLevel(gm.buildingLevel) + ') : -' + CONFIG.insalubrityRepPenalty + ' r\u00e9p., moral en baisse. Traitez les t\u00e2ches d\u2019entretien ou appelez la soci\u00e9t\u00e9 de nettoyage (Standard).'
      );
      sfx.error();
      haptic([40, 40]);
    } else if (GameRules.cleanWarning(gm.cleanliness, gm.buildingLevel)) {
      callBridge('toast', 'L\u2019immeuble se salit (propret\u00e9 ' + gm.cleanliness + '/' + GameRules.maxCleanForLevel(gm.buildingLevel) + ') : traitez l\u2019entretien quotidien.');
    }
    this.checkLevelUp();
    gm.emit('clean');
    gm.save();
  }
}
