import { CONFIG } from './GameConfig';
import { GameRules } from './GameRules';
import type { GameManager } from './GameManager';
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
  council: CouncilSave;
  clues: string[];
  skills: Record<XpTrack, number>;
  loan: { remaining: number; perDay: number } | null;
  apartments: Record<string, ApartmentSave>;
  contractOffered: string[];
  contractActiveId: string | null;
  alliances: Record<string, number>;
  specialists: SpecialistSave[];
  questSpawnedOn: Record<string, number>;
  arcsStarted: string[];
  best: number;
  speed: number;
  gameOver: boolean;
}

/** Données du jeu (JSON chargés) + contexte d’affichage. */
export interface AdminData {
  buildingName: string;
  columns: number;
  quests: QuestData[];
  residents: ResidentData[];
  cases: CaseData[];
  councilProposals: CouncilProposalData[];
  commonAreas: CommonAreaData[];
  contracts: ContractData[];
  skills: SkillTrackData[];
  maintenance: MaintenanceTaskData[];
  /** ids des quêtes actuellement en file d’attente. */
  queueIds?: string[];
  /** bonus de bloc du conseil (AllianceSystem), 0 hors partie. */
  blocBonus?: number;
}

export interface AdminMeta {
  buildingName: string;
  day: number;
  best: number;
  speed: number;
  gameOver: boolean;
  queueCount: number;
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
}

export interface AdminCouncilSection {
  day: number;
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
}

export interface AdminResidentRow {
  id: string;
  name: string;
  apartment: string;
  trust: number;
  trustLabel: string;
  status: ApartmentStatus;
  tone: string;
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
  cases: AdminCaseRow[];
  areas: AdminAreaRow[];
  specialists: AdminSpecialistRow[];
  clues: string[];
  skills: AdminSkillRow[];
  contractOffered: string[];
  contractActive: string | null;
  alliances: AdminAllianceRow[];
  maintenance: MaintenanceTaskData[];
  loan: { remaining: number; perDay: number } | null;
}

