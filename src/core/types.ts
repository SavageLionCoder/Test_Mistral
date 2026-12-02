export type ResidentTone = 'normal' | 'comique' | 'absurde';

export type Schedule = 'day' | 'night' | 'home';
export type Wealth = 'poor' | 'mid' | 'rich';

export type OccupationKind = 'work' | 'study' | 'retired' | 'home' | 'unemployed';

export interface OccupationData {
  kind: OccupationKind;
  title: string;
}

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
  occupation?: OccupationData;
  /** Profil peu recommandable : arrive de préférence quand l'immeuble se dégrade (taudis). */
  shady?: boolean;
}

export interface QuestChoice {
  label: string;
  money: number;
  reputation: number;
  result: string;
  hours?: number;
  /** Chantier 13 — embranchement d'arc spécifique à ce choix (prioritaire sur q.next). */
  next?: string;
  /** Chantier 13 — incident/suite J+1 spécifique à ce choix (solution bâclée, refus…). */
  cascade?: string;
  /** Chantier 13 — choix bonus débloqué par compétence. */
  requiresSkill?: { track: XpTrack; level: number };
  /** Chantier 13 — choix bonus débloqué par équipement de la loge (Chantier 08). */
  requiresUpgrade?: string;
  /** Chantier 13 — prise de risque : jet de chance, conséquences d'échec. */
  risk?: QuestRisk;
  /** Chantier 01 — impacts relationnels explicites par voisin (rétrocompatibles : absents des quêtes existantes). */
  relations?: RelationDelta[];
  /** Chantier 01 — delta direct sur la propreté de l'immeuble (ex. +6 ou -5). */
  cleanliness?: number;
}

export interface QuestRisk {
  /** Probabilité de succès de base (0..1). */
  chance: number;
  /** Bonus de probabilité par point de confiance du plaignant. */
  trustBonus?: number;
  money?: number;
  reputation?: number;
  result?: string;
  failMoney?: number;
  failReputation: number;
  failResult: string;
  failCascade?: string;
}

