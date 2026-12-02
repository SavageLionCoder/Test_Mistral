import type { GameManager } from '../core/GameManager';
import type { QuestSystem } from './QuestSystem';
import type { Building } from '../world/Building';
import type { RelationOverlay } from '../ui/RelationOverlay';

/** Chantier 17 — câblage des relations visibles : pétition de bloc + toggle du calque SVG. */
let lastOverlay: RelationOverlay | null = null;
let lastRefresh: ((on: boolean) => void) | null = null;

export function wireRelations(deps: {
  gm: GameManager;
  building: Building;
  questSystem: QuestSystem;
  relations: RelationOverlay;
  refreshRelations: (on: boolean) => void;
}): void {
  const { gm, building, questSystem, relations, refreshRelations } = deps;
  lastOverlay = relations;
  lastRefresh = refreshRelations;
  // Pétition de bloc : quête d'immeuble prioritaire déposée par >= 3 alliés mécontents.
  gm.on('petition', (bloc) => {
    const ids = bloc as string[];
    const sponsor = ids[0] ?? '';
    const apt = building.apartments.find((a) => a.resident?.id === sponsor);
    if (apt) questSystem.spawnSpecial('petition_bloc', apt, sponsor);
  });
}

/** Toggle du calque Relations depuis le bouton œil (main.ts reste sous 700 lignes). */
export const RelationsToggle = {
  toggle(): boolean {
    const on = lastOverlay?.toggle() ?? false;
    lastRefresh?.(on);
    return on;
  }
};
