import { CONFIG } from './GameConfig';
import { GameRules } from './GameRules';
import { LifeRules } from './LifeRules';
import { AdminCharacters } from './AdminCharacters';
import type { AdminCharacterRow } from './AdminCharacters';
import { buildPlanningSection } from './AdminPlanning';
import type { AdminPlanningSection } from './AdminPlanning';
import type { GameManager } from './GameManager';

export type {
  AdminCharacterAffinity,
  AdminCharacterQuestRow,
  AdminCharacterRow,
  AdminCharacterSponsorRow
} from './AdminCharacters';
import type { DayPhase } from './TimeSystem';
import type {
  ApartmentSave,
  ApartmentStatus,
  BuildingTier,
  CaseData,
  CommonAreaData,
  ContractData,
  CouncilProposalData,
  CouncilSave,
  MaintenanceTaskData,
  QuestData,
  ResidentData,
  SaveData,
  LifeSave,
  ScheduledEntry,
  SkillTrackData,
  SpecialistKind,
  SpecialistSave,
  SpecialistTier,
  XpTrack
} from './types';

/**
 * Interface admin (vue d’ensemble) : tout ce qui est présenté dans le panneau admin —
 * jauges, quêtes et autres éléments, conseil syndical. Logique PURE (core/) : testable
 * en Node, aucun DOM. L’UI (`ui/AdminView.ts`) ne fait qu’afficher ce modèle.
 */

/** État aplati de la partie (live via GameManager, ou relu d’une sauvegarde au titre). */
export interface AdminSnapshot {
  money: number;
  reputation: number;
  day: number;
  questsResolved: number;
  investigationsResolved: number;
  actionPoints: number;
  commonAreas: Record<string, number>;
  trust: Record<string, number>;
  /** moral de chaque voisin (0-100, défaut CONFIG.gaugeStart) */
  morale: Record<string, number>;
  /** amitié des autres voisins envers lui (0-100) : à 0, exclusion votée au conseil */
  liked: Record<string, number>;
  council: CouncilSave;
  clues: string[];
  skills: Record<XpTrack, number>;
  loan: { remaining: number; perDay: number } | null;
  apartments: Record<string, ApartmentSave>;
  contractOffered: string[];
  contractActive: { id: string; weekStart: number; progress: number } | null;
  alliances: Record<string, number>;
  specialists: SpecialistSave[];
  questSpawnedOn: Record<string, number>;
  arcsStarted: string[];
  arcToday: Record<string, number>;
  maintenanceDoneToday: number;
  freeSkillUsedDay: number;
  buildingLevel: number;
  cleanliness: number;
  schedule: ScheduledEntry[];
  /** état du simulateur de vie (lifesim), si présent */
  life?: LifeSave;
  best: number;
  speed: number;
  gameOver: boolean;
  paused: boolean;
}

/** Une quête en file d’attente, avec son état d’affichage. */
export interface AdminQueueItem {
  id: string;
  title: string;
  who: string;
  apartment: string;
  mystery: boolean;
  urgent: boolean;
  /** criticité 0-1 (barre de temps restant) */
  criticality: number;
  postponed: boolean;
}

/** Données du jeu (JSON chargés) + contexte d’affichage. */
export interface AdminData {
  buildingName: string;
  columns: number;
  floors: number;
  quests: QuestData[];
  residents: ResidentData[];
  /** résidents du pool (residents_pool.json), candidats à l’emménagement */
  poolResidents?: ResidentData[];
  /** quêtes personnelles des résidents du pool (pool_quests_a/b.json) */
  poolResidentQuests?: QuestData[];
  cases: CaseData[];
  councilProposals: CouncilProposalData[];
  commonAreas: CommonAreaData[];
  contracts: ContractData[];
  skills: SkillTrackData[];
  maintenance: MaintenanceTaskData[];
  /** file d’attente courante (détail : ordre, criticité, report…) */
  queue?: AdminQueueItem[];
  /** quêtes planifiées dans l'agenda (jour + créneau), pour l'onglet Planning */
  schedule?: ScheduledEntry[];
  /** état du simulateur de vie (lifesim), si présent */
  life?: LifeSave;
  /** bonus de bloc du conseil (AllianceSystem), 0 hors partie. */
  blocBonus?: number;
  /** phase courante du cycle jour/nuit (runtime, non persistée) */
  phase?: DayPhase;
  /** progression de la journée 0-1 (runtime) */
  dayProgress?: number;
}

