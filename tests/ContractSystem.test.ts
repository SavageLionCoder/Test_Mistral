import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { GameManager } from '../src/core/GameManager';
import { CONFIG } from '../src/core/GameConfig';
import { ContractSystem } from '../src/systems/ContractSystem';
import type { ContractData } from '../src/core/types';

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

const contract = (id: string, type: ContractData['target']['type'], value: number): ContractData => ({
  id,
  title: 'Contrat ' + id,
  description: 'd',
  target: { type, value },
  rewardMoney: 10,
  rewardReputation: 5,
  failReputation: -3
});

const CONTRACTS: ContractData[] = [
  contract('c1', 'quests', 2),
  contract('c2', 'reputation', 60),
  contract('c3', 'money', 100),
  contract('c4', 'investigations', 1)
];

let gm: GameManager;
let cs: ContractSystem;

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear()
  });
  gm = new GameManager();
  cs = new ContractSystem();
  cs.setData(CONTRACTS);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('ContractSystem (proposition hebdomadaire au jour du conseil)', () => {
  it('jour hors conseil (J1) : rien ne se passe', () => {
    gm.day = 1;
    cs.onNewDay();
    expect(gm.contract.offered).toEqual([]);
    expect(uiBridgeMock.toast).not.toHaveBeenCalled();
  });

  it('jour de conseil (J7) : 3 contrats proposés, mélangés, triés au hasard', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.4);
    gm.day = 7;
    const changed = vi.fn();
    cs.onChanged = changed;
    cs.onNewDay();
    expect(gm.contract.offered.length).toBe(3);
    for (const id of gm.contract.offered) expect(CONTRACTS.map((c) => c.id)).toContain(id);
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('3 contrats'));
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it('ne repropose pas si des contrats sont déjà offerts ou actifs', () => {
    gm.day = 7;
    gm.contract.offered = ['c1'];
    cs.onNewDay();
    expect(gm.contract.offered).toEqual(['c1']);
  });

  it('rien en game over', () => {
    gm.day = 7;
    gm.gameOver = true;
    cs.onNewDay();
    expect(gm.contract.offered).toEqual([]);
  });
});

describe('ContractSystem (choix, progression, évaluation)', () => {
  it('choose : refuse un contrat non proposé, accepte un contrat proposé', () => {
    gm.day = 7;
    cs.choose('c1'); // pas encore proposé
    expect(gm.contract.active).toBeNull();
    gm.contract.offered = ['c1', 'c2'];
    gm.questsResolved = 5;
    cs.choose('c1');
    expect(gm.contract.active).toEqual({ id: 'c1', weekStart: 7, progress: 0 });
    expect(gm.contract.offered).toEqual([]);
    expect(uiBridgeMock.toast).toHaveBeenCalledWith('Contrat accepté : Contrat c1');
  });

  it('currentProgress : 0 sans contrat actif, sinon progression selon le type de cible', () => {
    expect(cs.currentProgress()).toBe(0);
    gm.day = 7;
    gm.contract.offered = ['c1'];
    gm.questsResolved = 5;
    cs.choose('c1');
    gm.questsResolved = 8;
    expect(cs.currentProgress()).toBe(3); // 8 - 5
    gm.contract.active = { id: 'c2', weekStart: 7, progress: 0 };
    gm.reputation = 60;
    expect(cs.currentProgress()).toBe(60);
    gm.contract.active = { id: 'c3', weekStart: 7, progress: 0 };
    expect(cs.currentProgress()).toBe(gm.money);
    gm.contract.active = { id: 'c4', weekStart: 7, progress: 0 };
    gm.investigationsResolved = 2;
    expect(cs.currentProgress()).toBe(2);
    gm.contract.active = { id: 'inconnu', weekStart: 7, progress: 0 };
    expect(cs.currentProgress()).toBe(0);
  });

  it('onQuestResolved met à jour la progression du contrat actif', () => {
    gm.day = 7;
    gm.contract.offered = ['c1'];
    gm.questsResolved = 5;
    cs.choose('c1');
    const changed = vi.fn();
    cs.onChanged = changed;
    gm.questsResolved = 6;
    cs.onQuestResolved();
    expect(gm.contract.active!.progress).toBe(1);
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it('évaluation J14 : contrat réussi => récompenses ; raté => malus de réputation', () => {
    gm.day = 7;
    gm.contract.offered = ['c1'];
    gm.questsResolved = 5;
    cs.choose('c1');
    gm.questsResolved = 8; // progress 3 >= 2 => réussi
    gm.day = 14;
    cs.onNewDay();
    expect(gm.money).toBe(CONFIG.startMoney + 10);
    expect(gm.reputation).toBe(CONFIG.startReputation + 5);
    expect(gm.contract.active).toBeNull();
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('Contrat réussi'));
  });

  it('évaluation J14 : contrat raté => -3 réputation, contrat actif cleared', () => {
    gm.day = 7;
    gm.contract.offered = ['c1'];
    gm.questsResolved = 5;
    cs.choose('c1');
    gm.questsResolved = 6; // progress 1 < 2
    gm.day = 14;
    cs.onNewDay();
    expect(gm.reputation).toBe(CONFIG.startReputation - 3);
    expect(gm.contract.active).toBeNull();
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('Contrat raté'));
  });

  it('évaluation : contrat actif dont la définition a disparu => active cleared sans récompense', () => {
    gm.day = 7;
    gm.contract.active = { id: 'supprimé', weekStart: 7, progress: 0 };
    gm.day = 14;
    cs.onNewDay();
    expect(gm.contract.active).toBeNull();
    expect(gm.money).toBe(CONFIG.startMoney);
  });
});
