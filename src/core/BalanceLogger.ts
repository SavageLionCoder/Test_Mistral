import { CONFIG } from './GameConfig';
import { GameRules } from './GameRules';
import { LifeRules } from './LifeRules';
import type { GameManager } from './GameManager';
import type { DayPhase } from './TimeSystem';

export interface BalanceStateSnap {
  money: number;
  rep: number;
  upkeep: number;
  clean: number;
  lvl: number;
  tier: number;
  queueLen: number;
  schedLen: number;
  todayHours: number;
  overdueLen: number;
}

export interface ResidentBalanceSnap {
  apt: string;
  id: string;
  name: string;
  status: string;
  trust: number;
  morale: number;
  liked: number;
  rest: number;
  career: number;
  warnings: number;
  infested: boolean;
  shadyVisits: number;
  rentToday: number;
}

export interface BuildingBalance360 {
  day: number;
  level: number;
  tier: number;
  label: string;
  security: number;
  avgNoise: number;
  floorsUnlocked: number;
  clean: number;
  cleanMax: number;
  commonAreas: Record<string, number>;
  councilOwned: string[];
  activeContract: { id: string; progress: number; weekStart: number } | null;
  skills: Record<string, { xp: number; level: number }>;
  specialistsPending: { kind: string; arrivalDay: number; tier?: string; questId?: string }[];
  loanRemaining: number;
  todayHoursUsed: number;
  dailyCapacityHours: number;
  overdueCount: number;
  residents: ResidentBalanceSnap[];
}

export interface BalanceEvent {
  t: number;
  day: number;
  hour: string;
  phase: DayPhase;
  type: string;
  detail?: Record<string, unknown>;
  state: BalanceStateSnap;
}

export interface BalanceReport {
  schema: 'le-concierge-balance-log/v2';
  aiInstructions: string;
  session: {
    startedAt: string;
    endedAt: string;
    realDurationSec: number;
    daysPlayed: { from: number; to: number; count: number };
  };
  configSnapshot: Record<string, unknown>;
  initialState: BalanceStateSnap;
  finalState: BalanceStateSnap;
  initialBuilding360: BuildingBalance360;
  finalBuilding360: BuildingBalance360;
  balanceMetrics: {
    netDeltas: { money: number; reputation: number; cleanliness: number; upkeep: number };
    perDayAvg: { moneyPerDay: number; repPerDay: number; questsResolvedPerDay: number };
    extrema: {
      minMoney: number;
      maxMoney: number;
      minRep: number;
      maxRep: number;
      minUpkeep: number;
      minClean: number;
    };
    quests: {
      spawned: number;
      resolved: number;
      planned: number;
      unscheduled: number;
      postponed: number;
      refused: number;
      escalated: number;
      selfDone: number;
    };
    choiceDistribution: {
      freeChoicesPicked: number;
      paidChoicesPicked: number;
      negativeChoicesPicked: number;
      selfDonePicked: number;
      passiveZeroHourPicked: number;
    };
    schedulePressure: {
      dailyCapacityHours: number;
      peakQueueLen: number;
      peakSchedLen: number;
      peakDayHoursBooked: number;
    };
    economy: {
      earnedFromQuests: number;
      spentOnQuests: number;
      spentOnSpecialists: number;
      spentOnCouncil: number;
      loansTaken: number;
    };
    actions: {
      rounds: number;
      investigationsStarted: number;
      investigationsWon: number;
      investigationsLost: number;
      specialistsCalled: number;
      councilProposed: number;
      councilAdopted: number;
      contractsCompleted: number;
    };
  };
  events: BalanceEvent[];
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function dailyCapacity(): number {
  return CONFIG.planningSlots.reduce((sum, s) => sum + s.hours, 0);
}

export class BalanceLogger {
  private active = false;
  private startedMs = 0;
  private startedAt = '';
  private startDay = 1;
  private initialState!: BalanceStateSnap;
  private initialBuilding360!: BuildingBalance360;
  private events: BalanceEvent[] = [];

  private minMoney = Infinity;
  private maxMoney = -Infinity;
  private minRep = Infinity;
  private maxRep = -Infinity;
  private minUpkeep = Infinity;
  private minClean = Infinity;
  private peakQueueLen = 0;
  private peakSchedLen = 0;
  private peakDayHoursBooked = 0;

