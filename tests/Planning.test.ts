import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { GameManager } from '../src/core/GameManager';
import { GameRules } from '../src/core/GameRules';
import { BalanceRules } from '../src/core/BalanceRules';
import { CONFIG } from '../src/core/GameConfig';
import { TimeSystem } from '../src/core/TimeSystem';
import { SaveSystem } from '../src/core/SaveSystem';
import { QuestSystem } from '../src/systems/QuestSystem';
import { ScheduleSystem } from '../src/systems/ScheduleSystem';
import type { Building } from '../src/world/Building';
import type { QuestData, ResidentData, ScheduledEntry } from '../src/core/types';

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
  choices: [
    { label: 'A', money: 0, reputation: 5, result: 'ok' },
    { label: 'B', money: 0, reputation: -3, result: 'ko' }
  ],
  urgence: 1,
  ap: 1,
  ...extra
});

function makeApt(id: string, index: number): any {
  const apt: any = {
    index,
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

const entry = (questId: string, day: number, slot: ScheduledEntry['slot'], hours: number, receivedDay = 1): ScheduledEntry => ({
  questId,
  day,
  slot,
  hours,
  receivedDay
});

describe('GameRules — planning (créneaux, durées, décroissance)', () => {
  it('questHours : champ hours prioritaire, clampé 0..4', () => {
    expect(GameRules.questHours(quest('a', { hours: 2 }))).toBe(2);
    expect(GameRules.questHours(quest('a', { hours: 0 }))).toBe(0);
    expect(GameRules.questHours(quest('a', { hours: 9 }))).toBe(4);
    expect(GameRules.questHours(quest('a', { hours: -2 }))).toBe(0);
  });

  it('questHours : défaut dérivé de ap/urgence (1h min par défaut, 4h = urgence 3)', () => {
    expect(GameRules.questHours(quest('a', { ap: 1, urgence: 1, xpTrack: 'bricolage' }))).toBe(1);
    expect(GameRules.questHours(quest('a', { ap: 2, urgence: 2 }))).toBe(2);
    expect(GameRules.questHours(quest('a', { ap: 3, urgence: 3 }))).toBe(4);
    expect(GameRules.questHours(quest('a', { ap: 1, urgence: 1, xpTrack: 'mediation' }))).toBe(1);
  });

  it('slotOfHour : matin 7h-11h, aprem 13h-17h, soir 19h-21h, null hors créneaux', () => {
    expect(GameRules.slotOfHour(6.9)).toBeNull();
    expect(GameRules.slotOfHour(7)).toBe('matin');
    expect(GameRules.slotOfHour(10.99)).toBe('matin');
    expect(GameRules.slotOfHour(11)).toBeNull();
    expect(GameRules.slotOfHour(13)).toBe('aprem');
    expect(GameRules.slotOfHour(16.99)).toBe('aprem');
    expect(GameRules.slotOfHour(17)).toBeNull();
    expect(GameRules.slotOfHour(19)).toBe('soir');
    expect(GameRules.slotOfHour(20.99)).toBe('soir');
    expect(GameRules.slotOfHour(21)).toBeNull();
    expect(GameRules.slotOfHour(3)).toBeNull();
  });

  it('currentSlotId : via la progression de journée (heure de jeu)', () => {
    expect(GameRules.currentSlotId(TimeSystem.progressAtHour(7))).toBe('matin');
    expect(GameRules.currentSlotId(TimeSystem.progressAtHour(14))).toBe('aprem');
    expect(GameRules.currentSlotId(TimeSystem.progressAtHour(20))).toBe('soir');
    expect(GameRules.currentSlotId(TimeSystem.progressAtHour(2))).toBeNull();
  });

  it('capacités : used/remaining/canFit par (jour, créneau)', () => {
    const sched = [entry('q1', 1, 'matin', 3), entry('q2', 1, 'matin', 1), entry('q3', 2, 'matin', 4)];
    expect(GameRules.hoursUsedInSlot(sched, 1, 'matin')).toBe(4);
    expect(GameRules.slotRemaining(sched, 1, 'matin')).toBe(0);
    expect(GameRules.slotRemaining(sched, 1, 'soir')).toBe(2);
    expect(GameRules.canFitSlot(sched, 1, 'matin', 1)).toBe(false);
    expect(GameRules.canFitSlot(sched, 1, 'soir', 2)).toBe(true);
    expect(GameRules.canFitSlot(sched, 1, 'soir', 3)).toBe(false);
    expect(GameRules.canFitSlot(sched, 1, 'soir', 0)).toBe(true);
  });

  it('findSlotFor : premier créneau disponible à partir de (jour, créneau)', () => {
    expect(GameRules.findSlotFor([], 1, 'matin', 4, 4)).toEqual({ day: 1, slot: 'matin' });
    const full = [entry('q1', 1, 'matin', 4)];
    expect(GameRules.findSlotFor(full, 1, 'matin', 4, 4)).toEqual({ day: 1, slot: 'aprem' });
    const fullDay = [entry('a', 1, 'matin', 4), entry('b', 1, 'aprem', 4), entry('c', 1, 'soir', 2)];
    expect(GameRules.findSlotFor(fullDay, 1, 'matin', 1, 4)).toEqual({ day: 2, slot: 'matin' });
    expect(GameRules.findSlotFor(fullDay, 1, 'soir', 1, 0)).toBeNull();
    expect(GameRules.findSlotFor([], 1, 'matin', 0, 4)).toBeNull();
    expect(GameRules.findSlotFor([], 3, null, 2, 4)).toEqual({ day: 3, slot: 'matin' });
  });

  it('bonus de vitesse selon le retard : +1 jour même, 0 ensuite (malus inchangés)', () => {
    expect(GameRules.daysDelayed(1, 3)).toBe(2);
    expect(GameRules.daysDelayed(3, 1)).toBe(0);
    expect(GameRules.reputationAfterDelay(5, 0)).toBe(5 + CONFIG.speedBonusByDelay[0]);
    expect(GameRules.reputationAfterDelay(5, 1)).toBe(5 + CONFIG.speedBonusByDelay[1]);
    expect(GameRules.reputationAfterDelay(5, 2)).toBe(5 + CONFIG.speedBonusByDelay[2]);
    expect(GameRules.reputationAfterDelay(5, 3)).toBe(5);
    expect(GameRules.reputationAfterDelay(5, 10)).toBe(5);
    expect(GameRules.reputationAfterDelay(-8, 4)).toBe(-8);
  });

  it('selfDoneReputation : fraction du bonus positif conservée (malus inchangé)', () => {
    expect(GameRules.selfDoneReputation(6)).toBe(3);
    expect(GameRules.selfDoneReputation(5)).toBe(2);
    expect(GameRules.selfDoneReputation(-4)).toBe(-4);
  });

  it('bestChoice : max réputation + argent', () => {
    const cs = [
      { label: 'x', money: -10, reputation: 5, result: '' },
      { label: 'y', money: 2, reputation: 6, result: '' },
      { label: 'z', money: 0, reputation: -8, result: '' }
    ];
    expect(GameRules.bestChoice(cs).label).toBe('y');
  });

  it('planningGrid : jours x créneaux avec used/remaining/entries', () => {
    const sched = [entry('q1', 1, 'matin', 2), entry('q2', 1, 'soir', 2), entry('q3', 3, 'aprem', 1)];
    const grid = GameRules.planningGrid(sched, 1, 2);
    expect(grid.days.map((d) => d.day)).toEqual([1, 2, 3]);
    expect(grid.days[0].slots.map((s) => s.id)).toEqual(['matin', 'aprem', 'soir']);
    const matin = grid.days[0].slots[0];
    expect(matin.capacity).toBe(4);
    expect(matin.used).toBe(2);
    expect(matin.remaining).toBe(2);
    expect(matin.entries.map((e) => e.questId)).toEqual(['q1']);
    expect(grid.days[0].slots[2].remaining).toBe(0);
    expect(grid.days[2].slots[1].entries.map((e) => e.questId)).toEqual(['q3']);
  });

  it('slotIsUpcoming / slotIsPast : créneaux encore à venir vs déjà passés à une heure donnée', () => {
    expect(GameRules.slotIsUpcoming(6, 'matin')).toBe(true);
    expect(GameRules.slotIsUpcoming(9, 'matin')).toBe(false); // créneau en cours
    expect(GameRules.slotIsUpcoming(12, 'aprem')).toBe(true); // aprem encore à venir à 12h
    expect(GameRules.slotIsUpcoming(15, 'aprem')).toBe(false); // aprem en cours à 15h
    expect(GameRules.slotIsUpcoming(23, 'soir')).toBe(false); // nuit
    expect(GameRules.slotIsPast(12, 'matin')).toBe(true);
    expect(GameRules.slotIsPast(10, 'matin')).toBe(false);
    expect(GameRules.slotIsPast(21, 'soir')).toBe(true);
    expect(GameRules.slotIsPast(20, 'soir')).toBe(false);
  });
});

let gm: GameManager;
let apts: any[];
let qs: QuestSystem;
let sched: ScheduleSystem;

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
  apts = ['r1', 'r2', 'r3'].map((id, i) => makeApt(id, i));
  const building = {
    apartments: apts,
    apartmentOfResident: (id: string) => apts.find((a) => a.resident.id === id) ?? null
  } as unknown as Building;
  qs = new QuestSystem(building);
  sched = new ScheduleSystem(qs);
  qs.scheduler = sched;
  gm.quests = [quest('q1'), quest('q2', { urgence: 3, ap: 3, xpTrack: 'bricolage' }), quest('q3', { mystery: true, caseId: 'c1' })];
  gm.poolQuests = gm.quests;
  vi.spyOn(Math, 'random').mockReturnValue(0);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function spawnNow(id: string, aptIndex = 0): void {
  const q = gm.questById(id)!;
  qs.spawnAt(q, apts[aptIndex]);
}

describe('ScheduleSystem — planifier / placer / exécuter', () => {
  it('plan : place la quête dans (jour, créneau) avec durée et receivedDay', () => {
    spawnNow('q1');
    sched.setNow(1, 9);
    expect(sched.plan('q1', 2, 'matin')).toBe(true);
    const e = sched.entryFor('q1')!;
    expect(e).toMatchObject({ questId: 'q1', day: 2, slot: 'matin', hours: 1, receivedDay: 1 });
    expect(qs.queue.length).toBe(1);
  });

  it('plan : une quête planifiée perd son compte à rebours (criticality remise à 0)', () => {
    spawnNow('q1');
    apts[0].criticality = 0.8;
    sched.setNow(1, 9);
    expect(sched.plan('q1', 2, 'matin')).toBe(true);
    expect(apts[0].criticality).toBe(0);
  });

  it('plan : jour seul => premier créneau du jour qui tient (auto) ; refus hors file/doublon/horizon/jour plein', () => {
    expect(sched.plan('q1', 2)).toBe(false);
    spawnNow('q1');
    expect(sched.plan('q1', 2)).toBe(true);
    expect(sched.entryFor('q1')!.slot).toBe('matin');
    expect(sched.plan('q1', 3)).toBe(false);
    expect(sched.plan('q1', gm.day + CONFIG.planningDays + 1)).toBe(false);
    gm.schedule.push(entry('filler', 2, 'matin', 4));
    spawnNow('q2', 1);
    expect(sched.plan('q2', 2)).toBe(true);
    expect(sched.entryFor('q2')!.slot).toBe('aprem');
    gm.schedule = [entry('a', 3, 'matin', 4), entry('b', 3, 'aprem', 4), entry('c', 3, 'soir', 2)];
    spawnNow('q3', 2);
    expect(sched.plan('q3', 3)).toBe(false);
    // Une quête déjà planifiée (même en retard) est verrouillée : impossible de la modifier
    gm.day = 3;
    sched.setNow(3, 9);
    gm.schedule = [entry('q1', 1, 'matin', 1, 1)];
    expect(sched.plan('q1', 3, 'aprem')).toBe(false);
    expect(sched.entryFor('q1')).toMatchObject({ questId: 'q1', day: 1, slot: 'matin', receivedDay: 1 });
  });

  it('placeNow : réserve dans le créneau courant (matin à 9h), 0h ne réserve rien', () => {
    spawnNow('q1');
    sched.setNow(1, 9);
    expect(sched.placeNow('q1')).toEqual({ day: 1, slot: 'matin' });
    expect(GameRules.hoursUsedInSlot(gm.schedule, 1, 'matin')).toBe(1);
    gm.schedule = [];
    gm.quests.push(quest('q0', { ap: 1, urgence: 1, hours: 0 }));
    qs.spawnAt(gm.questById('q0')!, apts[1]);
    expect(sched.placeNow('q0')).toBeNull();
    expect(gm.schedule.length).toBe(0);
  });

  it('placeNow : créneau courant plein => null (planifier ailleurs), pas de débordement', () => {
    spawnNow('q2'); // urgence 3 => 4h
    sched.setNow(1, 9);
    gm.schedule.push(entry('x', 1, 'matin', 4));
    expect(sched.placeNow('q2')).toBeNull();
    expect(gm.schedule.length).toBe(1);
  });

  it('placeNow : la nuit (hors créneaux) => null, aucune réservation (planification obligatoire)', () => {
    spawnNow('q1');
    sched.setNow(1, 3);
    expect(sched.nowSlot()).toBeNull();
    expect(sched.placeNow('q1')).toBeNull();
    expect(gm.schedule.length).toBe(0);
  });

  it('resolveChoice « maintenant » consomme des heures via placeNow (sauf skipHours)', () => {
    spawnNow('q1');
    sched.setNow(1, 9);
    const spy = vi.spyOn(sched, 'placeNow');
    const p = qs.queue[0];
    qs.resolveChoice(p, p.data.choices[0]);
    expect(spy).toHaveBeenCalledWith('q1');
    expect(gm.schedule.length).toBe(0);
    expect(gm.questsResolved).toBe(1);
    spawnNow('q2');
    const p2 = qs.queue[0];
    const calls = spy.mock.calls.length;
    qs.resolveChoice(p2, p2.data.choices[0], { skipHours: true });
    expect(spy.mock.calls.length).toBe(calls);
  });

  it('onSlotReached : exécute la quête planifiée avec bonus décroissant selon le retard', () => {
    spawnNow('q1'); // reçu J1, meilleur choix +5 rep
    sched.plan('q1', 2, 'matin');
    gm.day = 2;
    const rep0 = gm.reputation;
    sched.onSlotReached(2, 'matin');
    expect(gm.reputation).toBe(rep0 + 5 + CONFIG.speedBonusByDelay[1]);
    expect(qs.queue.length).toBe(0);
    expect(gm.schedule.length).toBe(0);
    expect(gm.questsResolved).toBe(1);
  });

  it('onSlotReached : un mystère n’est pas auto-résolu (enquête manuelle)', () => {
    spawnNow('q3');
    sched.plan('q3', 1, 'soir');
    sched.onSlotReached(1, 'soir');
    expect(qs.queue.length).toBe(1);
    expect(gm.questsResolved).toBe(0);
  });

  it('resolveChoice avec daysDelayed : applique la décroissance (plancher 0)', () => {
    spawnNow('q1');
    const p = qs.queue[0];
    qs.resolveChoice(p, p.data.choices[0], { daysDelayed: 3, skipHours: true });
    expect(gm.reputation).toBe(CONFIG.startReputation + 5);
  });

  it('resolveSelfDone : meilleur choix avec satisfaction réduite (x0.5) et heures consommées', () => {
    gm.quests.push(quest('plomb', { specialist: 'plombier', urgence: 2, ap: 2, choices: [{ label: 'colmater', money: -2, reputation: 6, result: 'r' }] }));
    qs.spawnAt(gm.questById('plomb')!, apts[0]);
    sched.setNow(1, 15);
    const spy = vi.spyOn(sched, 'placeNow');
    const p = qs.queue[0];
    qs.resolveSelfDone(p);
    expect(spy).toHaveBeenCalledWith('plomb');
    expect(gm.reputation).toBe(CONFIG.startReputation + Math.floor(6 * CONFIG.selfDoneSatisfactionFactor) + CONFIG.speedBonusByDelay[0]);
    expect(qs.queue.length).toBe(0);
  });


  it('rehydrate : respawn les quêtes planifiées dans la file après chargement (receivedDay conservé)', () => {
    gm.quests = [quest('q1')];
    gm.schedule = [entry('q1', 3, 'matin', 1, 1)];
    gm.questSpawnedOn = { q1: 1 };
    sched.rehydrate();
    expect(qs.queue.length).toBe(1);
    expect(qs.queue[0].data.id).toBe('q1');
    expect(qs.queue[0].receivedDay).toBe(1);
    expect(gm.schedule.length).toBe(1);
  });

  it('save/load : le planning est persisté et rechargé', () => {
    const e = entry('q1', 2, 'soir', 2, 1);
    gm.schedule = [e];
    gm.save();
    expect(SaveSystem.load()?.schedule).toEqual([e]);
    gm.schedule = [];
    gm.load();
    expect(gm.schedule).toEqual([e]);
  });

  it('resolveChoice la nuit (hors créneaux) avec une action > 0h => bloquée ; 0h => instantané', () => {
    spawnNow('q1');
    sched.setNow(1, 3);
    const p = qs.queue[0];
    qs.resolveChoice(p, p.data.choices[0]);
    expect(qs.queue.length).toBe(1);
    expect(gm.questsResolved).toBe(0);
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('nuit'));
    gm.quests.push(quest('q0', { ap: 1, urgence: 1, hours: 0 }));
    qs.spawnAt(gm.questById('q0')!, apts[1]);
    const p0 = qs.queue.find((x) => x.data.id === 'q0')!;
    qs.resolveChoice(p0, p0.data.choices[0]);
    expect(gm.questsResolved).toBe(1);
  });

  it('resolveChoice « maintenant » avec créneau courant plein => bloquée, planifiez', () => {
    spawnNow('q2');
    sched.setNow(1, 9);
    gm.schedule.push(entry('f', 1, 'matin', 4));
    const p = qs.queue[0];
    qs.resolveChoice(p, p.data.choices[0]);
    expect(qs.queue.length).toBe(1);
    expect(gm.questsResolved).toBe(0);
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('plein'));
  });

  it('resolveChoice résout la quête et incrémente questsResolved', () => {
    spawnNow('q1');
    sched.setNow(1, 9);
    qs.resolveChoice(qs.queue[0], qs.queue[0].data.choices[0]);
    expect(gm.questsResolved).toBe(1);
  });

  it('refuse : malus immédiat, quête retirée de la file', () => {
    spawnNow('q1');
    const rep0 = gm.reputation;
    qs.refuse(qs.queue[0]);
    expect(qs.queue.length).toBe(0);
    expect(gm.reputation).toBe(rep0 - CONFIG.refuseMalus);
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('refusée'));
  });

  it('plan aujourd’hui : seuls les créneaux encore à venir sont proposés (de jour comme de nuit)', () => {
    spawnNow('q1'); // 1h
    sched.setNow(1, 12); // entre matin (7h-11h, passé) et aprem (13h-17h)
    expect(sched.plan('q1', 1)).toBe(true);
    expect(sched.entryFor('q1')!.slot).toBe('aprem'); // pas le matin déjà passé
    spawnNow('q2', 1); // 4h (urgence 3)
    expect(sched.plan('q2', 1, 'matin')).toBe(false); // créneau passé refusé explicitement
    expect(sched.entryFor('q2')).toBeUndefined();
    sched.setNow(1, 23); // la nuit : plus aucun créneau restant aujourd’hui
    expect(sched.plan('q2', 1)).toBe(false);
    expect(sched.plan('q2', 1, 'soir')).toBe(false);
    expect(sched.plan('q2', 2)).toBe(true); // demain OK
    expect(sched.entryFor('q2')!.slot).toBe('matin');
  });

  it('choose : quête à heures > 0 => planification forcée (choix mémorisé, appliqué à l’exécution) ; 0h => résolution immédiate', () => {
    spawnNow('q1'); // 1h, choix A +5 ⭐ / B -3 ⭐
    const p = qs.queue[0];
    expect(qs.choose(p, p.data.choices[1])).toBe(true); // planification forcée
    expect(p.chosenChoice).toBe(p.data.choices[1]);
    expect(qs.queue.length).toBe(1); // pas résolue tout de suite
    expect(gm.questsResolved).toBe(0);
    expect(sched.plan('q1', 2, 'matin')).toBe(true);
    expect(sched.entryFor('q1')!.choiceIndex).toBe(1); // choix mémorisé dans l’entrée planifiée
    gm.day = 2;
    const rep0 = gm.reputation;
    sched.onSlotReached(2, 'matin');
    expect(gm.reputation).toBe(rep0 - 3); // le choix B est appliqué (pas le meilleur choix A)
    expect(qs.queue.length).toBe(0);
    expect(gm.questsResolved).toBe(1);
    // quête de 0h explicite : résolution immédiate
    gm.quests.push(quest('q0', { ap: 1, urgence: 1, hours: 0 }));
    qs.spawnAt(gm.questById('q0')!, apts[1]);
    const p0 = qs.queue[0];
    expect(qs.choose(p0, p0.data.choices[0])).toBe(false);
    expect(gm.questsResolved).toBe(2);
    expect(p0.chosenChoice).toBeUndefined();
  });

});

