import { describe, it, expect, beforeEach, vi } from 'vitest';
import { GameManager } from '../src/core/GameManager';
import { conciergeBadge, lodgeTabBadges, refreshHud } from '../src/ui/HudRefresh';
import type { PendingQuest, QuestSystem } from '../src/systems/QuestSystem';
import type { CouncilSystem } from '../src/systems/CouncilSystem';
import type { EconomySystem } from '../src/systems/EconomySystem';
import type { QuestData } from '../src/core/types';

const q = (id: string, extra: Partial<QuestData> = {}): QuestData => ({
  id,
  title: 'Q' + id,
  description: 'd',
  residentId: 'r1',
  mystery: false,
  caseId: '',
  choices: [{ label: 'A', money: 1, reputation: 1, result: 'ok' }],
  ...extra
});
const pending = (id: string, extra: Partial<QuestData> = {}): PendingQuest =>
  ({ data: q(id, extra), apartment: null, cardEl: null, bubbleEl: null }) as PendingQuest;

function memStorage(): Storage {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => (m.has(k) ? (m.get(k) as string) : null),
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() { return m.size; }
  } as Storage;
}

describe('Chantier 10 — HUD : priorités du badge concierge et badges d\u2019onglets', () => {
  let gm: GameManager;
  let quests: QuestSystem;
  let council: CouncilSystem;
  let economy: EconomySystem;

  beforeEach(() => {
    vi.stubGlobal('localStorage', memStorage());
    gm = new GameManager();
    quests = { queue: [] } as unknown as QuestSystem;
    council = { isMeetingDue: () => false } as unknown as CouncilSystem;
    economy = { dailyNetFlux: () => 4 } as unknown as EconomySystem;
  });

  it('rien \u00e0 signaler : badge concierge null, tous les badges d\u2019onglets vides', () => {
    expect(conciergeBadge(gm, quests, council)).toBeNull();
    expect(lodgeTabBadges(gm, quests, council)).toEqual({ agenda: false, phone: 0, council: false, immeuble: 0, clues: 0 });
  });

  it('urgence non planifi\u00e9e ou conseil ouvert \u2192 prio urgent', () => {
    quests.queue = [pending('a', { urgence: 3 })];
    expect(conciergeBadge(gm, quests, council)?.prio).toBe('urgent');
    quests.queue = [pending('a')];
    council.isMeetingDue = () => true;
    expect(conciergeBadge(gm, quests, council)?.prio).toBe('urgent');
  });

  it('contrat propos\u00e9 ou dossier candidat \u2192 prio action', () => {
    gm.contract.offered = ['c1'];
    expect(conciergeBadge(gm, quests, council)?.prio).toBe('action');
    gm.contract.offered = [];
    gm.pendingCandidates = { '0': { ids: ['r9'], offerDay: 1 } };
    expect(conciergeBadge(gm, quests, council)?.prio).toBe('action');
  });

  it('appels non planifi\u00e9s \u2192 prio info avec le compte', () => {
    quests.queue = [pending('a'), pending('b'), pending('c')];
    const b = conciergeBadge(gm, quests, council);
    expect(b?.prio).toBe('info');
    expect(b?.count).toBe(3);
  });

  it('badges d\u2019onglets : agenda (contrat/retard), phone, conseil, immeuble (candidats), indices (myst\u00e8res)', () => {
    quests.queue = [pending('a'), pending('m', { mystery: true })];
    gm.contract.offered = ['c1'];
    gm.pendingCandidates = { '0': { ids: ['r9', 'r8'], offerDay: 1 }, '2': { ids: ['r7'], offerDay: 1 } };
    council.isMeetingDue = () => true;
    gm.schedule = [{ questId: 'z', day: 0, slot: 'matin', hours: 1, receivedDay: 0 }] as never;
    gm.day = 1;
    expect(lodgeTabBadges(gm, quests, council)).toEqual({ agenda: true, phone: 2, council: true, immeuble: 3, clues: 1 });
  });

  it('refreshHud propage tout : badge concierge, badges d\u2019onglets, flux net, seuil r\u00e9p., compteur lobby', () => {
    quests.queue = [pending('a', { urgence: 3 }), pending('m', { mystery: true })];
    gm.pendingCandidates = { '0': { ids: ['r9'], offerDay: 1 } };
    const ui = {
      refreshConciergeBadge: vi.fn(),
      refreshLodgeTabBadges: vi.fn(),
      refreshMoneyTrend: vi.fn(),
      refreshRepTarget: vi.fn(),
      refreshLobbyQueue: vi.fn()
    };
    refreshHud(gm, quests, council, economy, ui as never);
    expect(ui.refreshConciergeBadge).toHaveBeenCalledWith({ prio: 'urgent', count: 2 });
    expect(ui.refreshLodgeTabBadges).toHaveBeenCalledWith({ agenda: false, phone: 2, council: false, immeuble: 1, clues: 1 });
    expect(ui.refreshMoneyTrend).toHaveBeenCalledWith(4);
    expect(ui.refreshRepTarget).toHaveBeenCalledWith(expect.any(Number));
    expect(ui.refreshLobbyQueue).toHaveBeenCalledWith(2, 0);
  });

  it('refreshHud au niveau max : seuil de r\u00e9putation masqu\u00e9 (null)', () => {
    gm.buildingLevel = 5;
    const ui = { refreshConciergeBadge: vi.fn(), refreshLodgeTabBadges: vi.fn(), refreshMoneyTrend: vi.fn(), refreshRepTarget: vi.fn(), refreshLobbyQueue: vi.fn() };
    refreshHud(gm, quests, council, economy, ui as never);
    expect(ui.refreshRepTarget).toHaveBeenCalledWith(null);
  });
});