  private quests = {
    spawned: 0,
    resolved: 0,
    planned: 0,
    unscheduled: 0,
    postponed: 0,
    refused: 0,
    escalated: 0,
    selfDone: 0
  };
  private choiceDist = {
    freeChoicesPicked: 0,
    paidChoicesPicked: 0,
    negativeChoicesPicked: 0,
    selfDonePicked: 0,
    passiveZeroHourPicked: 0
  };
  private economy = {
    earnedFromQuests: 0,
    spentOnQuests: 0,
    spentOnSpecialists: 0,
    spentOnCouncil: 0,
    loansTaken: 0
  };
  private actions = {
    rounds: 0,
    investigationsStarted: 0,
    investigationsWon: 0,
    investigationsLost: 0,
    specialistsCalled: 0,
    councilProposed: 0,
    councilAdopted: 0,
    contractsCompleted: 0
  };

  isRecording(): boolean {
    return this.active;
  }

  get eventCount(): number {
    return this.events.length;
  }

  static snapshot(gm: GameManager, queueLen: number): BalanceStateSnap {
    const todayHours = gm.schedule.filter((e) => e.day === gm.day).reduce((s, e) => s + e.hours, 0);
    const overdueLen = gm.schedule.filter((e) => e.day < gm.day).length;
    return {
      money: gm.money,
      rep: gm.reputation,
      upkeep: GameRules.buildingUpkeep(gm.commonAreas),
      clean: gm.cleanliness,
      lvl: gm.buildingLevel,
      tier: gm.getBuildingTier(),
      queueLen,
      schedLen: gm.schedule.length,
      todayHours,
      overdueLen
    };
  }

  static snapshot360(gm: GameManager): BuildingBalance360 {
    const cols = gm.building?.columns || 2;
    const floors = gm.building?.floors || 4;
    const todayHoursUsed = gm.schedule.filter((e) => e.day === gm.day).reduce((s, e) => s + e.hours, 0);
    const overdueCount = gm.schedule.filter((e) => e.day < gm.day).length;
    const skills: Record<string, { xp: number; level: number }> = {};
    for (const track of ['bricolage', 'mediation', 'enquete'] as const) {
      const xp = GameRules.skillXp(gm.skills, track);
      skills[track] = { xp, level: GameRules.skillLevel(xp) };
    }
    const residents: ResidentBalanceSnap[] = (gm.residents ?? []).map((r) => {
      const status = gm.getApartmentStatus(r.apartment);
      const trust = gm.getTrust(r.id);
      const life = gm.getResidentLife(r.id);
      const baseRent = LifeRules.rentForResident(r, life);
      return {
        apt: GameRules.apartmentLabel(Math.floor(r.apartment / cols), r.apartment % cols),
        id: r.id,
        name: r.name,
        status,
        trust,
        morale: Math.round(gm.getMorale(r.id)),
        liked: Math.round(gm.getLiked(r.id)),
        rest: Math.round(life.rest),
        career: life.career,
        warnings: life.warnings,
        infested: life.infested,
        shadyVisits: life.shadyVisits,
        rentToday: GameRules.rentFor(status, trust, baseRent)
      };
    });
    return {
      day: gm.day,
      level: gm.buildingLevel,
      tier: gm.getBuildingTier(),
      label: gm.life.building.label,
      security: Math.round(gm.life.building.security),
      avgNoise: Math.round(LifeRules.avgNoise(gm.life.building.noise)),
      floorsUnlocked: GameRules.unlockedFloorCount(gm.buildingLevel, floors),
      clean: gm.cleanliness,
      cleanMax: GameRules.maxCleanForLevel(gm.buildingLevel),
      commonAreas: { ...gm.commonAreas },
      councilOwned: [...gm.council.owned],
      activeContract: gm.contract.active ? { ...gm.contract.active } : null,
      skills,
      specialistsPending: gm.specialists.map((s) => ({ ...s })),
      loanRemaining: gm.loan?.remaining ?? 0,
      todayHoursUsed,
      dailyCapacityHours: dailyCapacity(),
      overdueCount,
      residents
    };
  }

