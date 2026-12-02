import { GameManager } from '../core/GameManager';
import { GameRules } from '../core/GameRules';
import { AllianceRules, conflictStage, conflictStageName, dominoAllies, floorBondPairs, historicReconciliation, pairScore } from '../core/AllianceRules';
import { callBridge } from '../ui/UiBridge';
import { sfx } from '../audio';
import type { QuestChoice } from '../core/types';
import type { PendingQuest } from './QuestSystem';

/**
 * Alliances dynamiques entre résidents : affinité de base (profils : âge, richesse, palier,
 * affinités déclarées) + historique des quêtes (prendre parti dans une dispute ajuste le lien).
 * Le plus grand bloc uni pèse sur les votes du conseil syndical.
 * Chantier 17 : escalade 3 stades, entraide, domino, pétition de bloc, réconciliation historique.
 */
export class AllianceSystem {
  /** Quêtes de pétition déjà déposées (1 par jour maximum). */
  petitionDays: Record<string, number> = {};

  /** Appelé après chaque quête résolue : une dispute (involves) fait gagner/perdre des alliances. */
  onQuestResolved(p: PendingQuest, c: QuestChoice | null): void {
    const gm = GameManager.instance;
    const q = p.data;
    if (!q.involves || !c) return;
    const a = q.residentId;
    const b = q.involves;
    const before = pairScore(gm.alliances, a, b);
    if (c.reputation > 0) gm.adjustAlliance(a, b, 1);
    else if (c.reputation < 0) gm.adjustAlliance(a, b, -1);
    const after = pairScore(gm.alliances, a, b);
    // Bonus « Réconciliation historique » : la paire passe de <= -2 à >= 1.
    if (historicReconciliation(before, after)) {
      const floor = gm.residents.find((r) => r.id === a || r.id === b);
      const floorOf = floor ? Math.floor((floor.apartment ?? 0) / (gm.building.columns || 2)) : -1;
      gm.applyDeltas(8, 6);
      for (const r of gm.residents) {
        if (Math.floor((r.apartment ?? 0) / (gm.building.columns || 2)) === floorOf) gm.adjustMorale(r.id, 15);
      }
      sfx.success();
      callBridge('toast', 'Réconciliation historique : l\u2019étage célèbre (+6 rép., +8 F, +15 moral) !');
    }
    // Effet domino : action très positive/négative (|rep| >= 5) répercutée ±2 sur les alliés >= 2.
    if (Math.abs(c.reputation) >= 5) {
      const target = a;
      const ids = dominoAllies(gm.alliances, gm.residents, target);
      for (const ally of ids) gm.adjustAlliance(target, ally, c.reputation > 0 ? 1 : -1);
    }
  }

  /** Taille du plus grand bloc uni (utilisé pour les votes du conseil). */
  blocBonus(): number {
    const gm = GameManager.instance;
    const cols = gm.building.columns || 2;
    return GameRules.biggestBloc(gm.residents, gm.alliances, cols) - 1;
  }

  /** Membres du plus grand bloc uni (votes incarnés au conseil, chantier 17). */
  blocIds(): string[] {
    const gm = GameManager.instance;
    const cols = gm.building.columns || 2;
    const rs = gm.residents;
    let best: string[] = [];
    for (let i = 0; i < rs.length; i++) {
      const bloc = [rs[i].id];
      for (let j = 0; j < rs.length; j++) {
        if (j === i || bloc.includes(rs[j].id)) continue;
        if (bloc.every((m) => this.affinity(m, rs[j].id) >= 2)) bloc.push(rs[j].id);
      }
      if (bloc.length > best.length) best = bloc;
    }
    return best.length >= 2 ? best : [];
  }

  /** Changement de jour : effets nocturnes des stades de conflit, palier soudé, pétition de bloc. */
  onNewDay(): void {
    const gm = GameManager.instance;
    if (gm.gameOver) return;
    const cols = gm.building.columns || 2;
    // Escalade : Guerre froide (-4 moral/nuit aux deux rivaux), Crise ouverte signalée.
    for (let i = 0; i < gm.residents.length; i++) {
      for (let j = i + 1; j < gm.residents.length; j++) {
        const stage = conflictStage(this.affinity(gm.residents[i].id, gm.residents[j].id));
        if (stage >= 2) {
          gm.adjustMorale(gm.residents[i].id, -4);
          gm.adjustMorale(gm.residents[j].id, -4);
          if (stage === 3) {
            callBridge('toast', 'Crise ouverte entre ' + gm.residents[i].name + ' et ' + gm.residents[j].name + ' : médiation urgente !');
            sfx.error();
          }
        }
      }
    }
    // Bonus « Palier soudé » : +3 moral/nuit aux paires du même étage avec alliance >= 2.
    for (const [a, b] of floorBondPairs(gm.alliances, gm.residents, cols)) {
      gm.adjustMorale(a, 3);
      gm.adjustMorale(b, 3);
    }
    // Pétition de bloc : >= 3 alliés mécontents déposent une requête prioritaire (1×/jour).
    const bloc = this.blocIds();
    if (bloc.length >= 3 && (this.petitionDays['bloc'] ?? -99) < gm.day) {
      const avg = bloc.reduce((s, id) => s + gm.getTrust(id), 0) / bloc.length;
      if (AllianceRules.petitionNeeded(bloc, avg)) {
        this.petitionDays['bloc'] = gm.day;
        gm.emit('petition', bloc);
      }
    }
  }

  /** Libellé du stade de conflit d'une paire (fiche et calque Relations). */
  stageLabel(a: string, b: string): string {
    return conflictStageName(conflictStage(this.affinity(a, b)));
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
