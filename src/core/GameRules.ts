import { CONFIG } from './GameConfig';
import type { BuildingTier, CouncilProposalData, QuestData } from './types';

export class GameRules {
  static clamp(v: number): number {
    if (v < 0) return 0;
    if (v > 100) return 100;
    return v;
  }

  static clampTrust(v: number): number {
    if (v < -2) return -2;
    if (v > 3) return 3;
    return v;
  }

  static trustLabel(trust: number): string {
    if (trust >= 3) return 'Allié fidèle';
    if (trust === 2) return 'Très satisfait';
    if (trust === 1) return 'Reconnaissant';
    if (trust === -1) return 'Contrarié';
    if (trust <= -2) return 'Hostile';
    return 'Voisin';
  }

  static buildingTier(reputation: number, day: number, questsResolved: number): BuildingTier {
    if (reputation < 25) return 0;
    if (reputation >= 80 || (reputation >= 65 && (day >= 5 || questsResolved >= 12))) return 3;
    if (reputation >= 62 || (reputation >= 45 && (day >= 3 || questsResolved >= 5))) return 2;
    return 1;
  }

  static isGameOver(money: number, reputation: number): boolean {
    return money <= 0 || reputation <= 0;
  }

  /** Libellé d'appartement façon immeuble : étage + lettre de colonne (2A, 2B...). */
  static apartmentLabel(floor: number, column: number): string {
    return floor + String.fromCharCode(65 + column);
  }

  static applyDeltas(
    money: number,
    reputation: number,
    dm: number,
    dr: number
  ): { money: number; reputation: number } {
    return {
      money: GameRules.clamp(money + dm),
      reputation: GameRules.clamp(reputation + dr)
    };
  }

  static questById(quests: QuestData[], id: string): QuestData | undefined {
    return quests.find((q) => q.id === id);
  }

  static poolQuests(quests: QuestData[]): QuestData[] {
    return quests.filter((q) => !q.chain || q.part === 1);
  }

  static isCouncilDay(day: number, interval = CONFIG.councilInterval): boolean {
    return day > 0 && day % interval === 0;
  }

  static nextCouncilDay(day: number, interval = CONFIG.councilInterval): number {
    return (Math.floor(day / interval) + 1) * interval;
  }

  static councilAcceptChance(reputation: number, avgTrust: number): number {
    const p = 0.3 + reputation / 250 + avgTrust * 0.12;
    return Math.max(0.05, Math.min(0.95, p));
  }

  static councilDailyIncome(proposals: CouncilProposalData[], owned: string[]): number {
    return proposals.reduce((sum, p) => (owned.includes(p.id) ? sum + p.moneyPerDay : sum), 0);
  }

  static escalationFactor(calmRules: number): number {
    return Math.max(0.4, 1 - 0.2 * calmRules);
  }

  static medal(days: number): string {
    if (days >= 10) return '🥇';
    if (days >= 5) return '🥈';
    if (days >= 3) return '🥉';
    return '🎟️';
  }
}