export interface AdminMeta {
  buildingName: string;
  day: number;
  best: number;
  speed: number;
  gameOver: boolean;
  paused: boolean;
  queueCount: number;
  phase: DayPhase | null;
  dayProgress: number;
}

export interface AdminGauge {
  id: string;
  icon: string;
  label: string;
  value: string;
  /** remplissage 0-100, null si pas de barre */
  fill: number | null;
  critical: boolean;
  tier?: BuildingTier;
}

export interface AdminQuestRow {
  id: string;
  title: string;
  resident: string;
  apartment: string;
  mystery: boolean;
  caseId: string;
  when: string;
  urgence: number | null;
  ap: number;
  chain: string;
  involves: string;
  maintenance: string;
  specialist: string;
  spawnedToday: boolean;
  arcStarted: boolean;
  inQueue: boolean;
}

export interface AdminCouncilProposalRow extends CouncilProposalData {
  owned: boolean;
  /** nom du voisin qui porte la proposition (champ sponsor), null sinon */
  sponsorName: string | null;
}

export interface AdminExclusionRow {
  id: string;
  name: string;
  liked: number;
}

export interface AdminCouncilSection {
  day: number;
  interval: number;
  lastMeetingDay: number;
  meetingsHeld: number;
  nextMeetingDay: number;
  meetingDue: boolean;
  escalationFactor: number;
  dailyIncome: number;
  avgTrust: number;
  blocBonus: number;
  voteChance: number;
  proposals: AdminCouncilProposalRow[];
  ownedRules: string[];
  ownedImprovements: string[];
  /** voisins détestés (amitié <= 0) : exclusion soumise au vote de la réunion */
  exclusions: AdminExclusionRow[];
}

export interface AdminResidentRow {
  id: string;
  name: string;
  apartment: string;
  trust: number;
  trustLabel: string;
  morale: number;
  moraleLabel: string;
  liked: number;
  likedLabel: string;
  /** baseline sociale (affinités + alliances), cible de la dérive quotidienne de "aimé" */
  baseline: number;
  status: ApartmentStatus;
  daysLeft: number | null;
  tone: string;
}

export interface AdminApartmentRow {
  label: string;
  resident: string;
  status: ApartmentStatus;
  daysLeft: number | null;
}

export interface AdminPoolResidentRow {
  id: string;
  name: string;
  /** true s’il occupe déjà un appartement de l’immeuble */
  installed: boolean;
  apartment: string;
}

export interface AdminActiveContract {
  id: string;
  title: string;
  progress: number;
  target: { type: string; value: number };
  rewardMoney: number;
  rewardReputation: number;
}

export interface AdminContractInfo {
  offered: string[];
  active: AdminActiveContract | null;
}

export interface AdminCaseRow {
  id: string;
  questId: string;
  clueCount: number;
  suspects: number;
  money: number;
  reputation: number;
}

export interface AdminAreaRow {
  id: string;
  name: string;
  condition: number;
  needsInspection: boolean;
}

export interface AdminSpecialistRow {
  kind: SpecialistKind;
  tier: SpecialistTier;
  arrivalDay: number;
  questId?: string;
}

export interface AdminSkillRow {
  id: XpTrack;
  name: string;
  icon: string;
  level: number;
  xp: number;
  nextXp: number | null;
  nextLabel: string | null;
}

export interface AdminAllianceRow {
  pair: string;
  value: number;
}

export interface AdminMiscSection {
  residents: AdminResidentRow[];
  apartments: AdminApartmentRow[];
  poolResidents: AdminPoolResidentRow[];
  cases: AdminCaseRow[];
  areas: AdminAreaRow[];
  specialists: AdminSpecialistRow[];
  clues: string[];
  skills: AdminSkillRow[];
  freeSkillUsedToday: boolean;
  contract: AdminContractInfo;
  alliances: AdminAllianceRow[];
  maintenance: MaintenanceTaskData[];
  maintenanceDone: number;
  maintenanceMax: number;
  loan: { remaining: number; perDay: number } | null;
}

