import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { GameManager } from '../src/core/GameManager';
import { CONFIG } from '../src/core/GameConfig';
import { OccupancySystem } from '../src/systems/OccupancySystem';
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

const resident = (id: string, schedule?: ResidentData['schedule']): ResidentData => ({
  id,
  name: 'Voisin ' + id,
  color: '#fff',
  apartment: 0,
  schedule
});

function makeApt(index: number, res: ResidentData | null): any {
  return { index, floor: 0, resident: res, activeQuest: null, setResidentPresent: vi.fn(), setVacantVisual: vi.fn(), setResident: vi.fn(async () => {}) };
}

let gm: GameManager;
let apts: any[];
let quests: QuestSystem;
let occ: OccupancySystem;

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear()
  });
  gm = new GameManager();
  apts = [makeApt(0, resident('r1', 'day')), makeApt(1, resident('r2', 'home')), makeApt(2, null)];
  const building = {
    apartments: apts,
    labelOf: (apt: any) => 'Apt ' + apt.index
  } as unknown as Building;
  quests = { queue: [], spawnSpecial: vi.fn() } as unknown as QuestSystem;
  occ = new OccupancySystem(building, quests);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('OccupancySystem.init / updatePhase', () => {
  it('init : appartements avec résident = present, vide = vacant avec durée aléatoire', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0); // randDays -> min
    occ.init();
    expect(gm.getApartmentStatus(0)).toBe('present');
    expect(gm.getApartmentStatus(2)).toBe('vacant');
    expect(gm.apartments['2'].daysLeft).toBe(CONFIG.vacantMinDays);
  });

  it('init ne réécrase pas les statuts déjà chargés', () => {
    gm.setApartmentStatus(0, 'vacation', 4);
    occ.init();
    expect(gm.getApartmentStatus(0)).toBe('vacation');
  });

  it('updatePhase : horaire "day" => work le jour, present la nuit ; "home" reste present', () => {
    occ.updatePhase('day');
    expect(gm.getApartmentStatus(0)).toBe('work');
    expect(gm.getApartmentStatus(1)).toBe('present');
    occ.updatePhase('night');
    expect(gm.getApartmentStatus(0)).toBe('present');
  });

  it('updatePhase : masque le résident 3D au travail, le réaffiche quand il est présent', () => {
    occ.updatePhase('day');
    expect(apts[0].setResidentPresent).toHaveBeenLastCalledWith(false); // r1 "day" => work
    expect(apts[1].setResidentPresent).toHaveBeenLastCalledWith(true); // r2 "home"
    occ.updatePhase('night');
    expect(apts[0].setResidentPresent).toHaveBeenLastCalledWith(true); // retour à la maison
  });

  it('updatePhase : un appartement vacant ou en vacances masque le résident 3D', () => {
    gm.setApartmentStatus(0, 'vacation', 2);
    gm.setApartmentStatus(2, 'vacant', 3);
    occ.updatePhase('day');
    expect(apts[0].setResidentPresent).toHaveBeenLastCalledWith(false);
    expect(apts[2].setResidentPresent).toHaveBeenLastCalledWith(false);
  });

  it('init : synchronise la visibilité 3D (présent => true, vacant => false)', () => {
    occ.init();
    expect(apts[0].setResidentPresent).toHaveBeenCalledWith(true);
    expect(apts[1].setResidentPresent).toHaveBeenCalledWith(true);
    expect(apts[2].setResidentPresent).toHaveBeenCalledWith(false); // sans résident => vacant
  });

  it('updatePhase : ignore vacant/vacation et ne fait rien en pause ou game over', () => {
    gm.setApartmentStatus(0, 'vacation', 2);
    occ.updatePhase('day');
    expect(gm.getApartmentStatus(0)).toBe('vacation');
    gm.setApartmentStatus(0, 'present');
    gm.paused = true;
    occ.updatePhase('day');
    expect(gm.getApartmentStatus(0)).toBe('present');
    gm.paused = false;
    gm.gameOver = true;
    occ.updatePhase('day');
    expect(gm.getApartmentStatus(0)).toBe('present');
  });
});

