export type ResidentTone = 'normal' | 'comique' | 'absurde';

export type Schedule = 'day' | 'night' | 'home';
export type Wealth = 'poor' | 'mid' | 'rich';

export interface ResidentData {
  id: string;
  name: string;
  color: string;
  apartment: number;
  tone?: ResidentTone;
  lore?: string;
  schedule?: Schedule;
  age?: number;
  wealth?: Wealth;
  affinities?: Record<string, number>;
}

export interface QuestChoice {
  label: string;
  money: number;
  reputation: number;
  result: string;
}

export type Urgency = 1 | 2 | 3;
export type XpTrack = 'bricolage' | 'mediation' | 'enquete';
export type QuestWhen = 'day' | 'night';

export type PlanningSlotId = 'matin' | 'aprem' | 'soir';

export interface PlanningSlotDef {
  id: PlanningSlotId;
  label: string;
  icon: string;
  startHour: number;
  hours: number;
}

/** Quête placée dans un créneau de l'agenda (jour + créneau). */
export interface ScheduledEntry {
  questId: string;
  day: number;
  slot: PlanningSlotId;
  hours: number;
  receivedDay: number;
}

export interface PlanningGridSlot {
  id: PlanningSlotId;
  capacity: number;
  used: number;
  remaining: number;
  entries: ScheduledEntry[];
}

export interface PlanningGridDay {
  day: number;
  slots: PlanningGridSlot[];
}

export interface PlanningGrid {
  days: PlanningGridDay[];
}

export interface QuestData {
  id: string;
  title: string;
  description: string;
  residentId: string;
  mystery: boolean;
  caseId: string;
  marker?: string;
  involves?: string;
  chain?: string;
  part?: number;
  parts?: number;
  next?: string;
  urgence?: Urgency;
  ap?: number;
  when?: QuestWhen;
  cascade?: string;
  xpTrack?: XpTrack;
  specialist?: SpecialistKind;
  /** id de la tâche d'entretien (maintenance.json) si c'est une tâche d'immeuble ; choices[0] = « la faire soi-même ». */
  maintenance?: string;
  /** durée de l'action en heures (0 = simple discussion, 4 = très compliqué) ; défaut dérivé de ap/urgence (GameRules.questHours). */
  hours?: number;
  choices: QuestChoice[];
}

export interface CaseData {
  id: string;
  questId: string;
  briefing: string;
  clues: string[];
  suspects: string[];
  correct: number;
  success: string;
  fail: string;
  money: number;
  reputation: number;
  clue?: string;
  cluePointsTo?: string[];
  clueExonerates?: string;
}

export interface CommonAreaData {
  id: string;
  name: string;
  condition: number;
}

export interface MaintenanceTaskData {
  id: string;
  icon: string;
  name: string;
  description: string;
  areaId: string;
  allAreas?: boolean;
  ap: number;
  money: number;
  restore: number;
  xp: number;
}

export interface BuildingData {
  id: string;
  name: string;
  columns: number;
  floors: number;
  residents: string[];
  quests: string[];
  cases: string[];
  commonAreas?: CommonAreaData[];
}

export type BuildingTier = 0 | 1 | 2 | 3;

export type CouncilProposalKind = 'improvement' | 'rule';

/** Éléments de travaux votés au conseil syndical, chacun avec 3 niveaux à impact visuel croissant. */
export type WorkElement = 'escalier' | 'lumieres' | 'toit' | 'isolation';

export interface CouncilWork {
  element: WorkElement;
  /** Niveau du travail (1..3) : le niveau n exige le niveau n-1 adopté au préalable. */
  level: number;
  /** Sprite du niveau (texture de palier ou accessoire 3D) ; absent pour un travail sans impact visuel. */
  asset?: string;
}

export interface CouncilProposalData {
  id: string;
  kind: CouncilProposalKind;
  title: string;
  description: string;
  cost: number;
  reputation: number;
  moneyPerDay: number;
  /** propreté de l'immeuble restaurée chaque jour par cette amélioration votée (ex. contrat de nettoyage). */
  cleanPerDay?: number;
  calm: boolean;
  trustAll: number;
  /** voisin qui porte la proposition : les autres votent pour/contre LUI selon le vote. */
  sponsor?: string;
  accepted: string;
  rejected: string;
  /** travaux de l'immeuble : niveaux visuels appliqués à la scène 3D quand adoptés. */
  work?: CouncilWork;
}

export interface CouncilSave {
  lastMeetingDay: number;
  owned: string[];
  meetingsHeld: number;
}

export interface CouncilView {
  day: number;
  nextMeetingDay: number;
  meetingActive: boolean;
  money: number;
  proposals: CouncilProposalData[];
  rules: CouncilProposalData[];
  improvements: CouncilProposalData[];
}

export type ApartmentStatus = 'present' | 'work' | 'vacation' | 'vacant' | 'locked';

export interface ApartmentSave {
  status: ApartmentStatus;
  daysLeft?: number;
}

export type ContractTargetType = 'quests' | 'reputation' | 'money' | 'investigations' | 'commonCondition';

export interface ContractData {
  id: string;
  title: string;
  description: string;
  target: { type: ContractTargetType; value: number };
  rewardMoney: number;
  rewardReputation: number;
  failReputation: number;
}

export interface ContractSave {
  offered: string[];
  active: { id: string; weekStart: number; progress: number } | null;
}

export type SpecialistKind = 'plombier' | 'serrurier' | 'detective' | 'nettoyage';

export type SpecialistTier = 'eco' | 'standard' | 'urgence';

export interface SpecialistSave {
  kind: SpecialistKind;
  arrivalDay: number;
  tier?: SpecialistTier;
  questId?: string;
}

export interface SkillLevelData {
  xp: number;
  label: string;
}

export interface SkillTrackData {
  id: XpTrack;
  name: string;
  icon: string;
  levels: SkillLevelData[];
}

export interface TutorialStepData {
  title: string;
  text: string;
}

export interface SaveData {
  v?: number;
  money: number;
  reputation: number;
  day: number;
  questsResolved: number;
  trust?: Record<string, number>;
  morale?: Record<string, number>;
  liked?: Record<string, number>;
  council?: CouncilSave;
  actionPoints?: number;
  clues?: string[];
  skills?: Record<XpTrack, number>;
  loan?: { remaining: number; perDay: number } | null;
  apartments?: Record<string, ApartmentSave>;
  contract?: ContractSave;
  commonAreas?: Record<string, number>;
  alliances?: Record<string, number>;
  specialists?: SpecialistSave[];
  freeSkillUsedDay?: number;
  questSpawnedOn?: Record<string, number>;
  arcsStarted?: string[];
  arcToday?: Record<string, number>;
  maintenanceDay?: number;
  maintenanceDoneToday?: number;
  /** niveau de l'immeuble (1..5) : propreté max = 20 x niveau, débloque les étages. */
  buildingLevel?: number;
  /** propreté courante de l'immeuble (0..maxClean(niveau)). */
  cleanliness?: number;
  /** résidents effectivement installés (départ = ceux du RDC ; les autres arrivent avec les étages). */
  residentsSave?: ResidentData[];
  schedule?: ScheduledEntry[];
}
