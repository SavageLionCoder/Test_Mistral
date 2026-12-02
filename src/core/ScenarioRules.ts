/**
 * Scénarios d'immeubles (chantier 09) — modificateurs contrastés appliqués
 * au démarrage d'une partie. Helpers purs, CONFIG global jamais muté.
 */
export interface ScenarioModifiers {
  startMoney?: number;
  startReputation?: number;
  upkeepDelta?: number;
  rentDelta?: number;
  councilEveryDays?: number;
  nightResidentRatio?: number;
  soirExtraHours?: number;
  conflictMultiplier?: number;
  tipBonus?: number;
  refuseEscalationMultiplier?: number;
  cleanMinForLevelUp?: number;
}

export interface ScenarioData {
  id: string;
  name: string;
  difficulty: 'Normal' | 'Moyen' | 'Difficile' | 'Expert';
  chips: string[];
  modifiers: ScenarioModifiers;
}

export class ScenarioRules {
  private static scenarios: ScenarioData[] = [];

  static setData(list: ScenarioData[]): void {
    ScenarioRules.scenarios = list;
  }

  static byId(id: string): ScenarioData | undefined {
    return ScenarioRules.scenarios.find((s) => s.id === id);
  }

  static all(): ScenarioData[] {
    return ScenarioRules.scenarios;
  }

  /** Nouvelle config fusionnée (pure) : jamais de mutation du CONFIG global. */
  static applyOverrides<T extends object>(base: T, scenarioId: string): T {
    const mod = ScenarioRules.byId(scenarioId)?.modifiers ?? {};
    return { ...base, ...mod };
  }

  static upkeepDelta(id: string): number {
    return ScenarioRules.byId(id)?.modifiers.upkeepDelta ?? 0;
  }

  static rentDelta(id: string): number {
    return ScenarioRules.byId(id)?.modifiers.rentDelta ?? 0;
  }

  static councilEveryDays(id: string, base: number): number {
    return ScenarioRules.byId(id)?.modifiers.councilEveryDays ?? base;
  }

  static soirExtraHours(id: string): number {
    return ScenarioRules.byId(id)?.modifiers.soirExtraHours ?? 0;
  }

  static conflictMultiplier(id: string): number {
    return ScenarioRules.byId(id)?.modifiers.conflictMultiplier ?? 1;
  }

  static tipBonus(id: string): number {
    return ScenarioRules.byId(id)?.modifiers.tipBonus ?? 0;
  }

  static refuseEscalationMultiplier(id: string): number {
    return ScenarioRules.byId(id)?.modifiers.refuseEscalationMultiplier ?? 1;
  }

  static cleanMinForLevelUp(id: string): number {
    return ScenarioRules.byId(id)?.modifiers.cleanMinForLevelUp ?? 0;
  }

  static nightResidentRatio(id: string): number {
    return ScenarioRules.byId(id)?.modifiers.nightResidentRatio ?? 0;
  }

  /** Maison des Artistes : réassigne le rythme nocturne au ratio du scénario. */
  static applyNightRatio(residents: { schedule?: string }[], id: string): void {
    const ratio = ScenarioRules.nightResidentRatio(id);
    const nightCount = Math.ceil(residents.length * ratio);
    residents.forEach((r, i) => {
      if (i < nightCount) r.schedule = 'night';
    });
  }
}
