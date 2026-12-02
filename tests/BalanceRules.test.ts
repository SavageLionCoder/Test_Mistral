import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { BalanceRules } from '../src/core/BalanceRules';
import { ScheduleTactics } from '../src/core/ScheduleTactics';
import { CONFIG } from '../src/core/GameConfig';
import { GameManager } from '../src/core/GameManager';
import { QuestSystem } from '../src/systems/QuestSystem';
import { ScheduleSystem } from '../src/systems/ScheduleSystem';
import { EconomySystem } from '../src/systems/EconomySystem';
import { CommonAreaSystem } from '../src/systems/CommonAreaSystem';
import { ContractSystem } from '../src/systems/ContractSystem';
import type { Building } from '../src/world/Building';
import type { ContractData, QuestData, ResidentData, ScheduledEntry } from '../src/core/types';

const uiBridgeMock = vi.hoisted(() => ({
  spawnCard: vi.fn(() => null),
  spawnBubble: vi.fn(() => null),
  removeCard: vi.fn(),
  removeBubble: vi.fn(),
  showSheet: vi.fn(),
  hideSheet: vi.fn(),
  showInvestigation: vi.fn(),
  hideInvestigation: vi.fn(),
  toast: vi.fn(),
  floatText: vi.fn(),
  flash: vi.fn()
}));
vi.mock('../src/ui/UiBridge', () => ({
  uiBridge: uiBridgeMock,
  callBridge: (k: keyof typeof uiBridgeMock, ...args: unknown[]) =>
    (uiBridgeMock[k] as (...a: unknown[]) => unknown)(...args)
}));
vi.mock('../src/audio', () => ({
  sfx: { tap: vi.fn(), newQuest: vi.fn(), clue: vi.fn(), success: vi.fn(), win: vi.fn(), error: vi.fn(), gameover: vi.fn() },
  haptic: vi.fn(),
  setSfxEnabled: vi.fn()
}));

const quest = (id: string, extra: Partial<QuestData> = {}): QuestData => ({
  id,
  title: 'T ' + id,
  description: 'd',
  residentId: 'r1',
  mystery: false,
  caseId: '',
  urgence: 1,
  ap: 1,
  choices: [
    { label: 'Bien', money: 0, reputation: 4, result: 'ok' },
    { label: 'Payer', money: -5, reputation: 5, result: 'paye' },
    { label: 'Ignorer', money: 0, reputation: -3, result: 'ko' }
  ],
  ...extra
});

const entry = (questId: string, day: number, slot: ScheduledEntry['slot'], hours: number): ScheduledEntry => ({
  questId,
  day,
  slot,
  hours,
  receivedDay: day
});

function stubLocalStorage(): void {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear()
  });
}

