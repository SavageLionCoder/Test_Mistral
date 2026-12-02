// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

vi.mock('three', async (importOriginal) => {
  const actual = await importOriginal<typeof import('three')>();
  // Renderer WebGL factice : pas de contexte GL dans jsdom
  class FakeWebGLRenderer {
    domElement = document.createElement('canvas');
    outputColorSpace = '';
    setPixelRatio = vi.fn();
    setSize = vi.fn();
    render = vi.fn();
  }
  return { ...actual, WebGLRenderer: FakeWebGLRenderer };
});

vi.mock('../src/utils/ArtLoader', async () => {
  const THREE = await import('three');
  return {
    ArtLoader: {
      base: () => './',
      texture: vi.fn(async () => new THREE.Texture()),
      data: vi.fn(async () => ({}))
    }
  };
});

import * as THREE from 'three';
import { Resident, setWorldReducedMotion } from '../src/world/Resident';
import { Apartment, ROOM_W, ROOM_H } from '../src/world/Apartment';
import { Building } from '../src/world/Building';
import { DioramaStreet } from '../src/world/DioramaStreet';
import { WorldScene } from '../src/world/WorldScene';
import type { BuildingData, CouncilProposalData, QuestData, ResidentData, WorkElement } from '../src/core/types';

beforeEach(() => {
  // jsdom ne fournit pas de contexte 2d : proxy absorbant pour les CanvasTexture
  const ctx2d = new Proxy(
    {},
    {
      get: (_t, p) => {
        if (p === 'createRadialGradient' || p === 'createLinearGradient') return () => ({ addColorStop: () => {} });
        return () => {};
      },
      set: () => true
    }
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx2d as unknown as CanvasRenderingContext2D);
});

afterEach(() => {
  vi.restoreAllMocks();
  setWorldReducedMotion(false);
});

const residentData = (id: string, apartment: number): ResidentData => ({
  id,
  name: 'Voisin ' + id,
  color: '#ff0000',
  apartment
});

const questData = (id: string): QuestData => ({
  id,
  title: id,
  description: 'd',
  residentId: 'r1',
  mystery: false,
  caseId: '',
  choices: []
});

describe('Resident (visuel 3D headless)', () => {
  it('init : construit ombre, aura, sprite, étoile de confiance', async () => {
    const r = new Resident(residentData('r1', 0));
    await r.init();
    expect(r.group.children.length).toBeGreaterThanOrEqual(4);
  });

  it('setTrust : aura/étoile visibles à partir de 2, teinte selon confiance', async () => {
    const r = new Resident(residentData('r1', 0));
    await r.init();
    r.setTrust(3);
    const aura = (r as any).auraMesh as THREE.Mesh;
    const star = (r as any).trustStar as THREE.Sprite;
    expect((aura.material as THREE.MeshBasicMaterial).opacity).toBe(0.55);
    expect(star.visible).toBe(true);
    r.setTrust(0);
    expect((aura.material as THREE.MeshBasicMaterial).opacity).toBe(0);
    expect(star.visible).toBe(false);
  });

  it('setMood happy/angry : sprite de réaction + impulsion, expiré par update', async () => {
    const r = new Resident(residentData('r1', 0));
    await r.init();
    const before = r.group.children.length;
    r.setMood('happy');
    expect(r.group.children.length).toBe(before + 1);
    r.update(0.1, 0.016);
    r.update(10, 5); // fait expirer reactionTimer
    expect(r.group.children.length).toBe(before);
    r.setMood('angry');
    expect(r.group.children.length).toBe(before + 1);
  });

  it('setBaseY + update : positionne le groupe ; reducedMotion fige l’animation', async () => {
    const r = new Resident(residentData('r1', 0));
    await r.init();
    r.setBaseY(1.5);
    expect(r.group.position.y).toBe(1.5);
    r.update(1, 0.016);
    expect(r.group.position.y).toBe(1.5);
    setWorldReducedMotion(true);
    r.setMood('happy'); // impulsion de saut
    r.update(2, 0.016);
    const body = (r as any).bodyGroup as THREE.Group;
    expect(body.position.x).toBe(0);
    expect(body.rotation.z).toBe(0);
  });
});

