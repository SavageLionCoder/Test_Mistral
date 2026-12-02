import { CONFIG } from '../core/GameConfig';
import { GameRules } from '../core/GameRules';
import type { GameManager } from '../core/GameManager';
import type { CouncilSystem } from '../systems/CouncilSystem';
import type { QuestSystem } from '../systems/QuestSystem';
import type { EconomySystem } from '../systems/EconomySystem';

/**
 * Chantier 10 — logique HUD : priorité du badge Concierge, badges d'onglets de la loge,
 * et rafraîchissement centralisé des indicateurs (flux net, seuil de niveau, compteur lobby).
 */

export interface ConciergeBadgeState {
  prio: 'urgent' | 'action' | 'info';
  count: number;
}

export interface LodgeTabBadgeState {
  agenda: boolean;
  phone: number;
  council: boolean;
  immeuble: number;
  clues: number;
}

export interface HudUi {
  refreshConciergeBadge(attn: boolean | number | ConciergeBadgeState): void;
  refreshLodgeTabBadges(state: LodgeTabBadgeState): void;
  refreshMoneyTrend(net: number): void;
  refreshRepTarget(target: number | null): void;
  refreshLobbyQueue(pending: number, planned: number): void;
}

function isPlanned(gm: GameManager, questId: string): boolean {
  return gm.schedule.some((e) => e.questId === questId);
}

function unplannedCount(gm: GameManager, quests: QuestSystem): number {
  return quests.queue.filter((p) => !isPlanned(gm, p.data.id)).length;
}

function candidateCount(gm: GameManager): number {
  return Object.values(gm.pendingCandidates).reduce((n, c) => n + c.ids.length, 0);
}

/** Priorité décroissante : urgent (conseil ouvert / urgence non planifiée) > action (contrat / candidat) > info (appels). */
export function conciergeBadge(gm: GameManager, quests: QuestSystem, council: CouncilSystem): ConciergeBadgeState | null {
  const unplanned = unplannedCount(gm, quests);
  const urgent = council.isMeetingDue() || quests.queue.some((p) => (p.data.urgence ?? 1) >= 3 && !isPlanned(gm, p.data.id));
  if (urgent) return { prio: 'urgent', count: unplanned };
  if (gm.contract.offered.length > 0 || candidateCount(gm) > 0) return { prio: 'action', count: unplanned };
  if (unplanned > 0) return { prio: 'info', count: unplanned };
  return null;
}

/** Compteurs réels par onglet de la loge. */
export function lodgeTabBadges(gm: GameManager, quests: QuestSystem, council: CouncilSystem): LodgeTabBadgeState {
  return {
    agenda: gm.contract.offered.length > 0 || gm.schedule.some((e) => e.day < gm.day),
    phone: unplannedCount(gm, quests),
    council: council.isMeetingDue(),
    immeuble: candidateCount(gm),
    clues: quests.queue.filter((p) => p.data.mystery).length
  };
}

/** Rafraîchit tous les indicateurs HUD en un appel. */
export function refreshHud(gm: GameManager, quests: QuestSystem, council: CouncilSystem, economy: EconomySystem, ui: HudUi): void {
  const badge = conciergeBadge(gm, quests, council);
  ui.refreshConciergeBadge(badge ?? 0);
  ui.refreshLodgeTabBadges(lodgeTabBadges(gm, quests, council));
  ui.refreshMoneyTrend(economy.dailyNetFlux());
  ui.refreshRepTarget(
    gm.buildingLevel >= CONFIG.buildingMaxLevel ? null : GameRules.levelRequirement(gm.buildingLevel + 1).reputation
  );
  ui.refreshLobbyQueue(unplannedCount(gm, quests), gm.schedule.filter((e) => e.day >= gm.day).length);
}
