import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { GameManager } from '../src/core/GameManager';
import { CONFIG } from '../src/core/GameConfig';
import { InvestigationController } from '../src/systems/InvestigationController';
import type { CameraController } from '../src/utils/CameraController';
import type { QuestSystem, PendingQuest } from '../src/systems/QuestSystem';
import type { CaseData, QuestData } from '../src/core/types';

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

const caseData: CaseData = {
  id: 'colis_vole',
  questId: 'colis',
  briefing: 'b',
  clues: ['i1', 'i2', 'i3'],
  suspects: ['s0', 's1', 's2'],
  correct: 1,
  success: 'Gagné',
  fail: 'Perdu',
  money: 10,
  reputation: 8
};

function makePending(caseId = 'colis_vole'): PendingQuest {
  const data = {
    id: 'colis',
    title: 'Colis volé',
    description: '',
    residentId: 'lucas',
    mystery: true,
    caseId,
    choices: []
  } as QuestData;
  const apartment: any = {
    resident: { id: 'lucas', name: 'Lucas' },
    residentObj: { setMood: vi.fn() },
    group: { position: { x: 1, y: 2, z: 0 } }
  };
  return { data, apartment, cardEl: null, bubbleEl: null };
}

let gm: GameManager;
let cam: CameraController;
let quests: QuestSystem;
let inv: InvestigationController;

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear()
  });
  gm = new GameManager();
  gm.cases = [caseData];
  cam = { zoomTo: vi.fn(), resetZoom: vi.fn() } as unknown as CameraController;
  quests = { finish: vi.fn() } as unknown as QuestSystem;
  inv = new InvestigationController(cam, quests);
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('InvestigationController (mode enquête guidé des mystères)', () => {
  it('begin ouvre le mode enquête et zoome la caméra sur la pièce', () => {
    const p = makePending();
    inv.begin(p);
    expect(uiBridgeMock.showInvestigation).toHaveBeenCalledWith(p, caseData, expect.any(Array));
    expect(cam.zoomTo).toHaveBeenCalledTimes(1);
  });

  it('bonne accusation : récompense (argent + réputation), +2 confiance, quête terminée, caméra reset', () => {
    const rand = vi.spyOn(Math, 'random').mockReturnValue(0);
    const p = makePending();
    inv.begin(p);
    inv.resolve(caseData.correct);
    rand.mockRestore();
    expect(gm.money).toBe(CONFIG.startMoney + 10);
    expect(gm.reputation).toBe(CONFIG.startReputation + 8);
    expect(gm.questsResolved).toBe(1);
    expect(gm.getTrust('lucas')).toBe(2);
    expect(quests.finish).toHaveBeenCalledWith(p);
    expect(cam.resetZoom).toHaveBeenCalledTimes(1);
    expect(p.apartment!.residentObj!.setMood).toHaveBeenCalledWith('happy');
  });

  it('mauvaise accusation : -5 argent et -5 réputation, confiance -1, humeur mécontent', () => {
    const p = makePending();
    inv.begin(p);
    inv.resolve(0);
    expect(gm.money).toBe(CONFIG.startMoney - 5);
    expect(gm.reputation).toBe(CONFIG.startReputation - 5);
    expect(gm.questsResolved).toBe(1);
    expect(gm.getTrust('lucas')).toBe(-1);
    expect(p.apartment!.residentObj!.setMood).toHaveBeenCalledWith('angry');
  });

  it('cas inconnu : -5/-5 et toast « Erreur de cas. »', () => {
    const p = makePending('inconnu');
    inv.begin(p);
    inv.resolve(0);
    expect(gm.reputation).toBe(CONFIG.startReputation - 5);
    expect(uiBridgeMock.toast).toHaveBeenCalledWith('Erreur de cas.');
  });

  it('resolve sans enquête en cours ne fait rien', () => {
    inv.resolve(1);
    expect(gm.questsResolved).toBe(0);
    expect(quests.finish).not.toHaveBeenCalled();
  });

  it('l\'accusation coûte des PA selon le résultat : 2 PA si succès (positif pour tous)', () => {
    const rand = vi.spyOn(Math, 'random').mockReturnValue(0);
    const p = makePending();
    inv.begin(p);
    inv.resolve(caseData.correct); // +10/+8 -> coût 2 PA
    rand.mockRestore();
    expect(gm.actionPoints).toBe(CONFIG.actionPointsPerDay - 2);
    expect(gm.questsResolved).toBe(1);
  });

  it('mauvaise accusation (résultat purement négatif) coûte 0 PA', () => {
    const p = makePending();
    inv.begin(p);
    inv.resolve(0); // -5/-5 -> coût 0 PA
    expect(gm.actionPoints).toBe(CONFIG.actionPointsPerDay);
    expect(gm.questsResolved).toBe(1);
  });

  it('accusation sans assez de PA : toast + enquête non résolue', () => {
    gm.actionPoints = 1;
    const rand = vi.spyOn(Math, 'random').mockReturnValue(0);
    const p = makePending();
    inv.begin(p);
    inv.resolve(caseData.correct); // coûterait 2 PA
    rand.mockRestore();
    expect(gm.questsResolved).toBe(0);
    expect(quests.finish).not.toHaveBeenCalled();
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining("Pas assez de points d'action"));
  });
});