describe('Apartment', () => {
  it('init + getBubbleAnchorWorld : ancre à gauche (colonne 0) ou à droite', async () => {
    const left = new Apartment(0, residentData('r1', 0), new THREE.Vector3(0, 0, 0), 0, 0);
    await left.init();
    const w = left.getBubbleAnchorWorld();
    expect(w.x).toBeLessThan(0); // colonne 0 => outDir -1
    expect(w.y).toBeCloseTo(ROOM_H * 0.18, 5);
    const right = new Apartment(1, null, new THREE.Vector3(2, 0, 0), 1, 0);
    await right.init();
    expect(right.getBubbleAnchorWorld().x).toBeGreaterThan(0);
  });

  it('setQuest : affiche le marqueur (couleur selon mystère), setQuest(null) le masque', async () => {
    const apt = new Apartment(0, residentData('r1', 0), new THREE.Vector3(), 0, 0);
    await apt.init();
    await apt.setQuest(questData('q1'));
    expect(apt.activeQuest?.id).toBe('q1');
    expect(apt.marker.visible).toBe(true);
    await apt.setQuest({ ...questData('q2'), mystery: true });
    expect((apt as any).questRimMat.color.getHex()).toBe(0xff9f1c);
    await apt.setQuest(null);
    expect(apt.activeQuest).toBeNull();
    expect(apt.marker.visible).toBe(false);
  });

  it('tickCriticality : monte à 1 (55 s), teinte rouge au-delà de 0.7 ; animate fait pulser le marqueur', async () => {
    const apt = new Apartment(0, residentData('r1', 0), new THREE.Vector3(), 0, 0);
    await apt.init();
    apt.tickCriticality(60);
    expect(apt.criticality).toBe(0); // pas de quête active => inchangé
    await apt.setQuest(questData('q1'));
    apt.tickCriticality(60);
    expect(apt.criticality).toBe(1);
    expect((apt as any).questRimMat.color.getHex()).toBe(0xff5252);
    apt.animate(1, 0.016);
    expect((apt as any).questRimMat.opacity).toBeGreaterThan(0.3);
  });

  it('setEvolution / setCycleLighting : applique l’éclairage (backMat existe après init)', async () => {
    const apt = new Apartment(0, residentData('r1', 0), new THREE.Vector3(), 0, 0);
    await apt.init();
    apt.setEvolution(3, 2);
    apt.setCycleLighting(1); // nuit
    expect((apt as any).backMat).toBeDefined();
    expect((apt as any).warmOverlayMat.opacity).toBeGreaterThan(0);
  });

  it('setVacantVisual / setLocked : appartement inoccupé ou étage verrouillé rendu noir', async () => {
    const apt = new Apartment(0, residentData('r1', 0), new THREE.Vector3(), 0, 0);
    await apt.init();
    const back = (apt as any).backMat as THREE.MeshBasicMaterial;
    const warm = (apt as any).warmOverlayMat as THREE.MeshBasicMaterial;
    apt.setVacantVisual(true);
    expect(back.color.r + back.color.g + back.color.b).toBeLessThan(0.2);
    expect(warm.opacity).toBe(0);
    apt.setVacantVisual(false);
    apt.setCycleLighting(0); // jour : room allumée
    expect(back.color.r + back.color.g + back.color.b).toBeGreaterThan(0.2);
    apt.setLocked(true);
    expect(back.color.r + back.color.g + back.color.b).toBeLessThan(0.2);
    apt.setLocked(false);
    expect(back.color.r + back.color.g + back.color.b).toBeGreaterThan(0.2);
  });

  it('setResident : installe/retire le sprite 3D du résident (emménagement d’étage)', async () => {
    const apt = new Apartment(2, null, new THREE.Vector3(), 0, 1);
    await apt.init();
    expect(apt.residentObj).toBeNull();
    await apt.setResident(residentData('r9', 2));
    expect(apt.resident?.id).toBe('r9');
    expect(apt.residentObj).not.toBeNull();
    expect(apt.group.children.includes(apt.residentObj!.group)).toBe(true);
    await apt.setResident(null);
    expect(apt.resident).toBeNull();
    expect(apt.residentObj).toBeNull();
  });

  it('setResident : charge l’intérieur dédié room_<id> pour tous les résidents connus (base & pool)', async () => {
    const { ArtLoader } = await import('../src/utils/ArtLoader');
    const spy = vi.mocked(ArtLoader.texture);
    spy.mockClear();
    const apt = new Apartment(2, null, new THREE.Vector3(), 0, 1);
    await apt.init();
    expect(spy).toHaveBeenCalledWith('room_2');
    await apt.setResident(residentData('lucas', 2));
    expect(spy).toHaveBeenCalledWith('room_lucas');
    expect(spy).toHaveBeenCalledWith('resident_lucas');
    await apt.setResident(residentData('sofia', 2));
    expect(spy).toHaveBeenCalledWith('room_sofia');
    expect(spy).toHaveBeenCalledWith('resident_sofia');
  });

  it('setResidentPresent : masque/affiche le résident 3D (absent = travail/vacances/vacant)', async () => {
    const apt = new Apartment(0, residentData('r1', 0), new THREE.Vector3(), 0, 0);
    await apt.init();
    expect(apt.residentObj!.group.visible).toBe(true);
    apt.setResidentPresent(false);
    expect(apt.residentObj!.group.visible).toBe(false);
    apt.setResidentPresent(true);
    expect(apt.residentObj!.group.visible).toBe(true);
    const empty = new Apartment(1, null, new THREE.Vector3(), 1, 0);
    await empty.init();
    expect(empty.residentObj).toBeNull();
    expect(() => empty.setResidentPresent(false)).not.toThrow();
  });
});

