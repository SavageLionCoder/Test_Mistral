import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { GameManager } from '../src/core/GameManager';
import { CONFIG } from '../src/core/GameConfig';
import { CommonAreaSystem } from '../src/systems/CommonAreaSystem';
import type { QuestSystem } from '../src/systems/QuestSystem';
import type { BuildingData, MaintenanceTaskData, QuestData } from '../src/core/types';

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

const TASKS: MaintenanceTaskData[] = [
  { id: 'balayer', icon: '🧹', name: 'Balayer le hall', description: 'd', areaId: 'hall', ap: 1, money: 0, restore: 20, xp: 1 },
  { id: 'grand_menage', icon: '✨', name: 'Grand ménage', description: 'd', areaId: '*', allAreas: true, ap: 3, money: 4, restore: 15, xp: 3 }
];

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
  quests = { queue: [], spawnSpecial: vi.fn(), spawnQuest: vi.fn() } as unknown as QuestSystem;
  cas = new CommonAreaSystem(quests);
  cas.setTasks(TASKS);
  vi.spyOn(Math, 'random').mockReturnValue(0);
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
    expect(events).toContain('common');
  });

  it('onNewDay : spawn d’une tâche d’entretien dans la file (comme une quête)', () => {
    cas.init();
    cas.onNewDay();
    expect(quests.spawnQuest).toHaveBeenCalledTimes(1);
    const q = (quests.spawnQuest as ReturnType<typeof vi.fn>).mock.calls[0][0] as QuestData;
    expect(q.maintenance).toBe('balayer'); // random 0 => 1re tâche éligible (hall 48 < 100, pas < 30)
    expect(q.id).toContain('maint_balayer');
    expect(q.choices.length).toBe(2);
  });

  it('onNewDay : pas de spawn si une tâche d’entretien est déjà en attente', () => {
    cas.init();
    (quests as any).queue = [{ data: { id: 'maint_balayer_j1', maintenance: 'balayer' } }];
    cas.onNewDay();
    expect(quests.spawnQuest).not.toHaveBeenCalled();
  });

  it('onNewDay : pas de spawn si aucune zone enregistrée (rien à entretenir)', () => {
    gm.commonAreas = {};
    cas.onNewDay();
    expect(quests.spawnQuest).not.toHaveBeenCalled();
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

  it('onNewDay : rien en game over', () => {
    gm.commonAreas = { hall: 5 };
    gm.gameOver = true;
    cas.onNewDay();
    expect(gm.commonAreas.hall).toBe(5);
    expect(gm.reputation).toBe(CONFIG.startReputation);
    expect(quests.spawnQuest).not.toHaveBeenCalled();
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

  it('onMaintenanceResolved(didIt=true) : restaure la zone cible, +XP bricolage, émet common', () => {
    gm.commonAreas = { hall: 50, cave: 80 };
    const events: string[] = [];
    gm.on('common', () => events.push('common'));
    cas.onMaintenanceResolved('balayer', true);
    expect(gm.commonAreas.hall).toBe(70);
    expect(gm.commonAreas.cave).toBe(80); // zone non ciblée inchangée
    expect(gm.skills.bricolage).toBe(1);
    expect(events).toEqual(['common']);
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('Balayer le hall'));
  });

  it('onMaintenanceResolved(didIt=true) sur tâche globale : restaure toutes les zones (clamp 100)', () => {
    gm.commonAreas = { hall: 95, cave: 40 };
    cas.onMaintenanceResolved('grand_menage', true);
    expect(gm.commonAreas.hall).toBe(100);
    expect(gm.commonAreas.cave).toBe(55);
    expect(gm.skills.bricolage).toBe(3);
  });

  it('onMaintenanceResolved(didIt=false) : pénalité de dégradation sur la zone', () => {
    gm.commonAreas = { hall: 50, cave: 80 };
    cas.onMaintenanceResolved('balayer', false);
    expect(gm.commonAreas.hall).toBe(50 - CONFIG.maintenanceMissPenalty);
    expect(gm.commonAreas.cave).toBe(80);
    expect(gm.skills.bricolage).toBe(0); // pas d’XP si on ignore
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('dégrade'));
  });

  it('onMaintenanceMissed (quête expirée) : pénalité + toast + sfx erreur + émet common', () => {
    gm.commonAreas = { hall: 50 };
    const events: string[] = [];
    gm.on('common', () => events.push('common'));
    cas.onMaintenanceMissed('balayer');
    expect(gm.commonAreas.hall).toBe(50 - CONFIG.maintenanceMissPenalty);
    expect(events).toEqual(['common']);
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('dégrade'));
  });

  it('onMaintenanceResolved/Missed : tâche inconnue => no-op', () => {
    gm.commonAreas = { hall: 50 };
    cas.onMaintenanceResolved('inconnue', true);
    cas.onMaintenanceMissed('inconnue');
    expect(gm.commonAreas.hall).toBe(50);
  });
});
