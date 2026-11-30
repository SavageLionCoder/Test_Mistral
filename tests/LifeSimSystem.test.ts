import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { GameManager } from '../src/core/GameManager';
import { CONFIG } from '../src/core/GameConfig';
import { LifeRules } from '../src/core/LifeRules';
import { LifeSimSystem } from '../src/systems/LifeSimSystem';
import { SaveSystem } from '../src/core/SaveSystem';
import type { Building } from '../src/world/Building';
import type { QuestSystem } from '../src/systems/QuestSystem';
import type { ResidentData } from '../src/core/types';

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

const resident = (id: string, occupation?: ResidentData['occupation'], wealth?: ResidentData['wealth']): ResidentData => ({
  id,
  name: 'Voisin ' + id,
  color: '#fff',
  apartment: 0,
  schedule: 'day',
  wealth,
  occupation
});

function makeApt(index: number, res: ResidentData | null): any {
  return { index, floor: Math.floor(index / 2), column: index % 2, resident: res, activeQuest: null, setLifeState: vi.fn() };
}

let gm: GameManager;
let apts: any[];
let quests: QuestSystem;
let life: LifeSimSystem;

const HOUR = CONFIG.dayDuration / 24;

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear()
  });
  gm = new GameManager();
  gm.building = { id: 'b', name: 'Les Lilas', columns: 2, floors: 4, residents: [], quests: [], cases: [] } as any;
  gm.commonAreas = { hall: 100, cave: 100 };
  apts = [makeApt(0, resident('r1', { kind: 'home', title: 'Retraité' })), makeApt(1, resident('r2', { kind: 'work', title: 'Employé' }, 'mid'))];
  const building = { apartments: apts } as unknown as Building;
  quests = { queue: [], spawnSpecial: vi.fn() } as unknown as QuestSystem;
  life = new LifeSimSystem(building, quests);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('LifeSimSystem : tick horaire (24 ticks/jour, insensible à la vitesse)', () => {
  it('une heure de jeu = un tick ; le repos baisse le jour chez soi', () => {
    life.update(0.001); // tick 0 -> 6h
    expect(gm.getResidentLife('r1').rest).toBe(CONFIG.lifeRestStart - CONFIG.lifeRestDrainAwakeHour);
  });
  it('la nuit chez soi le repos remonte (calme) ; ×5 ne change pas le nombre de ticks/jour', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    life.update(0.001); // tick 0 -> 6h
    const before = gm.getResidentLife('r1').rest;
    life.update(15 * HOUR); // ticks 1..15 -> 7h..21h : journee
    expect(gm.getResidentLife('r1').rest).toBe(before - 15 * CONFIG.lifeRestDrainAwakeHour);
    const at21 = gm.getResidentLife('r1').rest;
    life.update(2 * HOUR); // ticks 16,17 -> 22h, 23h : sommeil
    expect(gm.getResidentLife('r1').rest).toBe(at21 + 2 * CONFIG.lifeRestPerSleepHour);
  });
  it('un tick géant (×5) déclenche tous les ticks intermédiaires, pas un seul', () => {
    life.update(5 * HOUR - 0.001); // 5 ticks d'un coup -> 6h..10h
    expect(gm.getResidentLife('r1').rest).toBe(CONFIG.lifeRestStart - 5 * CONFIG.lifeRestDrainAwakeHour);
  });
});

describe('LifeSimSystem : bruit localisé', () => {
  it('la quête urgente d\u2019un appartement fait du bruit chez lui et se propage au voisin du dessus', () => {
    const apts3 = [
      makeApt(0, resident('a', { kind: 'home', title: 'x' })),
      makeApt(1, resident('b', { kind: 'home', title: 'x' })),
      makeApt(2, resident('c', { kind: 'home', title: 'x' }))
    ];
    const life3 = new LifeSimSystem({ apartments: apts3 } as unknown as Building, quests);
    apts3[0].activeQuest = { urgence: 3 };
    life3.update(0.001);
    expect(gm.life.building.noise['0']).toBe(CONFIG.lifeNoiseByUrgence[2]);
    expect(gm.life.building.noise['2']).toBe(Math.round(CONFIG.lifeNoiseByUrgence[2] * CONFIG.lifeNoiseBelowFactor));
    expect(gm.life.building.noise['1']).toBe(0); // même étage, colonne opposée : pas de propagation
  });
  it('état de vie 3D posé sur l\u2019appartement (sommeil la nuit)', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    life.update(16 * HOUR + HOUR); // 22h
    expect(apts[0].setLifeState).toHaveBeenCalledWith('sleep');
  });
});

