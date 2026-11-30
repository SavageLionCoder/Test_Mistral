import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { GameManager } from '../src/core/GameManager';
import { CONFIG } from '../src/core/GameConfig';
import { GameRules } from '../src/core/GameRules';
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

const quest = (id: string, xpTrack: QuestData['xpTrack'], urgence: number, choices: QuestData['choices'], extra: Partial<QuestData> = {}): QuestData => ({
  id,
  title: 'Quête ' + id,
  description: 'd',
  residentId: 'r1',
  mystery: false,
  caseId: '',
  xpTrack,
  urgence: urgence as QuestData['urgence'],
  choices,
  ...extra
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
  quests = { queue: [], resolveChoice: vi.fn(), spawnSpecial: vi.fn(), startInvestigation: vi.fn() } as unknown as QuestSystem;
  spec = new SpecialistSystem(quests);
  vi.spyOn(Math, 'random').mockReturnValue(0); // délai = min du palier
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('SpecialistSystem.call — paliers (le prix fixe le délai)', () => {
  it('standard : -12 argent, intervention planifiée au lendemain (J+1)', () => {
    expect(spec.call('plombier')).toBe(true);
    expect(gm.money).toBe(CONFIG.startMoney - CONFIG.specialistTiers.standard.cost);
    expect(gm.specialists).toEqual([{ kind: 'plombier', arrivalDay: gm.day + 1, tier: 'standard' }]);
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('intervention J'));
  });

  it('éco : -6 argent, délai J+3 (random=0) et palier enregistré', () => {
    expect(spec.call('serrurier', 'eco')).toBe(true);
    expect(gm.money).toBe(CONFIG.startMoney - CONFIG.specialistTiers.eco.cost);
    expect(gm.specialists).toEqual([{ kind: 'serrurier', arrivalDay: gm.day + 3, tier: 'eco' }]);
  });

  it('urgence : -30 argent, délai 0 => intervention immédiate dans la journée, rien de planifié', () => {
    (quests as any).queue = [pending(quest('fuite', 'bricolage', 3, [{ label: 'A', money: 5, reputation: 5, result: 'a' }], { specialist: 'plombier' }))];
    expect(spec.call('plombier', 'urgence')).toBe(true);
    expect(gm.money).toBe(CONFIG.startMoney - CONFIG.specialistTiers.urgence.cost);
    expect(gm.specialists).toEqual([]);
    expect(quests.resolveChoice).toHaveBeenCalledTimes(1);
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('aujourd'));
  });

  it('appel lié à une quête : questId enregistré dans l’intervention planifiée', () => {
    expect(spec.call('plombier', 'standard', 'fuite')).toBe(true);
    expect(gm.specialists[0].questId).toBe('fuite');
  });

  it('fonds insuffisants selon le coût du palier => false + toast, aucun spécialiste', () => {
    gm.money = CONFIG.specialistTiers.urgence.cost - 1;
    expect(spec.call('detective', 'urgence')).toBe(false);
    expect(gm.specialists).toEqual([]);
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('Fonds insuffisants'));
    gm.money = CONFIG.specialistTiers.eco.cost - 1;
    expect(spec.call('detective', 'eco')).toBe(false);
  });
});

