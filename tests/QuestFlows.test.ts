import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { GameManager } from '../src/core/GameManager';
import { CONFIG } from '../src/core/GameConfig';
import { QuestSystem } from '../src/systems/QuestSystem';
import type { PendingQuest } from '../src/systems/QuestSystem';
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

function makeApt(id: string): any {
  const apt: any = {
    index: 0,
    activeQuest: null,
    criticality: 0,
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
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear()
  });
  gm = new GameManager();
  gm.building = { columns: 2 } as any;
  apts = ['r1', 'r2', 'r3'].map((id, i) => {
    const a = makeApt(id);
    a.index = i;
    return a;
  });
  const building = {
    apartments: apts,
    apartmentOfResident: (id: string) => apts.find((a) => a.resident.id === id) ?? null,
    firstFree: () => apts.find((a) => !a.activeQuest) ?? null
  } as unknown as Building;
  qs = new QuestSystem(building);
  gm.quests = [quest('q1')];
  gm.poolQuests = gm.quests;
  vi.spyOn(Math, 'random').mockReturnValue(0);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('QuestSystem (file de phase, follow-ups, ouverture de fiche)', () => {
  it('spawnSpecial différé si la phase ne correspond pas, puis spawné à la bonne phase', () => {
    qs.spawnSpecial('cambriolage'); // quête de nuit (when: 'night')
    expect(qs.queue.length).toBe(0);
    qs.update(0.1, 'night');
    expect(qs.queue.length).toBe(1);
    expect(qs.queue[0].data.id).toBe('cambriolage');
  });

  it('spawnSpecial avec id inconnu => ignoré', () => {
    qs.spawnSpecial('inconnu');
    qs.update(0.1, 'day');
    expect(qs.queue.length).toBe(0);
  });

  it('update : enchaîne la quête suivante (next) via la file followups', () => {
    gm.quests = [quest('q1', { next: 'q2' }), quest('q2')];
    gm.poolQuests = [gm.quests[0]];
    qs.update(CONFIG.questInterval);
    const p = qs.queue[0];
    qs.resolveChoice(p, p.data.choices[0]);
    qs.update(0.1); // rejoue la followup q2
    expect(qs.queue.length).toBe(1);
    expect(qs.queue[0].data.id).toBe('q2');
  });

  it('onNewDay : rejoue les cascades programmées (followupsNextDay)', () => {
    gm.quests = [quest('q1', { cascade: 'fuite_propagee' })];
    gm.poolQuests = [gm.quests[0]];
    qs.update(CONFIG.questInterval);
    qs.escalate(apts[0]); // cascade => followupsNextDay
    qs.onNewDay();
    expect(qs.queue.length).toBe(1);
    expect(qs.queue[0].data.id).toBe('fuite_propagee');
  });

  it('open : met en pause et affiche la fiche ; open(null) ne fait rien ; dismissSheet rend la main', () => {
    qs.update(CONFIG.questInterval);
    const p = qs.queue[0];
    qs.open(p);
    expect(gm.paused).toBe(true);
    expect(uiBridgeMock.showSheet).toHaveBeenCalledWith(p, 'Voisin r1');
    qs.open(null);
    expect(uiBridgeMock.showSheet).toHaveBeenCalledTimes(1);
    qs.dismissSheet();
    expect(gm.paused).toBe(false);
    expect(uiBridgeMock.hideSheet).toHaveBeenCalledTimes(1);
  });

  it('openFromApartment : ouvre la quête de l’appartement, ou rien', () => {
    qs.update(CONFIG.questInterval);
    qs.openFromApartment(apts[0]);
    expect(uiBridgeMock.showSheet).toHaveBeenCalledTimes(1);
    qs.dismissSheet();
    qs.openFromApartment(apts[1]);
    expect(uiBridgeMock.showSheet).toHaveBeenCalledTimes(1);
  });
});