  start(gm: GameManager, queueLen: number, hour: string, phase: DayPhase): void {
    this.active = true;
    this.startedMs = Date.now();
    this.startedAt = new Date(this.startedMs).toISOString();
    this.startDay = gm.day;
    this.events = [];
    this.quests = { spawned: 0, resolved: 0, planned: 0, unscheduled: 0, postponed: 0, refused: 0, escalated: 0, selfDone: 0 };
    this.choiceDist = { freeChoicesPicked: 0, paidChoicesPicked: 0, negativeChoicesPicked: 0, selfDonePicked: 0, passiveZeroHourPicked: 0 };
    this.economy = { earnedFromQuests: 0, spentOnQuests: 0, spentOnSpecialists: 0, spentOnCouncil: 0, loansTaken: 0 };
    this.actions = {
      rounds: 0, investigationsStarted: 0, investigationsWon: 0, investigationsLost: 0,
      specialistsCalled: 0, councilProposed: 0, councilAdopted: 0, contractsCompleted: 0
    };
    const snap = BalanceLogger.snapshot(gm, queueLen);
    this.initialState = snap;
    this.initialBuilding360 = BalanceLogger.snapshot360(gm);
    this.minMoney = this.maxMoney = snap.money;
    this.minRep = this.maxRep = snap.rep;
    this.minUpkeep = snap.upkeep;
    this.minClean = snap.clean;
    this.peakQueueLen = snap.queueLen;
    this.peakSchedLen = snap.schedLen;
    this.peakDayHoursBooked = snap.todayHours;
    this.log('session_start', { speed: gm.speed, paused: gm.paused }, gm, queueLen, hour, phase);
  }

  log(
    type: string,
    detail: Record<string, unknown> | undefined,
    gm: GameManager,
    queueLen: number,
    hour: string,
    phase: DayPhase
  ): void {
    if (!this.active) return;
    const state = BalanceLogger.snapshot(gm, queueLen);
    this.trackExtrema(state);
    this.trackCounters(type, detail);
    this.events.push({
      t: round1((Date.now() - this.startedMs) / 1000),
      day: gm.day,
      hour,
      phase,
      type,
      detail,
      state
    });
  }

  stop(gm: GameManager, queueLen: number, hour: string, phase: DayPhase): BalanceReport {
    this.log('session_stop', { totalEvents: this.events.length + 1 }, gm, queueLen, hour, phase);
    this.active = false;
    const endedMs = Date.now();
    const finalState = BalanceLogger.snapshot(gm, queueLen);
    const finalBuilding360 = BalanceLogger.snapshot360(gm);
    const daysCount = Math.max(1, gm.day - this.startDay + 1);

    return {
      schema: 'le-concierge-balance-log/v2',
      aiInstructions:
        "Analyse 360° de 'Le Concierge' : examine la tension économique (loyers vs charges, coût des choix, spécialistes, conseil, crédit), la distribution des choix utilisateurs face aux choix possibles (options dominantes gratuites vs dilemmes), la pression horaire de l'agenda, l'évolution des compétences, la dynamique des résidents (moral, amitié, confiance, carrière, bruit) et le rythme des quêtes/enquêtes.",
      session: {
        startedAt: this.startedAt,
        endedAt: new Date(endedMs).toISOString(),
        realDurationSec: round1((endedMs - this.startedMs) / 1000),
        daysPlayed: { from: this.startDay, to: gm.day, count: daysCount }
      },
      configSnapshot: {
        dayDuration: CONFIG.dayDuration,
        questInterval: CONFIG.questInterval,
        residentQuestCooldown: CONFIG.residentQuestCooldown,
        maxQueue: CONFIG.maxQueue,
        dailyUpkeep: CONFIG.dailyUpkeep,
        upkeepPerExtraFloor: CONFIG.upkeepPerExtraFloor,
        rentPerApartment: CONFIG.rentPerApartment,
        refuseMalus: CONFIG.refuseMalus,
        unscheduleMalus: CONFIG.unscheduleMalus,
        specialistTiers: CONFIG.specialistTiers,
        skillXpThresholds: CONFIG.skillXpThresholds,
        speedBonusByDelay: CONFIG.speedBonusByDelay,
        planningSlots: CONFIG.planningSlots
      },
      initialState: this.initialState,
      finalState,
      initialBuilding360: this.initialBuilding360,
      finalBuilding360,
      balanceMetrics: {
        netDeltas: {
          money: finalState.money - this.initialState.money,
          reputation: finalState.rep - this.initialState.rep,
          cleanliness: finalState.clean - this.initialState.clean,
          upkeep: finalState.upkeep - this.initialState.upkeep
        },
        perDayAvg: {
          moneyPerDay: round1((finalState.money - this.initialState.money) / daysCount),
          repPerDay: round1((finalState.rep - this.initialState.rep) / daysCount),
          questsResolvedPerDay: round1(this.quests.resolved / daysCount)
        },
        extrema: {
          minMoney: this.minMoney,
          maxMoney: this.maxMoney,
          minRep: this.minRep,
          maxRep: this.maxRep,
          minUpkeep: this.minUpkeep,
          minClean: this.minClean
        },
        quests: { ...this.quests },
        choiceDistribution: { ...this.choiceDist },
        schedulePressure: {
          dailyCapacityHours: dailyCapacity(),
          peakQueueLen: this.peakQueueLen,
          peakSchedLen: this.peakSchedLen,
          peakDayHoursBooked: this.peakDayHoursBooked
        },
        economy: { ...this.economy },
        actions: { ...this.actions }
      },
      events: this.events
    };
  }

