import { CONFIG } from './GameConfig';
import { GameRules } from './GameRules';
import type { DayPhase } from './TimeSystem';
import type {
  ApartmentStatus,
  BuildingLabel,
  BuildingLife,
  OccupationKind,
  QuestData,
  ResidentData,
  ResidentLife,
  Schedule,
  Wealth
} from './types';

export type CareerEvent = 'promotion' | 'warning' | 'fired' | 'redoublement' | 'hired';

/**
 * Règles PURES du simulateur de vie : repos/bruit/performance/career par résident,
 * score + label de l'immeuble (taudis..prestige), filtrage du pool d'arrivants,
 * pondération de spawn des quêtes selon l'état du simu.
 * Aucune dépendance DOM/Three.js : testable en Node.
 */
export class LifeRules {
  static defaultResidentLife(): ResidentLife {
    return { rest: CONFIG.lifeRestStart, career: 0, warnings: 0, infested: false, shadyVisits: 0 };
  }

  static defaultBuildingLife(): BuildingLife {
    return { label: 'banal', score: 50, security: CONFIG.lifeSecurityStart, noise: {} };
  }

  static isSleepHour(hour: number): boolean {
    return hour >= CONFIG.lifeSleepStartHour || hour < CONFIG.lifeWakeHour;
  }

  static isNightHour(hour: number): boolean {
    return hour >= 18 || hour < CONFIG.lifeWakeHour;
  }

  static noiseWeightForUrgence(urgence: number): number {
    if (urgence <= 0) return 0;
    return CONFIG.lifeNoiseByUrgence[Math.min(3, urgence) - 1];
  }

  /**
   * Bruit reçu par un appartement (0-100) : quête active chez soi + quête de l'appartement
   * du dessous (propagation vers le haut) + parties communes dégradées + infestation +
   * mauvaise fréquentation.
   */
  static apartmentNoise(opts: {
    urgence: number;
    belowUrgence: number;
    upkeep: number;
    floor: number;
    infested: boolean;
    shadyVisits: number;
  }): number {
    const own = LifeRules.noiseWeightForUrgence(opts.urgence);
    const below = LifeRules.noiseWeightForUrgence(opts.belowUrgence) * CONFIG.lifeNoiseBelowFactor;
    const upkeepPenalty = (100 - opts.upkeep) * CONFIG.lifeNoiseUpkeepFactor * (opts.floor === 0 ? 1 : 0.4);
    const infest = opts.infested ? CONFIG.lifeInfestNoise : 0;
    const shady = opts.shadyVisits * CONFIG.lifeShadyNoisePerVisit;
    return GameRules.clamp(Math.round(own + below + upkeepPenalty + infest + shady));
  }

  /** Variation de repos pour une heure de jeu simulée. */
  static restDeltaForHour(hour: number, noise: number, status: ApartmentStatus, schedule: Schedule | undefined): number {
    if (status === 'vacation') return 3;
    if (LifeRules.isSleepHour(hour)) {
      if (status === 'present') return Math.max(-10, CONFIG.lifeRestPerSleepHour - noise * CONFIG.lifeNoiseRestPenalty);
      return -CONFIG.lifeRestDrainAwakeHour;
    }
    if (status === 'work') return -1;
    if (schedule === 'night' && status === 'present' && hour >= 8 && hour < 16) return CONFIG.lifeRestNightShiftPerHour;
    return -CONFIG.lifeRestDrainAwakeHour;
  }

  /** Performance au travail / aux études (0-100) : repos, moral, calme de l'appartement. */
  static performanceOf(rest: number, morale: number, noise: number): number {
    return GameRules.clamp(Math.round(rest * 0.55 + morale * 0.35 + (100 - noise) * 0.1));
  }

  /** Événement de carrière pour un jour de travail/étude (null = rien de spécial). */
  static careerEvent(perf: number, kind: OccupationKind | undefined, warnings: number, rand: number = Math.random()): CareerEvent | null {
    const k = kind ?? 'home';
    if (k === 'unemployed') return rand < CONFIG.lifeRehireChance ? 'hired' : null;
    if (k !== 'work' && k !== 'study') return null;
    if (perf >= CONFIG.lifePerfGood && rand < CONFIG.lifePromoteChance) return 'promotion';
    if (perf <= CONFIG.lifePerfBad) {
      if (warnings >= 1) return k === 'study' ? 'redoublement' : 'fired';
      return 'warning';
    }
    return null;
  }

  static applyCareer(life: ResidentLife, event: CareerEvent): ResidentLife {
    switch (event) {
      case 'promotion':
        return { ...life, career: Math.min(2, life.career + 1), warnings: 0 };
      case 'warning':
        return { ...life, warnings: life.warnings + 1 };
      case 'fired':
        return { ...life, career: -2, warnings: 0 };
      case 'redoublement':
        return { ...life, career: Math.max(-2, life.career - 1), warnings: 0 };
      case 'hired':
        return { ...life, career: 0 };
    }
  }

  static careerLabel(career: number): string {
    if (career <= -2) return 'Au chômage';
    if (career === -1) return 'En difficulté';
    if (career === 1) return 'En vue';
    if (career >= 2) return 'Promu';
    return 'Stable';
  }

