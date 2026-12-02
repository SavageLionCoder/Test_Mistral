import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { CONFIG } from '../src/core/GameConfig';
import { GameManager } from '../src/core/GameManager';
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
  clues: ['i1'],
  suspects: ['s0', 's1'],
  correct: 1,
  success: 'Gagné',
  fail: 'Perdu',
  money: 10,
  reputation: 8
};

function makePending(): PendingQuest {
  const data = {
    id: 'colis',
    title: 'Colis volé',
    description: '',
    residentId: 'lucas',
    mystery: true,
    caseId: 'colis_vole',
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
  const cam = { zoomTo: vi.fn(), resetZoom: vi.fn() } as unknown as CameraController;
  const quests = { finish: vi.fn() } as unknown as QuestSystem;
  inv = new InvestigationController(cam, quests);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('InvestigationController (faux témoignage quand réputation basse)', () => {
  it('réputation < 30 : un leurre s’ajoute aux suspects, mappé hors plage', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0); // leurre inséré en position 0
    gm.reputation = 10;
    const p = makePending();
    inv.begin(p);
    const labels = uiBridgeMock.showInvestigation.mock.calls[0][2] as string[];
    expect(labels).toEqual(['Un voisin au témoignage douteux', 's0', 's1']);
    // l'accusation du leurre (index 0) ne doit rien faire de spécial : suspectMap[0] = -1
    inv.resolve(0);
    expect(gm.questsResolved).toBe(1); // compte comme mauvaise accusation (-2/-3)
    expect(gm.money).toBe(CONFIG.startMoney + CONFIG.investigationFailMoney);
  });

  it('réputation >= 30 : pas de leurre', () => {
    gm.reputation = 50;
    const p = makePending();
    inv.begin(p);
    const labels = uiBridgeMock.showInvestigation.mock.calls[0][2] as string[];
    expect(labels).toEqual(['s0', 's1']);
  });
});