export interface AdminViewModel {
  meta: AdminMeta;
  gauges: AdminGauge[];
  /** catalogue principal (public/data/quests/) */
  quests: AdminQuestRow[];
  /** quêtes personnelles des résidents du pool */
  poolQuests: AdminQuestRow[];
  /** file d’attente courante */
  queue: AdminQueueItem[];
  arcs: { started: string[]; today: Record<string, number> };
  council: AdminCouncilSection;
  /** visualisateur de personnages : un fiche par personnage (résidents + pool) */
  characters: AdminCharacterRow[];
  misc: AdminMiscSection;
  planning: AdminPlanningSection;
}

const GAUGE_CRITICAL = 20;

export class AdminStats {
  /** Snapshot depuis l’état live du gestionnaire (partie en cours / pause). */
  static snapshotFromManager(gm: GameManager, best: number): AdminSnapshot {
    return {
      money: gm.money,
      reputation: gm.reputation,
      day: gm.day,
      questsResolved: gm.questsResolved,
      investigationsResolved: gm.investigationsResolved,
      actionPoints: gm.actionPoints,
      commonAreas: { ...gm.commonAreas },
      trust: { ...gm.trust },
      morale: { ...gm.morale },
      liked: { ...gm.liked },
      council: { ...gm.council, owned: [...gm.council.owned] },
      clues: [...gm.clues],
      skills: { ...gm.skills },
      loan: gm.loan ? { ...gm.loan } : null,
      apartments: { ...gm.apartments },
      contractOffered: [...gm.contract.offered],
      contractActive: gm.contract.active ? { ...gm.contract.active } : null,
      alliances: { ...gm.alliances },
      specialists: gm.specialists.map((s) => ({ ...s })),
      questSpawnedOn: { ...gm.questSpawnedOn },
      arcsStarted: [...gm.arcsStarted],
      arcToday: { ...gm.arcToday },
      maintenanceDoneToday: gm.maintenanceDoneToday,
      freeSkillUsedDay: gm.freeSkillUsedDay,
      buildingLevel: gm.buildingLevel,
      cleanliness: gm.cleanliness,
      schedule: gm.schedule.map((e) => ({ ...e })),
      life: {
        residents: Object.fromEntries(Object.entries(gm.life.residents).map(([k, v]) => [k, { ...v }])),
        building: { ...gm.life.building, noise: { ...gm.life.building.noise } }
      },
      best,
      speed: gm.speed,
      gameOver: gm.gameOver,
      paused: gm.paused
    };
  }

  /** Snapshot depuis une sauvegarde (écran titre) ; valeurs par défaut si aucune save. */
  static snapshotFromSave(save: SaveData | null, best: number): AdminSnapshot {
    const day = save?.day ?? 1;
    const buildingLevel = save?.buildingLevel ?? GameRules.migratedLevel(save?.apartments ?? {}, 2);
    return {
      money: save?.money ?? CONFIG.startMoney,
      reputation: save?.reputation ?? CONFIG.startReputation,
      day,
      questsResolved: save?.questsResolved ?? 0,
      investigationsResolved: 0,
      actionPoints: save?.actionPoints ?? CONFIG.actionPointsPerDay,
      commonAreas: save?.commonAreas ? { ...save.commonAreas } : {},
      trust: save?.trust ? { ...save.trust } : {},
      morale: save?.morale ? { ...save.morale } : {},
      liked: save?.liked ? { ...save.liked } : {},
      council: save?.council
        ? {
            lastMeetingDay: save.council.lastMeetingDay ?? 0,
            owned: [...(save.council.owned ?? [])],
            meetingsHeld: save.council.meetingsHeld ?? 0
          }
        : { lastMeetingDay: 0, owned: [], meetingsHeld: 0 },
      clues: save?.clues ? [...save.clues] : [],
      skills: save?.skills
        ? { bricolage: save.skills.bricolage ?? 0, mediation: save.skills.mediation ?? 0, enquete: save.skills.enquete ?? 0 }
        : { bricolage: 0, mediation: 0, enquete: 0 },
      loan: save?.loan ?? null,
      apartments: save?.apartments ? { ...save.apartments } : {},
      contractOffered: save?.contract ? [...(save.contract.offered ?? [])] : [],
      contractActive: save?.contract?.active ? { ...save.contract.active } : null,
      alliances: save?.alliances ? { ...save.alliances } : {},
      specialists: save?.specialists ? save.specialists.map((s) => ({ ...s })) : [],
      questSpawnedOn: save?.questSpawnedOn ? { ...save.questSpawnedOn } : {},
      arcsStarted: save?.arcsStarted ? [...save.arcsStarted] : [],
      arcToday: save?.arcToday ? { ...save.arcToday } : {},
      maintenanceDoneToday: save?.maintenanceDay === day ? save?.maintenanceDoneToday ?? 0 : 0,
      freeSkillUsedDay: save?.freeSkillUsedDay ?? 0,
      buildingLevel,
      cleanliness: GameRules.clampClean(save?.cleanliness ?? CONFIG.cleanlinessStart, buildingLevel),
      schedule: save?.schedule ? save.schedule.map((e) => ({ ...e })) : [],
      life: save?.life
        ? {
            residents: Object.fromEntries(Object.entries(save.life.residents ?? {}).map(([k, v]) => [k, { ...v }])),
            building: { ...LifeRules.defaultBuildingLife(), ...save.life.building, noise: { ...(save.life.building?.noise ?? {}) } }
          }
        : { residents: {}, building: LifeRules.defaultBuildingLife() },
      best,
      speed: 1,
      gameOver: false,
      paused: false
    };
  }

