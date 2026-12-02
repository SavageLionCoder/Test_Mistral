import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { GameManager } from '../src/core/GameManager';
import { CONFIG } from '../src/core/GameConfig';
import { EconomySystem } from '../src/systems/EconomySystem';
import type { Building } from '../src/world/Building';
import type { QuestSystem } from '../src/systems/QuestSystem';
import type { ResidentData } from '../src/core/types';
import { ScenarioRules } from '../src/core/ScenarioRules';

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

const resident = (id: string): ResidentData => ({ id, name: 'Voisin ' + id, color: '#fff', apartment: 0 });

function makeApt(index: number, resId: string | null): any {
  return { index, resident: resId ? resident(resId) : null, activeQuest: null };
}

let gm: GameManager;
let apts: any[];
let quests: QuestSystem;
let eco: EconomySystem;

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear()
  });
  gm = new GameManager();
  apts = [makeApt(0, 'r1'), makeApt(1, null), makeApt(2, 'r3')];
  const building = {
    apartments: apts,
    apartmentOfResident: (id: string) => apts.find((a) => a.resident?.id === id) ?? null
  } as unknown as Building;
  quests = { queue: [], spawnSpecial: vi.fn() } as unknown as QuestSystem;
  eco = new EconomySystem(building, quests);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('EconomySystem.onNewDay (charges, loyers, crédit)', () => {
  it('loyers des appartements loués - charges, appliqué au solde', () => {
    eco.onNewDay();
    // 2 loyers x CONFIG.rentPerApartment - CONFIG.dailyUpkeep
    expect(gm.money).toBe(CONFIG.startMoney + 2 * CONFIG.rentPerApartment - CONFIG.dailyUpkeep);
  });

  it('étage verrouillé (locked) : aucun loyer perçu et aucune quête loyer_impaye', () => {
    gm.setApartmentStatus(2, 'locked');
    gm.adjustTrust('r3', -2);
    eco.onNewDay();
    expect(gm.money).toBe(CONFIG.startMoney + CONFIG.rentPerApartment - CONFIG.dailyUpkeep);
    expect(quests.spawnSpecial).not.toHaveBeenCalled();
  });

  it('loyer retenu (confiance <= -1) : pas de loyer + quête spéciale loyer_impaye', () => {
    gm.adjustTrust('r3', -1);
    eco.onNewDay();
    expect(gm.money).toBe(CONFIG.startMoney + CONFIG.rentPerApartment - CONFIG.dailyUpkeep); // seul r1 paie
    expect(quests.spawnSpecial).toHaveBeenCalledWith('loyer_impaye', apts[2], 'r3');
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('retient son loyer'));
  });

  it('pas de quête loyer_impaye si une quête occupe déjà l’appartement', () => {
    gm.adjustTrust('r3', -1);
    (quests as any).queue = [{ apartment: apts[2] }];
    eco.onNewDay();
    expect(quests.spawnSpecial).not.toHaveBeenCalled();
  });

  it('crédit : remboursement partiel, puis solde total => loan null + toast', () => {
    gm.loan = { remaining: 2, perDay: CONFIG.loanDailyRepay };
    eco.onNewDay();
    expect(gm.loan).toBeNull();
    expect(gm.money).toBe(CONFIG.startMoney + 2 * CONFIG.rentPerApartment - CONFIG.dailyUpkeep - 2);
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('remboursé'));
  });

  it('crédit : remboursement partiel sans solder => remaining diminué', () => {
    gm.loan = { remaining: 30, perDay: 3 };
    eco.onNewDay();
    expect(gm.loan).toEqual({ remaining: 27, perDay: 3 });
    expect(gm.money).toBe(CONFIG.startMoney + 2 * CONFIG.rentPerApartment - CONFIG.dailyUpkeep - 3);
  });

  it('rien en game over', () => {
    gm.gameOver = true;
    eco.onNewDay();
    expect(gm.money).toBe(CONFIG.startMoney);
  });
});

describe('EconomySystem.takeLoan', () => {
  it('crédit accepté : +30 argent, loan enregistré, sauvegardé', () => {
    expect(eco.takeLoan()).toBe(true);
    expect(gm.loan).toEqual({ remaining: CONFIG.loanAmount, perDay: CONFIG.loanDailyRepay });
    expect(gm.money).toBe(CONFIG.startMoney + CONFIG.loanAmount);
  });

  it('crédit refusé si déjà en cours ou si solde négatif', () => {
    gm.loan = { remaining: 10, perDay: 3 };
    expect(eco.takeLoan()).toBe(false);
    expect(uiBridgeMock.toast).toHaveBeenCalledWith('Crédit déjà en cours.');
    gm.loan = null;
    gm.money = -1;
    expect(eco.takeLoan()).toBe(false);
    expect(gm.loan).toBeNull();
  });
});

describe('Chantier 10 — flux net quotidien pr\u00e9visionnel (HUD Argent)', () => {
  it('dailyNetFlux : pur (pas de mutation), n\u00e9gatif \u00e9gal \u00e0 -charges quand tout est vide', () => {
    apts[0].resident = null;
    apts[2].resident = null;
    const money = gm.money;
    const flux = eco.dailyNetFlux();
    expect(flux).toBe(-(CONFIG.dailyUpkeep + ScenarioRules.upkeepDelta(gm.scenarioId)));
    expect(gm.money).toBe(money);
    expect(eco.dailyNetFlux()).toBe(flux);
  });

  it('dailyNetFlux : cr\u00e9dit actif \u2192 flux diminu\u00e9 du remboursement du jour', () => {
    apts[0].resident = null;
    apts[2].resident = null;
    gm.loan = { remaining: CONFIG.loanAmount, perDay: CONFIG.loanDailyRepay };
    expect(eco.dailyNetFlux()).toBe(-(CONFIG.dailyUpkeep + CONFIG.loanDailyRepay));
  });

  it('dailyNetFlux : loyers des appartements occup\u00e9s inclus dans le flux', () => {
    apts[1].resident = resident('r2');
    const base = eco.dailyNetFlux();
    expect(base).toBeGreaterThan(-CONFIG.dailyUpkeep);
  });
});
