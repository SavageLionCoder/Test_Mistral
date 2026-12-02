/**
 * Titres de Prestige & Hall of Fame local (chantier 09).
 */
export interface PrestigeStats {
  day: number;
  reputation: number;
  buildingLevel: number;
  questsResolved: number;
  investigationsResolved: number;
  investigationFailures: number;
  councilOwned: number;
  avgTrust: number;
  money: number;
  loanActive: boolean;
  bricolageLevel: number;
  maintenanceDone: number;
  refusals: number;
  escalations: number;
}

export interface HallOfFameEntry {
  scenarioId: string;
  title: string;
  day: number;
  score: number;
}

const HOF_KEY = 'leconcierge_hof_v1';

export class PrestigeRules {
  /** Titre de Concierge déterministe selon les statistiques de fin de saison. */
  static titleFor(s: PrestigeStats): string {
    if (s.investigationsResolved >= 3 && s.investigationsResolved / (s.investigationsResolved + s.investigationFailures) >= 0.75) {
      return 'Détective de la Loge';
    }
    if (s.councilOwned >= 4 && s.avgTrust >= 1.5) return 'Éminence Grise';
    if (s.money >= 90 && !s.loanActive) return 'Mécène de la Résidence';
    if (s.bricolageLevel >= 2 && s.maintenanceDone >= 8) return 'Main d\u2019Or';
    if (s.refusals === 0 && s.escalations === 0 && s.day >= 5) return 'Ange Gardien';
    return 'Concierge des Lilas';
  }

  /** Score de Prestige : jours x10 + rép x2 + niveau x50 + quêtes x8 + enquêtes x25 - escalades x15. */
  static scoreFor(s: PrestigeStats): number {
    return s.day * 10 + s.reputation * 2 + s.buildingLevel * 50 + s.questsResolved * 8 + s.investigationsResolved * 25 - s.escalations * 15;
  }

  static getHallOfFame(): HallOfFameEntry[] {
    try {
      const raw = localStorage.getItem(HOF_KEY);
      if (!raw) return [];
      const list = JSON.parse(raw) as HallOfFameEntry[];
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  }

  static submitToHallOfFame(entry: HallOfFameEntry): void {
    const list = [...PrestigeRules.getHallOfFame(), entry]
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
    try {
      localStorage.setItem(HOF_KEY, JSON.stringify(list));
    } catch {
      /* stockage indisponible : ignoré */
    }
  }
}
