import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { GameManager } from '../src/core/GameManager';
import { CONFIG } from '../src/core/GameConfig';
import { QuestSystem } from '../src/systems/QuestSystem';
import type { Building } from '../src/world/Building';
import type { QuestData, ResidentData } from '../src/core/types';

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

function stubLocalStorage(): void {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear()
  });
}

function makeApt(id: string): any {
  const apt: any = {
    activeQuest: null,
    resident: { id, name: 'Voisin ' + id } as ResidentData,
    residentObj: { setMood: vi.fn() }
  };
  apt.setQuest = vi.fn(async (q: any) => {
    apt.activeQuest = q;
  });
  return apt;
}

const quest = (id: string, extra: Partial<QuestData> = {}): QuestData => ({
  id,
  title: id,
  description: 'd',
  residentId: 'r1',
  mystery: false,
  caseId: '',
  choices: [{ label: 'A', money: 5, reputation: 5, result: 'ok' }],
  ...extra
});

let gm: GameManager;
let apts: any[];
let qs: QuestSystem;

beforeEach(() => {
  stubLocalStorage();
  gm = new GameManager();
  gm.paused = false;
  apts = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8'].map(makeApt);
  const building = {
    apartmentOfResident: (id: string) => apts.find((a) => a.resident.id === id) ?? null,
    firstFree: () => apts.find((a) => !a.activeQuest) ?? null
  } as unknown as Building;
  qs = new QuestSystem(building);
  gm.quests = [quest('q1'), quest('q2')];
  gm.poolQuests = gm.quests;
  vi.spyOn(Math, 'random').mockReturnValue(0);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('QuestSystem (spawn des quêtes)', () => {
  it('1re quête après 2 s (timer pré-chargé), puis une toutes les questInterval (18 s)', () => {
    expect(CONFIG.questInterval).toBe(18);
    qs.update(1.9);
    expect(qs.queue.length).toBe(0);
    qs.update(0.2);
    expect(qs.queue.length).toBe(1);
    expect(qs.queue[0].data.id).toBe('q1');
    expect(qs.queue[0].apartment).toBe(apts[0]);
    qs.update(CONFIG.questInterval - 0.1);
    expect(qs.queue.length).toBe(1);
    qs.update(0.2);
    expect(qs.queue.length).toBe(2);
  });

  it('émet onFirstQuest une seule fois et onQueueChanged à chaque spawn', () => {
    const first = vi.fn();
    const changed = vi.fn();
    qs.onFirstQuest = first;
    qs.onQueueChanged = changed;
    qs.update(2);
    qs.update(CONFIG.questInterval);
    qs.update(CONFIG.questInterval);
    expect(first).toHaveBeenCalledTimes(1);
    expect(changed).toHaveBeenCalledTimes(3);
  });

  it('file plafonnée à maxQueue (5) : les spawns au-delà sont ignorés', () => {
    expect(CONFIG.maxQueue).toBe(5);
    for (let i = 0; i < 10; i++) qs.update(CONFIG.questInterval);
    expect(qs.queue.length).toBe(CONFIG.maxQueue);
  });

  it('ne spawn pas en pause ou en game over', () => {
    gm.setPaused(true);
    qs.update(100);
    expect(qs.queue.length).toBe(0);
    gm.setPaused(false);
    gm.gameOver = true;
    qs.update(100);
    expect(qs.queue.length).toBe(0);
  });

  it('retombe sur un appartement libre si celui du voisin est déjà occupé', () => {
    qs.update(2);
    qs.update(CONFIG.questInterval);
    expect(qs.queue[0].apartment).toBe(apts[0]);
    expect(qs.queue[1].apartment).toBe(apts[1]);
  });
});

describe('QuestSystem (résolution et escalade)', () => {
  it('resolveChoice applique les deltas, compte la quête, ajuste la confiance et enchaîne la partie suivante', () => {
    gm.quests = [quest('q1', { next: 'q2' }), quest('q2', { chain: 'c', part: 2, parts: 5 })];
    gm.poolQuests = [gm.quests[0]];
    qs.update(2);
    const p = qs.queue[0];
    qs.resolveChoice(p, p.data.choices[0]);
    expect(gm.money).toBe(CONFIG.startMoney + 5);
    expect(gm.reputation).toBe(CONFIG.startReputation + 5);
    expect(gm.questsResolved).toBe(1);
    expect(gm.getTrust('r1')).toBe(1);
    expect(qs.queue.length).toBe(0);
    expect(apts[0].activeQuest).toBeNull();
    expect(apts[0].residentObj.setMood).toHaveBeenCalledWith('happy');
    expect(uiBridgeMock.toast).toHaveBeenCalledWith('ok');
    qs.update(0.1);
    expect(qs.queue.length).toBe(1);
    expect(qs.queue[0].data.id).toBe('q2');
  });

  it('choix négatif : confiance -1 et humeur mécontent', () => {
    gm.quests = [quest('q1', { choices: [{ label: 'B', money: -3, reputation: -4, result: 'ko' }] })];
    gm.poolQuests = gm.quests;
    qs.update(2);
    const p = qs.queue[0];
    qs.resolveChoice(p, p.data.choices[0]);
    expect(gm.money).toBe(CONFIG.startMoney - 3);
    expect(gm.reputation).toBe(CONFIG.startReputation - 4);
    expect(gm.getTrust('r1')).toBe(-1);
    expect(apts[0].residentObj.setMood).toHaveBeenCalledWith('angry');
  });

  it('escalate (quête ignorée) : -5 réputation, confiance -1, quête retirée de la file', () => {
    qs.update(2);
    qs.escalate(apts[0]);
    expect(gm.reputation).toBe(CONFIG.startReputation - 5);
    expect(gm.getTrust('r1')).toBe(-1);
    expect(qs.queue.length).toBe(0);
    expect(apts[0].activeQuest).toBeNull();
    expect(apts[0].residentObj.setMood).toHaveBeenCalledWith('angry');
  });
});