describe('LifeSimSystem : carrière', () => {
  it('perf basse + avertissement déjà reçu -> licenciement (career -2) + quête licenciement à 9h', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    gm.setResidentLife('r2', { rest: 10, career: 0, warnings: 1, infested: false, shadyVisits: 0 });
    gm.adjustMorale('r2', -40); // moral 10
    life.update(3 * HOUR); // tick 3 -> 9h : bilan travail
    const l = gm.getResidentLife('r2');
    expect(l.career).toBe(-2);
    expect(quests.spawnSpecial).toHaveBeenCalledWith('licenciement', apts[1], 'r2');
  });
  it('perf haute -> promotion + quête promotion', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0); // rand 0 < promoteChance
    gm.setResidentLife('r2', { rest: 100, career: 0, warnings: 0, infested: false, shadyVisits: 0 });
    gm.morale['r2'] = 100;
    life.update(3 * HOUR); // 9h
    expect(gm.getResidentLife('r2').career).toBe(1);
    expect(quests.spawnSpecial).toHaveBeenCalledWith('promotion', apts[1], 'r2');
  });
  it('un bilan par jour et par résident maximum', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    gm.setResidentLife('r2', { rest: 100, career: 0, warnings: 0, infested: false, shadyVisits: 0 });
    gm.morale['r2'] = 100;
    life.update(24 * HOUR); // toute la journée
    const calls = (quests.spawnSpecial as any).mock.calls.filter((c: unknown[]) => c[0] === 'promotion' || c[0] === 'voiture_neuve');
    expect(calls.length).toBeLessThanOrEqual(1);
  });
});

describe('LifeSimSystem : onNewDay — label, départs volontaires, infestation', () => {
  it('tout dégradé -> label taudis + les bons citoyens partent volontairement', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    gm.commonAreas = { hall: 0, cave: 0 };
    gm.life.building.security = 0;
    gm.life.building.noise = { '0': 90, '1': 90 };
    gm.reputation = 5;
    gm.morale['r1'] = 0;
    gm.morale['r2'] = 50;
    gm.residents = [apts[0].resident, apts[1].resident];
    const onLeave = vi.fn();
    life.onVoluntaryLeave = onLeave;
    life.onNewDay();
    expect(gm.life.building.label).toBe('taudis');
    expect(onLeave).toHaveBeenCalledWith('r2'); // r2 = mid, moral 50 ; r1 pauvre ? r1 wealth undefined -> pas poor... wealth undefined !== 'poor' -> true aussi
  });
  it('tout entretenu + calme + aisé -> label soigné/prestige, aucun départ', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    gm.commonAreas = { hall: 100, cave: 100 };
    gm.life.building.security = 100;
    gm.life.building.noise = { '0': 0, '1': 0 };
    gm.reputation = 100;
    gm.morale['r1'] = 100;
    gm.morale['r2'] = 100;
    gm.residents = [apts[0].resident, apts[1].resident];
    apts[0].resident.wealth = 'rich';
    apts[1].resident.wealth = 'rich';
    const onLeave = vi.fn();
    life.onVoluntaryLeave = onLeave;
    life.onNewDay();
    expect(['soigne', 'prestige']).toContain(gm.life.building.label);
    expect(onLeave).not.toHaveBeenCalled();
  });
  it('infestation : origine en taudis + propagation verticale + quête infestation', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    gm.commonAreas = { hall: 0, cave: 0 };
    gm.life.building.security = 0;
    gm.life.building.noise = { '0': 90, '1': 90 };
    gm.reputation = 5;
    gm.residents = [apts[0].resident, apts[1].resident];
    life.onNewDay();
    expect(quests.spawnSpecial).toHaveBeenCalledWith('infestation', expect.anything(), expect.any(String));
    const infested = [gm.getResidentLife('r1').infested, gm.getResidentLife('r2').infested];
    expect(infested.some(Boolean)).toBe(true);
  });
});

