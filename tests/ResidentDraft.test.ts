import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { GameManager } from '../src/core/GameManager';
import { ResidentDraft } from '../src/core/ResidentDraft';
import { OccupancySystem } from '../src/systems/OccupancySystem';
import { QuestSystem } from '../src/systems/QuestSystem';
import type { Building } from '../src/world/Building';
import type { ResidentData } from '../src/core/types';

const resident = (id: string, extra: Partial<ResidentData> = {}): ResidentData => ({
  id,
  name: 'Voisin ' + id,
  color: '#fff',
  apartment: 0,
  ...extra
});

let gm: GameManager;

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => (store.has(k) ? (store.get(k) as string) : null),
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => store.delete(k),
    clear: () => store.clear()
  });
  gm = new GameManager();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Chantier 07 — ResidentDraft : tirage aléatoire au démarrage', () => {
  const core = [
    resident('core1', { schedule: 'day' }),
    resident('core2', { schedule: 'night' }),
    resident('core3', { schedule: 'day' }),
    resident('core4', { schedule: 'day' })
  ];
  const pool = [resident('pool1', { schedule: 'home' }), resident('pool2', { schedule: 'day' })];
  const seeded = (seed: number) => {
    let s = seed;
    return () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
  };

  it('deux parties avec rng différents : résidents et emplacements différents', () => {
    const a = ResidentDraft.draftInitialResidents(core, pool, [0, 1], seeded(7));
    const b = ResidentDraft.draftInitialResidents(core, pool, [0, 1], seeded(1234));
    const key = (d: ReturnType<typeof ResidentDraft.draftInitialResidents>) =>
      d.placed.map((r) => r.id + '@' + r.apartment).join(',');
    expect(key(a)).not.to.toBe(key(b));
  });

  it('aucun doublon, appartements = indices débloqués mélangés, diversité horaires (>= 1 home/night si possible)', () => {
    const d = ResidentDraft.draftInitialResidents(core, pool, [0, 1], seeded(3));
    expect(d.placed.length).toBe(2);
    const ids = d.placed.map((r) => r.id);
    expect(new Set(ids).size).toBe(2);
    for (const r of d.placed) expect([0, 1]).toContain(r.apartment);
    expect(new Set(d.placed.map((r) => r.apartment)).size).toBe(2);
    // pool1 (home) est dans le vivier : la diversité horaire l'exige
    expect(ids).toContain('pool1');
    // le vivier restant alimente les candidats futurs, sans doublon avec les installés
    expect(d.candidatePoolIds).not.toContain(ids[0]);
    expect(d.candidatePoolIds).not.toContain(ids[1]);
  });

  it('persistance : residentPlacement restauré exactement au rechargement (rétrocompatible)', () => {
    gm.residents = [resident('pool1', { apartment: 0 }), resident('core2', { apartment: 1 })];
    gm.residentPlacement = { '0': 'pool1', '1': 'core2' };
    gm.save();
    const gm2 = new GameManager();
    gm2.load();
    expect(gm2.residentPlacement).toEqual({ '0': 'pool1', '1': 'core2' });
    // vieille save sans residentPlacement (storage vierge)
    localStorage.clear();
    const gm3 = new GameManager();
    gm3.load();
    expect(gm3.residentPlacement).toEqual({});
  });
});

describe('Chantier 07 — casting d\u2019emménagement (2 dossiers de candidats)', () => {
  let apts: any[];
  let occ: OccupancySystem;

  beforeEach(() => {
    apts = [
      { index: 0, floor: 0, resident: resident('r1'), activeQuest: null, setResidentPresent: vi.fn(), setVacantVisual: vi.fn(), setResident: vi.fn(async () => {}) },
      { index: 1, floor: 0, resident: null, activeQuest: null, setResidentPresent: vi.fn(), setVacantVisual: vi.fn(), setResident: vi.fn(async () => {}) }
    ];
    const building = { apartments: apts, labelOf: (a: any) => 'Apt ' + a.index } as unknown as Building;
    const quests = { queue: [], spawnSpecial: vi.fn(), spawnQuest: vi.fn() } as unknown as QuestSystem;
    occ = new OccupancySystem(building, quests);
    occ.setPool([resident('cand_a', { schedule: 'home' }), resident('cand_b', { schedule: 'night' }), resident('cand_c')]);
  });

  it('fin de vacance : 2 dossiers proposés (plus d\u2019installation automatique), appartement toujours vacant', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    gm.setApartmentStatus(1, 'vacant', 1);
    occ.onNewDay();
    const offer = gm.pendingCandidates['1'];
    expect(offer).toBeTruthy();
    expect(offer.ids.length).toBe(2);
    expect(new Set(offer.ids).size).toBe(2);
    expect(apts[1].resident).toBeNull(); // pas d'installation automatique
    expect(gm.getApartmentStatus(1)).toBe('vacant');
  });

  it('installCandidate : le candidat choisi s\u2019installe à l\u2019appartement exact (3D + résidents + offre retirée)', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    gm.setApartmentStatus(1, 'vacant', 1);
    occ.onNewDay();
    const offer = gm.pendingCandidates['1'];
    occ.installCandidate(1, offer.ids[0]);
    expect(apts[1].resident?.id).toBe(offer.ids[0]);
    expect(apts[1].setResident).toHaveBeenCalled();
    expect(gm.residents.some((r) => r.id === offer.ids[0])).toBe(true);
    expect(gm.residents.find((r) => r.id === offer.ids[0])?.apartment).toBe(1);
    expect(gm.getApartmentStatus(1)).toBe('present');
    expect(gm.pendingCandidates['1']).toBeUndefined();
  });

  it('pas de choix sous 2 jours : le syndic tranche (auto-installation du premier dossier)', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    gm.setApartmentStatus(1, 'vacant', 1);
    occ.onNewDay(); // offre J1
    gm.day = 2;
    occ.onNewDay(); // J2 : pas encore
    expect(gm.pendingCandidates['1']).toBeTruthy();
    gm.day = 3;
    occ.onNewDay(); // J3 : 2 jours écoulés -> syndic
    expect(gm.pendingCandidates['1']).toBeUndefined();
    expect(apts[1].resident?.id).toBe(gm.residents.find((r) => r.apartment === 1)?.id);
    expect(gm.getApartmentStatus(1)).toBe('present');
  });

  it('candidateCard : 3 axes lisibles (loyer, rythme, synergie avec l\u2019étage)', () => {
    const neighbors = [resident('karim', { affinities: { cand_a: 1 } }), resident('mme_dubois', { affinities: { cand_a: -1 } })];
    const card = ResidentDraft.candidateCard(resident('cand_a', { schedule: 'night', occupation: { title: 'Infirmière de nuit' } as any }), neighbors);
    expect(card.residentId).toBe('cand_a');
    expect(card.rentPerDay).toBeGreaterThan(0);
    expect(card.scheduleLabel).toBeTruthy();
    expect(card.synergyNotes.join(' ')).toContain('affinité');
    expect(card.synergyNotes.join(' ')).toContain('Tension');
    expect(card.synergyNotes.length).toBeGreaterThan(0);
  });
});
