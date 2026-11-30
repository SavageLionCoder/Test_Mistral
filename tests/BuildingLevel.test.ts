import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { GameRules } from '../src/core/GameRules';
import { CONFIG } from '../src/core/GameConfig';
import { GameManager } from '../src/core/GameManager';
import { BuildingLevelSystem } from '../src/systems/BuildingLevelSystem';
import { OccupancySystem } from '../src/systems/OccupancySystem';
import type { Building } from '../src/world/Building';
import type { QuestSystem } from '../src/systems/QuestSystem';
import type { ApartmentSave, CouncilProposalData, ResidentData } from '../src/core/types';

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

const improvement = (id: string, cleanPerDay = 0): CouncilProposalData => ({
  id,
  kind: 'improvement',
  title: id,
  description: 'd',
  cost: 10,
  reputation: 2,
  moneyPerDay: 0,
  calm: false,
  trustAll: 0,
  accepted: 'a',
  rejected: 'r',
  cleanPerDay
});

describe('GameRules : niveaux de l’immeuble', () => {
  it('clampLevel borne [1, CONFIG.buildingMaxLevel]', () => {
    expect(GameRules.clampLevel(0)).toBe(1);
    expect(GameRules.clampLevel(1)).toBe(1);
    expect(GameRules.clampLevel(3)).toBe(3);
    expect(GameRules.clampLevel(99)).toBe(CONFIG.buildingMaxLevel);
  });

  it('maxCleanForLevel : propreté max 20/40/60/80/100 selon le niveau', () => {
    expect(GameRules.maxCleanForLevel(1)).toBe(20);
    expect(GameRules.maxCleanForLevel(2)).toBe(40);
    expect(GameRules.maxCleanForLevel(3)).toBe(60);
    expect(GameRules.maxCleanForLevel(4)).toBe(80);
    expect(GameRules.maxCleanForLevel(5)).toBe(100);
    expect(GameRules.maxCleanForLevel(99)).toBe(100);
  });

  it('isFloorUnlocked : RDC toujours ouvert ; 40=1er, 60=2e, 80=3e', () => {
    // niveau 1 (max 20) : seul le RDC
    expect(GameRules.isFloorUnlocked(1, 0)).toBe(true);
    expect(GameRules.isFloorUnlocked(1, 1)).toBe(false);
    expect(GameRules.isFloorUnlocked(1, 2)).toBe(false);
    expect(GameRules.isFloorUnlocked(1, 3)).toBe(false);
    // niveau 2 (max 40) : 1er débloqué
    expect(GameRules.isFloorUnlocked(2, 1)).toBe(true);
    expect(GameRules.isFloorUnlocked(2, 2)).toBe(false);
    // niveau 3 (max 60) : 2e débloqué
    expect(GameRules.isFloorUnlocked(3, 2)).toBe(true);
    expect(GameRules.isFloorUnlocked(3, 3)).toBe(false);
    // niveau 4 (max 80) : 3e débloqué
    expect(GameRules.isFloorUnlocked(4, 3)).toBe(true);
    // niveau 5 : tout ouvert
    expect(GameRules.isFloorUnlocked(5, 3)).toBe(true);
    // étage inconnu (NaN) considéré ouvert (défensif)
    expect(GameRules.isFloorUnlocked(1, Number.NaN)).toBe(true);
  });

  it('unlockedFloorCount : nombre d’étages ouverts', () => {
    expect(GameRules.unlockedFloorCount(1, 4)).toBe(1);
    expect(GameRules.unlockedFloorCount(2, 4)).toBe(2);
    expect(GameRules.unlockedFloorCount(3, 4)).toBe(3);
    expect(GameRules.unlockedFloorCount(4, 4)).toBe(4);
    expect(GameRules.unlockedFloorCount(5, 4)).toBe(4);
  });

  it('levelRequirement : réputation + améliorations requises pour atteindre un niveau', () => {
    expect(GameRules.levelRequirement(1)).toEqual({ reputation: 0, improvements: 0 });
    expect(GameRules.levelRequirement(2).reputation).toBe(CONFIG.levelReputation[1]);
    expect(GameRules.levelRequirement(2).improvements).toBe(CONFIG.levelImprovements[1]);
    expect(GameRules.levelRequirement(5).reputation).toBeGreaterThan(GameRules.levelRequirement(2).reputation);
    expect(GameRules.levelRequirement(5).improvements).toBeGreaterThan(GameRules.levelRequirement(2).improvements);
  });

  it('ownedImprovementsCount : seules les améliorations votées comptent', () => {
    const proposals = [improvement('a'), improvement('b'), { ...improvement('r'), kind: 'rule' as const }];
    expect(GameRules.ownedImprovementsCount(proposals, ['a', 'r'])).toBe(1);
    expect(GameRules.ownedImprovementsCount(proposals, ['a', 'b'])).toBe(2);
    expect(GameRules.ownedImprovementsCount(proposals, [])).toBe(0);
  });

  it('canLevelUp : il faut réputation + améliorations ; faux au niveau max', () => {
    const req2 = GameRules.levelRequirement(2);
    // niveau 1 -> 2 : assez de réputation mais 0 amélioration
    expect(GameRules.canLevelUp(1, req2.reputation + 10, 0)).toBe(false);
    // assez d'améliorations mais réputation insuffisante
    expect(GameRules.canLevelUp(1, req2.reputation - 1, req2.improvements)).toBe(false);
    // les deux remplis -> oui
    expect(GameRules.canLevelUp(1, req2.reputation, req2.improvements)).toBe(true);
    // niveau max : jamais
    expect(GameRules.canLevelUp(CONFIG.buildingMaxLevel, 100, 99)).toBe(false);
  });

  it('levelName / floorLabel : libellés français', () => {
    expect(GameRules.levelName(1)).toBe('Insalubre');
    expect(GameRules.levelName(CONFIG.buildingMaxLevel).length).toBeGreaterThan(0);
    expect(GameRules.floorLabel(0)).toBe('RDC');
    expect(GameRules.floorLabel(1)).toContain('1er');
    expect(GameRules.floorLabel(2)).toContain('2e');
    expect(GameRules.floorLabel(3)).toContain('3e');
  });
});