describe('LifeSimSystem : résolution de quêtes liées au simu', () => {
  it('infestation résolue positivement -> plus infesté + sécurité remontée', () => {
    gm.setResidentLife('r1', { ...LifeRules.defaultResidentLife(), infested: true });
    gm.life.building.security = 50;
    const p: any = { data: { id: 'infestation' }, apartment: { resident: { id: 'r1' } } };
    life.onQuestResolved(p, { label: 'x', money: -12, reputation: 6, result: 'ok' });
    expect(gm.getResidentLife('r1').infested).toBe(false);
    expect(gm.life.building.security).toBe(50 + CONFIG.lifeSecurityQuestResolvedBonus);
  });
  it('fréquentation douteuse résolue -> shadyVisits diminue', () => {
    gm.setResidentLife('r1', { ...LifeRules.defaultResidentLife(), shadyVisits: 2 });
    const p: any = { data: { id: 'frequentation_douteuse' }, apartment: { resident: { id: 'r1' } } };
    life.onQuestResolved(p, { label: 'x', money: 0, reputation: 5, result: 'ok' });
    expect(gm.getResidentLife('r1').shadyVisits).toBe(1);
  });
});

describe('LifeSimSystem : persistance', () => {
  it('save/load conserve l\u2019état de vie (résidents + immeuble)', () => {
    gm.setResidentLife('r1', { rest: 42, career: 1, warnings: 1, infested: true, shadyVisits: 2 });
    gm.life.building.label = 'delabre';
    gm.life.building.security = 33;
    gm.life.building.noise = { '0': 12 };
    gm.save();
    const gm2 = new GameManager();
    gm2.load();
    expect(gm2.getResidentLife('r1')).toEqual({ rest: 42, career: 1, warnings: 1, infested: true, shadyVisits: 2 });
    expect(gm2.life.building.label).toBe('delabre');
    expect(gm2.life.building.security).toBe(33);
    expect(gm2.life.building.noise).toEqual({ '0': 12 });
  });
  it('save sans état de vie (v2 ancienne) -> valeurs par défaut, pas d\u2019erreur', () => {
    gm.save();
    const old = SaveSystem.load();
    expect(old).not.toBeNull();
    delete old!.life;
    SaveSystem.save(old!);
    const gm2 = new GameManager();
    gm2.load();
    expect(gm2.life.building.label).toBe('banal');
    expect(gm2.getResidentLife('r1').rest).toBe(CONFIG.lifeRestStart);
  });
});

describe('LifeSimSystem : appartements sans résident (étage verrouillé / vacant)', () => {
  it('aucun tick de vie, aucun bruit, aucun événement de carrière, aucun mécontentement', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const aptL = makeApt(2, resident('rL', { kind: 'work', title: 'Employé' }));
    const aptV = makeApt(3, resident('rV', { kind: 'work', title: 'Employé' }));
    gm.setApartmentStatus(2, 'locked');
    gm.setApartmentStatus(3, 'vacant', 4);
    const life2 = new LifeSimSystem({ apartments: [...apts, aptL, aptV] } as unknown as Building, quests);
    life2.update(24 * HOUR); // une journée complète de ticks horaires
    expect(gm.getResidentLife('rL').rest).toBe(CONFIG.lifeRestStart); // inchangé : aucun tick
    expect(gm.getResidentLife('rV').rest).toBe(CONFIG.lifeRestStart);
    expect(gm.life.building.noise['2']).toBeUndefined(); // pas de bruit calculé
    expect(gm.life.building.noise['3']).toBeUndefined();
    expect(quests.spawnSpecial).not.toHaveBeenCalledWith(expect.anything(), aptL, 'rL');
    expect(quests.spawnSpecial).not.toHaveBeenCalledWith(expect.anything(), aptV, 'rV');
    expect(gm.getMorale('rL')).toBe(CONFIG.gaugeStart); // aucun mécontentement
    expect(gm.getMorale('rV')).toBe(CONFIG.gaugeStart);
  });
});
