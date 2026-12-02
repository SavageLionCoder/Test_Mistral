import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { GameManager } from '../src/core/GameManager';
import { IncidentSystem } from '../src/systems/IncidentSystem';
import type { Building } from '../src/world/Building';
import type { QuestSystem } from '../src/systems/QuestSystem';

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

function makeApt(active: boolean): any {
  return {
    activeQuest: active ? { id: 'q' } : null,
    criticality: 0,
    tickCriticality(dt: number) {
      this.criticality = Math.min(1, this.criticality + dt / 25);
    }
  };
}

let gm: GameManager;

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear()
  });
  gm = new GameManager();
});
afterEach(() => vi.unstubAllGlobals());

describe('IncidentSystem (escalade des quêtes ignorées)', () => {
  it('escalade quand la criticalité atteint 1 (25 s de base)', () => {
    const apt = makeApt(true);
    const building = { apartments: [apt] } as unknown as Building;
    const quests = { escalate: vi.fn() } as unknown as QuestSystem;
    const inc = new IncidentSystem(building, quests);
    inc.update(24);
    expect(quests.escalate).not.toHaveBeenCalled();
    inc.update(1);
    expect(quests.escalate).toHaveBeenCalledTimes(1);
    expect(quests.escalate).toHaveBeenCalledWith(apt);
  });

  it('le facteur d’escalade (règles apaisantes) ralentit la montée en criticalité', () => {
    const apt = makeApt(true);
    const building = { apartments: [apt] } as unknown as Building;
    const quests = { escalate: vi.fn() } as unknown as QuestSystem;
    const inc = new IncidentSystem(building, quests);
    gm.escalationFactor = 0.5;
    inc.update(25);
    expect(apt.criticality).toBeCloseTo(0.5, 5);
    expect(quests.escalate).not.toHaveBeenCalled();
    inc.update(25);
    expect(quests.escalate).toHaveBeenCalledTimes(1);
  });

  it('quête planifiée dans le calendrier : plus de compte à rebours ni d’escalade', () => {
    const apt = makeApt(true);
    const building = { apartments: [apt] } as unknown as Building;
    const quests = { escalate: vi.fn() } as unknown as QuestSystem;
    const inc = new IncidentSystem(building, quests);
    gm.schedule = [{ questId: 'q', day: 2, slot: 'matin', hours: 1, receivedDay: 1 }];
    inc.update(100);
    expect(apt.criticality).toBe(0); // aucun tick
    expect(quests.escalate).not.toHaveBeenCalled();
  });

  it('rien ne se passe en pause, en game over, ou sans quête active', () => {
    const apt = makeApt(true);
    const free = makeApt(false);
    const building = { apartments: [apt, free] } as unknown as Building;
    const quests = { escalate: vi.fn() } as unknown as QuestSystem;
    const inc = new IncidentSystem(building, quests);
    gm.setPaused(true);
    inc.update(100);
    expect(apt.criticality).toBe(0);
    gm.setPaused(false);
    gm.gameOver = true;
    inc.update(100);
    expect(apt.criticality).toBe(0);
    expect(quests.escalate).not.toHaveBeenCalled();
  });

  it('tâche d’entretien sans appartement : monte en criticalité puis appelle escalateCommon (sauf si planifiée)', () => {
    const building = { apartments: [] } as unknown as Building;
    const p = { data: { id: 'maint_hall_j1', urgence: 1, maintenance: 'balayer' }, apartment: null, criticality: 0 };
    const quests = { queue: [p], escalate: vi.fn(), escalateCommon: vi.fn() } as unknown as QuestSystem;
    const inc = new IncidentSystem(building, quests);
    inc.update(30);
    expect(p.criticality).toBeGreaterThan(0.5);
    expect(quests.escalateCommon).not.toHaveBeenCalled();
    inc.update(30);
    expect(quests.escalateCommon).toHaveBeenCalledWith(p);
  });
});
