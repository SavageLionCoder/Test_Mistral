import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { GameManager } from '../src/core/GameManager';
import { GameRules } from '../src/core/GameRules';
import { QuestSystem } from '../src/systems/QuestSystem';
import { ScheduleSystem } from '../src/systems/ScheduleSystem';
import { SpecialistSystem } from '../src/systems/SpecialistSystem';
import { InvestigationController } from '../src/systems/InvestigationController';
import { PROACTIVE_ACTIONS, adjustedHours } from '../src/core/ProactiveActions';
import { CONFIG } from '../src/core/GameConfig';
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

const quest = (id: string, extra: Partial<QuestData> = {}): QuestData => ({
  id,
  title: id,
  description: 'd',
  residentId: 'r1',
  mystery: false,
  caseId: '',
  urgence: 1,
  choices: [
    { label: 'A', money: 0, reputation: 5, result: 'ok' },
    { label: 'B', money: 0, reputation: -3, result: 'ko' }
  ],
  ...extra
});

let gm: GameManager;
let qs: QuestSystem;
let sched: ScheduleSystem;
let apts: any[];

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => store.delete(k),
    clear: () => store.clear()
  });
  gm = new GameManager();
  gm.building = { columns: 2 } as any;
  apts = ['r1', 'r2'].map((id, i) => {
    const apt: any = {
      index: i, floor: 0, activeQuest: null, criticality: 0,
      resident: { id, name: 'Voisin ' + id } as unknown as ResidentData,
      residentObj: { setMood: vi.fn() }
    };
    apt.setQuest = vi.fn(async (q: any) => { apt.activeQuest = q; });
    return apt;
  });
  qs = new QuestSystem({ apartments: apts } as unknown as Building);
  sched = new ScheduleSystem(qs);
  qs.scheduler = sched;
  gm.quests = [quest('q1')];
  gm.residents = apts.map((a) => a.resident);
  gm.commonAreas = { hall: 40, cave: 55 };
  vi.spyOn(Math, 'random').mockReturnValue(0);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Chantier 05 — actions proactives planifiables', () => {
  it('catalogue : 4 actions (café, inspection, devis, médiation chantier 17) avec coûts et durées', () => {
    expect(PROACTIVE_ACTIONS.map((a) => a.id)).toEqual(['proactive_cafe', 'proactive_inspect', 'proactive_devis', 'proactive_mediation']);
    expect(PROACTIVE_ACTIONS[0]).toMatchObject({ cost: -2, hours: 1 });
    expect(PROACTIVE_ACTIONS[1]).toMatchObject({ cost: 0, hours: 1 });
    expect(PROACTIVE_ACTIONS[2]).toMatchObject({ cost: 0, hours: 1 });
    expect(PROACTIVE_ACTIONS[3]).toMatchObject({ cost: 0, hours: 2 });
  });

  it('planProactive : réserve 1h dans l agenda (max 1 proactive à la fois)', () => {
    sched.setNow(1, 8);
    expect(sched.planProactive('proactive_devis', 2, 'matin')).toBe(true);
    const e = sched.entryFor('proactive_devis')!;
    expect(e).toMatchObject({ day: 2, slot: 'matin', hours: 1 });
    expect(sched.planProactive('proactive_inspect', 2, 'aprem')).toBe(false); // déjà une proactive
    sched.remove('proactive_devis');
    expect(sched.planProactive('proactive_inspect', 2, 'aprem')).toBe(true);
  });

  it('exécution devis : bon -30% spécialiste posé pour 3 jours puis consommé', () => {
    const specialists = new SpecialistSystem(qs);
    sched.setNow(1, 8);
    sched.planProactive('proactive_devis', 1, 'soir');
    sched.onSlotReached(1, 'soir');
    expect(gm.specialistDiscountUntilDay).toBe(4);
    const baseCost = GameRules.specialistTierCost('standard');
    const before = gm.money;
    expect(specialists.call('plombier', 'standard', 'q1')).toBe(true);
    expect(gm.money).toBe(before - Math.ceil(baseCost * 0.7));
    expect(gm.specialistDiscountUntilDay).toBe(0); // bon consommé
    const before2 = gm.money;
    expect(specialists.call('serrurier', 'standard')).toBe(true);
    expect(gm.money).toBe(before2 - baseCost); // plein tarif ensuite
  });

  it('exécution inspection : +15 sur la zone la plus basse + bouclier préventif', () => {
    gm.building = { columns: 2, commonAreas: [{ id: 'hall', name: 'Hall', condition: 40 }, { id: 'cave', name: 'Cave', condition: 55 }] } as any;
    sched.setNow(1, 8);
    sched.planProactive('proactive_inspect', 1, 'soir');
    sched.onSlotReached(1, 'soir');
    expect(gm.commonAreas['hall']).toBe(55); // zone la plus basse +15
    expect(gm.preventiveShieldDay).toBe(2); // demain, risques de panne -50 %
  });

  it('exécution café : +1 confiance et +10 moral au voisin le plus fragilisé', () => {
    gm.morale = { r1: 30, r2: 60 };
    const trustBefore = gm.getTrust('r1');
    sched.setNow(1, 8);
    sched.planProactive('proactive_cafe', 1, 'soir');
    sched.onSlotReached(1, 'soir');
    expect(gm.getTrust('r1')).toBe(trustBefore + 1);
    expect(gm.getMorale('r1')).toBe(40);
    expect(gm.money).toBe(CONFIG.startMoney - 2);
  });
});


