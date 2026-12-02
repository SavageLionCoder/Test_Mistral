import { CONFIG } from './GameConfig';
import { GameRules } from './GameRules';
import { LifeRules } from './LifeRules';
import { SaveSystem } from './SaveSystem';
import type {
  ApartmentSave,
  ApartmentStatus,
  BuildingData,
  BuildingTier,
  CaseData,
  ContractSave,
  CouncilProposalData,
  CouncilSave,
  LifeSave,
  QuestData,
  ResidentData,
  ScheduledEntry,
  ResidentLife,
  SpecialistSave,
  UpcomingEvent,
  XpTrack
} from './types';

type Handler = (payload?: unknown) => void;

export class GameManager {
  static instance: GameManager;

  money = CONFIG.startMoney;
  reputation = CONFIG.startReputation;
  day = 1;
  questsResolved = 0;
  investigationsResolved = 0;
  /** Chantier 09 — enquêtes menées mais perdues (pour le titre Détective). */
  investigationFailures = 0;
  paused = false;
  speed = 1;
  /** Vrai pendant la lecture d'une modale (fiche, loge, enquête) : gèle les incidents. */
  readingModal = false;
  gameOver = false;
  trust: Record<string, number> = {};
  morale: Record<string, number> = {};
  liked: Record<string, number> = {};
  council: CouncilSave = { lastMeetingDay: 0, owned: [], meetingsHeld: 0 };
  escalationFactor = 1;

  clues: string[] = [];
  skills: Record<XpTrack, number> = { bricolage: 0, mediation: 0, enquete: 0 };
  loan: { remaining: number; perDay: number } | null = null;
  apartments: Record<string, ApartmentSave> = {};
  contract: ContractSave = { offered: [], active: null };
  commonAreas: Record<string, number> = {};
  alliances: Record<string, number> = {};
  specialists: SpecialistSave[] = [];
  freeSkillUsedDay = 0;
  questSpawnedOn: Record<string, number> = {};
  arcsStarted: string[] = [];
  /** Chantier 12 — antagoniste conservé sur un arc multi-parties (chain -> residentId). */
  arcTargets: Record<string, string> = {};
  /** Chantier 14 — météo du jour (pluie) pour les quêtes contextuelles. */
  rainToday = false;
  /** Chantier 15 — Grande Enquête Finale résolue (titre « Maître Détective des Lilas »). */
  finalMysterySolved = false;
  /** Chantier 16 — salutations du jour (residentId -> jour). */
  greetedToday: Record<string, number> = {};
  /** Chantier 16 — dernier jour où le livreur express est passé. */
  courierSeenDay = 0;
  /** Chantier 16 — heure de jeu courante (mise à jour par main à chaque frame). */
  hourNow = 8;
  arcToday: Record<string, number> = {};
  maintenanceDay = 0;
  maintenanceDoneToday = 0;
  lastMysteryDay = -99;
  resolvedToday = 0;
  refusedToday = 0;
  escalatedToday = 0;
  buildingLevel = 1;
  cleanliness = CONFIG.cleanlinessStart;
  // Chantier 18 — standing : compteurs de l'arrêté d'insalubrité et du Prix de façade.
  insalubriteDays = 0;
  insalubriteActive = false;
  highCleanDays = 0;
  lastFacadePrizeDay = -99;
  facadePrizeUntilDay = -99;
  /** Quêtes placées dans l'agenda (jour + créneau), en attente d'exécution. */
  schedule: ScheduledEntry[] = [];
  /** Chantier 02 — jours dont le créneau du matin est réduit de 1h (heures sup la veille). */
  overtimePenaltyDays: number[] = [];
  /** Chantier 04 — événement d'immeuble annoncé (résolu à triggerDay). */
  upcomingEvent: { id: string; announcedDay: number; triggerDay: number } | null = null;
  /** Chantier 04 — dernier jour où un événement a été résolu (cooldown de tirage). */
  lastEventDay = -1;
  /** Chantier 05 — bon -30 % sur le prochain appel de spécialiste (valable jusqu'à ce jour). */
  specialistDiscountUntilDay = 0;
  /** Chantier 05 — jour protégé : risque de panne technique réduit de 50 %. */
  preventiveShieldDay = 0;
  /** Chantier 05 — jour du dernier dépannage bricolage gratuit (Bricoleur niv. 3). */
  freeRepairUsedDay = 0;
  /** Chantier 05 — jour du dernier « Apaiser » (Médiateur niv. 3). */
  freeCalmUsedDay = 0;
  /** Chantier 07 — affectation aléatoire { [aptIndex]: residentId } au démarrage (dérivée de residents à la sauvegarde). */
  residentPlacement: Record<string, string> = {};
  /** Chantier 07 — vivier non tiré au démarrage : futurs candidats. */
  candidatePoolIds: string[] = [];
  /** Chantier 07 — dossiers d'emménagement en attente de choix : { ids: [2 candidats], offerDay }. */
  pendingCandidates: Record<string, { ids: string[]; offerDay: number }> = {};
  /** Chantier 08 — équipements permanents de la loge installés (lodge_upgrades.json). */
  lodgeUpgrades: string[] = [];
  /** Chantier 09 — scénario de la partie en cours (scenarios.json). */
  scenarioId = 'lilas_classic';
  /** Simulateur de vie : état par résident + état environnemental de l'immeuble. */
  life: LifeSave = { residents: {}, building: LifeRules.defaultBuildingLife() };

