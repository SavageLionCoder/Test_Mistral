import { GameRules } from './GameRules';
import type { ResidentData } from './types';

/** Chantier 17 — règles pures des alliances et conflits visibles (escalade, votes, entraide). */

export type VoteStance = 'pour' | 'contre' | 'indecis';

/** Vote prévu d'un résident au conseil : les hostiles votent contre, le bloc uni vote pour. */
export function residentVoteStance(residentId: string, _proposalKind: string, trust: number, blocIds: readonly string[]): VoteStance {
  if (trust <= -1) return 'contre';
  if (blocIds.includes(residentId)) return 'pour';
  if (trust >= 1) return 'pour';
  return 'indecis';
}

/** Score d'alliance persisté d'une paire (clé normalisée). */
export function pairScore(alliances: Record<string, number>, a: string, b: string): number {
  return alliances[GameRules.pairKey(a, b)] ?? 0;
}

/** Entraide vacances : un allié >= 2 présent peut arroser les plantes / relever le courrier. */
export function vacationAlly(
  alliances: Record<string, number>,
  residents: ResidentData[],
  leavingId: string,
  presentIds: readonly string[]
): ResidentData | null {
  for (const r of residents) {
    if (r.id === leavingId) continue;
    if (!presentIds.includes(r.id)) continue;
    if (pairScore(alliances, leavingId, r.id) >= 2) return r;
  }
  return null;
}

/** Bonus « Palier soudé » : paires du même étage avec alliance >= 2 (+1 F tâches, +3 moral/nuit). */
export function floorBondPairs(alliances: Record<string, number>, residents: ResidentData[], columns: number): [string, string][] {
  const pairs: [string, string][] = [];
  for (let i = 0; i < residents.length; i++) {
    for (let j = i + 1; j < residents.length; j++) {
      if (Math.floor(residents[i].apartment / columns) !== Math.floor(residents[j].apartment / columns)) continue;
      if (pairScore(alliances, residents[i].id, residents[j].id) >= 2) pairs.push([residents[i].id, residents[j].id]);
    }
  }
  return pairs;
}

/** Pétition de bloc : >= 3 alliés avec une confiance moyenne < 0. */
export function petitionNeeded(ids: readonly string[], avgTrust: number): boolean {
  return ids.length >= 3 && avgTrust < 0;
}

/** Effet domino : alliés >= 2 d'un résident touché par une action forte. */
export function dominoAllies(alliances: Record<string, number>, residents: ResidentData[], targetId: string): string[] {
  return residents.filter((r) => r.id !== targetId && pairScore(alliances, targetId, r.id) >= 2).map((r) => r.id);
}

/** Escalade de conflit en 3 stades dérivée du score d'alliance (0: aucun, 1: Agacement, 2: Guerre froide, 3: Crise). */
export function conflictStage(alliance: number): number {
  if (alliance <= -3) return 3;
  if (alliance <= -2) return 2;
  if (alliance <= -1) return 1;
  return 0;
}

export function conflictStageName(stage: number): string {
  return ['Paix', 'Agacement', 'Guerre froide', 'Crise ouverte'][stage] ?? 'Paix';
}

/** Bonus « Réconciliation historique » : une paire passe de <= -2 à >= 1. */
export function historicReconciliation(before: number, after: number): boolean {
  return before <= -2 && after >= 1;
}

/** Action proactive « Médiation sur le palier » : paires en guerre froide (stade >= 2). */
export function mediationTargets(alliances: Record<string, number>, residents: ResidentData[]): [string, string][] {
  const pairs: [string, string][] = [];
  for (let i = 0; i < residents.length; i++) {
    for (let j = i + 1; j < residents.length; j++) {
      if (conflictStage(pairScore(alliances, residents[i].id, residents[j].id)) >= 2) pairs.push([residents[i].id, residents[j].id]);
    }
  }
  return pairs;
}

/** Helper statique regroupant les lectures de scores de paires. */
export const AllianceRules = {
  pairScore,
  residentVoteStance,
  vacationAlly,
  floorBondPairs,
  petitionNeeded,
  dominoAllies,
  conflictStage,
  conflictStageName,
  historicReconciliation,
  mediationTargets
};