export interface AdminViewModel {
  meta: AdminMeta;
  gauges: AdminGauge[];
  quests: AdminQuestRow[];
  council: AdminCouncilSection;
  misc: AdminMiscSection;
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
      council: { ...gm.council, owned: [...gm.council.owned] },
      clues: [...gm.clues],
      skills: { ...gm.skills },
      loan: gm.loan ? { ...gm.loan } : null,
      apartments: { ...gm.apartments },
      contractOffered: [...gm.contract.offered],
      contractActiveId: gm.contract.active?.id ?? null,
      alliances: { ...gm.alliances },
      specialists: gm.specialists.map((s) => ({ ...s })),
      questSpawnedOn: { ...gm.questSpawnedOn },
      arcsStarted: [...gm.arcsStarted],
      best,
      speed: gm.speed,
      gameOver: gm.gameOver
    };
  }

  /** Snapshot depuis une sauvegarde (écran titre) ; valeurs par défaut si aucune save. */
  static snapshotFromSave(save: SaveData | null, best: number): AdminSnapshot {
    return {
      money: save?.money ?? CONFIG.startMoney,
      reputation: save?.reputation ?? CONFIG.startReputation,
      day: save?.day ?? 1,
      questsResolved: save?.questsResolved ?? 0,
      investigationsResolved: 0,
      actionPoints: save?.actionPoints ?? CONFIG.actionPointsPerDay,
      commonAreas: save?.commonAreas ? { ...save.commonAreas } : {},
      trust: save?.trust ? { ...save.trust } : {},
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
      contractActiveId: save?.contract?.active?.id ?? null,
      alliances: save?.alliances ? { ...save.alliances } : {},
      specialists: save?.specialists ? save.specialists.map((s) => ({ ...s })) : [],
      questSpawnedOn: save?.questSpawnedOn ? { ...save.questSpawnedOn } : {},
      arcsStarted: save?.arcsStarted ? [...save.arcsStarted] : [],
      best,
      speed: 1,
      gameOver: false
    };
  }

  private static apartmentLabelOf(resident: ResidentData | undefined, columns: number): string {
    if (!resident) return '—';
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
    return [
      { id: 'money', icon: '💰', label: 'Argent', value: String(snap.money), fill: snap.money, critical: snap.money < GAUGE_CRITICAL },
      { id: 'reputation', icon: '⭐', label: 'Réputation', value: String(snap.reputation), fill: snap.reputation, critical: snap.reputation < GAUGE_CRITICAL },
      { id: 'upkeep', icon: '🧹', label: 'Entretien de l’immeuble', value: String(upkeep), fill: upkeep, critical: upkeep < GAUGE_CRITICAL },
      {
        id: 'ap', icon: '⚡', label: "Points d’action", value: snap.actionPoints + '/' + apMax,
        fill: Math.round((snap.actionPoints / apMax) * 100), critical: snap.actionPoints <= 3
      },
      { id: 'day', icon: '📅', label: 'Jour', value: 'J' + snap.day, fill: null, critical: false },
      { id: 'tier', icon: '🏢', label: "Palier de l’immeuble", value: String(tier), fill: Math.round((tier / 3) * 100), critical: tier === 0, tier },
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
  }

  /** Toutes les quêtes du catalogue, avec métadonnées et état courant. */
  static questRows(data: AdminData, snap: AdminSnapshot): AdminQuestRow[] {
    const queue = new Set(data.queueIds ?? []);
    return data.quests.map((q) => {
      const resident = data.residents.find((r) => r.id === q.residentId);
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

  /** Tout ce qui touche au conseil syndical : réunions, votes, propositions adoptées ou non. */
  static councilSection(snap: AdminSnapshot, data: AdminData): AdminCouncilSection {
    const owned = snap.council.owned;
    const calmOwned = data.councilProposals.filter((p) => p.calm && owned.includes(p.id)).length;
    const avgTrust = data.residents.length
      ? data.residents.reduce((s, r) => s + (snap.trust[r.id] ?? 0), 0) / data.residents.length
      : 0;
    const blocBonus = data.blocBonus ?? 0;
    return {
      day: snap.day,
      lastMeetingDay: snap.council.lastMeetingDay,
      meetingsHeld: snap.council.meetingsHeld,
      nextMeetingDay: GameRules.nextCouncilDay(snap.day),
      meetingDue: GameRules.isCouncilDay(snap.day) && snap.council.lastMeetingDay < snap.day,
      escalationFactor: GameRules.escalationFactor(calmOwned),
      dailyIncome: GameRules.councilDailyIncome(data.councilProposals, owned),
      avgTrust,
      blocBonus,
      voteChance: GameRules.councilVoteChance(snap.reputation, avgTrust, blocBonus),
      proposals: data.councilProposals.map((p) => ({ ...p, owned: owned.includes(p.id) })),
      ownedRules: data.councilProposals.filter((p) => p.kind === 'rule' && owned.includes(p.id)).map((p) => p.id),
      ownedImprovements: data.councilProposals.filter((p) => p.kind === 'improvement' && owned.includes(p.id)).map((p) => p.id)
    };
  }

  /** Tous les autres éléments : résidents, cas, parties communes, spécialistes, compétences… */
  static miscSection(snap: AdminSnapshot, data: AdminData): AdminMiscSection {
    return {
      residents: data.residents.map((r) => {
        const trust = snap.trust[r.id] ?? 0;
        return {
          id: r.id,
          name: r.name,
          apartment: AdminStats.apartmentLabelOf(r, data.columns),
          trust,
          trustLabel: GameRules.trustLabel(trust),
          status: snap.apartments[String(r.apartment)]?.status ?? 'present',
          tone: r.tone ?? 'normal'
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
      contractOffered: [...snap.contractOffered],
      contractActive: snap.contractActiveId,
      alliances: Object.entries(snap.alliances).map(([pair, value]) => ({ pair: pair.replace('|', ' ↔ '), value })),
      maintenance: data.maintenance,
      loan: snap.loan ? { ...snap.loan } : null
    };
  }

  static build(snap: AdminSnapshot, data: AdminData): AdminViewModel {
    return {
      meta: {
        buildingName: data.buildingName,
        day: snap.day,
        best: snap.best,
        speed: snap.speed,
        gameOver: snap.gameOver,
        queueCount: data.queueIds?.length ?? 0
      },
      gauges: AdminStats.gauges(snap, data),
      quests: AdminStats.questRows(data, snap),
      council: AdminStats.councilSection(snap, data),
      misc: AdminStats.miscSection(snap, data)
    };
  }
}