describe('BalanceRules — règles pures v2', () => {
  it('slotClockRemaining : heures entières restantes sur un créneau en cours ou à venir', () => {
    // Matin : 7h–11h (4h)
    expect(BalanceRules.slotClockRemaining(6, 'matin')).toBe(4);
    expect(BalanceRules.slotClockRemaining(7, 'matin')).toBe(4);
    expect(BalanceRules.slotClockRemaining(8, 'matin')).toBe(3);
    expect(BalanceRules.slotClockRemaining(8.9, 'matin')).toBe(2);
    expect(BalanceRules.slotClockRemaining(10, 'matin')).toBe(1);
    expect(BalanceRules.slotClockRemaining(10.5, 'matin')).toBe(0);
    expect(BalanceRules.slotClockRemaining(11, 'matin')).toBe(0);
    // Soir : 19h–21h (2h)
    expect(BalanceRules.slotClockRemaining(19.2, 'soir')).toBe(1);
    expect(BalanceRules.slotClockRemaining(20.5, 'soir')).toBe(0);
  });

  it('slotEffectiveRemaining & canPlanInSlotAt : tient compte du temps restant ET des heures déjà posées', () => {
    const sched = [entry('q1', 1, 'matin', 1)];
    // À 8h sur matin (7h-11h), il reste 3h à l'horloge et 1h déjà prise => 2h planifiables
    expect(BalanceRules.slotEffectiveRemaining(sched, 1, 'matin', 1, 8)).toBe(2);
    expect(BalanceRules.canPlanInSlotAt(sched, 1, 'matin', 2, 1, 8)).toBe(true);
    expect(BalanceRules.canPlanInSlotAt(sched, 1, 'matin', 3, 1, 8)).toBe(false);
    // Demain matin : capacité complète (4h)
    expect(BalanceRules.slotEffectiveRemaining(sched, 2, 'matin', 1, 8)).toBe(4);
    expect(BalanceRules.canPlanInSlotAt(sched, 2, 'matin', 4, 1, 8)).toBe(true);
    // Jour passé : 0
    expect(BalanceRules.canPlanInSlotAt([], 1, 'matin', 1, 2, 8)).toBe(false);
  });

  it('taskRewardMoney : indemnité résidence calibrée (0 si rep <= 0 ou payant non-urgence-3)', () => {
    const q1 = quest('q1', { urgence: 1, hours: 1 });
    expect(BalanceRules.taskRewardMoney(q1, q1.choices[2], { daysDelayed: 0, trust: 0, selfDone: false })).toBe(0);
    expect(BalanceRules.taskRewardMoney(q1, q1.choices[1], { daysDelayed: 0, trust: 0, selfDone: false })).toBe(0);
    // Gratuit 1h urgence 1 jour même => 2 + 1 = 3 F
    expect(BalanceRules.taskRewardMoney(q1, q1.choices[0], { daysDelayed: 0, trust: 0, selfDone: false })).toBe(3);
    // Retardé +1j => 2 F
    expect(BalanceRules.taskRewardMoney(q1, q1.choices[0], { daysDelayed: 1, trust: 0, selfDone: false })).toBe(2);
    // Confiance >= 2 + 2h + urgence 2 + jour même => plafonné à 5 F
    const q2 = quest('q2', { urgence: 2, hours: 2 });
    expect(BalanceRules.taskRewardMoney(q2, q2.choices[0], { daysDelayed: 0, trust: 2, selfDone: false })).toBe(5);
    // Urgence 3 payante => petit dédommagement syndic de 2 F
    const q3 = quest('q3', { urgence: 3, hours: 3 });
    expect(BalanceRules.taskRewardMoney(q3, q3.choices[1], { daysDelayed: 0, trust: 0, selfDone: false })).toBe(2);
    // Entretien parties communes => 2 F (1h) ou 3 F (2h+)
    const m1 = quest('m1', { maintenance: 'hall', hours: 1 });
    const m2 = quest('m2', { maintenance: 'all', hours: 2 });
    expect(BalanceRules.taskRewardMoney(m1, m1.choices[0], { daysDelayed: 0, trust: 0, selfDone: false })).toBe(2);
    expect(BalanceRules.taskRewardMoney(m2, m2.choices[0], { daysDelayed: 0, trust: 0, selfDone: false })).toBe(3);
    // SelfDone => moitié (min 1)
    expect(BalanceRules.taskRewardMoney(q1, q1.choices[0], { daysDelayed: 0, trust: 0, selfDone: true })).toBe(1);
  });

  it('selfDoneRelapseChance : décroît avec le niveau de bricolage jusqu’à 0 % au niv. 3', () => {
    expect(BalanceRules.selfDoneRelapseChance(0)).toBe(0.45);
    expect(BalanceRules.selfDoneRelapseChance(1)).toBe(0.3);
    expect(BalanceRules.selfDoneRelapseChance(2)).toBe(0.15);
    expect(BalanceRules.selfDoneRelapseChance(3)).toBe(0);
    expect(BalanceRules.selfDoneRelapseChance(5)).toBe(0);
  });

  it('perfectDayBonus : +5 F et +2 rép. dès 2 tâches sans refus ni escalade', () => {
    expect(BalanceRules.perfectDayBonus(1, 0, 0)).toBeNull();
    expect(BalanceRules.perfectDayBonus(2, 1, 0)).toBeNull();
    expect(BalanceRules.perfectDayBonus(2, 0, 1)).toBeNull();
    expect(BalanceRules.perfectDayBonus(2, 0, 0)).toEqual({ money: 5, reputation: 2 });
  });

  it('maxVacationsAllowed : 0 au niv. 1 (<= 2 locataires), puis 25 % arrondi (min 1)', () => {
    expect(BalanceRules.maxVacationsAllowed(0)).toBe(0);
    expect(BalanceRules.maxVacationsAllowed(2)).toBe(0);
    expect(BalanceRules.maxVacationsAllowed(3)).toBe(1);
    expect(BalanceRules.maxVacationsAllowed(4)).toBe(1);
    expect(BalanceRules.maxVacationsAllowed(8)).toBe(2);
  });
});

describe('concierge_quests.json — intégrité et sprites', () => {
  it('contient au moins 12 quêtes parties communes valides avec sprites existants', () => {
    const file = path.resolve(process.cwd(), 'public/data/concierge_quests.json');
    const data = JSON.parse(fs.readFileSync(file, 'utf8')) as QuestData[];
    expect(data.length).toBeGreaterThanOrEqual(12);
    const ids = new Set<string>();
    const areas = new Set(['hall', 'paliers', 'cave', 'toit']);
    const specs = new Set(['plombier', 'electricien', 'serrurier', 'detective', 'nettoyage']);
    for (const q of data) {
      expect(ids.has(q.id)).toBe(false);
      ids.add(q.id);
      expect(q.residentId).toBe('');
      expect(q.areaId && areas.has(q.areaId)).toBe(true);
      expect(q.choices.length).toBeGreaterThanOrEqual(2);
      const markerFile = path.resolve(process.cwd(), 'public/sprites/marker_' + (q.marker ?? 'facture') + '.png');
      expect(fs.existsSync(markerFile)).toBe(true);
      if (q.specialist) expect(specs.has(q.specialist)).toBe(true);
    }
  });
});

