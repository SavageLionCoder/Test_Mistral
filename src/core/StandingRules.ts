/** Chantier 18 — règles pures du Standing : 5 paliers, loyers, insalubrité, prix de façade, pluie. */

export interface InsalubriteState {
  insalubriteDays: number;
  insalubriteActive: boolean;
}

export interface FacadePrizeState {
  highCleanDays: number;
  lastFacadePrizeDay: number;
  facadePrizeUntilDay: number;
}

/** Score 0-100 : moyenne des parties communes + niveau du bâtiment + travaux votés au conseil. */
export function standingScore(buildingLevel: number, avgAreas: number, worksCount: number): number {
  return Math.max(0, Math.min(100, Math.round(avgAreas * 0.6 + (buildingLevel - 1) * 8 + worksCount * 2)));
}

/** 5 paliers nommés (1 Délaissé … 5 Prestige Art Déco). */
export function standingTier(score: number): 1 | 2 | 3 | 4 | 5 {
  if (score < 30) return 1;
  if (score < 50) return 2;
  if (score < 70) return 3;
  if (score < 85) return 4;
  return 5;
}

export function standingTierName(tier: number): string {
  return ['Délaissé', 'Modeste', 'Coquet', 'Bourgeois', 'Prestige Art Déco'][tier - 1] ?? 'Coquet';
}

/** Multiplicateur de loyer par appartement selon le standing. */
export function rentModifierPerApartment(tier: number): number {
  if (tier === 1) return -1;
  if (tier === 4) return 1;
  if (tier === 5) return 2;
  return 0;
}

/** Loyer plancher : jamais moins de 1 F par appartement loué. */
export function minApartmentRent(rent: number, _tier: number): number {
  return Math.max(1, rent);
}

/** Arrêté d'insalubrité : 2 jours consécutifs < 25 déclenchent ; moyenne >= 50 lève. */
export function updateInsalubrite<T extends InsalubriteState>(st: T, avgAreas: number): T {
  if (avgAreas < 25) {
    st.insalubriteDays += 1;
    if (!st.insalubriteActive && st.insalubriteDays >= 2) st.insalubriteActive = true;
  } else {
    st.insalubriteDays = 0;
    if (st.insalubriteActive && avgAreas >= 50) st.insalubriteActive = false;
  }
  return st;
}

/** Prix de la plus belle façade : 3 jours consécutifs >= 80, une fois par cycle de 6 jours. */
export function updateFacadePrize<T extends FacadePrizeState>(st: T, avgAreas: number, day: number): T {
  if (avgAreas >= 80) {
    st.highCleanDays += 1;
    if (st.highCleanDays === 3 && day - st.lastFacadePrizeDay >= 6) {
      st.lastFacadePrizeDay = day;
      st.facadePrizeUntilDay = day + 3;
      st.highCleanDays = 1;
    }
  } else {
    st.highCleanDays = 0;
  }
  return st;
}

/** Fragilité aux intempéries : jours de pluie, avg < 50 double les pannes météo, >= 75 aucune. */
export function rainFactor(avgAreas: number, raining: boolean): number {
  if (!raining) return 1;
  if (avgAreas < 50) return 2;
  if (avgAreas >= 75) return 0;
  return 1;
}

export const StandingRules = {
  standingScore,
  standingTier,
  standingTierName,
  rentModifierPerApartment,
  minApartmentRent,
  updateInsalubrite,
  updateFacadePrize,
  rainFactor
};