  /** Loyer d'un résident selon sa richesse et sa carrière (0 si au chômage). */
  static rentForResident(resident: ResidentData, life: ResidentLife): number {
    if (life.career <= -2) return 0;
    const base =
      resident.wealth === 'rich'
        ? CONFIG.rentPerApartment + 2
        : resident.wealth === 'poor'
          ? CONFIG.rentPerApartment - 1
          : CONFIG.rentPerApartment;
    return Math.max(0, base + life.career);
  }

  static wealthScore(wealth: Wealth | undefined): number {
    if (wealth === 'poor') return 20;
    if (wealth === 'rich') return 90;
    return 55;
  }

  /** Score de l'immeuble (0-100) : entretien, sécurité, calme, moral moyen, profil sociologique + réputation. */
  static buildingScore(input: {
    upkeep: number;
    security: number;
    avgNoise: number;
    avgMorale: number;
    avgWealth: number;
    reputation: number;
  }): number {
    const calm = 100 - input.avgNoise;
    const profile = (input.avgWealth + input.reputation) / 2;
    const raw =
      input.upkeep * CONFIG.lifeScoreWUpkeep +
      input.security * CONFIG.lifeScoreWSecurity +
      calm * CONFIG.lifeScoreWCalm +
      input.avgMorale * CONFIG.lifeScoreWMorale +
      profile * CONFIG.lifeScoreWProfile;
    return GameRules.clamp(Math.round(raw));
  }

  static labelForScore(score: number): BuildingLabel {
    if (score < CONFIG.lifeLabelTaudis) return 'taudis';
    if (score < CONFIG.lifeLabelDelabre) return 'delabre';
    if (score < CONFIG.lifeLabelSoigne) return 'banal';
    if (score < CONFIG.lifeLabelPrestige) return 'soigne';
    return 'prestige';
  }

  static labelText(label: BuildingLabel): string {
    switch (label) {
      case 'taudis':
        return 'Taudis';
      case 'delabre':
        return 'Délabré';
      case 'soigne':
        return 'Soigné';
      case 'prestige':
        return 'Prestige';
      default:
        return 'Ordinaire';
    }
  }

  /** Pool d'arrivants filtré selon le label : taudis/délabré → pauvres/peu recommandables ; soigné/prestige → aisés. */
  static poolCandidatesForLabel(label: BuildingLabel, pool: ResidentData[]): ResidentData[] {
    if (label === 'taudis' || label === 'delabre') {
      const pref = pool.filter((r) => r.wealth === 'poor' || r.shady);
      return pref.length ? pref : pool;
    }
    if (label === 'soigne' || label === 'prestige') {
      const pref = pool.filter((r) => r.wealth === 'rich' || r.wealth === 'mid');
      return pref.length ? pref : pool;
    }
    return pool;
  }

  /** Un bon citoyen (aisé, moral encore correct) quitte volontairement un taudis. */
  static shouldLeaveForLabel(label: BuildingLabel, resident: ResidentData, morale: number): boolean {
    return label === 'taudis' && resident.wealth !== 'poor' && morale >= 40;
  }

  /** Appartement au-dessus et en dessous (même colonne) : propagation bruit/infestation. */
  static verticalNeighbors(index: number, columns: number, aptCount: number): number[] {
    const out: number[] = [];
    if (index - columns >= 0) out.push(index - columns);
    if (index + columns < aptCount) out.push(index + columns);
    return out;
  }

  /** Chance de cambriolage une nuit donnée, selon la sécurité de l'immeuble. */
  static burglaryChance(security: number): number {
    return CONFIG.lifeBurglaryBaseChance + (100 - security) * CONFIG.lifeBurglaryPerInsecurity;
  }

  /** Poids de spawn d'une quête selon l'état du simu (les quêtes apparaissent là où ça fait sens). */
  static spawnWeight(
    q: Pick<QuestData, 'when' | 'urgence'>,
    ctx: { phase: DayPhase; avgNoise: number; label: BuildingLabel }
  ): number {
    let w = 1;
    const night = ctx.phase === 'night' || ctx.phase === 'dusk';
    if (q.when === 'night' && night && ctx.avgNoise >= CONFIG.lifeSpawnNightNoiseBoost) w += CONFIG.lifeSpawnNightNoiseWeight;
    if ((ctx.label === 'taudis' || ctx.label === 'delabre') && (q.urgence ?? 1) >= 2) w += CONFIG.lifeSpawnDegradeUrgenceWeight;
    return w;
  }

  static weightedPick<T>(items: T[], weight: (t: T) => number, rand: number = Math.random()): T | undefined {
    if (!items.length) return undefined;
    const ws = items.map((t) => Math.max(0, weight(t)));
    const total = ws.reduce((s, w) => s + w, 0);
    if (total <= 0) return items[Math.floor(rand * items.length)];
    let r = rand * total;
    for (let i = 0; i < items.length; i++) {
      r -= ws[i];
      if (r < 0) return items[i];
    }
    return items[items.length - 1];
  }

  static avgNoise(noise: Record<string, number>): number {
    const v = Object.values(noise);
    return v.length ? Math.round((v.reduce((s, x) => s + x, 0) / v.length) * 10) / 10 : 0;
  }
}