describe('Intégration v2 — créneau en cours, prime de journée, cooldown mystères, anti-répétition', () => {
  let gm: GameManager;
  let apts: any[];
  let building: Building;
  let qs: QuestSystem;
  let sched: ScheduleSystem;

  beforeEach(() => {
    stubLocalStorage();
    vi.clearAllMocks();
    gm = new GameManager();
    gm.building = {
      columns: 2,
      floors: 4,
      commonAreas: [
        { id: 'hall', name: 'Hall', condition: 80 },
        { id: 'cave', name: 'Cave', condition: 80 }
      ]
    } as any;
    apts = ['r1', 'r2'].map((id, i) => ({
      index: i,
      floor: 0,
      column: i,
      activeQuest: null,
      criticality: 0,
      resident: { id, name: 'Voisin ' + id } as ResidentData,
      residentObj: { setMood: vi.fn() },
      setQuest: vi.fn(async function (this: any, q: any) {
        this.activeQuest = q;
      })
    }));
    building = {
      apartments: apts,
      apartmentOfResident: (id: string) => apts.find((a) => a.resident.id === id) ?? null
    } as unknown as Building;
    qs = new QuestSystem(building);
    sched = new ScheduleSystem(qs);
    qs.scheduler = sched;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('planification sur le créneau en cours (8h sur Matin 7h-11h) + auto-résolution à l’heure de fin', () => {
    const q2h = quest('q2h', { hours: 2 });
    const q4h = quest('q4h', { hours: 4 });
    gm.quests = [q2h, q4h];
    qs.spawnAt(q2h, apts[0]);
    qs.spawnAt(q4h, apts[1]);
    sched.setNow(1, 8); // 3h restantes sur Matin
    expect(sched.plan('q4h', 1, 'matin')).toBe(false); // 4h > 3h restantes
    expect(sched.plan('q2h', 1, 'matin')).toBe(true);
    const e = sched.entryFor('q2h')!;
    expect(e.resolveAtHour).toBe(10); // 8 + 2h
    sched.setNow(1, 9.5);
    expect(gm.questsResolved).toBe(0); // pas encore fini
    sched.setNow(1, 10);
    expect(gm.questsResolved).toBe(1); // auto-résolu à 10h
    expect(sched.entryFor('q2h')).toBeUndefined();
  });

  it('prime de journée parfaite à minuit dans EconomySystem (+5 F, +2 rép.)', () => {
    const eco = new EconomySystem(building, qs);
    gm.setApartmentStatus(0, 'present', 0);
    gm.setApartmentStatus(1, 'present', 0);
    gm.resolvedToday = 2;
    gm.refusedToday = 0;
    gm.escalatedToday = 0;
    const m0 = gm.money;
    const r0 = gm.reputation;
    eco.onNewDay();
    expect(gm.money).toBe(m0 + 2 * CONFIG.rentPerApartment - CONFIG.dailyUpkeep + 5);
    expect(gm.reputation).toBe(r0 + 2);
    expect(gm.resolvedToday).toBe(0);
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('Journée parfaite'));
  });

  it('CommonAreaSystem ne répète pas la même tâche d’entretien deux jours de suite', () => {
    const cas = new CommonAreaSystem(qs);
    cas.init();
    cas.setTasks([
      { id: 't1', icon: '🧹', name: 'T1', description: 'd', areaId: 'hall', ap: 1, money: 0, restore: 10, xp: 1 },
      { id: 't2', icon: '🧽', name: 'T2', description: 'd', areaId: 'cave', ap: 1, money: 0, restore: 10, xp: 1 }
    ]);
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    gm.day = 1;
    cas.onNewDay();
    const id1 = qs.queue[0]?.data.id;
    qs.queue.length = 0;
    gm.day = 2;
    cas.onNewDay();
    const id2 = qs.queue[0]?.data.id;
    expect(id1).toBe('maint_t2_j1');
    expect(id2).toBe('maint_t1_j2');
  });

  it('ContractSystem filtre les contrats argent/réputation déjà atteints dès qu’au moins 3 défis existent', () => {
    const cs = new ContractSystem();
    const contracts: ContractData[] = [
      { id: 'easy_m', title: 'M', description: 'd', target: { type: 'money', value: 35 }, rewardMoney: 10, rewardReputation: 3, failReputation: -2 },
      { id: 'hard_m', title: 'MH', description: 'd', target: { type: 'money', value: 80 }, rewardMoney: 12, rewardReputation: 4, failReputation: -2 },
      { id: 'easy_r', title: 'R', description: 'd', target: { type: 'reputation', value: 42 }, rewardMoney: 8, rewardReputation: 4, failReputation: -2 },
      { id: 'hard_r', title: 'RH', description: 'd', target: { type: 'reputation', value: 70 }, rewardMoney: 8, rewardReputation: 4, failReputation: -2 },
      { id: 'q_c', title: 'Q', description: 'd', target: { type: 'quests', value: 4 }, rewardMoney: 10, rewardReputation: 5, failReputation: -3 }
    ];
    cs.setData(contracts);
    gm.day = 3;
    gm.money = 32; // 35 < 32 + 10 => filtré
    gm.reputation = 40; // 42 < 40 + 5 => filtré
    cs.onNewDay();
    expect(gm.contract.offered.sort()).toEqual(['hard_m', 'hard_r', 'q_c']);
  });
});

describe('Chantier 02 — tactique agenda (règles pures ScheduleTactics)', () => {
  it('synergie d\u2019étage : 2 tâches du même étage sur le même créneau => -1h (plancher 1h)', () => {
    const sched: ScheduledEntry[] = [entry('a', 2, 'matin', 2)];
    const floorOf = (e: ScheduledEntry) => (e.questId === 'a' ? 1 : 2);
    expect(ScheduleTactics.hasSlotSynergy(sched, 2, 'matin', 1, floorOf)).toBe(true);
    expect(ScheduleTactics.applySlotSynergy(3, true)).toEqual({ hours: 2, moneyBonus: 0, repBonus: 0 });
    expect(ScheduleTactics.applySlotSynergy(1, true)).toEqual({ hours: 1, moneyBonus: 2, repBonus: 1 });
    expect(ScheduleTactics.applySlotSynergy(3, false).hours).toBe(3);
  });

  it('une tâche des parties communes dans le créneau déclenche la synergie pour toute tâche d\u2019étage', () => {
    const sched: ScheduledEntry[] = [entry('commune', 2, 'aprem', 1)];
    const floorOf = () => null;
    expect(ScheduleTactics.hasSlotSynergy(sched, 2, 'aprem', 3, floorOf)).toBe(true);
    expect(ScheduleTactics.hasSlotSynergy(sched, 2, 'matin', 3, floorOf)).toBe(false);
  });

  it('étage différent, pas de tâche commune => pas de synergie', () => {
    const sched: ScheduledEntry[] = [entry('a', 2, 'soir', 1)];
    const floorOf = () => 4;
    expect(ScheduleTactics.hasSlotSynergy(sched, 2, 'soir', 2, floorOf)).toBe(false);
  });

  it('Double des clés : résident day absent matin/aprem et présent soir ; night absent soir ; trust >= 2 débloque', () => {
    const day = { id: 'r1', schedule: 'day' } as ResidentData;
    const night = { id: 'r2', schedule: 'night' } as ResidentData;
    const home = { id: 'r3', schedule: 'home' } as ResidentData;
    expect(ScheduleTactics.canAccessApartmentInSlot(day, 0, 'matin')).toBe(false);
    expect(ScheduleTactics.canAccessApartmentInSlot(day, 0, 'aprem')).toBe(false);
    expect(ScheduleTactics.canAccessApartmentInSlot(day, 0, 'soir')).toBe(true);
    expect(ScheduleTactics.canAccessApartmentInSlot(day, 2, 'matin')).toBe(true); // double des clés
    expect(ScheduleTactics.canAccessApartmentInSlot(night, 0, 'soir')).toBe(false);
    expect(ScheduleTactics.canAccessApartmentInSlot(night, 0, 'matin')).toBe(true);
    expect(ScheduleTactics.canAccessApartmentInSlot(home, 0, 'matin')).toBe(true);
    expect(ScheduleTactics.canAccessApartmentInSlot(null, 0, 'matin')).toBe(true); // parties communes
    expect(ScheduleTactics.canAccessApartmentInSlot(day, 0, 'matin', 3)).toBe(true); // urgence >= 3
  });

  it('heures sup : autorisées seulement s\u2019il manque exactement 1h', () => {
    expect(ScheduleTactics.canPlanOvertime(2, 3)).toBe(true);
    expect(ScheduleTactics.canPlanOvertime(1, 3)).toBe(false);
    expect(ScheduleTactics.canPlanOvertime(3, 3)).toBe(false);
    expect(ScheduleTactics.canPlanOvertime(0, 1)).toBe(false);
  });
});
