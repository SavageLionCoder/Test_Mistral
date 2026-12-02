import type { Settings } from '../core/GameConfig';
import type { ApartmentStatus, BuildingLabel, ContractData, PlanningSlotId, QuestChoice, SpecialistKind, SpecialistSave, SpecialistTier, XpTrack } from '../core/types';
import type { PendingQuest } from '../systems/QuestSystem';
import type { NextLevelInfo } from '../systems/BuildingLevelSystem';
import type { DayPhase } from '../core/TimeSystem';

export interface UICallbacks {
  onChoice: (p: PendingQuest, c: QuestChoice) => void;
  onInvestigate: (p: PendingQuest) => void;
  onCancelInvestigation: () => void;
  onDismissSheet: () => void;
  onSuspect: (idx: number) => void;
  onClue: (idx: number, text: string) => void;
  onSpeed: () => void;
  /** Chantier 16 — avance rapide intelligente ⏭ (×4 jusqu'au prochain événement notable). */
  onFastForward?: () => void;
  /** Chantier 17 — toggle du calque Relations (arcs alliés / traits rivaux). */
  onToggleRelations?: () => void;
  onMagnifier: () => void;
  onRestart: () => void;
  onQuitToTitle: () => void;
  onResume: () => void;
  onPauseMenuOpen: () => void;
  onSettingsChanged: (s: Settings) => void;
  onConcierge: (tab: LodgeTab) => void;
  onPostpone: (p: PendingQuest) => void;
  onContractChoose: (id: string) => void;
  onCallSpecialist: (kind: SpecialistKind, tier: SpecialistTier, questId?: string) => void;
  onTakeLoan: () => void;
  onRevealClue: () => void;
  /** Chantier 15 — lancer la Grande Enquête Finale (5 indices réunis). */
  onFinalMystery?: () => void;
  onCouncilPropose: (id: string) => void;
  onLodgeClose: () => void;
  onLodgeOpen: (p: PendingQuest) => void;
  onAdmin: () => void;
  onAdminClose: () => void;
  onPlan: (p: PendingQuest) => void;
  /** Chantier 05 — Médiateur niv. 3 : apaiser une doléance (criticité -> 0). */
  onCalm?: (p: PendingQuest) => void;
  /** Chantier 05 — planifier une action proactive depuis la loge. */
  onProactiveAction?: (id: string) => void;
  /** Chantier 07 — accepter un dossier de candidat à l'emménagement. */
  onInstallCandidate?: (aptIndex: number, residentId: string) => void;
  /** Chantier 08 — acheter un équipement permanent de la loge. */
  onBuyLodgeUpgrade?: (id: string) => void;
  /** Chantier 09 — Victoire : continuer en mode Sans Fin. */
  onEndless?: () => void;
  /** Chantier 09 — Victoire : terminer la saison (bilan final). */
  onEndSeason?: () => void;
  onSchedulePick: (day: number, slot?: PlanningSlotId) => void;
  onPlannerClose: () => void;
  onSelfDone: (p: PendingQuest) => void;
  onRefuse: (p: PendingQuest) => void;
  onToggleBalanceLog?: () => void;
  onSkipNight?: () => void;
}

export type AdminTab = 'gauges' | 'quests' | 'council' | 'characters' | 'misc' | 'planning';

export interface LodgeItem {
  quest: PendingQuest;
  who: string;
  aptLabel: string;
  mystery: boolean;
  urgent: boolean;
}

export type LodgeTab = 'agenda' | 'phone' | 'council' | 'immeuble' | 'clues';

export interface ContractView {
  offered: ContractData[];
  active: { def: ContractData; progress: number } | null;
}

export interface AptView {
  label: string;
  name: string;
  status: ApartmentStatus;
  trust: number;
  morale: number;
  liked: number;
  hasQuest: boolean;
  /** Chantier 11 — loyer journalier (0 = impayé) ; undefined si ni loué ni à jour. */
  rentPerDay?: number;
  rest?: number;
  job?: string;
  career?: string;
  flags?: string[];
  /** Chantier 17 — nombre de rivaux (alliance <= -1) et risque d'exclusion au prochain conseil. */
  rivals?: number;
  exclusionRisk?: boolean;
}

export interface AreaView {
  id: string;
  name: string;
  condition: number;
}



export interface SkillView {
  id: XpTrack;
  name: string;
  icon: string;
  level: number;
  xp: number;
  nextXp: number | null;
  nextLabel: string | null;
}

export interface CandidateCardView {
  residentId: string;
  name: string;
  rentPerDay: number;
  scheduleLabel: string;
  occupation?: string;
  synergyNotes: string[];
  /** Chantier 17 — parrainage au Casting : « Recommandé par {nom} » si un locataire a confiance >= 2. */
  sponsor?: string;
}

export interface CandidateOfferView {
  aptIndex: number;
  aptLabel: string;
  deadlineDay: number;
  cards: CandidateCardView[];
}

export interface LodgeUpgradeView {
  id: string;
  name: string;
  cost: number;
  effect: string;
  minLevel: number;
  owned: boolean;
  affordable: boolean;
}

export interface ImmeubleView {
  apartments: AptView[];
  /** Chantier 11 — flux net quotidien (loyers - charges - crédit) pour la pilule d'en-tête. */
  netFlux?: number;
  /** Chantier 17 — pilule du plus grand bloc uni (visible dans #im-apts). */
  blocPill?: string;
  /** Chantier 07 — dossiers d'emménagement en attente de choix du joueur. */
  candidateOffers?: CandidateOfferView[];
  /** Chantier 08 — équipements de la loge (grille d'achat). */
  lodgeUpgrades?: LodgeUpgradeView[];
  areas: AreaView[];
  skills: SkillView[];
  maintenanceDone: number;
  maintenanceMax: number;
  level: number;
  levelName: string;
  clean: number;
  cleanMax: number;
  floorsUnlocked: number;
  floorsTotal: number;
  nextLevel: NextLevelInfo | null;
  label: BuildingLabel;
  labelText: string;
  security: number;
  avgNoise: number;
}

/** Entrée planifiée affichée dans la grille agenda (et l'admin). */
export interface ScheduleEntryView {
  questId: string;
  title: string;
  who: string;
  day: number;
  slot: PlanningSlotId;
  slotLabel: string;
  hours: number;
  receivedDay: number;
  daysDelayed: number;
  /** bonus de réputation du meilleur choix après décroissance, null si quête inconnue */
  repAfterDelay: number | null;
  overdue: boolean;
}

/** Cellule (jour × créneau) de la grille agenda façon Outlook. */
export interface PlanningSlotCellView {
  id: PlanningSlotId;
  label: string;
  icon: string;
  startHour: number;
  capacity: number;
  used: number;
  remaining: number;
  current: boolean;
  entries: ScheduleEntryView[];
}

/** Colonne d'un jour dans la grille : créneaux + interventions de spécialistes. */
export interface PlanningDayView {
  day: number;
  isToday: boolean;
  specialists: SpecialistSave[];
  slots: PlanningSlotCellView[];
}

export interface AgendaView {
  day: number;
  phase: DayPhase;
  progress: number;
  planning: PlanningDayView[];
  /** quêtes planifiées pour un jour passé (en retard) */
  overdue: ScheduleEntryView[];
}