describe('Chantier 02 — intégration tactique agenda (synergie, clés, heures sup)', () => {
  it('plan : 2 quêtes du même étage sur le même créneau => -1h sur la 2e (synergy flag)', () => {
    apts[0].floor = 1;
    apts[1].floor = 1;
    gm.quests.push(quest('s1', { hours: 2 }), quest('s2', { hours: 2 }));
    spawnNow('s1', 0);
    spawnNow('s2', 1);
    sched.setNow(1, 9);
    expect(sched.plan('s1', 2, 'matin')).toBe(true);
    expect(sched.entryFor('s1')!.hours).toBe(2);
    expect(sched.plan('s2', 2, 'matin')).toBe(true);
    const e2 = sched.entryFor('s2')!;
    expect(e2.hours).toBe(1); // synergie : -1h
    expect(e2.synergy).toBe(true);
  });

  it('plan : tâche d’1h avec synergie => +2 F / +1 rép. à la résolution (synergyBonus)', () => {
    apts[0].floor = 1;
    apts[1].floor = 1;
    gm.quests.push(quest('t1', { hours: 1 }), quest('t2', { hours: 1 }));
    spawnNow('t1', 0);
    spawnNow('t2', 1);
    sched.setNow(1, 9);
    expect(sched.plan('t1', 2, 'matin')).toBe(true);
    expect(sched.plan('t2', 2, 'matin')).toBe(true);
    const e2 = sched.entryFor('t2')!;
    expect(e2.hours).toBe(1);
    expect(e2.synergyBonus).toBe('money');
  });

  it('plan : résident absent (day) bloqué sur matin, débloqué avec trust >= 2 (double des clés)', () => {
    apts[2].resident = { id: 'r3', name: 'Voisin r3', schedule: 'day' } as ResidentData;
    gm.quests.push(quest('u1', { hours: 1 }));
    spawnNow('u1', 2);
    sched.setNow(1, 9);
    expect(sched.plan('u1', 2, 'matin')).toBe(false); // absent, trust 0
    gm.trust['r3'] = 2;
    expect(sched.plan('u1', 2, 'matin')).toBe(true); // double des clés
  });

  it('plan : heures sup quand il manque exactement 1h => overtime + matin J+1 réduit de 1h', () => {
    apts[0].floor = 0;
    apts[2].floor = 2;
    gm.quests.push(quest('vfill', { hours: 2 }), quest('v1', { hours: 3 }));
    spawnNow('vfill', 0);
    spawnNow('v1', 2);
    sched.setNow(1, 9);
    expect(sched.plan('vfill', 2, 'matin')).toBe(true); // il reste 2h au matin J2, il en faut 3 à v1
    expect(sched.plan('v1', 2, 'matin')).toBe(true);
    const e = sched.entryFor('v1')!;
    expect(e.overtime).toBe(true);
    expect(e.hours).toBe(3);
    expect(gm.overtimePenaltyDays).toContain(3);
    const rem = BalanceRules.slotEffectiveRemaining(gm.schedule, 3, 'matin', 1, 9, undefined, gm.overtimePenaltyDays);
    expect(rem).toBe(3); // capacité 4h - 1h de malus
  });
});
