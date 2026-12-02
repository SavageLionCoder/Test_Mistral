import { CONFIG } from './GameConfig';

export type DayPhase = 'dawn' | 'day' | 'dusk' | 'night';

export interface CycleWeights {
  day: number;
  dusk: number;
  night: number;
  phase: DayPhase;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export class TimeSystem {
  // Démarre le Jour 1 à 08h00 (en plein matin, avec 3h disponibles sur le créneau Matin 7h–11h).
  private t = CONFIG.dayDuration * ((8 - 6) / 24);
  raining = false;

  static readonly MIDNIGHT_PROGRESS = 0.75;

  constructor(private onDay: () => void) {}

  update(dt: number): void {
    const d = CONFIG.dayDuration;
    const offset = d * (1 - TimeSystem.MIDNIGHT_PROGRESS);
    const prevIdx = Math.floor((this.t + offset) / d);
    this.t += dt;
    const nextIdx = Math.floor((this.t + offset) / d);
    this.t = ((this.t % d) + d) % d;
    for (let i = prevIdx; i < nextIdx; i++) {
      this.raining = Math.random() < 0.3;
      this.onDay();
    }
  }

  get progress(): number {
    return this.t / CONFIG.dayDuration;
  }

  get isNight(): boolean {
    return this.cycleWeights.night >= 0.5;
  }

  get cycleWeights(): CycleWeights {
    return TimeSystem.computeCycleWeights(this.progress);
  }

  /** Avance l'horloge jusqu'à 06h30 (déclenche le passage à minuit si appelé avant 00h). */
  skipToMorning(): void {
    const h = TimeSystem.hourAt(this.progress);
    const hoursToWait = h >= 6.5 ? 24 - h + 6.5 : 6.5 - h;
    this.update((hoursToWait / 24) * CONFIG.dayDuration);
  }

  /** Heure cible du saut nocturne : 06h50, juste avant le créneau du matin. */
  static readonly SKIP_NIGHT_HOUR = 6.83;

  /**
   * Passe la nuit : autorisé uniquement entre 21h et 06h30 et si aucune urgence
   * non planifiée n'attend (`isBlocked`). Avant minuit, le bilan de minuit
   * (`onNewDay`) est déclenché une seule fois ; après minuit, horloge placée
   * directement à 06h50 sans re-déclencher `onNewDay`.
   */
  skipNight(isBlocked: () => boolean = () => false): boolean {
    const h = TimeSystem.hourAt(this.progress);
    if ((h < 21 && h >= 6.5) || isBlocked()) return false;
    if (h >= 21) {
      const d = CONFIG.dayDuration;
      let diff = (TimeSystem.MIDNIGHT_PROGRESS + 0.001 / d) * d - this.t;
      if (diff <= 0) diff += d;
      this.update(diff);
    }
    this.t = TimeSystem.progressAtHour(TimeSystem.SKIP_NIGHT_HOUR) * CONFIG.dayDuration;
    return true;
  }

  /** Heure de début de journée : p = 0 vaut 6h (aube), crépuscule à 18h (p = 0.5), minuit à 0h (p = 0.75). */
  static readonly DAY_START_HOUR = 6;

  /** Heure du jeu dans [0, 24[ à la progression p de la journée. */
  static hourAt(p: number): number {
    const x = ((p % 1) + 1) % 1;
    return (TimeSystem.DAY_START_HOUR + 24 * x) % 24;
  }

  /** Progression dans [0, 1[ de la journée à l'heure donnée (inverse de hourAt). */
  static progressAtHour(hour: number): number {
    const h = (((hour - TimeSystem.DAY_START_HOUR) % 24) + 24) % 24;
    return h / 24;
  }

  /**
   * Calcule les poids de fondu [0..1] entre Jour, Crépuscule/Aube et Nuit
   * selon la progression normalisée p ∈ [0, 1[.
   *  - 0.00..0.065 : Aube (Nuit -> Aube -> Jour plein dès ~7h34)
   *  - 0.065..0.50 : Jour ensoleillé
   *  - 0.50..0.68 : Crépuscule (Jour -> Coucher de soleil -> Nuit)
   *  - 0.68..0.94 : Nuit étoilée
   *  - 0.94..1.00 : Pré-aube (Nuit -> Aube)
   */
  static computeCycleWeights(p: number): CycleWeights {
    const x = ((p % 1) + 1) % 1;
    let day = 0;
    let dusk = 0;
    let night = 0;
    let phase: DayPhase = 'night';

    if (x < 0.025) {
      const k = smoothstep(0.0, 0.025, x);
      night = 1 - k;
      dusk = k;
      phase = 'dawn';
    } else if (x < 0.065) {
      const k = smoothstep(0.025, 0.065, x);
      dusk = 1 - k;
      day = k;
      phase = k < 0.45 ? 'dawn' : 'day';
    } else if (x < 0.50) {
      day = 1;
      phase = 'day';
    } else if (x < 0.59) {
      const k = smoothstep(0.50, 0.59, x);
      day = 1 - k;
      dusk = k;
      phase = k > 0.35 ? 'dusk' : 'day';
    } else if (x < 0.68) {
      const k = smoothstep(0.59, 0.68, x);
      dusk = 1 - k;
      night = k;
      phase = k < 0.55 ? 'dusk' : 'night';
    } else if (x < 0.94) {
      night = 1;
      phase = 'night';
    } else {
      const k = smoothstep(0.94, 1.0, x);
      night = 1 - k * 0.45;
      dusk = k * 0.45;
      phase = 'night';
    }

    return { day, dusk, night, phase };
  }
}