  private trackExtrema(s: BalanceStateSnap): void {
    if (s.money < this.minMoney) this.minMoney = s.money;
    if (s.money > this.maxMoney) this.maxMoney = s.money;
    if (s.rep < this.minRep) this.minRep = s.rep;
    if (s.rep > this.maxRep) this.maxRep = s.rep;
    if (s.upkeep < this.minUpkeep) this.minUpkeep = s.upkeep;
    if (s.clean < this.minClean) this.minClean = s.clean;
    if (s.queueLen > this.peakQueueLen) this.peakQueueLen = s.queueLen;
    if (s.schedLen > this.peakSchedLen) this.peakSchedLen = s.schedLen;
    if (s.todayHours > this.peakDayHoursBooked) this.peakDayHoursBooked = s.todayHours;
  }

  private trackCounters(type: string, d?: Record<string, unknown>): void {
    if (type === 'quest_spawned') this.quests.spawned++;
    else if (type === 'quest_resolved') {
      this.quests.resolved++;
      if (d?.selfDone) {
        this.quests.selfDone++;
        this.choiceDist.selfDonePicked++;
      }
      const m = Number(d?.money ?? 0);
      const r = Number(d?.reputation ?? 0);
      const h = Number(d?.hours ?? 0);
      if (m > 0) this.economy.earnedFromQuests += m;
      if (m < 0) {
        this.economy.spentOnQuests += Math.abs(m);
        this.choiceDist.paidChoicesPicked++;
      } else {
        this.choiceDist.freeChoicesPicked++;
      }
      if (r < 0) this.choiceDist.negativeChoicesPicked++;
      if (h === 0) this.choiceDist.passiveZeroHourPicked++;
    } else if (type === 'quest_planned') this.quests.planned++;
    else if (type === 'quest_unscheduled') this.quests.unscheduled++;
    else if (type === 'quest_postponed') this.quests.postponed++;
    else if (type === 'quest_refused') this.quests.refused++;
    else if (type === 'quest_escalated') this.quests.escalated++;
    else if (type === 'investigation_started') this.actions.investigationsStarted++;
    else if (type === 'investigation_resolved') {
      if (d?.success) this.actions.investigationsWon++;
      else this.actions.investigationsLost++;
    } else if (type === 'specialist_called') {
      this.actions.specialistsCalled++;
      this.economy.spentOnSpecialists += Number(d?.cost ?? 0);
    } else if (type === 'loan_taken') this.economy.loansTaken++;
    else if (type === 'council_proposed') {
      this.actions.councilProposed++;
      if (d?.adopted) {
        this.actions.councilAdopted++;
        this.economy.spentOnCouncil += Number(d?.cost ?? 0);
      }
    } else if (type === 'contract_completed') this.actions.contractsCompleted++;
  }
}