  private static allResidents(data: AdminData): ResidentData[] {
    return [...data.residents, ...(data.poolResidents ?? [])];
  }

  private static apartmentLabelOf(resident: ResidentData | undefined, columns: number): string {
    if (!resident) return '—';
    if (resident.apartment < 0) return 'pool';
    const col = Math.max(1, columns || 1);
    return GameRules.apartmentLabel(Math.floor(resident.apartment / col), resident.apartment % col);
  }

  /** Toutes les jauges et compteurs de la partie. */
  static gauges(snap: AdminSnapshot, data: AdminData): AdminGauge[] {
    const upkeep = GameRules.buildingUpkeep(snap.commonAreas);
    const tier = GameRules.buildingTier(snap.reputation, snap.day, snap.questsResolved);
    const calmOwned = data.councilProposals.filter((p) => p.calm && snap.council.owned.includes(p.id)).length;
    const escalation = GameRules.escalationFactor(calmOwned);
    const apMax = CONFIG.actionPointsPerDay;
    const maintMax = CONFIG.maintenanceMaxPerDay;
    const usedToday = CONFIG.planningSlots.reduce((s, sl) => s + GameRules.hoursUsedInSlot(snap.schedule, snap.day, sl.id), 0);
    const totalToday = CONFIG.planningSlots.reduce((s, sl) => s + sl.hours, 0);
    const moraleVals = data.residents.map((r) => snap.morale[r.id] ?? CONFIG.gaugeStart);
    const likedVals = data.residents.map((r) => snap.liked[r.id] ?? CONFIG.gaugeStart);
    const avg = (vals: number[]): { avg: number; min: number } =>
      vals.length ? { avg: Math.round(vals.reduce((s, v) => s + v, 0) / vals.length), min: Math.min(...vals) } : { avg: 0, min: 100 };
    const morale = avg(moraleVals);
    const liked = avg(likedVals);
    const rows: AdminGauge[] = [
      { id: 'money', icon: '💰', label: 'Argent', value: String(snap.money), fill: snap.money, critical: snap.money < GAUGE_CRITICAL },
      { id: 'reputation', icon: '⭐', label: 'Réputation', value: String(snap.reputation), fill: snap.reputation, critical: snap.reputation < GAUGE_CRITICAL },
      { id: 'upkeep', icon: '🧹', label: 'Entretien de l’immeuble', value: String(upkeep), fill: upkeep, critical: upkeep < GAUGE_CRITICAL },
      {
        id: 'maintenance', icon: '🔧', label: 'Entretien traité aujourd’hui',
        value: snap.maintenanceDoneToday + '/' + maintMax,
        fill: Math.round((snap.maintenanceDoneToday / maintMax) * 100), critical: snap.maintenanceDoneToday >= maintMax
      },
      {
        id: 'ap', icon: '⚡', label: 'Points d’action', value: snap.actionPoints + '/' + apMax,
        fill: Math.round((snap.actionPoints / apMax) * 100), critical: snap.actionPoints <= 3
      },
      {
        id: 'planning', icon: '📅', label: 'Emploi du temps aujourd’hui',
        value: usedToday + '/' + totalToday + 'h',
        fill: totalToday ? Math.round((usedToday / totalToday) * 100) : null, critical: totalToday - usedToday <= 0
      },
      {
        id: 'moraleAvg', icon: '😊', label: 'Moral moyen des voisins', value: String(morale.avg),
        fill: moraleVals.length ? morale.avg : null, critical: morale.min < GAUGE_CRITICAL
      },
      {
        id: 'likedAvg', icon: '🫶', label: 'Amitié moyenne (vote d’exclusion si 0)', value: String(liked.avg),
        fill: likedVals.length ? liked.avg : null, critical: liked.min < GAUGE_CRITICAL
      },
      { id: 'day', icon: '📅', label: 'Jour', value: 'J' + snap.day, fill: null, critical: false },
      { id: 'tier', icon: '🏢', label: 'Palier de l’immeuble', value: String(tier), fill: Math.round((tier / 3) * 100), critical: tier === 0, tier },
      {
        id: 'level', icon: '🏢', label: 'Niveau de l’immeuble',
        value: snap.buildingLevel + ' · ' + GameRules.levelName(snap.buildingLevel),
        fill: Math.round((snap.buildingLevel / CONFIG.buildingMaxLevel) * 100), critical: snap.buildingLevel <= 1
      },
      {
        id: 'clean', icon: '🧹', label: 'Propreté de l’immeuble',
        value: snap.cleanliness + '/' + GameRules.maxCleanForLevel(snap.buildingLevel),
        fill: Math.round((snap.cleanliness / Math.max(1, GameRules.maxCleanForLevel(snap.buildingLevel))) * 100),
        critical: GameRules.isInsalubrious(snap.cleanliness)
      },
      { id: 'escalation', icon: '📈', label: 'Escalade des doléances', value: '×' + escalation.toFixed(2), fill: Math.round((1 - escalation) * 100), critical: escalation >= 1 },
      { id: 'questsResolved', icon: '🎯', label: 'Quêtes résolues', value: String(snap.questsResolved), fill: null, critical: false },
      { id: 'investigations', icon: '🔍', label: 'Enquêtes résolues', value: String(snap.investigationsResolved), fill: null, critical: false },
      { id: 'clues', icon: '🕵️', label: 'Indices recueillis', value: String(snap.clues.length), fill: null, critical: false },
      {
        id: 'loan', icon: '💳', label: 'Crédit bancaire',
        value: snap.loan ? snap.loan.remaining + ' 💰 à rembourser (' + snap.loan.perDay + '/jour)' : 'Aucun',
        fill: null, critical: false
      },
      { id: 'best', icon: '🏆', label: 'Record (jours)', value: String(snap.best), fill: null, critical: false }
    ];
    if (snap.life) {
      const noiseAvg = LifeRules.avgNoise(snap.life.building.noise);
      rows.push(
        { id: 'lifeLabel', icon: '🏷️', label: 'Label de l’immeuble', value: LifeRules.labelText(snap.life.building.label) + ' (' + Math.round(snap.life.building.score) + ')', fill: Math.round(snap.life.building.score), critical: snap.life.building.label === 'taudis' },
        { id: 'lifeSecurity', icon: '🛡️', label: 'Sécurité', value: String(Math.round(snap.life.building.security)), fill: Math.round(snap.life.building.security), critical: snap.life.building.security < 30 },
        { id: 'lifeNoise', icon: '🔊', label: 'Bruit moyen', value: String(Math.round(noiseAvg)), fill: null, critical: noiseAvg > 70 }
      );
    }
    return rows;
  }

