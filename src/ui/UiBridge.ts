import type { CaseData, QuestData } from '../core/types';

/**
 * Pont systems -> UI sans dépendance circulaire : l'UI enregistre ses méthodes
 * ici (UI.build), les systèmes appellent `callBridge(...)` sans importer UI.
 * Aucune règle métier ici, que des signatures d'affichage.
 *
 * `PendingQuestLike` est volontairement structurel (pas d'import depuis systems/)
 * pour garder ce module sans aucune dépendance vers systems/ ou ui/UI.
 */
export interface PendingQuestLike {
  data: QuestData;
  apartment?: unknown;
  cardEl?: unknown;
  bubbleEl?: unknown;
  postponed?: boolean;
}

export interface UiBridgeApi {
  spawnCard(q: QuestData, who: string, onClick: () => void): HTMLElement;
  spawnBubble(q: QuestData, who: string, residentId: string, onClick: () => void): HTMLElement;
  removeCard(el: HTMLElement): void;
  removeBubble(el: HTMLElement): void;
  showSheet(p: PendingQuestLike, who: string): void;
  hideSheet(): void;
  showInvestigation(p: PendingQuestLike, c: CaseData | null, suspectLabels?: string[]): void;
  hideInvestigation(): void;
  toast(msg: string): void;
  floatText(text: string, cls: 'pos' | 'neg'): void;
  flash(color: string): void;
}

export const uiBridge: Partial<UiBridgeApi> = {};

export function callBridge<K extends keyof UiBridgeApi>(k: K, ...args: Parameters<UiBridgeApi[K]>): ReturnType<UiBridgeApi[K]> {
  const fn = uiBridge[k];
  if (!fn) return undefined as ReturnType<UiBridgeApi[K]>;
  return (fn as (...a: unknown[]) => ReturnType<UiBridgeApi[K]>)(...args);
}
