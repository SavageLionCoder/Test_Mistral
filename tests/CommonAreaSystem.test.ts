import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { GameManager } from '../src/core/GameManager';
import { CONFIG } from '../src/core/GameConfig';
import { CommonAreaSystem } from '../src/systems/CommonAreaSystem';
import type { QuestSystem } from '../src/systems/QuestSystem';
import type { BuildingData } from '../src/core/types';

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

let gm: GameManager;
let quests: QuestSystem;
let cas: CommonAreaSystem;

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear()
  });
  gm = new GameManager();
  gm.building = {
    commonAreas: [
      { id: 'hall', name: 'Hall', condition: 50 },
      { id: 'cave', name: 'Cave', condition: 80 }
    ]
  } as BuildingData;
  quests = { queue: [], spawnSpecial: vi.fn() } as unknown as QuestSystem;
  cas = new CommonAreaSystem(quests);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('CommonAreaSystem', () => {
  it('init : recopie les conditions initiales dans le GameManager', () => {
    cas.init();
    expect(gm.commonAreas).toEqual({ hall: 50, cave: 80 });
  });

  it('onNewDay : decay de chaque zone, émission common, sauvegarde', () => {
    cas.init();
    const events: string[] = [];
    gm.on('common', () => events.push('common'));
    cas.onNewDay();
    expect(gm.commonAreas.hall).toBe(50 - CONFIG.commonDecayPerDay);
    expect(gm.commonAreas.cave).toBe(80 - CONFIG.commonDecayPerDay);
    expect(events).toEqual(['common']);
  });

  it('onNewDay : condition critique (< 10) => -8 réputation + toast + haptique', () => {
    gm.commonAreas = { hall: 11 };
    cas.onNewDay(); // 11 - 2 = 9 < 10
    expect(gm.commonAreas.hall).toBe(9);
    expect(gm.reputation).toBe(CONFIG.startReputation - 8);
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('état critique'));
  });

  it('onNewDay : sous le seuil d’alerte => quête etat_des_lieux (une seule fois)', () => {
    gm.commonAreas = { hall: 31 };
    cas.onNewDay(); // 29 < 30
    expect(quests.spawnSpecial).toHaveBeenCalledWith('etat_des_lieux');
    (quests as any).queue = [{ data: { id: 'etat_des_lieux' } }];
    cas.onNewDay();
    expect(quests.spawnSpecial).toHaveBeenCalledTimes(1);
  });

  it('onNewDay : chance d’inspection même au-dessus du seuil (random < inspectionChance)', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0); // < 0.25
    gm.commonAreas = { hall: 90 };
    cas.onNewDay();
    expect(quests.spawnSpecial).toHaveBeenCalledWith('etat_des_lieux');
  });

  it('onNewDay : rien en game over', () => {
    gm.commonAreas = { hall: 5 };
    gm.gameOver = true;
    cas.onNewDay();
    expect(gm.commonAreas.hall).toBe(5);
    expect(gm.reputation).toBe(CONFIG.startReputation);
  });

  it('doRound : zone inconnue => false ; PA insuffisants => false + toast', () => {
    gm.commonAreas = { hall: 50 };
    expect(cas.doRound('inconnue')).toBe(false);
    gm.actionPoints = 1;
    expect(cas.doRound('hall')).toBe(false);
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('points d’action'));
  });

  it('doRound : ronde payante => -PA, -argent, condition restaurée (clamp 100)', () => {
    gm.commonAreas = { hall: 50 };
    expect(cas.doRound('hall')).toBe(true);
    expect(gm.actionPoints).toBe(CONFIG.actionPointsPerDay - CONFIG.roundCostAp);
    expect(gm.money).toBe(CONFIG.startMoney - CONFIG.roundCostMoney);
    expect(gm.commonAreas.hall).toBe(90);
    gm.commonAreas = { hall: 90 };
    expect(cas.doRound('hall')).toBe(true);
    expect(gm.commonAreas.hall).toBe(100); // clamp
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('Ronde effectuée'));
  });
});
