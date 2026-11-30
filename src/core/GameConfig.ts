import type { PlanningSlotDef, SpecialistKind, SpecialistTier } from './types';

export const CONFIG = {
  dayDuration: 180,
  questInterval: 18,
  nightQuestIntervalMultiplier: 2,
  councilInterval: 4,
  maxQueue: 5,
  maxArcQuestsPerDay: 2,
  startMoney: 50,
  startReputation: 50,
  actionPointsPerDay: 12,
  dailyUpkeep: 4,
  rentPerApartment: 3,
  loanAmount: 30,
  loanDailyRepay: 3,
  loanDays: 10,
  postponeTrustMin: 1,
  pardonTrustMin: 2,
  vacationChance: 0.12,
  vacationMinDays: 3,
  vacationMaxDays: 5,
  vacantMinDays: 3,
  vacantMaxDays: 10,
  hostileMoveOutTrust: -2,
  gaugeStart: 50,
  moraleQuestGood: 8,
  moraleQuestBad: 10,
  moraleEscalate: -12,
  moraleInvestigationGood: 6,
  moraleInvestigationBad: 10,
  likedDisputeWin: 6,
  likedDisputeLose: 4,
  likedSponsorAccepted: 10,
  likedSponsorRejected: 8,
  likedDriftPerDay: 2,
  likedAffinityFactor: 2,
  exclusionRejectedLiked: 15,
  specialistTiers: {
    eco: { cost: 6, minDelay: 3, maxDelay: 4 },
    standard: { cost: 12, minDelay: 1, maxDelay: 2 },
    urgence: { cost: 30, minDelay: 0, maxDelay: 0 }
  },
  planningDays: 4,
  /** Créneaux de l'emploi du temps (agenda façon Outlook) : matin 4h, après-midi 4h, soir 2h. */
  planningSlots: [
    { id: 'matin', label: 'Matin', icon: '🌅', startHour: 7, hours: 4 },
    { id: 'aprem', label: 'Après-midi', icon: '🌇', startHour: 13, hours: 4 },
    { id: 'soir', label: 'Soir', icon: '🌙', startHour: 19, hours: 2 }
  ] as PlanningSlotDef[],
  /** Bonus de vitesse ajouté au bonus ⭑ positif d'une quête selon le retard : +3 jour même, +2 à J+1, +1 à J+2, 0 ensuite. */
  speedBonusByDelay: [3, 2, 1],
  /** Malus de réputation si le joueur refuse une quête. */
  refuseMalus: 5,
  /** Malus de réputation si le joueur annule un créneau déjà planifié (la quête retirée pénalise). */
  unscheduleMalus: 3,
  /** Fraction du bonus de réputation conservée quand on fait soi-même une tâche d'artisan. */
  selfDoneSatisfactionFactor: 0.5,
  commonDecayPerDay: 2,
  commonWarnThreshold: 30,
  roundCostAp: 2,
  roundCostMoney: 3,
  roundRestore: 40,
  maintenanceMaxPerDay: 2,
  maintenanceMissPenalty: 15,
  cleaningCompanyCost: 30,
  cleaningCompanyRestore: 40,
  inspectionChance: 0.25,
  liesReputationBelow: 30,
  skillXpThresholds: [5, 12, 20],
  buildingMaxLevel: 5,
  cleanPerLevel: 20,
  cleanlinessStart: 10,
  cleanDecayPerDay: 2,
  cleanPerRound: 6,
  cleanPerMaintenance: 8,
  cleanPerCleaning: 10,
  insalubrityRepPenalty: 4,
  insalubrityMoralePenalty: 5,
  insalubrityWarnRatio: 0.3,
  unlockArrivalMinDays: 1,
  unlockArrivalMaxDays: 2,
  levelReputation: [0, 45, 60, 75, 90],
  levelImprovements: [0, 1, 2, 3, 4],
  // ----- Simulateur de vie (LifeSimSystem / LifeRules) -----
  lifeSleepStartHour: 22,
  lifeWakeHour: 6,
  lifeRestStart: 80,
  lifeRestPerSleepHour: 10,
  lifeRestDrainAwakeHour: 2,
  lifeRestNightShiftPerHour: 5,
  lifeNoiseRestPenalty: 0.12,
  lifeNoiseByUrgence: [6, 14, 26],
  lifeNoiseBelowFactor: 0.7,
  lifeNoiseUpkeepFactor: 0.25,
  lifeInfestNoise: 18,
  lifeShadyNoisePerVisit: 6,
  lifePerfGood: 70,
  lifePerfBad: 35,
  lifePromoteChance: 0.3,
  lifeRehireChance: 0.25,
  lifeWorkCheckHour: 9,
  lifeStudyCheckHour: 20,
  lifeRehireCheckHour: 10,
  lifeSecurityStart: 70,
  lifeSecurityRestorePerDay: 3,
  lifeSecurityNoisePenalty: 0.08,
  lifeSecurityBurglaryPenalty: 25,
  lifeSecurityQuestResolvedBonus: 10,
  lifeBurglaryBaseChance: 0.02,
  lifeBurglaryPerInsecurity: 0.004,
  lifeBurglaryHour: 23,
  lifeShadySpawnHour: 23,
  lifeShadyVisitChance: 0.3,
  lifeLabelTaudis: 25,
  lifeLabelDelabre: 45,
  lifeLabelSoigne: 70,
  lifeLabelPrestige: 88,
  lifeTaudisLeaveChance: 0.5,
  lifeInfestSpreadChance: 0.4,
  lifeInfestOriginChanceTaudis: 0.15,
  lifeInfestCommonPenalty: 10,
  lifeShadyChanceOnFired: 0.6,
  lifeShadyChanceOnWarning: 0.15,
  lifeScoreWUpkeep: 0.25,
  lifeScoreWSecurity: 0.25,
  lifeScoreWCalm: 0.2,
  lifeScoreWMorale: 0.15,
  lifeScoreWProfile: 0.15,
  lifeSpawnNightNoiseBoost: 50,
  lifeSpawnNightNoiseWeight: 2,
  lifeSpawnDegradeUrgenceWeight: 1
};

