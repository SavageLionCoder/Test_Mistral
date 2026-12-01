import { CONFIG } from './GameConfig';
import { GameRules } from './GameRules';
import type { GameManager } from './GameManager';
import type { DayPhase } from './TimeSystem';

export interface BalanceStateSnap {
  money: number;
  rep: number;
  upkeep: number;
  clean: number;
  ap: number;
  lvl: number;
  tier: number;
  queueLen: number;
  schedLen: number;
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
  schema: 'le-concierge-balance-log/v1';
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

export class BalanceLogger {
  private active = false;
  private startedMs = 0;
  private startedAt = '';
  private startDay = 1;
  private initialState!: BalanceStateSnap;
  private events: BalanceEvent[] = [];

  private minMoney = Infinity;
  private maxMoney = -Infinity;
  private minRep = Infinity;
  private maxRep = -Infinity;
  private minUpkeep = Infinity;
  private minClean = Infinity;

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
    return {
      money: gm.money,
      rep: gm.reputation,
      upkeep: GameRules.buildingUpkeep(gm.commonAreas),
      clean: gm.cleanliness,
      ap: gm.actionPoints,
      lvl: gm.buildingLevel,
      tier: gm.getBuildingTier(),
      queueLen,
      schedLen: gm.schedule.length
    };
  }

  start(gm: GameManager, queueLen: number, hour: string, phase: DayPhase): void {
    this.active = true;
    this.startedMs = Date.now();
    this.startedAt = new Date(this.startedMs).toISOString();
    this.startDay = gm.day;
    this.events = [];
    this.quests = { spawned: 0, resolved: 0, planned: 0, unscheduled: 0, postponed: 0, refused: 0, escalated: 0, selfDone: 0 };
    this.economy = { earnedFromQuests: 0, spentOnQuests: 0, spentOnSpecialists: 0, spentOnCouncil: 0, loansTaken: 0 };
    this.actions = {
      rounds: 0, investigationsStarted: 0, investigationsWon: 0, investigationsLost: 0,
      specialistsCalled: 0, councilProposed: 0, councilAdopted: 0, contractsCompleted: 0
    };
    const snap = BalanceLogger.snapshot(gm, queueLen);
    this.initialState = snap;
    this.minMoney = this.maxMoney = snap.money;
    this.minRep = this.maxRep = snap.rep;
    this.minUpkeep = snap.upkeep;
    this.minClean = snap.clean;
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
    const daysCount = Math.max(1, gm.day - this.startDay + 1);

    return {
      schema: 'le-concierge-balance-log/v1',
      aiInstructions:
        "Analyse ce journal de gameplay de 'Le Concierge' pour identifier pourquoi le jeu est trop facile ou déséquilibré : examine les gains/dépenses nets par jour, le ratio d'échecs/refus/escalades, la marge des jauges (money, rep, upkeep, clean), la fréquence des doléances et l'impact économique des spécialistes, rondes, loyers et conseils.",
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
        rentPerApartment: CONFIG.rentPerApartment,
        actionPointsPerDay: CONFIG.actionPointsPerDay,
        refuseMalus: CONFIG.refuseMalus,
        unscheduleMalus: CONFIG.unscheduleMalus,
        roundCostAp: CONFIG.roundCostAp,
        roundCostMoney: CONFIG.roundCostMoney,
        roundRestore: CONFIG.roundRestore,
        specialistTiers: CONFIG.specialistTiers,
        speedBonusByDelay: CONFIG.speedBonusByDelay
      },
      initialState: this.initialState,
      finalState,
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
  }

  private trackCounters(type: string, d?: Record<string, unknown>): void {
    if (type === 'quest_spawned') this.quests.spawned++;
    else if (type === 'quest_planned') this.quests.planned++;
    else if (type === 'quest_unscheduled') this.quests.unscheduled++;
    else if (type === 'quest_postponed') this.quests.postponed++;
    else if (type === 'quest_refused') this.quests.refused++;
    else if (type === 'quest_escalated') this.quests.escalated++;
    else if (type === 'quest_resolved') {
      this.quests.resolved++;
      if (d?.selfDone) this.quests.selfDone++;
      const dm = Number(d?.money ?? 0);
      if (dm > 0) this.economy.earnedFromQuests += dm;
      else if (dm < 0) this.economy.spentOnQuests += Math.abs(dm);
    } else if (type === 'specialist_called') {
      this.actions.specialistsCalled++;
      this.economy.spentOnSpecialists += Number(d?.cost ?? 0);
    } else if (type === 'round_done') this.actions.rounds++;
    else if (type === 'loan_taken') this.economy.loansTaken++;
    else if (type === 'investigation_started') this.actions.investigationsStarted++;
    else if (type === 'investigation_resolved') {
      if (d?.success) this.actions.investigationsWon++;
      else this.actions.investigationsLost++;
    } else if (type === 'council_proposed') {
      this.actions.councilProposed++;
      if (d?.adopted) {
        this.actions.councilAdopted++;
        this.economy.spentOnCouncil += Number(d?.cost ?? 0);
      }
    } else if (type === 'contract_completed') this.actions.contractsCompleted++;
  }
}