  private static mapQuests(list: QuestData[], data: AdminData, snap: AdminSnapshot): AdminQuestRow[] {
    const queue = new Set((data.queue ?? []).map((q) => q.id));
    const all = AdminStats.allResidents(data);
    return list.map((q) => {
      const resident = all.find((r) => r.id === q.residentId);
      return {
        id: q.id,
        title: q.part && q.parts ? 'Partie ' + q.part + '/' + q.parts + ' · ' + q.title : q.title,
        resident: resident?.name ?? q.residentId,
        apartment: AdminStats.apartmentLabelOf(resident, data.columns),
        mystery: q.mystery,
        caseId: q.caseId ?? '',
        when: q.when === 'day' ? 'jour' : q.when === 'night' ? 'nuit' : '—',
        urgence: q.urgence ?? null,
        ap: GameRules.questApCost(q),
        chain: q.chain ? q.chain + (q.part && q.parts ? ' — partie ' + q.part + '/' + q.parts : '') : '',
        involves: q.involves ?? '',
        maintenance: q.maintenance ?? '',
        specialist: q.specialist ?? '',
        spawnedToday: GameRules.questSpawnedOnDay(snap.questSpawnedOn, q.id, snap.day),
        arcStarted: GameRules.chainStarted(q.chain, snap.arcsStarted),
        inQueue: queue.has(q.id)
      };
    });
  }