describe('Building', () => {
  const data: BuildingData = {
    id: 'b1',
    name: 'Les Lilas',
    columns: 2,
    floors: 2,
    residents: ['r1', 'r2'],
    quests: [],
    cases: [],
    commonAreas: [{ id: 'hall', name: 'Hall', condition: 60 }]
  };

  async function makeBuilding(): Promise<Building> {
    const b = new Building();
    await b.build(data, [residentData('r1', 0), residentData('r2', 3)]);
    return b;
  }

  it('build : 2 colonnes x 2 étages = 4 appartements, résidents assignés', async () => {
    const b = await makeBuilding();
    expect(b.apartments.length).toBe(4);
    expect(b.apartmentOfResident('r1')?.index).toBe(0);
    expect(b.apartmentOfResident('r2')?.index).toBe(3);
    expect(b.apartmentOfResident('inconnu')).toBeNull();
    expect(b.labelOf(b.apartments[0])).toBeTruthy();
    expect(b.hitboxes().length).toBe(4);
    expect(b.firstFree()).toBe(b.apartments[0]);
  });

  it('setTier : couleurs + groupes d’évolution visibles selon le palier', async () => {
    const b = await makeBuilding();
    b.setTier(3);
    expect((b as any).tier3Group.visible).toBe(true);
    b.setTier(0);
    expect((b as any).tier2Group.visible).toBe(false);
  });

  it('setLevel : verrouille les étages non débloqués et bascule les assets d’évolution 1..5 (hall + fronton)', async () => {
    const { ArtLoader } = await import('../src/utils/ArtLoader');
    const spy = vi.mocked(ArtLoader.texture);
    spy.mockClear();
    const b = await makeBuilding(); // 2 colonnes x 2 étages
    for (const l of [1, 2, 3, 4, 5]) {
      expect(spy).toHaveBeenCalledWith(`lobby_lvl${l}`);
      expect(spy).toHaveBeenCalledWith(`crown_lvl${l}`);
    }
    b.setLevel(1);
    expect((b.apartments[0] as any).locked).toBe(false); // RDC
    expect((b.apartments[2] as any).locked).toBe(true); // étage 1 verrouillé
    expect((b as any).evolution.level).toBe(1);
    b.setLevel(2); // propreté max 40 => 1er étage débloqué
    expect((b.apartments[2] as any).locked).toBe(false);
    expect((b.apartments[3] as any).locked).toBe(false);
    b.setLevel(5);
    expect((b as any).evolution.level).toBe(5);
    expect((b as any).tier3Group.visible).toBe(true);
  });

  it('applyEvolution : délègue trust/tier aux appartements ; setCycleLighting + animate parcourent tout', async () => {
    const b = await makeBuilding();
    b.applyEvolution(2, (id) => (id === 'r1' ? 2 : 0));
    expect((b.apartments[0] as any).trust).toBe(2);
    b.setCycleLighting(1, 0, 0);
    b.setCycleLighting(0, 0, 1);
    expect(() => b.animate(1, 0.016)).not.toThrow();
    b.setTier(3);
    expect(() => b.animate(2, 0.016)).not.toThrow(); // branche fairyBulbs (tier 3)
  });
});

