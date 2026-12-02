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
  apts = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8'].map((id, i) => {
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
  gm.quests = [quest('q1', { residentId: 'r1' }), quest('q2', { residentId: 'r2' })];
  gm.poolQuests = gm.quests;
  vi.spyOn(Math, 'random').mockReturnValue(0);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('QuestSystem (spawn des quêtes)', () => {
  it('apparitions réparties sur la journée : 1re quête pas avant questInterval, puis délai re-tiré à chaque spawn (random=0 -> 50 % du créneau)', () => {
    expect(CONFIG.questInterval).toBe(15);
    qs.update(CONFIG.questInterval - 0.1);
    expect(qs.queue.length).toBe(0); // plus de spawn dès les 2 premières secondes
    qs.update(0.2);
    expect(qs.queue.length).toBe(1);
    expect(qs.queue[0].data.id).toBe('q1');
    expect(qs.queue[0].apartment).toBe(apts[0]);
    qs.update(CONFIG.questInterval - 0.1);
    expect(qs.queue.length).toBe(1);
    qs.update(0.2);
    expect(qs.queue.length).toBe(2);
  });

  it('le délai entre deux spawns suit le tirage aléatoire (random=0.99 -> ~150 % du créneau journée)', () => {
    gm.quests = [quest('q1', { residentId: 'r1' }), quest('q2', { residentId: 'r2' })];
    gm.poolQuests = gm.quests;
    const slot = Math.max(CONFIG.questInterval, CONFIG.dayDuration / CONFIG.maxQueue);
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    qs.update(CONFIG.questInterval); // 1re spawn après le délai initial (questInterval)
    expect(qs.queue.length).toBe(1);
    qs.update(slot * 1.49 - 0.1); // ~150 % du créneau : pas encore atteint
    expect(qs.queue.length).toBe(1);
    qs.update(0.2);
    expect(qs.queue.length).toBe(2);
  });

  it('onNewDay : le prochain spawn du pool est reprogrammé au hasard (rien dès la 1re seconde du jour)', () => {
    gm.quests = [quest('q1', { residentId: 'r1' }), quest('q2', { residentId: 'r2' })];
    gm.poolQuests = gm.quests;
    qs.update(CONFIG.questInterval); // q1
    expect(qs.queue.length).toBe(1);
    gm.nextDay();
    qs.onNewDay(); // timer remis à 0, délai re-tiré (random=0 -> 50 % du créneau)
    qs.update(CONFIG.questInterval - 0.1);
    expect(qs.queue.length).toBe(1);
    qs.update(0.2);
    expect(qs.queue.length).toBe(2);
  });

  it('émet onFirstQuest une seule fois et onQueueChanged à chaque spawn', () => {
    gm.quests = [quest('q1', { residentId: 'r1' }), quest('q2', { residentId: 'r2' }), quest('q3', { residentId: 'r3' })];
    gm.poolQuests = gm.quests;
    const first = vi.fn();
    const changed = vi.fn();
    qs.onFirstQuest = first;
    qs.onQueueChanged = changed;
    qs.update(CONFIG.questInterval);
    qs.update(CONFIG.questInterval);
    qs.update(CONFIG.questInterval);
    expect(first).toHaveBeenCalledTimes(1);
    expect(changed).toHaveBeenCalledTimes(3);
  });

  it('file plafonnée à maxQueue (6) : les spawns au-delà sont ignorés', () => {
    expect(CONFIG.maxQueue).toBe(6);
    gm.quests = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7'].map((id, i) => quest(id, { residentId: 'r' + (i + 1) }));
    gm.poolQuests = gm.quests;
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

  it('n’attribue jamais une quête nominative au mauvais voisin ; les tâches d’entretien sont indépendantes des locataires (couloir/hall, contrainte supplémentaire)', () => {
    gm.quests = [quest('q1', { residentId: 'r1' }), quest('q2', { residentId: 'r1' })];
    gm.poolQuests = gm.quests;
    qs.update(CONFIG.questInterval);
    qs.update(CONFIG.questInterval);
    expect(qs.queue.length).toBe(1); // q2 de r1 ne déborde pas chez r2
    expect(qs.queue[0].apartment).toBe(apts[0]);
    qs.spawnQuest(quest('m1', { residentId: '', maintenance: 'balayer', areaId: 'paliers' }));
    expect(qs.queue.length).toBe(2);
    expect(qs.queue[1].apartment).toBeNull(); // indépendante des locataires
    expect(qs.queue[1].commonAreaId).toBe('paliers');
    expect(apts[1].activeQuest).toBeNull(); // aucun appartement occupé
  });

  it('une quête parlant d’un autre appartement (involves, requiresResidents ou « du dessus ») n’apparaît que si l’appartement est habité', () => {
    apts.forEach((a, i) => { a.floor = Math.floor(i / 2); });
    gm.building = { columns: 2 } as any;
    gm.buildingLevel = 1; // seul l'étage 0 (r1, r2) est débloqué ; r3/r4 (étage 1) sont vides/verrouillés
    gm.setApartmentStatus(2, 'locked');
    gm.setApartmentStatus(3, 'locked');
    gm.quests = [
      quest('odeur_friture', { residentId: 'r2', involves: 'r4', title: 'Odeur de friture', description: 'Odeur venant du dessus.' }),
      quest('fuite_dessus', { residentId: 'r1', requiresResidents: ['r3'], title: 'Fuite', description: 'Ça fuit du dessus.' }),
      quest('bruit_dessus', { residentId: 'r1', title: 'Bruit', description: 'Tapage au-dessus.' })
    ];
    gm.poolQuests = gm.quests;
    qs.update(CONFIG.questInterval);
    expect(qs.queue.length).toBe(0); // aucune ne doit apparaître tant que l'étage 1 est vide/verrouillé
    // Déblocage étage 1 (niveau 2) + r3/r4 présents => les quêtes deviennent éligibles
    gm.buildingLevel = 2;
    gm.setApartmentStatus(2, 'present');
    gm.setApartmentStatus(3, 'present');
    qs.update(CONFIG.questInterval);
    expect(qs.queue.length).toBe(1);
    // Si r4 part en vacances, une quête impliquant r4 est bloquée
    gm.setApartmentStatus(3, 'vacation', 3);
    qs.finish(qs.queue[0]);
    gm.quests = [quest('odeur_friture_2', { residentId: 'r2', involves: 'r4' })];
    gm.poolQuests = gm.quests;
    qs.update(CONFIG.questInterval);
    expect(qs.queue.length).toBe(0);
  });
});

describe('QuestSystem (résolution et escalade)', () => {
  it('resolveChoice applique les deltas, compte la quête, ajuste la confiance et enchaîne la partie suivante', () => {
    gm.quests = [quest('q1', { next: 'q2' }), quest('q2', { chain: 'c', part: 2, parts: 5 })];
    gm.poolQuests = [gm.quests[0]];
    qs.update(CONFIG.questInterval);
    const p = qs.queue[0];
    qs.resolveChoice(p, p.data.choices[0]);
    expect(gm.money).toBe(CONFIG.startMoney + 5 + 3); // +5 choix, +3 F indemnité résidence
    expect(gm.reputation).toBe(CONFIG.startReputation + 5 + CONFIG.speedBonusByDelay[0]); // +5 choix, +1 vitesse jour même
    expect(gm.questsResolved).toBe(1);
    expect(gm.getTrust('r1')).toBe(1);
    expect(qs.queue.length).toBe(0);
    expect(apts[0].activeQuest).toBeNull();
    expect(apts[0].residentObj.setMood).toHaveBeenCalledWith('happy');
    expect(uiBridgeMock.toast).toHaveBeenCalledWith('ok [+1 vitesse, +3 F résidence]');
    qs.update(0.1);
    expect(qs.queue.length).toBe(1);
    expect(qs.queue[0].data.id).toBe('q2');
  });

  it('choix négatif : confiance -1 et humeur mécontent', () => {
    gm.quests = [quest('q1', { choices: [{ label: 'B', money: -3, reputation: -4, result: 'ko' }] })];
    gm.poolQuests = gm.quests;
    qs.update(CONFIG.questInterval);
    const p = qs.queue[0];
    qs.resolveChoice(p, p.data.choices[0]);
    expect(gm.money).toBe(CONFIG.startMoney - 3);
    expect(gm.reputation).toBe(CONFIG.startReputation - 4);
    expect(gm.getTrust('r1')).toBe(-1);
    expect(apts[0].residentObj.setMood).toHaveBeenCalledWith('angry');
  });

  it('escalate (quête ignorée) : -5 réputation, confiance -1, quête retirée de la file', () => {
    qs.update(CONFIG.questInterval);
    qs.escalate(apts[0]);
    expect(gm.reputation).toBe(CONFIG.startReputation - 5);
    expect(gm.getTrust('r1')).toBe(-1);
    expect(qs.queue.length).toBe(0);
    expect(apts[0].activeQuest).toBeNull();
    expect(apts[0].residentObj.setMood).toHaveBeenCalledWith('angry');
  });
});

describe('QuestSystem (anti-répétition : 1 quête/jour, arc unique, max 2 quêtes d\'arc/jour)', () => {
  it('une même quête ne spawn pas deux fois le même jour (tirage + spawn forcé bloqués)', () => {
    gm.quests = [
      quest('q1', { residentId: 'r1' }),
      quest('q2', { residentId: 'r2' }),
      quest('q3', { residentId: 'r3' }),
      quest('q4', { residentId: 'r4' })
    ];
    gm.poolQuests = gm.quests;
    for (let i = 0; i < 6; i++) qs.update(CONFIG.questInterval);
    const ids = qs.queue.map((p) => p.data.id);
    expect(ids.length).toBe(4);
    expect(new Set(ids).size).toBe(ids.length);
    expect(qs.spawnAt(quest('q1'), apts[7])).toBe(false); // q1 déjà sortie aujourd'hui
    expect(qs.queue.length).toBe(4);
    expect(gm.questSpawnedOn['q1']).toBe(gm.day);
  });

  it('le lendemain, la même quête redevient éligible (reset au changement de jour)', () => {
    gm.quests = [quest('q1')];
    gm.poolQuests = gm.quests;
    qs.update(CONFIG.questInterval);
    expect(qs.queue.map((p) => p.data.id)).toEqual(['q1']);
    qs.update(CONFIG.questInterval);
    expect(qs.queue.length).toBe(1); // aucun candidat : q1 déjà sortie aujourd'hui
    qs.resolveChoice(qs.queue[0], qs.queue[0].data.choices[0]);
    gm.nextDay();
    expect(gm.questSpawnedOn).toEqual({});
    qs.update(CONFIG.questInterval);
    expect(qs.queue.map((p) => p.data.id)).toEqual(['q1']); // q1 peut re-spawner le lendemain
  });

  it('arc unique : la partie 1 d\'un arc déjà lancé n\'est plus tirée au sort', () => {
    gm.quests = [quest('a_p1', { chain: 'arcA', part: 1, parts: 5 }), quest('b1', { residentId: 'r1' }), quest('b2', { residentId: 'r2' })];
    gm.poolQuests = gm.quests;
    gm.arcsStarted.push('arcA');
    qs.update(CONFIG.questInterval);
    qs.update(CONFIG.questInterval);
    qs.update(CONFIG.questInterval);
    expect(qs.queue.map((p) => p.data.id)).toEqual(['b1', 'b2']);
  });

  it('spawn d\'une partie d\'arc : l\'arc est marqué lancé et compté pour aujourd\'hui', () => {
    gm.quests = [quest('a_p1', { chain: 'arcA', part: 1, parts: 5, next: 'a_p2' }), quest('a_p2', { chain: 'arcA', part: 2, parts: 5 })];
    gm.poolQuests = [gm.quests[0]];
    qs.update(CONFIG.questInterval);
    expect(gm.arcsStarted).toEqual(['arcA']);
    expect(gm.arcToday).toEqual({ arcA: 1 });
  });

  it('max 2 quêtes d\'un même arc par jour : la 3e suite est reportée au lendemain', () => {
    gm.quests = [
      quest('a_p1', { chain: 'arcA', part: 1, parts: 3, next: 'a_p2' }),
      quest('a_p2', { chain: 'arcA', part: 2, parts: 3, next: 'a_p3' }),
      quest('a_p3', { chain: 'arcA', part: 3, parts: 3 })
    ];
    gm.poolQuests = [gm.quests[0]];
    qs.update(CONFIG.questInterval); // a_p1 (arcA: 1/2)
    const p1 = qs.queue[0];
    qs.resolveChoice(p1, p1.data.choices[0]); // -> followup a_p2
    qs.update(0.1); // a_p2 (arcA: 2/2)
    expect(qs.queue.map((p) => p.data.id)).toEqual(['a_p2']);
    const p2 = qs.queue[0];
    qs.resolveChoice(p2, p2.data.choices[0]); // -> followup a_p3
    qs.update(0.1); // quota atteint : a_p3 reportée au lendemain
    expect(qs.queue.length).toBe(0);
    gm.nextDay();
    qs.onNewDay();
    expect(qs.queue[0]?.data.id).toBe('a_p3');
    expect(gm.arcToday).toEqual({ arcA: 1 });
  });

  it('suite d\'arc reportée au lendemain tant que le voisin est en vacances, puis spawnée à son retour', () => {
    gm.quests = [
      quest('a_p1', { chain: 'arcA', part: 1, parts: 2, next: 'a_p2' }),
      quest('a_p2', { chain: 'arcA', part: 2, parts: 2 })
    ];
    gm.poolQuests = [gm.quests[0]];
    qs.update(CONFIG.questInterval);
    const p1 = qs.queue[0];
    gm.setApartmentStatus(0, 'vacation', 3); // r1 part en vacances
    qs.resolveChoice(p1, p1.data.choices[0]); // -> followup a_p2
    qs.update(0.1);
    expect(qs.queue.length).toBe(0); // pas spawnée : voisin absent
    gm.nextDay();
    qs.onNewDay();
    expect(qs.queue.length).toBe(0); // toujours en vacances : re-reportée
    gm.setApartmentStatus(0, 'present');
    gm.nextDay();
    qs.onNewDay();
    expect(qs.queue[0]?.data.id).toBe('a_p2');
  });

  it('repli de spawn : jamais sur un appartement vacant ou en vacances (et entretien sans appartement)', () => {
    gm.quests = [quest('q1', { residentId: 'r1' }), quest('q2', { residentId: 'r2' })];
    gm.poolQuests = gm.quests;
    for (let i = 1; i < apts.length; i++) gm.setApartmentStatus(i, i === 2 ? 'vacation' : 'vacant', 3);
    qs.update(CONFIG.questInterval); // q1 -> apts[0]
    qs.update(CONFIG.questInterval); // q2 : r2 vacant, pas de spawn
    expect(qs.queue.length).toBe(1);
    gm.setApartmentStatus(1, 'present'); // r2 revient
    qs.update(CONFIG.questInterval);
    expect(qs.queue.length).toBe(2);
    expect(qs.queue[1].apartment).toBe(apts[1]);
  });

  it('tirage aléatoire : en vacances jamais candidat ; au travail, seules les urgences 3 passent', () => {
    gm.quests = [
      quest('q1'), // r1
      quest('q2', { residentId: 'r2', urgence: 1 }), // r2 présent
      quest('q3', { residentId: 'r3', urgence: 1 }), // r3 au travail
      quest('q4', { residentId: 'r3', urgence: 3 }) // r3 au travail, mais urgence 3
    ];
    gm.poolQuests = gm.quests;
    gm.setApartmentStatus(0, 'vacation', 3); // r1 en vacances
    gm.setApartmentStatus(2, 'work'); // r3 au travail
    qs.update(CONFIG.questInterval); // random = 0 -> premier éligible : q2
    expect(qs.queue[0].data.id).toBe('q2');
    qs.update(CONFIG.questInterval); // puis q4 (urgence 3 chez r3)
    expect(qs.queue[1].data.id).toBe('q4');
    qs.update(CONFIG.questInterval); // plus rien : q1 (vacances) et q3 (travail, urgence 1) exclus
    expect(qs.queue.length).toBe(2);
  });

  it('étage verrouillé (pas de résident installé) : aucune quête n’y spawn, même en spawn forcé', () => {
    gm.quests = [quest('qA', { residentId: 'r3' }), quest('qB', { residentId: 'r1' })];
    gm.poolQuests = gm.quests;
    for (let i = 2; i < apts.length; i++) gm.setApartmentStatus(i, 'locked');
    qs.update(CONFIG.questInterval); // random = 0 -> qB (seul éligible : qA sur étage verrouillé)
    expect(qs.queue.length).toBe(1);
    expect(qs.queue[0].data.id).toBe('qB');
    expect(qs.queue[0].apartment).toBe(apts[0]);
    expect(qs.spawnAt(gm.questById('qA')!, apts[2])).toBe(false); // spawn forcé interdit sur étage verrouillé
    expect(qs.queue.length).toBe(1);
  });

  it('appartement vide (vacant) : spawnAt refusé ; escalade sans malus de moral (pas de mécontentement)', () => {
    gm.setApartmentStatus(0, 'vacant', 3);
    expect(qs.spawnAt(gm.questById('q1')!, apts[0])).toBe(false);
    expect(qs.queue.length).toBe(0);
    gm.setApartmentStatus(0, 'present');
    qs.update(CONFIG.questInterval); // q1 spawn sur apts[0]
    expect(qs.queue.length).toBe(1);
    gm.setApartmentStatus(0, 'vacant', 3); // l'appartement devient vide avec la quête en cours
    const rep0 = gm.reputation;
    qs.escalate(apts[0]);
    expect(qs.queue.length).toBe(0); // la quête est retirée
    expect(gm.reputation).toBe(rep0 - 5); // malus de réputation global conservé
    expect(gm.getMorale('r1')).toBe(CONFIG.gaugeStart); // mais aucun mécontentement sur un appartement vide
  });

  it('cooldown résident : pas d’enchaînement immédiat et priorité aux autres voisins après résolution', () => {
    gm.quests = [quest('q1', { residentId: 'r1' }), quest('q2', { residentId: 'r1' }), quest('q3', { residentId: 'r2' })];
    gm.poolQuests = gm.quests;
    qs.update(CONFIG.questInterval);
    expect(qs.queue.map((p) => p.data.id)).toEqual(['q1']);
    qs.resolveChoice(qs.queue[0], qs.queue[0].data.choices[0]);
    expect(qs.queue.length).toBe(0);
    qs.update(CONFIG.questInterval); // r1 encore en cooldown étendu : q3 (r2) est choisi avant q2 (r1)
    expect(qs.queue.map((p) => p.data.id)).toEqual(['q3']);
  });
});