export const SPECIALIST_KIND_META: Record<SpecialistKind, { label: string; icon: string }> = {
  plombier: { label: 'Plombier', icon: '\ud83d\udd27' },
  serrurier: { label: 'Serrurier', icon: '\ud83d\udddd\ufe0f' },
  detective: { label: 'Détective privé', icon: '\ud83d\udd75\ufe0f' },
  nettoyage: { label: 'Société de nettoyage', icon: '\ud83c\udfe2' }
};

export const SPECIALIST_TIER_META: Record<SpecialistTier, { label: string; icon: string; hint: string }> = {
  eco: { label: 'Éco', icon: '\ud83d\udc22', hint: 'J+3 à J+4' },
  standard: { label: 'Standard', icon: '\ud83d\uddf0', hint: 'J+1 à J+2' },
  urgence: { label: 'Urgence', icon: '\ud83d\udea8', hint: "aujourd'hui" }
};

export type TextSize = 'S' | 'M' | 'L';

export interface Settings {
  sfx: boolean;
  haptics: boolean;
  textSize: TextSize;
  reducedMotion: boolean;
}

const SETTINGS_KEY = 'leconcierge_settings';

export function loadSettings(): Settings {
  const base: Settings = {
    sfx: true,
    haptics: true,
    textSize: 'M',
    reducedMotion:
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
  };
  try {
    if (typeof localStorage === 'undefined') return base;
    const s = localStorage.getItem(SETTINGS_KEY);
    if (s) Object.assign(base, JSON.parse(s));
  } catch {
    /* ignore */
  }
  return base;
}

export function saveSettings(s: Settings): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}

export function applySettings(s: Settings): void {
  if (typeof document === 'undefined') return;
  const el = document.documentElement;
  el.dataset.textsize = s.textSize;
  el.dataset.reducedmotion = s.reducedMotion ? '1' : '0';
}