describe('QuestSystem (coût PA avec skills, postpone, investigation)', () => {
  it('apCostFor : skill bricolage niv 2 => -1 PA (min 1), niv 3 => gratuit une fois/jour', () => {
    const q = quest('q1', { ap: 3 });
    expect(qs.apCostFor(q)).toBe(3);
    gm.addXp('bricolage', 5); // niv 1 (seuil 5)
    expect(qs.apCostFor(q)).toBe(3);
    gm.addXp('bricolage', 7); // 12 xp => niv 2
    expect(qs.apCostFor(q)).toBe(2);
    gm.addXp('bricolage', 8); // 20 xp => niv 3
    expect(qs.apCostFor(q)).toBe(0);
    expect(qs.apCostFor(q)).toBe(2); // compétence gratuite déjà utilisée aujourd'hui : reste le -1 du niv 2
  });

  it('apCostFor : les autres pistes (mediation/enquete) ne bénéficient pas du bonus bricolage', () => {
    gm.addXp('bricolage', 20);
    expect(qs.apCostFor(quest('q1', { ap: 3, xpTrack: 'mediation' }))).toBe(3);
  });

  it('resolveChoice sans assez de PA => toast + erreur, quête conservée', () => {
    gm.actionPoints = 0;
    qs.update(CONFIG.questInterval);
    const p = qs.queue[0];
    qs.resolveChoice(p, p.data.choices[0]);
    expect(qs.queue.length).toBe(1);
    expect(gm.questsResolved).toBe(0);
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining("Pas assez de points d'action"));
  });

  it('postpone : voisin non fiable => refus ; fiable => reportée (criticality 0.4, fiche fermée)', () => {
    qs.update(CONFIG.questInterval);
    const p = qs.queue[0];
    qs.postpone(p);
    expect(p.postponed).toBeUndefined();
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('pas confiance'));
    gm.adjustTrust('r1', 1);
    qs.postpone(p);
    expect(p.postponed).toBe(true);
    expect(apts[0].criticality).toBe(0.4);
    qs.postpone(p); // déjà reportée
    expect(uiBridgeMock.toast).toHaveBeenCalledWith('Déjà reportée.');
  });

  it('postpone : skill mediation niv 3 permet de reporter sans confiance', () => {
    gm.addXp('mediation', 20); // niv 3
    qs.update(CONFIG.questInterval);
    const p = qs.queue[0];
    qs.postpone(p);
    expect(p.postponed).toBe(true);
  });

  it('startInvestigation : dépense les PA, ferme la fiche, émet l’événement', () => {
    gm.quests = [quest('q1', { mystery: true, caseId: 'c' })];
    gm.poolQuests = gm.quests;
    qs.update(CONFIG.questInterval);
    const p = qs.queue[0];
    const events: unknown[] = [];
    gm.on('startInvestigation', (x) => events.push(x));
    qs.startInvestigation(p);
    expect(events).toEqual([p]);
    expect(gm.actionPoints).toBe(CONFIG.actionPointsPerDay - 1);
    expect(uiBridgeMock.hideSheet).toHaveBeenCalled();
  });

  it('startInvestigation sans PA => toast, pas d’événement', () => {
    gm.actionPoints = 0;
    gm.quests = [quest('q1', { mystery: true, caseId: 'c' })];
    gm.poolQuests = gm.quests;
    qs.update(CONFIG.questInterval);
    const p = qs.queue[0];
    const events: unknown[] = [];
    gm.on('startInvestigation', (x) => events.push(x));
    qs.startInvestigation(p);
    expect(events).toEqual([]);
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining("Pas assez de points d'action"));
  });

  it('resolveChoice dépense le coût de la réponse : 2 PA si positif pour tous, 1 si mixte, 0 si négatif', () => {
    gm.quests = [
      quest('q1', { choices: [{ label: '++', money: 4, reputation: 3, result: 'ok' }] }),
      quest('q2', { choices: [{ label: '+-', money: 4, reputation: -2, result: 'mix' }] }),
      quest('q3', { choices: [{ label: '--', money: -4, reputation: -2, result: 'ko' }] })
    ];
    gm.poolQuests = gm.quests;
    qs.update(CONFIG.questInterval);
    qs.resolveChoice(qs.queue[0], qs.queue[0].data.choices[0]); // q1 : +4/+3 -> 2 PA
    expect(gm.actionPoints).toBe(CONFIG.actionPointsPerDay - 2);
    qs.update(CONFIG.questInterval);
    qs.resolveChoice(qs.queue[0], qs.queue[0].data.choices[0]); // q2 : +4/-2 -> 1 PA
    expect(gm.actionPoints).toBe(CONFIG.actionPointsPerDay - 3);
    qs.update(CONFIG.questInterval);
    qs.resolveChoice(qs.queue[0], qs.queue[0].data.choices[0]); // q3 : -4/-2 -> 0 PA
    expect(gm.actionPoints).toBe(CONFIG.actionPointsPerDay - 3);
  });

  it('choiceCostFor : bonus bricolage sur le coût de réponse (niv 2 -> -1 PA min 0, niv 3 -> gratuit 1x/jour)', () => {
    gm.quests = [
      quest('q1', { choices: [{ label: '++', money: 4, reputation: 3, result: 'ok' }] }),
      quest('q2', { choices: [{ label: '++', money: 4, reputation: 3, result: 'ok' }] })
    ];
    gm.poolQuests = gm.quests;
    gm.addXp('bricolage', 12); // niv 2
    qs.update(CONFIG.questInterval);
    qs.resolveChoice(qs.queue[0], qs.queue[0].data.choices[0]); // 2 - 1 = 1 PA
    expect(gm.actionPoints).toBe(CONFIG.actionPointsPerDay - 1);
    gm.addXp('bricolage', 8); // niv 3
    qs.update(CONFIG.questInterval);
    qs.resolveChoice(qs.queue[0], qs.queue[0].data.choices[0]); // gratuit (compétence gratuite du jour)
    expect(gm.actionPoints).toBe(CONFIG.actionPointsPerDay - 1);
  });

  it('escalate avec cascade : la fuite se propage en dessous (followup lendemain) + mediation niv 2 adoucit', () => {
    gm.quests = [quest('q1', { cascade: 'fuite_propagee' })];
    gm.poolQuests = gm.quests;
    gm.addXp('mediation', 12); // niv 2 => -5 + 2 = -3
    qs.update(CONFIG.questInterval);
    qs.escalate(apts[0]);
    expect(gm.reputation).toBe(CONFIG.startReputation - 3);
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('propagée en dessous'));
    qs.onNewDay();
    expect(qs.queue[0]?.data.id).toBe('fuite_propagee');
  });
});