export interface RelationDelta {
  /** 'caller' = demandeur, 'involves' = voisin impliqué, 'floor' = même étage, 'all' = tous */
  target: 'caller' | 'involves' | 'floor' | 'all';
  trust?: number;
  liked?: number;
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
export type BuildingEventKind = 'inspection' | 'storm' | 'vip' | 'water_cut' | 'audit' | 'festival';

export interface BuildingEventCondition {
  type: 'commonMin' | 'workLevel' | 'noOverdue' | 'moneyReserve' | 'slotBlock' | 'trustMin';
  areaId?: string;
  element?: WorkElement;
  minValue?: number;
  blockedSlot?: PlanningSlotId;
}

export interface BuildingEventOutcome {
  money: number;
  reputation: number;
  spawnQuests?: string[];
  /** +1 confiance appliqué à tous les résidents (ex. fête des voisins). */
  trustAll?: number;
  /** Dégradation directe d'une partie commune (ex. toit -20 après une tempête). */
  degradeArea?: { id: string; amount: number };
  toast: string;
}

export interface BuildingEventData {
  id: string;
  title: string;
  description: string;
  /** annoncé J, exécuté J+noticeDays. */
  noticeDays: number;
  kind: BuildingEventKind;
  condition: BuildingEventCondition;
  success: BuildingEventOutcome;
  failure: BuildingEventOutcome;
}

export interface UpcomingEvent {
  id: string;
  announcedDay: number;
  triggerDay: number;
}

export interface ScheduledEntry {
  questId: string;
  day: number;
  slot: PlanningSlotId;
  hours: number;
  receivedDay: number;
  /** Choix de résolution choisi par le joueur (sélecteur radio) : appliqué à l'exécution au lieu du meilleur choix. */
  choiceIndex?: number;
  selfDone?: boolean;
  /** Chantier 02 — tournée optimisée : la tâche bénéficie du bonus d'étage/parties communes sur ce créneau. */
  synergy?: boolean;
  /** Chantier 02 — tâche d'1h avec synergie : +2 F / +1 rép. versés à la résolution. */
  synergyBonus?: 'money';
  /** Chantier 02 — heures supplémentaires : 1h de dépassement, le matin du jour suivant est réduit de 1h. */
  overtime?: boolean;
  /** Heure de jeu à laquelle résoudre la tâche lorsqu'elle est planifiée pendant le créneau en cours. */
  resolveAtHour?: number;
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
  /** zone des parties communes ciblée (hall, paliers, cave, toit, *) pour ancrer la bulle dans le couloir/hall hors appartements. */
  areaId?: string;
  /** résidents supplémentaires devant habiter l'immeuble (hors vide/verrouillé/vacances) pour déclencher cette quête. */
  requiresResidents?: string[];
  /** durée de l'action en heures (0 = simple discussion, 4 = très compliqué) ; défaut dérivé de ap/urgence (GameRules.questHours). */
  hours?: number;
  choices: QuestChoice[];
  /** Chantier 12 — ciblage dynamique : résout le voisin impliqué parmi les résidents réellement présents. */
  involvesQuery?: NeighborQuery;
  /** Chantier 12 — prérequis unifiés (filtrage au tirage) ; rétrocompatible. */
  requires?: QuestRequires;
  /** Chantier 12 — catégorie anti-répétition (max 1 tirage par catégorie et par jour). */
  category?: QuestCategory;
}

/** Chantier 12 — requêtes de voisinage résolues dynamiquement (géométrie / relations / rythme de vie). */
export type NeighborQuery = 'above' | 'below' | 'sameFloor' | 'anyOther' | 'rival' | 'ally' | 'night' | 'noisy';

export type QuestCategory = 'plomberie' | 'bruit' | 'colis' | 'proprete' | 'voisinage' | 'administratif' | 'securite' | 'mystere';

export interface QuestRequires {
  minLevel?: number;
  maxLevel?: number;
  raining?: boolean;
  phase?: 'dawn' | 'day' | 'dusk' | 'night' | ('dawn' | 'day' | 'dusk' | 'night')[];
  floorPosition?: 'ground' | 'top' | 'middle';
  hasAbove?: boolean;
  hasBelow?: boolean;
  minOccupied?: number;
  occupationKind?: OccupationKind;
  schedule?: Schedule;
  wealth?: Wealth;
  lifeState?: 'unemployed' | 'tired' | 'lowMorale' | 'highMorale';
  minTrust?: number;
}

export interface CaseData {
  id: string;
  questId: string;
  /** Chantier 15 — affaire dynamique : suspects et indices générés depuis la partie réelle. */
  dynamic?: boolean;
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
  /** Chantier 11 — chances d'adoption d'une proposition (pourcents, détail par facteur). */
  odds?: { total: number; rep: number; trust: number; bloc: number };
  /** Chantier 17 — votes prévus des résidents présents (bloc aligné, hostiles contre, autres indécis). */
  stances?: { id: string; name: string; stance: 'pour' | 'contre' | 'indecis' }[];
}

export type ApartmentStatus = 'present' | 'work' | 'vacation' | 'vacant' | 'locked';

/** Label de l'immeuble calculé par le simulateur de vie (LifeRules.buildingScore). */
export type BuildingLabel = 'taudis' | 'delabre' | 'banal' | 'soigne' | 'prestige';

/** État de vie d'un résident (simulateur de vie, persisté). */
export interface ResidentLife {
  /** Repos 0-100 : régénéré la nuit chez soi, drainé par le bruit de l'appartement. */
  rest: number;
  /** Palier de carrière : -2 = au chômage, 0 = stable, +2 = promu. */
  career: number;
  /** Avertissements reçus au travail / aux études (2e = sanction grave). */
  warnings: number;
  /** Logement infesté (rats/cafards) : se propage aux voisins. */
  infested: boolean;
  /** Mauvaise fréquentation (0-3) : visites douteuses, +bruit la nuit, -sécurité. */
  shadyVisits: number;
}

/** État environnemental de l'immeuble (simulateur de vie, persisté). */
export interface BuildingLife {
  label: BuildingLabel;
  /** Score 0-100 agrégeant entretien, sécurité, calme, moral moyen, profil sociologique. */
  score: number;
  /** Sécurité 0-100 : baisse avec les cambriolages/fréquentations, remonte si entretenu. */
  security: number;
  /** Niveau de bruit 0-100 par appartement (index en string). */
  noise: Record<string, number>;
}

export interface LifeSave {
  residents: Record<string, ResidentLife>;
  building: BuildingLife;
}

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

export type SpecialistKind = 'plombier' | 'serrurier' | 'detective' | 'nettoyage' | 'electricien';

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
  /** Chantier 12 — antagoniste conservé par arc multi-parties (chain -> residentId). */
  arcTargets?: Record<string, string>;
  rainToday?: boolean;
  insalubriteDays?: number;
  insalubriteActive?: boolean;
  highCleanDays?: number;
  lastFacadePrizeDay?: number;
  facadePrizeUntilDay?: number;
  finalMysterySolved?: boolean;
  money: number;
  reputation: number;
  day: number;
  questsResolved: number;
  investigationFailures?: number;
  trust?: Record<string, number>;
  morale?: Record<string, number>;
  liked?: Record<string, number>;
  council?: CouncilSave;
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
  /** Chantier 02 — jours avec malus heures sup (créneau matin réduit de 1h). */
  overtimePenaltyDays?: number[];
  upcomingEvent?: UpcomingEvent | null;
  lastEventDay?: number;
  residentPlacement?: Record<string, string>;
  candidatePoolIds?: string[];
  pendingCandidates?: Record<string, { ids: string[]; offerDay: number }>;
  lodgeUpgrades?: string[];
  scenarioId?: string;
  specialistDiscountUntilDay?: number;
  preventiveShieldDay?: number;
  freeRepairUsedDay?: number;
  freeCalmUsedDay?: number;
  life?: LifeSave;
}
