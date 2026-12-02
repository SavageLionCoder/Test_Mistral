import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { GameManager } from '../src/core/GameManager';
import { CouncilSystem } from '../src/systems/CouncilSystem';
import { GameRules } from '../src/core/GameRules';
import { CONFIG } from '../src/core/GameConfig';
import type { CouncilProposalData, ResidentData } from '../src/core/types';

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

const proposals: CouncilProposalData[] = [
  { id: 'a', kind: 'improvement', title: 'A', description: '', cost: 10, reputation: 5, moneyPerDay: 2, calm: false, trustAll: 1, accepted: 'ok a', rejected: 'ko a' },
  { id: 'b', kind: 'rule', title: 'B', description: '', cost: 0, reputation: 2, moneyPerDay: 1, calm: true, trustAll: 1, accepted: 'ok b', rejected: 'ko b' },
  { id: 'c', kind: 'rule', title: 'C', description: '', cost: 0, reputation: 0, moneyPerDay: 0, calm: true, trustAll: 0, accepted: 'ok c', rejected: 'ko c' },
  { id: 'd', kind: 'improvement', title: 'D', description: '', cost: 40, reputation: 6, moneyPerDay: 0, calm: false, trustAll: 0, accepted: 'ok d', rejected: 'ko d' }
];

let gm: GameManager;
let cs: CouncilSystem;

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear()
  });
  gm = new GameManager();
  gm.residents = [
    { id: 'r1', name: 'R1', color: '#fff', apartment: 0 },
    { id: 'r2', name: 'R2', color: '#fff', apartment: 1 }
  ] as ResidentData[];
  gm.councilProposals = proposals;
  gm.money = 100;
  gm.reputation = 50;
  cs = new CouncilSystem();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('CouncilSystem (conseil syndical)', () => {
  it('réunion due tous les 3 jours (J3, J6…) et pas si déjà tenue ce jour', () => {
    gm.day = 2;
    expect(cs.isMeetingDue()).toBe(false);
    gm.day = 3;
    expect(cs.isMeetingDue()).toBe(true);
    gm.council.lastMeetingDay = 3;
    expect(cs.isMeetingDue()).toBe(false);
    gm.day = 6;
    expect(cs.isMeetingDue()).toBe(true);
  });

  it('view : réunion active -> 3 propositions tirées au sort + prochaine réunion', () => {
    gm.day = 3;
    const v = cs.view();
    expect(v.meetingActive).toBe(true);
    expect(v.proposals.length).toBe(3);
    expect(v.nextMeetingDay).toBe(6);
    gm.day = 4;
    gm.council.lastMeetingDay = 3;
    const v2 = cs.view();
    expect(v2.meetingActive).toBe(false);
    expect(v2.proposals).toEqual([]);
    expect(v2.nextMeetingDay).toBe(6);
  });

  it('view liste les règles et améliorations adoptées (persistées)', () => {
    gm.council.owned = ['b', 'a'];
    gm.day = 2;
    const v = cs.view();
    expect(v.rules.map((p) => p.id)).toEqual(['b']);
    expect(v.improvements.map((p) => p.id)).toEqual(['a']);
  });

  it('onNewDay applique le revenu/jour des propositions adoptées', () => {
    gm.day = 2;
    gm.money = 90;
    gm.council.owned = ['a', 'b'];
    cs.onNewDay();
    expect(gm.money).toBe(93);
  });

  it('onNewDay déclenche la réunion le jour J3 (callback + agenda de 3)', () => {
    const due = vi.fn();
    cs.onMeetingDue = due;
    gm.day = 3;
    cs.onNewDay();
    expect(due).toHaveBeenCalledTimes(1);
    expect(cs.view().proposals.length).toBe(3);
  });

  it('propose acceptée (vote favorable) : coût, réputation, confiance de tous, owned, réunion close', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    gm.day = 3;
    cs.propose('a');
    expect(gm.council.owned).toContain('a');
    expect(gm.money).toBe(90);
    expect(gm.reputation).toBe(55);
    expect(gm.getTrust('r1')).toBe(1);
    expect(gm.getTrust('r2')).toBe(1);
    expect(gm.council.lastMeetingDay).toBe(3);
    expect(gm.council.meetingsHeld).toBe(1);
    expect(uiBridgeMock.toast).toHaveBeenCalledWith('ok a');
  });

  it('propose rejetée (vote défavorable) : -2 réputation, pas de coût, pas adopted', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.999);
    gm.day = 3;
    cs.propose('a');
    expect(gm.council.owned).not.toContain('a');
    expect(gm.money).toBe(100);
    expect(gm.reputation).toBe(48);
    expect(gm.council.lastMeetingDay).toBe(3);
    expect(uiBridgeMock.toast).toHaveBeenCalledWith('ko a');
  });

  it('propose sans fonds suffisants : rien ne change + toast', () => {
    gm.money = 5;
    gm.day = 3;
    cs.propose('a');
    expect(gm.money).toBe(5);
    expect(gm.reputation).toBe(50);
    expect(gm.council.owned).toEqual([]);
    expect(uiBridgeMock.toast).toHaveBeenCalledWith('Fonds insuffisants pour cette proposition.');
  });

  it('propose une proposition déjà adoptée : ignoré', () => {
    gm.council.owned = ['a'];
    gm.day = 3;
    cs.propose('a');
    expect(gm.money).toBe(100);
    expect(gm.council.meetingsHeld).toBe(0);
  });

  it('endMeeting enregistre la réunion tenue et resynchronise le facteur d’escalade', () => {
    gm.day = 3;
    gm.council.owned = ['b', 'c'];
    cs.endMeeting();
    expect(gm.council.lastMeetingDay).toBe(3);
    expect(gm.council.meetingsHeld).toBe(1);
    expect(gm.escalationFactor).toBeCloseTo(GameRules.escalationFactor(2), 5);
    expect(cs.isMeetingDue()).toBe(false);
  });
});

