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
  // Démarre en soirée étoilée (ambiance maquette) puis enchaîne aube → jour → crépuscule → nuit.
  private t = CONFIG.dayDuration * 0.72;
  raining = false;

  constructor(private onDay: () => void) {}

  update(dt: number): void {
    this.t += dt;
    if (this.t >= CONFIG.dayDuration) {
      this.t -= CONFIG.dayDuration;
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

  /** Heure affichée au début de la frise (p = 0) : 6h, début de l'aube (lever du soleil). */
  static readonly DAY_START_HOUR = 6;

  /**
   * Heure de jeu [0, 24[ à la progression p, calée sur le cycle jour/nuit :
   * p = 0 ↔ 6h (aube), p = 0.25 ↔ 12h (midi, plein jour), p = 0.5 ↔ 18h (début du crépuscule).
   */
  static progressToHour(p: number): number {
    const x = ((p % 1) + 1) % 1;
    return (TimeSystem.DAY_START_HOUR + 24 * x) % 24;
  }

  /** Progression [0, 1[ correspondant à l'heure h (inverse de progressToHour). */
  static hourToProgress(h: number): number {
    return ((((h - TimeSystem.DAY_START_HOUR) % 24) + 24) % 24) / 24;
  }

  /**
   * Calcule les poids de fondu [0..1] entre Jour, Crépuscule/Aube et Nuit
   * selon la progression normalisée p ∈ [0, 1[.
   *  - 0.00..0.14 : Aube (Nuit -> Aube -> Jour)
   *  - 0.14..0.50 : Jour ensoleillé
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

    if (x < 0.07) {
      const k = smoothstep(0.0, 0.07, x);
      night = 1 - k;
      dusk = k;
      phase = 'dawn';
    } else if (x < 0.16) {
      const k = smoothstep(0.07, 0.16, x);
      dusk = 1 - k;
      day = k;
      phase = k < 0.5 ? 'dawn' : 'day';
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