  /** Toutes les quêtes du catalogue principal, avec métadonnées et état courant. */
  static questRows(data: AdminData, snap: AdminSnapshot): AdminQuestRow[] {
    return AdminStats.mapQuests(data.quests, data, snap);
  }

  /** Quêtes personnelles des résidents du pool (spawnables dès leur arrivée). */
  static poolQuestRows(data: AdminData, snap: AdminSnapshot): AdminQuestRow[] {
    return AdminStats.mapQuests(data.poolResidentQuests ?? [], data, snap);
  }

  /** Tout ce qui touche au conseil syndical : réunions, votes, sponsors, exclusions, adoptées ou non. */
  static councilSection(snap: AdminSnapshot, data: AdminData): AdminCouncilSection {
    const owned = snap.council.owned;
    const all = AdminStats.allResidents(data);
    const calmOwned = data.councilProposals.filter((p) => p.calm && owned.includes(p.id)).length;
    const avgTrust = data.residents.length
      ? data.residents.reduce((s, r) => s + (snap.trust[r.id] ?? 0), 0) / data.residents.length
      : 0;
    const blocBonus = data.blocBonus ?? 0;
    return {
      day: snap.day,
      interval: CONFIG.councilInterval,
      lastMeetingDay: snap.council.lastMeetingDay,
      meetingsHeld: snap.council.meetingsHeld,
      nextMeetingDay: GameRules.nextCouncilDay(snap.day),
      meetingDue: GameRules.isCouncilDay(snap.day) && snap.council.lastMeetingDay < snap.day,
      escalationFactor: GameRules.escalationFactor(calmOwned),
      dailyIncome: GameRules.councilDailyIncome(data.councilProposals, owned),
      avgTrust,
      blocBonus,
      voteChance: GameRules.councilVoteChance(snap.reputation, avgTrust, blocBonus),
      proposals: data.councilProposals.map((p) => ({
        ...p,
        owned: owned.includes(p.id),
        sponsorName: p.sponsor ? all.find((r) => r.id === p.sponsor)?.name ?? p.sponsor : null
      })),
      ownedRules: data.councilProposals.filter((p) => p.kind === 'rule' && owned.includes(p.id)).map((p) => p.id),
      ownedImprovements: data.councilProposals.filter((p) => p.kind === 'improvement' && owned.includes(p.id)).map((p) => p.id),
      exclusions: data.residents
        .map((r) => ({ id: r.id, name: r.name, liked: snap.liked[r.id] ?? CONFIG.gaugeStart }))
        .filter((r) => r.liked <= 0)
    };
  }