describe('SpecialistSystem.onNewDay (intervention)', () => {
  it('spécialiste arrivé : résout TOUTES les quêtes de son type (et libère leurs créneaux), meilleur choix chacune', () => {
    const qLow = quest('q-low', 'bricolage', 1, [{ label: 'A', money: 1, reputation: 1, result: 'a' }], { specialist: 'plombier' });
    const qHigh = quest('q-high', 'bricolage', 3, [
      { label: 'Mauvais', money: 1, reputation: 1, result: 'm' },
      { label: 'Meilleur', money: 5, reputation: 4, result: 'b' }
    ], { specialist: 'plombier' });
    const qOther = quest('q-other', 'enquete', 3, [{ label: 'X', money: 9, reputation: 9, result: 'x' }], { specialist: 'serrurier' });
    (quests as any).queue = [pending(qLow), pending(qOther), pending(qHigh)];
    spec.call('plombier'); // arrivalDay = day + 1
    gm.nextDay();
    spec.onNewDay();
    expect(quests.resolveChoice).toHaveBeenCalledTimes(2); // qLow + qHigh, pas qOther (autre type)
    expect(quests.resolveChoice).toHaveBeenCalledWith((quests as any).queue[0], qLow.choices[0], expect.objectContaining({ skipHours: true }));
    expect(quests.resolveChoice).toHaveBeenCalledWith((quests as any).queue[2], qHigh.choices[1], expect.objectContaining({ daysDelayed: 0, skipHours: true }));
    expect(gm.specialists).toEqual([]);
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('a réglé'));
  });

  it('appel lié à une quête d’un autre type : seules les quêtes du type du spécialiste sont résolues', () => {
    const qLinked = quest('fuite', 'bricolage', 1, [{ label: 'L', money: 1, reputation: 1, result: 'l' }], { specialist: 'plombier' });
    const qUrgent = quest('q-urgent', 'bricolage', 3, [{ label: 'U', money: 9, reputation: 9, result: 'u' }], { specialist: 'serrurier' });
    (quests as any).queue = [pending(qLinked), pending(qUrgent)];
    spec.call('plombier', 'standard', 'fuite');
    gm.nextDay();
    spec.onNewDay();
    expect(quests.resolveChoice).toHaveBeenCalledTimes(1);
    expect(quests.resolveChoice).toHaveBeenCalledWith((quests as any).queue[0], qLinked.choices[0], expect.anything());
  });

  it('quête liée disparue de la file => repli sur les quêtes du domaine du spécialiste', () => {
    const qUrgent = quest('q-urgent', 'bricolage', 3, [{ label: 'U', money: 9, reputation: 9, result: 'u' }], { specialist: 'plombier' });
    (quests as any).queue = [pending(qUrgent)];
    spec.call('plombier', 'standard', 'fuite_absente');
    gm.nextDay();
    spec.onNewDay();
    expect(quests.resolveChoice).toHaveBeenCalledWith((quests as any).queue[0], qUrgent.choices[0], expect.anything());
  });

  it('quête liée mystère => le détective lance l’enquête au lieu de résoudre directement', () => {
    const qMyst = quest('colis', 'enquete', 3, [{ label: 'Enquêter', money: 0, reputation: 0, result: 'x' }], { mystery: true, caseId: 'colis_vole' });
    (quests as any).queue = [pending(qMyst)];
    spec.call('detective', 'standard', 'colis');
    gm.nextDay();
    spec.onNewDay();
    expect(quests.startInvestigation).toHaveBeenCalledWith((quests as any).queue[0]);
    expect(quests.resolveChoice).not.toHaveBeenCalled();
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
    vi.spyOn(Math, 'random').mockReturnValue(0.99); // délai = max du palier
    spec.call('serrurier', 'eco'); // J+4
    gm.nextDay();
    spec.onNewDay();
    expect(gm.specialists.length).toBe(1);
    expect(quests.resolveChoice).not.toHaveBeenCalled();
    gm.gameOver = true;
    spec.onNewDay();
    expect(quests.resolveChoice).not.toHaveBeenCalled();
  });
});

describe('SpecialistSystem.planning', () => {
  it('retourne les CONFIG.planningDays prochains jours (J+1..J+4) avec les interventions au bon jour', () => {
    gm.specialists = [
      { kind: 'plombier', arrivalDay: gm.day + 1, tier: 'standard', questId: 'fuite' },
      { kind: 'serrurier', arrivalDay: gm.day + 4, tier: 'eco' }
    ];
    const p = spec.planning();
    expect(p.map((d) => d.day)).toEqual([gm.day + 1, gm.day + 2, gm.day + 3, gm.day + 4]);
    expect(p[0].items[0].kind).toBe('plombier');
    expect(p[0].items[0].questId).toBe('fuite');
    expect(p[1].items).toEqual([]);
    expect(p[3].items[0].kind).toBe('serrurier');
  });
});

describe('SpecialistSystem — société de nettoyage (via le téléphone, coûteuse)', () => {
  it('call("nettoyage") : coûte CONFIG.cleaningCompanyCost (> spécialiste classique), planifiée 1-4 j', () => {
    expect(CONFIG.cleaningCompanyCost).toBeGreaterThan(GameRules.specialistTierCost('standard'));
    gm.money = CONFIG.cleaningCompanyCost;
    expect(spec.call('nettoyage')).toBe(true);
    expect(gm.money).toBe(0);
    expect(gm.specialists[0].kind).toBe('nettoyage');
    expect(gm.specialists[0].arrivalDay).toBeGreaterThan(gm.day);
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
