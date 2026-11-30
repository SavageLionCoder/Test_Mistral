import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { GameManager } from '../src/core/GameManager';
import { CONFIG } from '../src/core/GameConfig';
import { SpecialistSystem } from '../src/systems/SpecialistSystem';
import type { QuestSystem, PendingQuest } from '../src/systems/QuestSystem';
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

const quest = (id: string, xpTrack: QuestData['xpTrack'], urgence: number, choices: QuestData['choices']): QuestData => ({
  id,
  title: id,
  description: 'd',
  residentId: 'r1',
  mystery: false,
  caseId: '',
  xpTrack,
  urgence: urgence as QuestData['urgence'],
  choices
});

const pending = (data: QuestData): PendingQuest => ({ data, apartment: null, cardEl: null, bubbleEl: null });

let gm: GameManager;
let quests: QuestSystem;
let spec: SpecialistSystem;

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear()
  });
  gm = new GameManager();
  quests = { queue: [], resolveChoice: vi.fn(), spawnSpecial: vi.fn() } as unknown as QuestSystem;
  spec = new SpecialistSystem(quests);
  vi.spyOn(Math, 'random').mockReturnValue(0); // délai = min = 1 jour
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('SpecialistSystem.call', () => {
  it('appel payant : -12 argent, spécialiste planifié au lendemain', () => {
    expect(spec.call('plombier')).toBe(true);
    expect(gm.money).toBe(CONFIG.startMoney - CONFIG.specialistCost);
    expect(gm.specialists).toEqual([{ kind: 'plombier', arrivalDay: gm.day + 1 }]);
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('Plombier appelé'));
  });

  it('fonds insuffisants => false + toast, aucun spécialiste', () => {
    gm.money = CONFIG.specialistCost - 1;
    expect(spec.call('detective')).toBe(false);
    expect(gm.specialists).toEqual([]);
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('Fonds insuffisants'));
  });
});

describe('SpecialistSystem.onNewDay (intervention)', () => {
  it('spécialiste arrivé : résout la quête la plus urgente de son domaine avec le meilleur choix', () => {
    const qLow = quest('q-low', 'bricolage', 1, [{ label: 'A', money: 1, reputation: 1, result: 'a' }]);
    const qHigh = quest('q-high', 'bricolage', 3, [
      { label: 'Mauvais', money: 1, reputation: 1, result: 'm' },
      { label: 'Meilleur', money: 5, reputation: 4, result: 'b' }
    ]);
    const qOther = quest('q-other', 'enquete', 3, [{ label: 'X', money: 9, reputation: 9, result: 'x' }]);
    (quests as any).queue = [pending(qLow), pending(qOther), pending(qHigh)];
    spec.call('plombier'); // arrivalDay = day + 1
    gm.nextDay();
    spec.onNewDay();
    expect(quests.resolveChoice).toHaveBeenCalledWith((quests as any).queue[2], qHigh.choices[1]);
    expect(gm.specialists).toEqual([]);
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('est passé'));
  });

  it('spécialiste arrivé sans doléance de son domaine => toast « aucune doléance »', () => {
    (quests as any).queue = [pending(quest('q-enq', 'enquete', 3, [{ label: 'X', money: 1, reputation: 1, result: 'x' }]))];
    spec.call('plombier');
    gm.nextDay();
    spec.onNewDay();
    expect(quests.resolveChoice).not.toHaveBeenCalled();
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('aucune doléance'));
  });

  it('spécialiste pas encore arrivé => rien ; game over => rien', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99); // délai = max = 4 jours
    spec.call('serrurier');
    gm.nextDay();
    spec.onNewDay();
    expect(gm.specialists.length).toBe(1);
    expect(quests.resolveChoice).not.toHaveBeenCalled();
    gm.gameOver = true;
    spec.onNewDay();
    expect(quests.resolveChoice).not.toHaveBeenCalled();
  });
});

describe('SpecialistSystem — société de nettoyage (via le téléphone, coûteuse)', () => {
  it('call("nettoyage") : coûte CONFIG.cleaningCompanyCost (> spécialiste classique), planifiée 1-4 j', () => {
    expect(CONFIG.cleaningCompanyCost).toBeGreaterThan(CONFIG.specialistCost);
    gm.money = CONFIG.cleaningCompanyCost;
    expect(spec.call('nettoyage')).toBe(true);
    expect(gm.money).toBe(0);
    expect(gm.specialists).toEqual([{ kind: 'nettoyage', arrivalDay: gm.day + 1 }]);
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('nettoyage'));
  });

  it('call("nettoyage") avec fonds insuffisants (coût supérieur) => false + toast', () => {
    gm.money = CONFIG.cleaningCompanyCost - 1;
    expect(spec.call('nettoyage')).toBe(false);
    expect(gm.specialists).toEqual([]);
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('Fonds insuffisants'));
  });

  it('arrivée de la société de nettoyage : restaure TOUTES les zones (+cleaningCompanyRestore, clamp 100), émet common, ne touche pas aux quêtes', () => {
    gm.commonAreas = { hall: 70, cave: 95 };
    spec.call('nettoyage');
    gm.nextDay();
    const events: string[] = [];
    gm.on('common', () => events.push('common'));
    spec.onNewDay();
    expect(gm.commonAreas).toEqual({ hall: 100, cave: 100 });
    expect(events).toEqual(['common']);
    expect(quests.resolveChoice).not.toHaveBeenCalled();
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('nettoyage'));
    expect(gm.specialists).toEqual([]);
  });
});