  /** Tous les autres éléments : résidents, appartements, pool, cas, parties communes… */
  static miscSection(snap: AdminSnapshot, data: AdminData): AdminMiscSection {
    const all = AdminStats.allResidents(data);
    const cols = Math.max(1, data.columns || 1);
    const floors = Math.max(1, data.floors || 1);
    const activeDef = snap.contractActive ? data.contracts.find((c) => c.id === snap.contractActive!.id) : undefined;
    return {
      residents: data.residents.map((r) => {
        const trust = snap.trust[r.id] ?? 0;
        const morale = snap.morale[r.id] ?? CONFIG.gaugeStart;
        const liked = snap.liked[r.id] ?? CONFIG.gaugeStart;
        const others = data.residents.filter((x) => x.id !== r.id);
        return {
          id: r.id,
          name: r.name,
          apartment: AdminStats.apartmentLabelOf(r, data.columns),
          trust,
          trustLabel: GameRules.trustLabel(trust),
          morale,
          moraleLabel: GameRules.moraleLabel(morale),
          liked,
          likedLabel: GameRules.likedLabel(liked),
          baseline: GameRules.socialBaseline(r, others, snap.alliances, cols),
          status: snap.apartments[String(r.apartment)]?.status ?? 'present',
          daysLeft: snap.apartments[String(r.apartment)]?.daysLeft ?? null,
          tone: r.tone ?? 'normal'
        };
      }),
      apartments: Array.from({ length: cols * floors }, (_, i) => {
        const resident = all.find((r) => r.apartment === i);
        const st = snap.apartments[String(i)];
        return {
          label: GameRules.apartmentLabel(Math.floor(i / cols), i % cols),
          resident: resident?.name ?? '—',
          status: st?.status ?? 'present',
          daysLeft: st?.daysLeft ?? null
        };
      }),
      poolResidents: (data.poolResidents ?? []).map((r) => {
        const installed = data.residents.find((x) => x.id === r.id);
        return {
          id: r.id,
          name: r.name,
          installed: !!installed,
          apartment: installed ? AdminStats.apartmentLabelOf(installed, data.columns) : 'pool'
        };
      }),
      cases: data.cases.map((c) => ({
        id: c.id,
        questId: c.questId,
        clueCount: c.clues.length,
        suspects: c.suspects.length,
        money: c.money,
        reputation: c.reputation
      })),
      areas: data.commonAreas.map((a) => {
        const condition = snap.commonAreas[a.id] ?? a.condition;
        return { id: a.id, name: a.name, condition, needsInspection: GameRules.commonNeedsInspection(condition) };
      }),
      specialists: [...snap.specialists]
        .sort((a, b) => a.arrivalDay - b.arrivalDay)
        .map((s) => ({ kind: s.kind, tier: s.tier ?? 'standard', arrivalDay: s.arrivalDay, questId: s.questId })),
      clues: [...snap.clues],
      skills: data.skills.map((t) => {
        const xp = snap.skills[t.id] ?? 0;
        const level = GameRules.skillLevel(xp);
        const next = t.levels[level] ?? null;
        return { id: t.id, name: t.name, icon: t.icon, level, xp, nextXp: next ? next.xp : null, nextLabel: next ? next.label : null };
      }),
      freeSkillUsedToday: snap.freeSkillUsedDay === snap.day,
      contract: {
        offered: [...snap.contractOffered],
        active: snap.contractActive && activeDef
          ? {
              id: activeDef.id,
              title: activeDef.title,
              progress: snap.contractActive.progress,
              target: activeDef.target,
              rewardMoney: activeDef.rewardMoney,
              rewardReputation: activeDef.rewardReputation
            }
          : null
      },
      alliances: Object.entries(snap.alliances).map(([pair, value]) => ({ pair: pair.replace('|', ' ↔ '), value })),
      maintenance: data.maintenance,
      maintenanceDone: snap.maintenanceDoneToday,
      maintenanceMax: CONFIG.maintenanceMaxPerDay,
      loan: snap.loan ? { ...snap.loan } : null
    };
  }

  /** Visualisateur de personnages (résidents installés + pool) — voir core/AdminCharacters. */
  static characterRows(snap: AdminSnapshot, data: AdminData): AdminCharacterRow[] {
    return AdminCharacters.characterRows(snap, data);
  }

  static build(snap: AdminSnapshot, data: AdminData): AdminViewModel {
    return {
      meta: {
        buildingName: data.buildingName,
        day: snap.day,
        best: snap.best,
        speed: snap.speed,
        gameOver: snap.gameOver,
        paused: snap.paused,
        queueCount: data.queue?.length ?? 0,
        phase: data.phase ?? null,
        dayProgress: data.dayProgress ?? 0
      },
      gauges: AdminStats.gauges(snap, data),
      quests: AdminStats.questRows(data, snap),
      poolQuests: AdminStats.poolQuestRows(data, snap),
      queue: data.queue ?? [],
      arcs: { started: [...snap.arcsStarted], today: { ...snap.arcToday } },
      council: AdminStats.councilSection(snap, data),
      characters: AdminCharacters.characterRows(snap, data),
      misc: AdminStats.miscSection(snap, data),
      planning: buildPlanningSection(snap.schedule, snap.day, data, snap.specialists)
    };
  }
}