describe('QuestSystem — tâches d’entretien (arrivent comme des quêtes)', () => {
  const maintQuest = (id = 'maint_balayer_j1'): QuestData =>
    quest(id, {
      maintenance: 'balayer',
      ap: 1,
      choices: [
        { label: 'Faire la tâche', money: 0, reputation: 2, result: 'fait' },
        { label: 'Ignorer', money: 0, reputation: -3, result: 'ignoré' }
      ]
    });

  it('spawnQuest : ajoute la quête à la file (carte + bulle)', () => {
    qs.spawnQuest(maintQuest());
    expect(qs.queue.length).toBe(1);
    expect(qs.queue[0].data.maintenance).toBe('balayer');
    expect(uiBridgeMock.spawnCard).toHaveBeenCalled();
    expect(uiBridgeMock.spawnBubble).toHaveBeenCalled();
  });

  it('resolveChoice « faire » : compteur incrémenté, quête résolue, plafond 2/jour atteint au 2e', () => {
    qs.spawnQuest(maintQuest());
    const p = qs.queue[0];
    const resolved: unknown[] = [];
    qs.onQuestResolved = (pp, c) => resolved.push([pp, c]);
    qs.resolveChoice(p, p.data.choices[0]);
    expect(gm.maintenanceDoneToday).toBe(1);
    expect(qs.queue.length).toBe(0);
    expect(resolved.length).toBe(1);
    qs.spawnQuest(maintQuest('maint_vitres_j1'));
    qs.resolveChoice(qs.queue[0], qs.queue[0].data.choices[0]);
    expect(gm.maintenanceDoneToday).toBe(CONFIG.maintenanceMaxPerDay);
  });

  it('resolveChoice « faire » au-delà du plafond (2/jour) => refus, quête conservée, pas de PA dépensés', () => {
    gm.maintenanceDoneToday = CONFIG.maintenanceMaxPerDay;
    qs.spawnQuest(maintQuest());
    const p = qs.queue[0];
    const apBefore = gm.actionPoints;
    qs.resolveChoice(p, p.data.choices[0]);
    expect(qs.queue.length).toBe(1);
    expect(gm.actionPoints).toBe(apBefore);
    expect(gm.maintenanceDoneToday).toBe(CONFIG.maintenanceMaxPerDay);
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('entretien'));
  });

  it('resolveChoice « ignorer » : quête résolue sans incrémenter le compteur', () => {
    qs.spawnQuest(maintQuest());
    const p = qs.queue[0];
    qs.resolveChoice(p, p.data.choices[1]);
    expect(gm.maintenanceDoneToday).toBe(0);
    expect(qs.queue.length).toBe(0);
  });

  it('postpone : tâche d’entretien reportable sans confiance du voisin', () => {
    qs.spawnQuest(maintQuest());
    const p = qs.queue[0];
    qs.postpone(p);
    expect(p.postponed).toBe(true);
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('demain'));
  });
});

describe('QuestSystem (moral du voisin)', () => {
  it('resolveChoice : moral + si choix positif, - si négatif', () => {
    gm.quests = [
      quest('q1', { choices: [{ label: '++', money: 4, reputation: 3, result: 'ok' }] }),
      quest('q2', { choices: [{ label: '--', money: -4, reputation: -2, result: 'ko' }] })
    ];
    gm.poolQuests = gm.quests;
    qs.update(CONFIG.questInterval);
    qs.resolveChoice(qs.queue[0], qs.queue[0].data.choices[0]);
    expect(gm.getMorale('r1')).toBe(CONFIG.gaugeStart + CONFIG.moraleQuestGood);
    qs.update(CONFIG.questInterval);
    qs.resolveChoice(qs.queue[0], qs.queue[0].data.choices[0]);
    expect(gm.getMorale('r1')).toBe(CONFIG.gaugeStart + CONFIG.moraleQuestGood - CONFIG.moraleQuestBad);
  });

  it('escalate (quête ignorée) : le moral du voisin chute', () => {
    gm.quests = [quest('q1')];
    gm.poolQuests = gm.quests;
    qs.update(CONFIG.questInterval);
    qs.escalate(apts[0]);
    expect(gm.getMorale('r1')).toBe(CONFIG.gaugeStart + CONFIG.moraleEscalate);
  });
});