  building!: BuildingData;
  residents: ResidentData[] = [];
  /** Tous les résidents de l'immeuble (residents.json) : ceux des étages verrouillés n'y sont pas encore installés. */
  allResidents: ResidentData[] = [];
  quests: QuestData[] = [];
  poolQuests: QuestData[] = [];
  /** Quêtes de conciergerie d'immeuble (concierge_quests.json) : logistique, pannes, copropriété, météo/sécurité. */
  conciergeQuests: QuestData[] = [];
  /** Quêtes personnelles des résidents du pool (residents_pool.json) : spawnables dès leur arrivée. */
  poolResidentQuests: QuestData[] = [];
  cases: CaseData[] = [];
  councilProposals: CouncilProposalData[] = [];

  private handlers: Record<string, Handler[]> = {};

  constructor() {
    GameManager.instance = this;
  }

  on(evt: string, h: Handler): void {
    (this.handlers[evt] ??= []).push(h);
  }

  emit(evt: string, payload?: unknown): void {
    (this.handlers[evt] ?? []).forEach((h) => h(payload));
  }

  getTrust(residentId: string): number {
    return this.trust[residentId] ?? 0;
  }

  adjustTrust(residentId: string, delta: number): number {
    const next = GameRules.clampTrust(this.getTrust(residentId) + delta);
    this.trust[residentId] = next;
    this.emit('evolution');
    return next;
  }

  /** Moral du voisin (0-100, départ CONFIG.gaugeStart) : à 0, il déménage (événement 'moraleZero'). */
  getMorale(residentId: string): number {
    return this.morale[residentId] ?? CONFIG.gaugeStart;
  }

  adjustMorale(residentId: string, delta: number): number {
    const next = GameRules.clamp(this.getMorale(residentId) + delta);
    this.morale[residentId] = next;
    this.emit('residents');
    if (next <= 0) this.emit('moraleZero', residentId);
    return next;
  }

  /** Amitié des autres voisins envers lui (0-100) : à 0, exclusion votée au conseil ('likedZero'). */
  getLiked(residentId: string): number {
    return this.liked[residentId] ?? CONFIG.gaugeStart;
  }

  adjustLiked(residentId: string, delta: number): number {
    const next = GameRules.clamp(this.getLiked(residentId) + delta);
    this.liked[residentId] = next;
    this.emit('residents');
    if (next <= 0) this.emit('likedZero', residentId);
    return next;
  }

  getBuildingTier(): BuildingTier {
    return GameRules.buildingTier(this.reputation, this.day, this.questsResolved);
  }

  /** État de vie d'un résident (créé à la volée avec les valeurs par défaut). */
  getResidentLife(residentId: string): ResidentLife {
    if (!this.life.residents[residentId]) this.life.residents[residentId] = LifeRules.defaultResidentLife();
    return this.life.residents[residentId];
  }

  setResidentLife(residentId: string, life: ResidentLife): void {
    this.life.residents[residentId] = life;
    this.emit('life');
  }

  questById(id: string): QuestData | undefined {
    return GameRules.questById(this.quests, id) ?? GameRules.questById(this.conciergeQuests, id);
  }

  applyDeltas(dm: number, dr: number): void {
    const r = GameRules.applyDeltas(this.money, this.reputation, dm, dr);
    this.money = r.money;
    this.reputation = r.reputation;
    this.emit('gauges');
    this.emit('evolution');
    this.checkGameOver();
  }

  checkGameOver(): void {
    if (!this.gameOver && GameRules.isGameOver(this.money, this.reputation)) {
      this.gameOver = true;
      SaveSystem.submitScore(this.day);
      SaveSystem.clear();
      this.emit('gameover');
    }
  }

  // ----- Occupancy -----

  getApartmentStatus(index: number): ApartmentStatus {
    return this.apartments[String(index)]?.status ?? 'present';
  }

  setApartmentStatus(index: number, status: ApartmentStatus, daysLeft?: number): void {
    this.apartments[String(index)] = { status, daysLeft };
    this.emit('occupancy');
  }

  // ----- Mystère / skills -----

  addClue(clue: string): void {
    if (!this.clues.includes(clue)) {
      this.clues.push(clue);
      this.emit('clues');
    }
  }