describe('CouncilSystem (exclusion à 0 d’amitié + sponsor)', () => {
  it('view : un voisin aimé à 0 apparaît en proposition d’exclusion automatique', () => {
    gm.day = 6;
    gm.adjustLiked('r1', -100);
    const v = cs.view();
    expect(v.meetingActive).toBe(true);
    const excl = v.proposals.find((p) => p.id === 'exclusion_r1');
    expect(excl).toBeDefined();
    expect(excl!.title).toContain('R1');
    expect(v.proposals.filter((p) => p.id.startsWith('exclusion_')).length).toBe(1);
  });

  it('propose exclusion acceptée : onExclude appelé avec le voisin, réunion close', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0); // vote < chance => accepté
    gm.day = 6;
    gm.adjustLiked('r1', -100);
    const onExclude = vi.fn();
    cs.onExclude = onExclude;
    cs.propose('exclusion_r1');
    expect(onExclude).toHaveBeenCalledWith('r1');
    expect(gm.council.lastMeetingDay).toBe(6);
  });

  it('propose exclusion rejetée : -2 réputation et jauge "aimé" remontée à exclusionRejectedLiked', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99); // vote défavorable
    gm.day = 6;
    gm.adjustLiked('r1', -100);
    cs.propose('exclusion_r1');
    expect(gm.reputation).toBe(48);
    expect(gm.getLiked('r1')).toBe(CONFIG.exclusionRejectedLiked);
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('rejeté l’exclusion'));
  });

  it('propose avec sponsor : vote accepté => aimé +, rejeté => aimé -', () => {
    gm.day = 6;
    gm.councilProposals = [{ ...proposals[0], id: 'sp1', sponsor: 'r1' }];
    vi.spyOn(Math, 'random').mockReturnValue(0);
    cs.propose('sp1');
    expect(gm.getLiked('r1')).toBe(CONFIG.gaugeStart + CONFIG.likedSponsorAccepted);
    gm.councilProposals = [{ ...proposals[1], id: 'sp2', sponsor: 'r2' }];
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    cs.propose('sp2');
    expect(gm.getLiked('r2')).toBe(CONFIG.gaugeStart - CONFIG.likedSponsorRejected);
  });
});

describe('CouncilSystem (travaux en niveaux : prérequis + agenda filtré)', () => {
  const workProposal = (id: string, element: 'escalier' | 'toit', level: number): CouncilProposalData => ({
    id,
    kind: 'improvement',
    title: id,
    description: '',
    cost: 10,
    reputation: 1,
    moneyPerDay: 0,
    calm: false,
    trustAll: 0,
    accepted: 'ok ' + id,
    rejected: 'ko ' + id,
    work: { element, level, asset: 'asset_' + id }
  });

  beforeEach(() => {
    gm.councilProposals = [
      workProposal('escalier_n1', 'escalier', 1),
      workProposal('escalier_n2', 'escalier', 2),
      workProposal('escalier_n3', 'escalier', 3),
      workProposal('toit_n1', 'toit', 1)
    ];
    gm.day = 3;
  });

  it('propose un niveau 2 sans le niveau 1 : refusé avec toast, rien n’est adopté, réunion toujours active', () => {
    cs.propose('escalier_n2');
    expect(gm.council.owned).toEqual([]);
    expect(gm.money).toBe(100);
    expect(gm.council.lastMeetingDay).toBe(0);
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('niveau 1'));
  });

  it('propose le niveau 1 puis le niveau 2 : adoptés au vote, workLevels reflète la progression', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    cs.propose('escalier_n1');
    expect(gm.council.owned).toEqual(['escalier_n1']);
    gm.day = 6;
    cs.propose('escalier_n2');
    expect(gm.council.owned).toContain('escalier_n2');
    expect(GameRules.workLevels(gm.councilProposals, gm.council.owned).escalier).toBe(2);
  });

  it('agenda : ne tire que des propositions proposables (niveaux verrouillés exclus tant que le précédent n’est pas adopté)', () => {
    const v = cs.view();
    expect(v.proposals.length).toBe(2); // escalier_n1 + toit_n1 uniquement
    expect(v.proposals.map((p) => p.id).sort()).toEqual(['escalier_n1', 'toit_n1']);
    gm.council.owned = ['escalier_n1'];
    const cs2 = new CouncilSystem();
    const v2 = cs2.view();
    expect(v2.proposals.map((p) => p.id).sort()).toEqual(['escalier_n2', 'toit_n1']);
  });
});