describe('BuildingWorks (travaux visuels du conseil syndical)', () => {
  const data: BuildingData = {
    id: 'b1',
    name: 'Les Lilas',
    columns: 2,
    floors: 3,
    residents: ['r1', 'r2'],
    quests: [],
    cases: [],
    commonAreas: [{ id: 'hall', name: 'Hall', condition: 60 }]
  };

  const workProposal = (id: string, element: WorkElement, level: number, asset?: string): CouncilProposalData => ({
    id,
    kind: 'improvement',
    title: id,
    description: '',
    cost: 10,
    reputation: 1,
    moneyPerDay: 0,
    calm: false,
    trustAll: 0,
    accepted: '',
    rejected: '',
    work: asset ? { element, level, asset } : { element, level }
  });

  const workProposals: CouncilProposalData[] = [
    workProposal('escalier_n1', 'escalier', 1, 'stair_lvl1'),
    workProposal('escalier_n2', 'escalier', 2, 'stair_lvl2'),
    workProposal('escalier_n3', 'escalier', 3, 'stair_lvl3'),
    workProposal('lumieres_n1', 'lumieres', 1, 'light_lvl1'),
    workProposal('lumieres_n2', 'lumieres', 2, 'light_lvl2'),
    workProposal('lumieres_n3', 'lumieres', 3, 'light_lvl3'),
    workProposal('toit_n1', 'toit', 1, 'roof_lvl1'),
    workProposal('toit_n2', 'toit', 2, 'roof_lvl2'),
    workProposal('toit_n3', 'toit', 3, 'roof_lvl3'),
    workProposal('isolation_n1', 'isolation', 1)
  ];

  const allLevels = (over: Partial<Record<WorkElement, number>>): Record<WorkElement, number> => ({
    escalier: 0,
    lumieres: 0,
    toit: 0,
    isolation: 0,
    ...over
  });

  async function makeBuildingWithWorks(): Promise<Building> {
    const b = new Building();
    await b.build(data, [residentData('r1', 0), residentData('r2', 3)], workProposals);
    return b;
  }

  it('applyWorks : niveau 0 = texture de base des paliers ; niveau n = asset du niveau n', async () => {
    const b = await makeBuildingWithWorks();
    const works = (b as any).works;
    const baseMap = works.landingMats[0].map;
    expect(baseMap).toBeTruthy();
    b.applyWorks(allLevels({}));
    expect(works.landingMats[0].map).toBe(baseMap);
    expect(works.landingMats[1].map).toBe(baseMap);
    b.applyWorks(allLevels({ escalier: 2 }));
    expect(works.landingMats[0].map).toBe(works.stairTexByLevel[1]);
    expect(works.landingMats[0].map).not.toBe(baseMap);
    b.applyWorks(allLevels({ escalier: 3 }));
    expect(works.landingMats[0].map).toBe(works.stairTexByLevel[2]);
  });

  it('applyWorks : groupes de niveaux visibles cumulativement (niveau n => groupes 1..n) ; isolation sans groupe', async () => {
    const b = await makeBuildingWithWorks();
    const works = (b as any).works;
    b.applyWorks(allLevels({ lumieres: 2, toit: 1, isolation: 3 }));
    expect(works.levelGroups.lumieres[0].visible).toBe(true);
    expect(works.levelGroups.lumieres[1].visible).toBe(true);
    expect(works.levelGroups.lumieres[2].visible).toBe(false);
    expect(works.levelGroups.toit[0].visible).toBe(true);
    expect(works.levelGroups.toit[1].visible).toBe(false);
    expect(works.levelGroups.toit[2].visible).toBe(false);
    expect(works.levelGroups.isolation.length).toBe(0);
    b.applyWorks(allLevels({ lumieres: 3, toit: 3 }));
    expect(works.levelGroups.lumieres[2].visible).toBe(true);
    expect(works.levelGroups.toit[2].visible).toBe(true);
    b.applyWorks(allLevels({}));
    expect(works.levelGroups.lumieres[0].visible).toBe(false);
    expect(works.levelGroups.toit[0].visible).toBe(false);
  });

  it('setCycleLighting : halos des luminaires plus forts la nuit ; animate parcourt les guirlandes', async () => {
    const b = await makeBuildingWithWorks();
    const works = (b as any).works;
    b.applyWorks(allLevels({ lumieres: 3, toit: 3 }));
    expect(works.glowMats.length).toBeGreaterThan(0);
    b.setCycleLighting(1, 0, 0); // jour
    const dayOp = works.glowMats[0].mat.opacity;
    b.setCycleLighting(0, 0, 1); // nuit
    const nightOp = works.glowMats[0].mat.opacity;
    expect(nightOp).toBeGreaterThan(dayOp);
    expect(() => b.animate(1, 0.016)).not.toThrow();
    expect(() => b.animate(2.5, 0.016)).not.toThrow();
  });
});