describe('GameRules : propreté de l’immeuble', () => {
  it('clampClean borne [0, maxClean(niveau)]', () => {
    expect(GameRules.clampClean(50, 1)).toBe(20); // max 20 au niveau 1
    expect(GameRules.clampClean(70, 3)).toBe(60); // plafonné au max 60 du niveau 3
    expect(GameRules.clampClean(50, 3)).toBe(50); // sous le max : inchangé
    expect(GameRules.clampClean(-5, 2)).toBe(0);
    expect(GameRules.clampClean(15, 2)).toBe(15);
  });

  it('decayClean décroit et borne au max du niveau', () => {
    expect(GameRules.decayClean(10, 1)).toBe(10 - CONFIG.cleanDecayPerDay);
    expect(GameRules.decayClean(1, 1)).toBe(0);
    expect(GameRules.decayClean(100, 5)).toBe(100 - CONFIG.cleanDecayPerDay);
  });

  it('isInsalubrious : propreté à 0 ; cleanWarning sous le ratio d’alerte', () => {
    expect(GameRules.isInsalubrious(0)).toBe(true);
    expect(GameRules.isInsalubrious(1)).toBe(false);
    expect(GameRules.cleanWarning(0, 1)).toBe(false); // insalubre, pas juste un warning
    expect(GameRules.cleanWarning(Math.floor(20 * CONFIG.insalubrityWarnRatio) - 1, 1)).toBe(true);
    expect(GameRules.cleanWarning(19, 1)).toBe(false);
    expect(GameRules.cleanWarning(29, 5)).toBe(true); // max 100, seuil 30
    expect(GameRules.cleanWarning(31, 5)).toBe(false);
  });

  it('councilCleanPerDay : somme des cleanPerDay des propositions votées', () => {
    const proposals = [improvement('a', 3), improvement('b', 2), improvement('c')];
    expect(GameRules.councilCleanPerDay(proposals, ['a', 'c'])).toBe(3);
    expect(GameRules.councilCleanPerDay(proposals, ['a', 'b'])).toBe(5);
    expect(GameRules.councilCleanPerDay(proposals, [])).toBe(0);
  });

  it('migratedLevel : vieilles sauvegardes -> niveau déduit du plus haut étage occupé', () => {
    const apts: Record<string, ApartmentSave> = {
      '0': { status: 'present' },
      '1': { status: 'present' },
      '4': { status: 'present' } // 2 colonnes -> étage 2
    };
    expect(GameRules.migratedLevel(apts, 2)).toBe(3);
    expect(GameRules.migratedLevel({}, 2)).toBe(1);
    expect(GameRules.migratedLevel({ '1': { status: 'vacant' } }, 2)).toBe(1); // vacant = pas installé
  });
});

