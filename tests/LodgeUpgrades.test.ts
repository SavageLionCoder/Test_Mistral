import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { GameManager } from '../src/core/GameManager';
import { LodgeUpgrades } from '../src/core/LodgeUpgrades';
import { BalanceRules } from '../src/core/BalanceRules';
import { EconomySystem } from '../src/systems/EconomySystem';
import { QuestSystem } from '../src/systems/QuestSystem';
import { ScheduleSystem } from '../src/systems/ScheduleSystem';
import type { Building } from '../src/world/Building';
import type { QuestData } from '../src/core/types';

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
  title: id,
  description: 'd',
  residentId: 'r1',
  mystery: false,
  caseId: '',
  urgence: 1,
  choices: [{ label: 'A', money: 0, reputation: 2, result: 'ok' }],
  ...extra
});

const ALL = ['espresso', 'passe_partout', 'chariot_pro', 'standard_laiton', 'boites_blindees', 'caisse_outils', 'registre_cuir', 'salon_the'];

describe('Chantier 08 — Atelier de la loge : schéma lodge_upgrades.json', () => {
  const root = path.resolve(__dirname, '..');
  const data = JSON.parse(fs.readFileSync(path.join(root, 'public/data/lodge_upgrades.json'), 'utf-8'));

  it('8 équipements Art Déco uniques, coût > 0, niveau min 1..3', () => {
    expect(data.length).toBe(8);
    const ids = data.map((u: any) => u.id);
    expect(new Set(ids).size).toBe(8);
    for (const u of data) {
      expect(u.name).toBeTruthy();
      expect(u.cost).toBeGreaterThan(0);
      expect(u.minLevel).toBeGreaterThanOrEqual(1);
      expect(u.minLevel).toBeLessThanOrEqual(3);
      expect(u.effect).toBeTruthy();
    }
  });
});

describe('Chantier 08 — helpers purs LodgeUpgrades', () => {
  it('hasUpgrade + effets de chaque équipement', () => {
    expect(LodgeUpgrades.hasUpgrade([], 'espresso')).toBe(false);
    expect(LodgeUpgrades.hasUpgrade(['espresso'], 'espresso')).toBe(true);
    expect(LodgeUpgrades.morningBonusHours(['espresso'])).toBe(1);
    expect(LodgeUpgrades.morningBonusHours([])).toBe(0);
    expect(LodgeUpgrades.specialistDiscountFactor(['standard_laiton'])).toBe(0.8);
    expect(LodgeUpgrades.specialistDelayBonus(['standard_laiton'])).toBe(-1);
    expect(LodgeUpgrades.relapseMultiplier(['caisse_outils'])).toBe(0.5);
    expect(LodgeUpgrades.relapseMultiplier([])).toBe(1);
    expect(LodgeUpgrades.dailyPassiveIncome(['boites_blindees'])).toBe(2);
    expect(LodgeUpgrades.dailyPassiveIncome([])).toBe(0);
    expect(LodgeUpgrades.councilVoteBonus(['salon_the'])).toBeCloseTo(0.1, 5);
    expect(LodgeUpgrades.trustKeyThreshold(['passe_partout'])).toBe(1);
    expect(LodgeUpgrades.trustKeyThreshold([])).toBe(2);
  });

  it('canBuy : argent, niveau et unicité', () => {
    const up = { id: 'standard_laiton', cost: 30, minLevel: 2 };
    expect(LodgeUpgrades.canBuy(up, 31, 2, [])).toBe(true);
    expect(LodgeUpgrades.canBuy(up, 29, 2, [])).toBe(false);
    expect(LodgeUpgrades.canBuy(up, 100, 1, [])).toBe(false);
    expect(LodgeUpgrades.canBuy(up, 100, 2, ['standard_laiton'])).toBe(false);
  });
});

describe('Chantier 08 — effets gameplay', () => {
  let gm: GameManager;

  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => (store.has(k) ? (store.get(k) as string) : null),
      setItem: (k: string, v: string) => void store.set(k, String(v)),
      removeItem: (k: string) => store.delete(k),
      clear: () => store.clear()
    });
    gm = new GameManager();
    gm.building = { columns: 2 } as any;
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('espresso : le créneau Matin gagne 1h de capacité (5h au lieu de 4h)', () => {
    expect(BalanceRules.slotEffectiveRemaining([], 2, 'matin', 1, 8, undefined, [], ['espresso'])).toBe(5);
    expect(BalanceRules.slotEffectiveRemaining([], 2, 'matin', 1, 8, undefined, [], [])).toBe(4);
  });

  it('caisse_outils : probabilité de récidive bricolage divisée par 2', () => {
    expect(BalanceRules.selfDoneRelapseChance(1, ['caisse_outils'])).toBeCloseTo(0.15, 5);
    expect(BalanceRules.selfDoneRelapseChance(1, [])).toBeCloseTo(0.3, 5);
  });

  it('boites_blindees : +2 F de frais de gardiennage par jour (EconomySystem)', () => {
    const apts: any[] = [{ index: 0, resident: { id: 'r1' }, floor: 0 }];
    const building = { apartments: apts } as unknown as Building;
    const eco = new EconomySystem(building, { queue: [] } as unknown as QuestSystem);
    gm.lodgeUpgrades = [];
    gm.money = 100;
    eco.onNewDay();
    const base = gm.money;
    gm.lodgeUpgrades = ['boites_blindees'];
    gm.money = 100;
    eco.onNewDay();
    expect(gm.money - base).toBe(2); // +2 F/j exactement, charges identiques
  });

  it('espresso : 4h + 1h tiennent dans le Matin (5h) — impossible sans l\u2019espresso', () => {
    const apts: any[] = [
      { index: 0, resident: { id: 'r1' }, floor: 0, setQuest: vi.fn(async () => {}) },
      { index: 1, resident: { id: 'r2' }, floor: 0, setQuest: vi.fn(async () => {}) }
    ];
    const qs = new QuestSystem({ apartments: apts } as unknown as Building);
    const sched = new ScheduleSystem(qs);
    qs.scheduler = sched;
    gm.quests = [quest('gros', { hours: 4 }), quest('petit', { hours: 1 })];
    gm.lodgeUpgrades = ['espresso'];
    void qs.spawnAt(gm.quests[0], apts[0]);
    void qs.spawnAt(gm.quests[1], apts[1]);
    sched.setNow(1, 8);
    expect(sched.plan('gros', 2, 'matin')).toBe(true);
    expect(sched.plan('petit', 2, 'matin')).toBe(true); // la 5e heure de l'espresso
    gm.lodgeUpgrades = [];
    gm.schedule = [];
    expect(sched.plan('gros', 2, 'matin')).toBe(true); // 4h tiennent tout juste
    expect(sched.plan('petit', 2, 'matin')).toBe(false); // plus aucune heure sans espresso
  });

  it('persistance : lodgeUpgrades sauvegardés et rechargés (défaut [])', () => {
    gm.lodgeUpgrades = ['espresso', 'salon_the'];
    gm.save();
    const gm2 = new GameManager();
    gm2.load();
    expect(gm2.lodgeUpgrades).toEqual(['espresso', 'salon_the']);
    localStorage.clear();
    const gm3 = new GameManager();
    gm3.load();
    expect(gm3.lodgeUpgrades).toEqual([]);
  });
});