describe('WorldScene (scène 3D headless, renderer mocké)', () => {
  it('constructeur + loadBackground + fitBackground + resize + updateCycle + render', async () => {
    const app = document.createElement('div');
    const ws = new WorldScene(app);
    expect(app.contains(ws.renderer.domElement)).toBe(true);
    expect(ws.scene.children.length).toBeGreaterThan(0);
    await ws.loadBackground();
    ws.fitBackground();
    const scale = (ws as any).bgMeshes.day.scale;
    expect(scale.x).toBeGreaterThan(0);
    ws.resize();
    expect(ws.renderer.setSize).toHaveBeenCalled();
    ws.updateCycle({ day: 1, dusk: 0, night: 0 }, false, 1);
    expect((ws.scene.background as THREE.Color).getHex()).toBe(new THREE.Color(0x2f80ed).getHex());
    ws.updateCycle({ day: 0, dusk: 0, night: 1 }, true, 2);
    expect((ws as any).starGroup.visible).toBe(true);
    ws.updateCycle({ day: 1, dusk: 0, night: 0 }, false, 3);
    expect((ws as any).starGroup.visible).toBe(false); // jour => étoiles cachées
    ws.render();
    expect(ws.renderer.render).toHaveBeenCalledWith(ws.scene, ws.cam.camera);
  });
});