describe('BuildingLevelSystem', () => {
  let gm: GameManager;
  let sys: BuildingLevelSystem;

  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
      setItem: (k: string, v: string) => void store.set(k, String(v)),
      removeItem: (k: string) => void store.delete(k),
      clear: () => store.clear()
    });
    vi.clearAllMocks();
    gm = new GameManager();
    gm.councilProposals = [improvement('a', 3), improvement('b')];
    sys = new BuildingLevelSystem();
    sys.init();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('init : niveau 1 et propreté de départ clampée au max 20', () => {
    expect(gm.buildingLevel).toBe(1);
    expect(gm.cleanliness).toBe(CONFIG.cleanlinessStart);
    gm.cleanliness = 500;
    sys.init();
    expect(gm.cleanliness).toBe(20);
  });

  it('addClean : augmente la propreté, plafonnée au max du niveau, émet clean', () => {
    const c = vi.fn();
    gm.on('clean', c);
    sys.addClean(50);
    expect(gm.cleanliness).toBe(20);
    expect(c).toHaveBeenCalled();
    sys.addClean(-100);
    expect(gm.cleanliness).toBe(0);
  });

  it('onNewDay : décrémente la propreté, applique le cleanPerDay du conseil voté', () => {
    gm.cleanliness = 10;
    gm.council.owned = ['a']; // cleanPerDay 3
    sys.onNewDay();
    expect(gm.cleanliness).toBe(10 - CONFIG.cleanDecayPerDay + 3);
  });

  it('onNewDay : propreté à 0 => insalubre : perte de réputation + moral des voisins en baisse', () => {
    gm.cleanliness = 1;
    gm.residents = [{ id: 'r1', name: 'R1', color: '#fff', apartment: 0 }];
    sys.onNewDay(); // 1 - decay -> 0
    expect(gm.cleanliness).toBe(0);
    expect(gm.reputation).toBe(CONFIG.startReputation - CONFIG.insalubrityRepPenalty);
    expect(gm.getMorale('r1')).toBe(CONFIG.gaugeStart - CONFIG.insalubrityMoralePenalty);
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('insalubre'));
  });

  it('checkLevelUp : passe au niveau suivant si réputation + améliorations suffisantes', () => {
    const req = GameRules.levelRequirement(2);
    gm.reputation = req.reputation;
    gm.council.owned = ['a']; // 1 amélioration
    const cb = vi.fn();
    sys.onLevelUp = cb;
    const evt = vi.fn();
    gm.on('level', evt);
    expect(sys.checkLevelUp()).toBe(true);
    expect(gm.buildingLevel).toBe(2);
    expect(cb).toHaveBeenCalledWith(2);
    expect(evt).toHaveBeenCalled();
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('niveau 2'));
  });

  it('checkLevelUp : rien si prérequis manquants ou niveau max atteint', () => {
    gm.reputation = 100;
    gm.council.owned = []; // 0 amélioration
    expect(sys.checkLevelUp()).toBe(false);
    expect(gm.buildingLevel).toBe(1);
    gm.buildingLevel = CONFIG.buildingMaxLevel;
    gm.council.owned = ['a', 'b'];
    expect(sys.checkLevelUp()).toBe(false);
  });

  it('checkLevelUp : enchaîne plusieurs niveaux si les seuils le permettent', () => {
    gm.reputation = 100;
    gm.councilProposals = ['a', 'b', 'c', 'd', 'e'].map((id) => improvement(id));
    gm.council.owned = ['a', 'b', 'c', 'd', 'e'];
    const levels: number[] = [];
    sys.onLevelUp = (l: number) => levels.push(l);
    sys.checkLevelUp();
    expect(gm.buildingLevel).toBe(CONFIG.buildingMaxLevel);
    expect(levels).toEqual([CONFIG.buildingMaxLevel]); // callback unique avec le niveau final
  });

  it('onNewDay déclenche le passage de niveau quand les conditions sont réunies', () => {
    const req = GameRules.levelRequirement(2);
    gm.reputation = req.reputation;
    gm.council.owned = ['a'];
    gm.cleanliness = 20;
    sys.onNewDay();
    expect(gm.buildingLevel).toBe(2);
    // la propreté reste clampée au nouveau max (40) : pas de dépassement
    expect(gm.cleanliness).toBeLessThanOrEqual(GameRules.maxCleanForLevel(2));
  });

  it('nextLevelInfo : expose les prérequis du niveau suivant (ou null au max)', () => {
    gm.reputation = 50;
    gm.council.owned = ['a'];
    const info = sys.nextLevelInfo();
    expect(info).not.toBeNull();
    expect(info!.level).toBe(2);
    expect(info!.haveReputation).toBe(50);
    expect(info!.haveImprovements).toBe(1);
    expect(info!.reputation).toBe(GameRules.levelRequirement(2).reputation);
    expect(info!.improvements).toBe(GameRules.levelRequirement(2).improvements);
    expect(info!.canUp).toBe(GameRules.canLevelUp(1, 50, 1));
    gm.buildingLevel = CONFIG.buildingMaxLevel;
    expect(sys.nextLevelInfo()).toBeNull();
  });
});