describe('Chantier 05 — paliers de compétences actifs', () => {
  it('Bricoleur niv. 2 : -1h sur toute tâche bricolage de 2h+ (min 1h)', () => {
    const q = quest('brico', { xpTrack: 'bricolage', hours: 3 });
    expect(adjustedHours(q, undefined, 1)).toBe(3);
    expect(adjustedHours(q, undefined, 2)).toBe(2);
    expect(adjustedHours(q, undefined, 3)).toBe(2);
    const short = quest('brico2', { xpTrack: 'bricolage', hours: 1 });
    expect(adjustedHours(short, undefined, 2)).toBe(1);
    const med = quest('med', { xpTrack: 'mediation', hours: 3 });
    expect(adjustedHours(med, undefined, 2)).toBe(3); // hors bricolage : inchangé
  });

  it('Bricoleur niv. 3 : 1 dépannage bricolage gratuit par jour (freeRepairUsedDay)', () => {
    gm.skills = { bricolage: 32, mediation: 0, enquete: 0 };
    const q = quest('repar', { xpTrack: 'bricolage', choices: [{ label: 'Réparer', money: -6, reputation: 2, result: 'ok', hours: 1 }] });
    qs.spawnAt(q, apts[0]);
    const p = qs.queue[0];
    const before = gm.money;
    qs.resolveChoice(p, q.choices[0], { selfDone: true, skipHours: true });
    expect(gm.money).toBe(before); // gratuit : 0 F au lieu de -6
    expect(gm.freeRepairUsedDay).toBe(gm.day);
  });

  it('Médiateur niv. 3 : bouton Apaiser (1x/jour) remet la criticité à 0', () => {
    gm.skills = { bricolage: 0, mediation: 32, enquete: 0 };
    const q = quest('urgent', { urgence: 3 });
    qs.spawnAt(q, apts[0]);
    const p = qs.queue[0];
    p.criticality = 0.9;
    expect(qs.calm(p)).toBe(true);
    expect(p.criticality).toBe(0);
    expect(gm.freeCalmUsedDay).toBe(gm.day);
    p.criticality = 0.5;
    expect(qs.calm(p)).toBe(false); // 1×/jour
    expect(p.criticality).toBe(0.5);
  });

  it('Enquêteur niv. 2 : un faux suspect écarté automatiquement (badge « flair »)', () => {
    const inv = new InvestigationController({ zoomTo: vi.fn(), resetZoom: vi.fn() } as any, qs);
    gm.skills = { bricolage: 0, mediation: 0, enquete: 18 };
    gm.cases = [{ id: 'c1', questId: 'm1', briefing: 'b', clues: [], suspects: ['A', 'B', 'C'], correct: 1, success: '', fail: '', money: 5, reputation: 2, clue: 'Indice flair' }] as any;
    const p = { data: quest('m1', { mystery: true, caseId: 'c1' }), apartment: null, cardEl: null, bubbleEl: null } as any;
    inv.begin(p);
    const labels = uiBridgeMock.showInvestigation.mock.calls[uiBridgeMock.showInvestigation.mock.calls.length - 1][2] as string[];
    expect(labels.length).toBe(2); // 3 suspects - 1 faux écarté
    expect(labels).not.toContain('A'); // A est un faux suspect (correct = B)
  });

  it('Enquêteur niv. 3 : 1 indice gratuit révélé à l ouverture d un mystère', () => {
    const inv = new InvestigationController({ zoomTo: vi.fn(), resetZoom: vi.fn() } as any, qs);
    gm.skills = { bricolage: 0, mediation: 0, enquete: 32 };
    gm.cases = [{ id: 'c1', questId: 'm1', briefing: 'b', clues: [], suspects: ['A', 'B'], correct: 0, success: '', fail: '', money: 5, reputation: 2, clue: 'Indice offert' }] as any;
    const p = { data: quest('m1', { mystery: true, caseId: 'c1' }), apartment: null, cardEl: null, bubbleEl: null } as any;
    inv.begin(p);
    expect(gm.clues).toContain('Indice offert');
  });

  it('persistance : specialistDiscountUntilDay / preventiveShieldDay / freeRepairUsedDay / freeCalmUsedDay', () => {
    gm.specialistDiscountUntilDay = 4;
    gm.preventiveShieldDay = 3;
    gm.freeRepairUsedDay = 2;
    gm.freeCalmUsedDay = 2;
    gm.save();
    const gm2 = new GameManager();
    gm2.load();
    expect(gm2.specialistDiscountUntilDay).toBe(4);
    expect(gm2.preventiveShieldDay).toBe(3);
    expect(gm2.freeRepairUsedDay).toBe(2);
    expect(gm2.freeCalmUsedDay).toBe(2);
  });
});