describe('OccupancySystem.onNewDay', () => {
  it('vacant : compte à rebours puis dossier de 2 candidats (chantier 07), installation au choix', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    gm.setApartmentStatus(2, 'vacant', 1);
    occ.setPool([resident('r9'), resident('r10')]);
    occ.onNewDay();
    const offer = gm.pendingCandidates['2'];
    expect(offer?.ids.length).toBe(2); // casting : 2 dossiers, pas d'installation automatique
    expect(apts[2].resident).toBeNull();
    expect(occ.installCandidate(2, offer!.ids[0])).toBe(true);
    expect(gm.getApartmentStatus(2)).toBe('present');
    expect(apts[2].resident?.id).toBe(offer!.ids[0]);
    expect(apts[2].setResidentPresent).toHaveBeenLastCalledWith(true); // présent => visible
    expect(gm.residents.some((r) => r.id === offer!.ids[0])).toBe(true);
    expect(quests.spawnSpecial).toHaveBeenCalledWith('visite_appartement', apts[2], offer!.ids[0]);
  });

  it('vacant : sans candidat disponible, l’appartement redevient present', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    gm.residents = [resident('r9')];
    gm.setApartmentStatus(2, 'vacant', 1);
    occ.setPool([resident('r9')]); // déjà utilisé => plus de candidat
    occ.onNewDay();
    expect(gm.getApartmentStatus(2)).toBe('present');
    expect(apts[2].resident).toBeNull();
  });

  it('vacant : décrémente daysLeft tant que > 0', () => {
    gm.setApartmentStatus(2, 'vacant', 5);
    occ.onNewDay();
    expect(gm.getApartmentStatus(2)).toBe('vacant');
    expect(gm.apartments['2'].daysLeft).toBe(4);
  });

  it('vacation : retour de vacances quand daysLeft atteint 0 (+ toast)', () => {
    gm.setApartmentStatus(0, 'vacation', 1);
    occ.onNewDay();
    expect(gm.getApartmentStatus(0)).toBe('present');
    expect(apts[0].setResidentPresent).toHaveBeenLastCalledWith(true); // réapparaît
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('rentré de vacances'));
  });

  it('départ en vacances bloqué au niveau 1 (<= 2 locataires occupés) ; autorisé dès 3 locataires', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0); // < 0.12 => vacances
    occ.onNewDay();
    expect(gm.getApartmentStatus(0)).toBe('present'); // seulement 2 locataires => 0 vacance autorisée
    // Avec un 3e locataire, un départ en vacances devient possible (plafonné à 1)
    apts[2].resident = resident('r3', 'day');
    gm.setApartmentStatus(2, 'present', 0);
    occ.onNewDay();
    expect(gm.getApartmentStatus(0)).toBe('vacation');
    expect(gm.getApartmentStatus(1)).toBe('present'); // plafond max 1 vacance simultanée
    expect(gm.apartments['0'].daysLeft).toBe(CONFIG.vacationMinDays);
    expect(apts[0].setResidentPresent).toHaveBeenLastCalledWith(false); // parti en vacances => masqué
    expect(quests.spawnSpecial).toHaveBeenCalledWith('arroser_plantes', apts[0], 'r1');
    expect(quests.spawnSpecial).toHaveBeenCalledWith('cambriolage', apts[0], 'r1');
  });

  it('départ du voisin hostile (confiance <= -2) : appartement vacant à louer', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5); // pas de vacances (0.5 > 0.12)
    gm.adjustTrust('r1', -2);
    occ.onNewDay();
    expect(gm.getApartmentStatus(0)).toBe('vacant');
    expect(apts[0].setResidentPresent).toHaveBeenLastCalledWith(false); // déménagé => masqué
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('a quitté l’immeuble'));
  });

  it('rien en game over', () => {
    gm.gameOver = true;
    occ.onNewDay();
    expect(gm.getApartmentStatus(0)).toBe('present');
  });

  it('départ en vacances avec quête en cours : la quête est retirée (finish) + toast', () => {
    apts[2].resident = resident('r3', 'day');
    gm.setApartmentStatus(2, 'present', 0);
    vi.spyOn(Math, 'random').mockReturnValue(0); // < 0.12 => vacances
    const pending = { data: { id: 'q1' }, apartment: apts[0] };
    (quests as any).queue = [pending];
    (quests as any).finish = vi.fn();
    occ.onNewDay();
    expect(gm.getApartmentStatus(0)).toBe('vacation');
    expect((quests as any).finish).toHaveBeenCalledWith(pending);
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('demande en cours est retir'));
  });

  it('déménagement d\'un voisin hostile avec quête en cours : quête retirée + appartement vacant', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5); // pas de vacances
    gm.adjustTrust('r1', -2);
    const pending = { data: { id: 'q1' }, apartment: apts[0] };
    (quests as any).queue = [pending];
    (quests as any).finish = vi.fn();
    occ.onNewDay();
    expect(gm.getApartmentStatus(0)).toBe('vacant');
    expect((quests as any).finish).toHaveBeenCalledWith(pending);
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('demande en cours est retir'));
  });
});