  addXp(track: XpTrack, n = 1): void {
    this.skills[track] = (this.skills[track] ?? 0) + n;
    this.emit('skills');
  }

  skillLevel(track: XpTrack): number {
    return GameRules.skillLevel(GameRules.skillXp(this.skills, track));
  }

  useFreeSkillToday(): boolean {
    if (this.freeSkillUsedDay === this.day) return false;
    this.freeSkillUsedDay = this.day;
    return true;
  }

  // ----- Alliances -----

  adjustAlliance(a: string, b: string, delta: number): void {
    const k = GameRules.pairKey(a, b);
    this.alliances[k] = Math.max(-3, Math.min(3, (this.alliances[k] ?? 0) + delta));
  }

  setPaused(p: boolean): void {
    this.paused = p;
  }

  setSpeed(s: number): void {
    this.speed = s;
  }

  nextDay(): void {
    this.rainToday = Math.random() < 0.3;
    this.day++;
    this.overtimePenaltyDays = this.overtimePenaltyDays.filter((d) => d >= this.day);
    this.questSpawnedOn = {};
    this.arcToday = {};
    this.maintenanceDay = this.day;
    this.maintenanceDoneToday = 0;
    this.emit('day');
    this.emit('evolution');
    this.save();
  }

  /** Incrémente le compteur de tâches d'entretien traitées aujourd'hui (plafond CONFIG.maintenanceMaxPerDay). */
  registerMaintenanceDone(): void {
    this.maintenanceDoneToday++;
    this.emit('maintenance');
  }

  save(): void {
    if (this.gameOver) return;
    SaveSystem.save({
      v: 2,
      money: this.money,
      reputation: this.reputation,
      day: this.day,
      questsResolved: this.questsResolved,
      investigationFailures: this.investigationFailures,
      trust: this.trust,
      morale: { ...this.morale },
      liked: { ...this.liked },
      council: { ...this.council, owned: [...this.council.owned] },
      clues: [...this.clues],
      skills: { ...this.skills },
      loan: this.loan ? { ...this.loan } : null,
      apartments: { ...this.apartments },
      contract: {
        offered: [...this.contract.offered],
        active: this.contract.active ? { ...this.contract.active } : null
      },
      commonAreas: { ...this.commonAreas },
      alliances: { ...this.alliances },
      specialists: this.specialists.map((s) => ({ ...s })),
      freeSkillUsedDay: this.freeSkillUsedDay,
      questSpawnedOn: { ...this.questSpawnedOn },
      arcsStarted: [...this.arcsStarted],
      arcTargets: { ...this.arcTargets },
      rainToday: this.rainToday,
      finalMysterySolved: this.finalMysterySolved,
      arcToday: { ...this.arcToday },
      maintenanceDay: this.maintenanceDay,
      maintenanceDoneToday: this.maintenanceDoneToday,
      buildingLevel: this.buildingLevel,
      cleanliness: this.cleanliness,
      insalubriteDays: this.insalubriteDays,
      insalubriteActive: this.insalubriteActive,
      highCleanDays: this.highCleanDays,
      lastFacadePrizeDay: this.lastFacadePrizeDay,
      facadePrizeUntilDay: this.facadePrizeUntilDay,
      residentsSave: this.residents.map((r) => ({ ...r })),
      schedule: this.schedule.map((e) => ({ ...e })),
      overtimePenaltyDays: [...this.overtimePenaltyDays],
      residentPlacement: Object.fromEntries(this.residents.map((r) => [String(r.apartment), r.id])),
      lodgeUpgrades: [...this.lodgeUpgrades],
      scenarioId: this.scenarioId,
      candidatePoolIds: [...this.candidatePoolIds],
      pendingCandidates: Object.fromEntries(Object.entries(this.pendingCandidates).map(([k, v]) => [k, { ids: [...v.ids], offerDay: v.offerDay }])),
      upcomingEvent: this.upcomingEvent ? { ...this.upcomingEvent } : null,
      lastEventDay: this.lastEventDay,
      specialistDiscountUntilDay: this.specialistDiscountUntilDay,
      preventiveShieldDay: this.preventiveShieldDay,
      freeRepairUsedDay: this.freeRepairUsedDay,
      freeCalmUsedDay: this.freeCalmUsedDay,
      life: {
        residents: Object.fromEntries(Object.entries(this.life.residents).map(([k, v]) => [k, { ...v }])),
        building: { ...this.life.building, noise: { ...this.life.building.noise } }
      }
    });
  }