describe('Diorama 3D Art Déco (figurines 3D, intérieurs 3D, rue 3D)', () => {
  it('CharacterBuilder : génère une figurine 3D articulée (têtes + bras) pour chacun des 20 résidents', async () => {
    const base = (await import('../public/data/residents.json')).default;
    const pool = (await import('../public/data/residents_pool.json')).default;
    const ids = [...base, ...pool].map((r) => r.id);
    expect(ids.length).toBe(20);
    const { buildCharacter3D } = await import('../src/world/CharacterBuilder');
    for (const id of ids) {
      const rig = buildCharacter3D(id);
      let meshes = 0;
      rig.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes++; });
      expect(meshes).toBeGreaterThanOrEqual(8);
      expect(rig.heads.length).toBeGreaterThanOrEqual(1);
      expect(rig.arms.length).toBeGreaterThanOrEqual(2);
    }
    // Couples (couple1a et martin) ont plusieurs personnages (2+ têtes)
    expect(buildCharacter3D('couple1a').heads.length).toBe(2);
    expect(buildCharacter3D('martin').heads.length).toBeGreaterThanOrEqual(2);
  });

  it('RoomPresets : meuble en 3D chacun des 20 appartements + vacant (profondeur ROOM_D > 1)', async () => {
    const base = (await import('../public/data/residents.json')).default;
    const pool = (await import('../public/data/residents_pool.json')).default;
    const ids = [...base, ...pool].map((r) => r.id);
    const { ROOM_D } = await import('../src/world/Apartment');
    const { buildRoomInterior3D, roomPaletteFor } = await import('../src/world/RoomPresets');
    expect(ROOM_D).toBeGreaterThan(1.0);
    for (const id of [...ids, 'vacant']) {
      const group = buildRoomInterior3D(id, ROOM_H, ROOM_D);
      const pal = roomPaletteFor(id);
      expect(group.children.length).toBeGreaterThanOrEqual(3);
      expect(pal.wallTop).toBeTruthy();
      expect(pal.floorA).toBeTruthy();
    }
  });

  it('DioramaStreet : construit trottoir, lampadaires 3D, immeubles voisins 3D et réagit au cycle jour/nuit', async () => {
    const { DioramaStreet } = await import('../src/world/DioramaStreet');
    const street = new DioramaStreet();
    street.build(5.0, -3.5);
    expect(street.group.children.length).toBeGreaterThanOrEqual(10);
    expect(() => street.setCycleLighting(1, 0, 0)).not.toThrow();
    expect(() => street.setCycleLighting(0, 0, 1)).not.toThrow();
    expect(() => street.animate(1.5)).not.toThrow();
  });

  it('Apartment : fenêtre adaptée jour/nuit + SpotLight sur fenêtre (jour) puis lampe (nuit) avec ombres cohérentes', async () => {
    const apt = new Apartment(0, residentData('mme_dubois', 0), new THREE.Vector3(0, 0, 0), 0, 0);
    await apt.init();
    apt.setShadowCasting(true);

    let paneMat: THREE.MeshStandardMaterial | null = null;
    let spot: THREE.SpotLight | null = null;
    apt.group.traverse((obj) => {
      if (obj.userData?.windowPaneMat) paneMat = obj.userData.windowPaneMat as THREE.MeshStandardMaterial;
      if (obj instanceof THREE.SpotLight) spot = obj;
    });
    expect(paneMat).not.toBeNull();
    expect(spot).not.toBeNull();

    apt.setCycleLighting(0, 1, 0, 0); // Jour
    const dayB = paneMat!.emissive.b;
    const dayX = spot!.position.x;
    expect(spot!.castShadow).toBe(true);
    expect(spot!.intensity).toBeGreaterThan(0.5);

    apt.setCycleLighting(1, 0, 0, 1); // Nuit (lampe de Mme Dubois à x=-0.20 vs fenêtre à x=0.08)
    const nightB = paneMat!.emissive.b;
    const nightX = spot!.position.x;
    expect(dayB).toBeGreaterThan(nightB);
    expect(nightX).not.toBeCloseTo(dayX, 2);
    expect(spot!.castShadow).toBe(true);

    apt.setLocked(true);
    expect(spot!.intensity).toBe(0);
    expect(spot!.castShadow).toBe(false);
  });
});