describe('OccupancySystem (moral 0, exclusion, dérive "aimé")', () => {
  it('onMoraleZero : déménagement immédiat (vacant, toast "moral à 0", résident masqué en 3D)', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    occ.onMoraleZero('r1');
    expect(gm.getApartmentStatus(0)).toBe('vacant');
    expect(apts[0].setResidentPresent).toHaveBeenLastCalledWith(false);
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('moral à 0'));
  });

  it('onMoraleZero : résident inconnu ou appartement déjà vacant => rien', () => {
    gm.setApartmentStatus(0, 'vacant', 3);
    occ.onMoraleZero('inconnu');
    occ.onMoraleZero('r1');
    expect(gm.getApartmentStatus(0)).toBe('vacant');
    expect(gm.apartments['0'].daysLeft).toBe(3); // inchangé
    expect(uiBridgeMock.toast).not.toHaveBeenCalledWith(expect.stringContaining('moral à 0'));
  });

  it('excludeResident : exclusion du conseil => vacant + quête en cours retirée + toast + masqué', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const pending = { data: { id: 'q1' }, apartment: apts[0] };
    (quests as any).queue = [pending];
    (quests as any).finish = vi.fn();
    occ.excludeResident('r1');
    expect(gm.getApartmentStatus(0)).toBe('vacant');
    expect((quests as any).finish).toHaveBeenCalledWith(pending);
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('exclu par le conseil syndical'));
    expect(apts[0].setResidentPresent).toHaveBeenLastCalledWith(false);
  });

  it('onNewDay : moral à 0 => déménagement même sans confiance hostile', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5); // pas de vacances
    gm.adjustMorale('r1', -100);
    occ.onNewDay();
    expect(gm.getApartmentStatus(0)).toBe('vacant');
    expect(uiBridgeMock.toast).toHaveBeenCalledWith(expect.stringContaining('moral à 0'));
  });

  it('onNewDay : la jauge "aimé" dérive chaque jour vers sa baseline sociale (affinités + alliances)', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5); // pas de vacances
    const r1 = resident('r1', 'home');
    (r1 as any).affinities = { r2: -3 };
    gm.residents = [r1, resident('r2', 'home')];
    gm.setApartmentStatus(2, 'vacant', 5);
    gm.adjustLiked('r1', -40); // 10
    occ.onNewDay();
    // baseline r1 = 50 + round((-3 + 1 même étage) * 2) = 46 -> dérive +2 => 12
    expect(gm.getLiked('r1')).toBe(12);
  });
});
