import { GameManager } from '../core/GameManager';
import { GameRules } from '../core/GameRules';
import { CONFIG } from '../core/GameConfig';
import type { QuestChoice } from '../core/types';
import type { PendingQuest } from './QuestSystem';

/**
 * Alliances dynamiques entre résidents : affinité de base (profils : âge, richesse, palier,
 * affinités déclarées) + historique des quêtes (prendre parti dans une dispute ajuste le lien).
 * Le plus grand bloc uni pèse sur les votes du conseil syndical.
 */
export class AllianceSystem {
  /** Appelé après chaque quête résolue : une dispute (involves) fait gagner/perdre des alliances. */
  onQuestResolved(p: PendingQuest, c: QuestChoice | null): void {
    const gm = GameManager.instance;
    const q = p.data;
    if (!q.involves || !c) return;
    const a = q.residentId;
    const b = q.involves;
    if (c.reputation > 0) {
      gm.adjustAlliance(a, b, 1);
      gm.adjustLiked(a, CONFIG.likedDisputeWin);
      gm.adjustLiked(b, -CONFIG.likedDisputeLose);
    } else if (c.reputation < 0) {
      gm.adjustAlliance(a, b, -1);
      gm.adjustLiked(a, -CONFIG.likedDisputeWin);
      gm.adjustLiked(b, CONFIG.likedDisputeLose);
    }
  }

  /** Taille du plus grand bloc uni aktuell (utilisé pour les votes du conseil). */
  blocBonus(): number {
    const gm = GameManager.instance;
    const cols = gm.building.columns || 2;
    return GameRules.biggestBloc(gm.residents, gm.alliances, cols) - 1;
  }

  affinity(a: string, b: string): number {
    const gm = GameManager.instance;
    const ra = gm.residents.find((r) => r.id === a);
    const rb = gm.residents.find((r) => r.id === b);
    if (!ra || !rb) return 0;
    const cols = gm.building.columns || 2;
    return GameRules.baseAffinity(ra, rb, cols) + (gm.alliances[GameRules.pairKey(a, b)] ?? 0);
  }
}