describe('Chantier 06 — façade 3D réactive', () => {
  const bData: BuildingData = {
    id: 'b1', name: 'Les Lilas', columns: 2, floors: 2, residents: ['r1', 'r2'],
    quests: [], cases: [], commonAreas: [{ id: 'hall', name: 'Hall', condition: 60 }]
  };
  const makeBuilding06 = async (): Promise<Building> => {
    const b = new Building();
    await b.build(bData, [residentData('r1', 0), residentData('r2', 3)]);
    return b;
  };
  it('DioramaStreet.setSpecialistParked : camionnette visible (code couleur) puis masquée sans fuite', async () => {
    const { DioramaStreet } = await import('../src/world/DioramaStreet');
    const street = new DioramaStreet();
    street.build(5.0, -3.5);
    const before = street.group.children.length;
    street.setSpecialistParked('plombier');
    expect(street.group.children.length).toBe(before + 1); // un seul groupe camionnette
    const van = street.group.children[street.group.children.length - 1];
    expect((van as any).visible).toBe(true);
    street.setSpecialistParked(null);
    expect(street.group.children.length).toBe(before); // groupe retiré : pas de fuite
    street.setSpecialistParked('nettoyage');
    expect(street.group.children.length).toBe(before + 1);
    street.setSpecialistParked(null);
  });

  it('Building.setCommonCondition : teinte poussiéreuse sous 45, éclat doré à 75+', async () => {
    const b = await makeBuilding06();
    expect(() => b.setCommonCondition(80)).not.toThrow();
    expect(b.commonConditionState).toBe('pristine');
    expect(() => b.setCommonCondition(40)).not.toThrow();
    expect(b.commonConditionState).toBe('dirty');
    expect(() => b.setCommonCondition(60)).not.toThrow();
    expect(b.commonConditionState).toBe('dirty'); // hystérésis : pas de retour avant 75
    expect(() => b.setCommonCondition(75)).not.toThrow();
    expect(b.commonConditionState).toBe('pristine');
  });

  it('Apartment : conflit actif (q.involves) — setConflictActive bascule le pouls lumineux', async () => {
    const apt = new Apartment(0, residentData('mme_dubois', 0), new THREE.Vector3(0, 0, 0), 0, 0);
    await apt.init();
    expect(apt.conflictActive).toBe(false);
    apt.setConflictActive(true);
    expect(apt.conflictActive).toBe(true);
    expect(() => apt.animate(1.2, 0.016)).not.toThrow();
    apt.setConflictActive(false);
    expect(apt.conflictActive).toBe(false);
  });
});

describe('Chantier 16 — vie autonome du diorama (concierge, passants)', () => {
  it('placeConcierge : le pion se positionne sur l\u2019appartement actif, puis revient au hall', async () => {
    const b = new Building();
    await b.build({ columns: 2, floors: 2, quests: [], cases: [] } as never, [{ id: 'r1', name: 'A', color: '#fff', apartment: 0 }] as never);
    const apt = b.apartments[0];
    const hallPos = b.conciergePosition().clone();
    b.placeConcierge(apt);
    const aptPos = b.conciergePosition();
    expect(aptPos.x).toBeCloseTo(apt.group.position.x, 1);
    expect(aptPos.z).toBeCloseTo(apt.group.position.z, 1);
    expect(aptPos.y).toBeCloseTo(apt.group.position.y + ROOM_H * 0.45, 1);
    b.placeConcierge(null);
    expect(b.conciergePosition().y).toBeCloseTo(hallPos.y, 2);
  });

  it('DioramaStreet : passants pr\u00e9allou\u00e9s, update les d\u00e9place sans cr\u00e9er d\u2019objet', () => {
    const street = new DioramaStreet();
    const before = street.group.children.length;
    const pos0 = street.passersByPositions().map((p: { x: number }) => p.x);
    street.update(0.5);
    const after = street.group.children.length;
    expect(after).toBe(before);
    const pos1 = street.passersByPositions();
    expect(pos1.some((p: { x: number }, i: number) => Math.abs(p.x - pos0[i]) > 0.0001)).toBe(true);
  });
});

describe('Chantier 18 \u2014 patine et standing 3D', () => {
  it('Building.setCleanliness : patine < 50, \u00e9clat >= 80, bascule sans erreur ni allocation', async () => {
    const b = new Building();
    await b.build({ columns: 2, floors: 2, quests: [], cases: [] } as never, [{ id: 'r1', name: 'A', color: '#fff', apartment: 0 }] as never);
    const before = b.group.children.length;
    b.setCleanliness(20);
    expect(b.cleanlinessState()).toBe('patina');
    b.setCleanliness(90);
    expect(b.cleanlinessState()).toBe('shine');
    b.setCleanliness(60);
    expect(b.cleanlinessState()).toBe('neutral');
    expect(b.group.children.length).toBe(before);
  });

  it('DioramaStreet.setStanding : sacs poubelles en bas standing, bacs fleuris + plaque laiton en haut', () => {
    const street = new DioramaStreet();
    street.setStanding(1);
    expect(street.trashVisible()).toBe(true);
    expect(street.standingTier()).toBe(1);
    street.setStanding(5);
    expect(street.trashVisible()).toBe(false);
    expect(street.standingTier()).toBe(5);
  });
});