describe('OccupancySystem : étages verrouillés', () => {
  const resident = (id: string, apartment: number): ResidentData => ({ id, name: 'Voisin ' + id, color: '#fff', apartment });

  function makeApt(index: number, floor: number, res: ResidentData | null): any {
    return { index, floor, resident: res, activeQuest: null, setResidentPresent: vi.fn(), setVacantVisual: vi.fn(), setResident: vi.fn(async () => {}) };
  }

  let gm: GameManager;
  let apts: any[];
  let occ: OccupancySystem;

  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
      setItem: (k: string, v: string) => void store.set(k, String(v)),
      removeItem: (k: string) => void store.delete(k),
      clear: () => store.clear()
    });
    vi.clearAllMocks();
    vi.spyOn(Math, 'random').mockReturnValue(0);
    gm = new GameManager();
    gm.building = { id: 'b', name: 'b', columns: 2, floors: 4, residents: [], quests: [], cases: [] };
    gm.allResidents = [resident('r1', 0), resident('r2', 1), resident('r3', 2)];
    gm.residents = [resident('r1', 0), resident('r2', 1)];
    apts = [makeApt(0, 0, gm.residents[0]), makeApt(1, 0, gm.residents[1]), makeApt(2, 1, null), makeApt(3, 1, null)];
    const building = { apartments: apts, labelOf: (apt: any) => 'Apt ' + apt.index } as unknown as Building;
    const quests = { queue: [], spawnSpecial: vi.fn(), spawnQuest: vi.fn() } as unknown as QuestSystem;
    occ = new OccupancySystem(building, quests);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('init : étage verrouillé (niveau 1) => statut locked, pas vacant', () => {
    occ.init();
    expect(gm.getApartmentStatus(0)).toBe('present');
    expect(gm.getApartmentStatus(2)).toBe('locked');
    expect(gm.getApartmentStatus(3)).toBe('locked');
    expect(apts[2].setVacantVisual).toHaveBeenCalledWith(true);
  });

  it('onNewDay : un appartement locked ne décompte pas et n’arrive pas', () => {
    occ.init();
    gm.setApartmentStatus(2, 'locked');
    occ.onNewDay();
    expect(gm.getApartmentStatus(2)).toBe('locked');
  });

  it('applyUnlockedFloors : installe le résident nommé de l’étage débloqué', () => {
    occ.init();
    expect(gm.getApartmentStatus(2)).toBe('locked');
    occ.applyUnlockedFloors(2); // débloque l'étage 1 (apts 2 et 3)
    expect(gm.getApartmentStatus(2)).toBe('present');
    expect(gm.residents.some((r) => r.id === 'r3')).toBe(true);
    expect(apts[2].resident.id).toBe('r3');
    expect(apts[2].setResident).toHaveBeenCalled();
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('1er'));
    // apt 3 : pas de résident nommé restant -> vacant avec délai court
    expect(gm.getApartmentStatus(3)).toBe('vacant');
    expect(gm.apartments['3'].daysLeft).toBeLessThanOrEqual(CONFIG.unlockArrivalMaxDays);
  });

  it('applyUnlockedFloors : étage déjà ouvert ou sans appartement verrouillé => rien', () => {
    occ.init();
    occ.applyUnlockedFloors(1); // niveau 1 : aucun nouvel étage
    expect(gm.getApartmentStatus(2)).toBe('locked');
    expect(gm.residents.length).toBe(2);
  });
});