  load(): void {
    const d = SaveSystem.load();
    if (!d) return;
    this.money = d.money;
    this.reputation = d.reputation;
    this.day = d.day;
    this.questsResolved = d.questsResolved;
    this.investigationFailures = d.investigationFailures ?? 0;
    this.trust = d.trust ? { ...d.trust } : {};
    this.morale = d.morale ? { ...d.morale } : {};
    this.liked = d.liked ? { ...d.liked } : {};
    this.council = d.council
      ? {
          lastMeetingDay: d.council.lastMeetingDay ?? 0,
          owned: [...(d.council.owned ?? [])],
          meetingsHeld: d.council.meetingsHeld ?? 0
        }
      : { lastMeetingDay: 0, owned: [], meetingsHeld: 0 };
    this.clues = d.clues ? [...d.clues] : [];
    this.skills = d.skills
      ? { bricolage: d.skills.bricolage ?? 0, mediation: d.skills.mediation ?? 0, enquete: d.skills.enquete ?? 0 }
      : { bricolage: 0, mediation: 0, enquete: 0 };
    this.loan = d.loan ?? null;
    this.apartments = d.apartments ? { ...d.apartments } : {};
    this.contract = d.contract
      ? { offered: [...(d.contract.offered ?? [])], active: d.contract.active ? { ...d.contract.active } : null }
      : { offered: [], active: null };
    this.commonAreas = d.commonAreas ? { ...d.commonAreas } : {};
    this.alliances = d.alliances ? { ...d.alliances } : {};
    this.specialists = d.specialists ? d.specialists.map((s) => ({ ...s })) : [];
    this.freeSkillUsedDay = d.freeSkillUsedDay ?? 0;
    this.questSpawnedOn = d.questSpawnedOn ? { ...d.questSpawnedOn } : {};
    this.arcsStarted = d.arcsStarted ? [...d.arcsStarted] : [];
    this.arcTargets = d.arcTargets ? { ...d.arcTargets } : {};
    this.rainToday = d.rainToday ?? false;
    this.finalMysterySolved = d.finalMysterySolved ?? false;
    this.arcToday = d.arcToday ? { ...d.arcToday } : {};
    this.maintenanceDay = d.maintenanceDay ?? 0;
    this.maintenanceDoneToday = this.maintenanceDay === this.day ? d.maintenanceDoneToday ?? 0 : 0;
    this.buildingLevel = d.buildingLevel ?? GameRules.migratedLevel(d.apartments ?? {}, this.building?.columns ?? 2);
    this.cleanliness = GameRules.clampClean(d.cleanliness ?? CONFIG.cleanlinessStart, this.buildingLevel);
    this.insalubriteDays = d.insalubriteDays ?? 0;
    this.insalubriteActive = d.insalubriteActive ?? false;
    this.highCleanDays = d.highCleanDays ?? 0;
    this.lastFacadePrizeDay = d.lastFacadePrizeDay ?? -99;
    this.facadePrizeUntilDay = d.facadePrizeUntilDay ?? -99;
    if (d.residentsSave?.length) this.residents = d.residentsSave.map((r) => ({ ...r }));
    this.schedule = d.schedule ? d.schedule.map((e) => ({ ...e })) : [];
    this.overtimePenaltyDays = d.overtimePenaltyDays ? [...d.overtimePenaltyDays] : [];
    this.upcomingEvent = d.upcomingEvent ? { ...d.upcomingEvent } : null;
    this.lastEventDay = d.lastEventDay ?? -1;
    this.residentPlacement = d.residentPlacement ? { ...d.residentPlacement } : {};
    this.lodgeUpgrades = d.lodgeUpgrades ? [...d.lodgeUpgrades] : [];
    this.scenarioId = d.scenarioId ?? 'lilas_classic';
    this.candidatePoolIds = d.candidatePoolIds ? [...d.candidatePoolIds] : [];
    this.pendingCandidates = d.pendingCandidates
      ? Object.fromEntries(Object.entries(d.pendingCandidates).map(([k, v]) => [k, { ids: [...v.ids], offerDay: v.offerDay ?? 0 }]))
      : {};
    this.specialistDiscountUntilDay = d.specialistDiscountUntilDay ?? 0;
    this.preventiveShieldDay = d.preventiveShieldDay ?? 0;
    this.freeRepairUsedDay = d.freeRepairUsedDay ?? 0;
    this.freeCalmUsedDay = d.freeCalmUsedDay ?? 0;
    this.life = d.life
      ? {
          residents: Object.fromEntries(Object.entries(d.life.residents ?? {}).map(([k, v]) => [k, { ...v }])),
          building: { ...LifeRules.defaultBuildingLife(), ...d.life.building, noise: { ...(d.life.building?.noise ?? {}) } }
        }
      : { residents: {}, building: LifeRules.defaultBuildingLife() };
    this.emit('gauges');
    this.emit('day');
    this.emit('evolution');
    this.emit('residents');
    this.emit('council');
    this.emit('clues');
    this.emit('skills');
    this.emit('occupancy');
    this.emit('level');
    this.emit('clean');
    this.emit('life');
  }
}
