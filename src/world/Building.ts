import * as THREE from 'three';
import { Apartment, ROOM_D, ROOM_H, ROOM_W } from './Apartment';
import { floorPosition, neighborOf } from './neighbors';
import { BuildingWorks, makeGlowSprite } from './BuildingWorks';
import { BuildingEvolution } from './BuildingEvolution';
import { StandingRules } from '../core/StandingRules';
import { DioramaStreet } from './DioramaStreet';
import { ArtLoader } from '../utils/ArtLoader';
import { GameRules } from '../core/GameRules';
import { MAT, marbleCheckerTexture, pbrMat } from './WorldMaterials';
import type { SpecialistKind } from '../core/types';
import type { BuildingData, BuildingTier, CouncilProposalData, ResidentData, WorkElement } from '../core/types';

const HALL_W = 1.04;
const SLAB_T = 0.11;
const DIV_T = 0.09;
const WALL_T = 0.16;
const FLOOR_STEP = ROOM_H + SLAB_T;
const BASE_Y = -2.35;

export class Building {
  group = new THREE.Group();
  apartments: Apartment[] = [];
  totalWidth = 5.0;
  totalHeight = 5.5;

  private frameMat!: THREE.MeshStandardMaterial;
  private corniceMat!: THREE.MeshStandardMaterial;
  private brassTrimMat!: THREE.MeshStandardMaterial;
  private brassDimMat!: THREE.MeshStandardMaterial;
  private tier2Group = new THREE.Group();
  private tier3Group = new THREE.Group();
  private fairyBulbs: THREE.Sprite[] = [];
  private lobbyLanternGlow: THREE.Sprite | null = null;
  private currentTier: BuildingTier = 1;
  private currentLevel = 1;
  private nightIntensity = 1;
  private stairX = 0;
  private floorsCount = 4;
  private works = new BuildingWorks();
  private evolution = new BuildingEvolution();
  private street = new DioramaStreet();

  async build(data: BuildingData, residents: ResidentData[], councilProposals: CouncilProposalData[] = []): Promise<void> {
    const cols = Math.max(1, data.columns);
    const floors = Math.max(1, data.floors);
    this.floorsCount = floors;
    this.conciergePawnInit();
    const stairAfterCol = Math.max(0, Math.floor(cols / 2) - 1);

    const colXs: number[] = [];
    let cursor = 0;
    let stairX = 0;
    for (let c = 0; c < cols; c++) {
      colXs.push(cursor + ROOM_W / 2);
      cursor += ROOM_W + DIV_T;
      if (c === stairAfterCol) {
        stairX = cursor + HALL_W / 2;
        cursor += HALL_W + DIV_T;
      }
    }
    const innerW = cursor - DIV_T;
    const centerOffset = innerW / 2;
    for (let c = 0; c < cols; c++) colXs[c] -= centerOffset;
    stairX -= centerOffset;
    this.stairX = stairX;

    const totalW = innerW + WALL_T * 2;
    const totalH = floors * FLOOR_STEP + SLAB_T;
    this.totalWidth = totalW;
    this.totalHeight = totalH;

    const topY = BASE_Y + totalH;
    const midY = BASE_Y + totalH / 2;

    // 1. Structure architecturale 3D en coupe (pierre émeraude-obsidienne & filets laiton PBR)
    this.frameMat = new THREE.MeshStandardMaterial({ color: 0x223836, roughness: 0.72, metalness: 0.12 });
    this.corniceMat = new THREE.MeshStandardMaterial({ color: 0x3b504c, roughness: 0.58, metalness: 0.16 });
    this.brassTrimMat = new THREE.MeshStandardMaterial({ color: 0xd4ad52, roughness: 0.28, metalness: 0.82 });
    this.brassDimMat = new THREE.MeshStandardMaterial({ color: 0x9c7830, roughness: 0.42, metalness: 0.70 });

    // Dos plein de l'immeuble (ferme le volume 3D)
    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(totalW, totalH, 0.10),
      pbrMat(0x0c1717, { roughness: 0.9 })
    );
    backWall.position.set(0, midY, -ROOM_D * 0.5 - 0.05);
    this.group.add(backWall);

    // Murs porteurs latéraux épais avec pilastres Art Déco biseautés + filets laiton
    const outerWallGeo = new THREE.BoxGeometry(WALL_T, totalH, ROOM_D + 0.18);
    const wallL = new THREE.Mesh(outerWallGeo, this.frameMat);
    wallL.position.set(-totalW / 2 + WALL_T / 2, midY, 0.05);
    wallL.castShadow = true;
    wallL.receiveShadow = true;
    this.group.add(wallL);

    const wallR = new THREE.Mesh(outerWallGeo, this.frameMat);
    wallR.position.set(totalW / 2 - WALL_T / 2, midY, 0.05);
    wallR.castShadow = true;
    wallR.receiveShadow = true;
    this.group.add(wallR);

    const sideFilletGeo = new THREE.BoxGeometry(0.026, totalH - 0.04, 0.032);
    for (const fx of [-totalW / 2 + WALL_T - 0.015, totalW / 2 - WALL_T + 0.015]) {
      const fMesh = new THREE.Mesh(sideFilletGeo, this.brassDimMat);
      fMesh.position.set(fx, midY, ROOM_D * 0.5 + 0.14);
      this.group.add(fMesh);
    }

    // Dalles d'étages 3D profondes avec nez de dalle laiton brossé
    const slabGeo = new THREE.BoxGeometry(totalW + 0.04, SLAB_T, ROOM_D + 0.22);
    const slabTrimGeo = new THREE.BoxGeometry(totalW + 0.05, 0.024, 0.03);
    for (let f = 0; f <= floors; f++) {
      const sy = BASE_Y + SLAB_T / 2 + f * FLOOR_STEP;
      const slab = new THREE.Mesh(slabGeo, f === floors ? this.corniceMat : this.frameMat);
      slab.position.set(0, sy, 0.06);
      slab.castShadow = true;
      slab.receiveShadow = true;
      this.group.add(slab);

      const trim = new THREE.Mesh(slabTrimGeo, f === floors ? this.brassTrimMat : this.brassDimMat);
      trim.position.set(0, sy + (f === floors ? 0.02 : 0), ROOM_D * 0.5 + 0.17);
      this.group.add(trim);
    }

    // Piliers verticaux entre appartements et cage d'escalier
    const pillarGeo = new THREE.BoxGeometry(DIV_T, totalH, ROOM_D + 0.16);
    const pillarPositions = [stairX - HALL_W / 2 - DIV_T / 2, stairX + HALL_W / 2 + DIV_T / 2];
    for (let c = 0; c < cols - 1; c++) {
      if (c !== stairAfterCol) {
        pillarPositions.push((colXs[c] + colXs[c + 1]) / 2);
      }
    }
    const pillarFilletGeo = new THREE.BoxGeometry(0.02, totalH - 0.06, 0.028);
    for (const px of pillarPositions) {
      const p = new THREE.Mesh(pillarGeo, this.frameMat);
      p.position.set(px, midY, 0.04);
      p.castShadow = true;
      p.receiveShadow = true;
      this.group.add(p);

      const pf = new THREE.Mesh(pillarFilletGeo, this.brassDimMat);
      pf.position.set(px, midY, ROOM_D * 0.5 + 0.125);
      this.group.add(pf);
    }

    // 2. Cage d'escalier 3D & Hall d'entrée / Loge 3D (fond texturé + vrais volumes 3D)
    const [groundTex, stairTex] = await Promise.all([
      ArtLoader.texture('lobby_ground'),
      ArtLoader.texture('lobby_stair')
    ]);
    const panels: THREE.Mesh[] = [];
    for (let f = 0; f < floors; f++) {
      const fy = BASE_Y + SLAB_T + ROOM_H / 2 + f * FLOOR_STEP;
      const tex = f === 0 ? groundTex : stairTex;
      const panel = new THREE.Mesh(
        new THREE.PlaneGeometry(HALL_W, ROOM_H),
        new THREE.MeshBasicMaterial({ map: tex })
      );
      panel.position.set(stairX, fy, -ROOM_D * 0.49);
      this.group.add(panel);
      panels.push(panel);

      if (f === 0) {
        this.buildLobby3D(stairX, BASE_Y + SLAB_T, HALL_W, ROOM_H);
      } else {
        this.buildStairFlight3D(stairX, BASE_Y + SLAB_T + f * FLOOR_STEP, HALL_W, ROOM_H);
      }
    }

    this.lobbyLanternGlow = makeGlowSprite(255, 206, 108, 0.92, 0.58);
    this.lobbyLanternGlow.position.set(stairX + 0.16, BASE_Y + SLAB_T + 0.72, 0.48);
    this.group.add(this.lobbyLanternGlow);

    // 3. Appartements 3D
    const totalApts = cols * floors;
    for (let i = 0; i < totalApts; i++) {
      const col = i % cols;
      const floor = Math.floor(i / cols);
      const pos = new THREE.Vector3(
        colXs[col],
        BASE_Y + SLAB_T + ROOM_H / 2 + floor * FLOOR_STEP,
        0
      );
      const res = residents.find((r) => r.apartment === i) ?? null;
      const apt = new Apartment(i, res, pos, col, floor);
      await apt.init();
      this.group.add(apt.group);
      this.apartments.push(apt);
    }

    // 4. Toiture 3D Art Déco (corniche, garde-corps, antenne radio, topiaires)
    this.buildRooftop(totalW, topY, stairX);

    // 5. Surcouches d'évolution Tier 2 (Rénové) & Tier 3 (Prestige)
    this.buildEvolutionLayers(totalW, topY, stairX, floors);

    // 6. Rue parisienne 3D & immeubles voisins Art Déco
    this.street.build(totalW, BASE_Y);
    this.group.add(this.street.group);

    // 7. Travaux du conseil syndical
    await this.works.build(
      {
        panels,
        stairX,
        totalW,
        topY,
        baseY: BASE_Y,
        slabT: SLAB_T,
        hallW: HALL_W,
        roomH: ROOM_H,
        roomD: ROOM_D,
        floors
      },
      councilProposals
    );
    this.group.add(this.works.group);

    // 8. Évolution 3D dédiée par niveau (1 à 5)
    await this.evolution.build({
      lobbyPanel: panels[0] ?? null,
      totalW,
      topY,
      baseY: BASE_Y,
      slabT: SLAB_T,
      stairX,
      hallW: HALL_W,
      roomD: ROOM_D
    });
    this.group.add(this.evolution.group);

    this.setTier(1);
  }

  /** Hall d'entrée 3D encastré : sol marbre damier, comptoir acajou de la loge & encadrements bronze. */
  private buildLobby3D(stairX: number, floorY: number, hallW: number, roomH: number): void {
    const g = new THREE.Group();
    g.position.set(stairX, floorY, 0);

    // Sol marbre damier Art Déco
    const mTex = marbleCheckerTexture();
    mTex.repeat.set(3, 3);
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(hallW, 0.025, ROOM_D - 0.04),
      new THREE.MeshStandardMaterial({ map: mTex, roughness: 0.28, metalness: 0.08 })
    );
    floor.position.set(0, 0.012, 0);
    floor.receiveShadow = true;
    g.add(floor);

    // Comptoir de la loge du concierge en acajou verni + rebord laiton à droite
    const booth = new THREE.Mesh(new THREE.BoxGeometry(hallW * 0.42, 0.40, 0.34), MAT.mahogany());
    booth.position.set(hallW * 0.24, 0.21, -0.18);
    booth.castShadow = true;
    booth.receiveShadow = true;
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(hallW * 0.45, 0.028, 0.38), MAT.brass());
    ledge.position.set(hallW * 0.24, 0.42, -0.18);
    // Guichet lumineux de la loge
    const win = new THREE.Mesh(new THREE.BoxGeometry(hallW * 0.30, 0.30, 0.04), MAT.warmGlass());
    win.position.set(hallW * 0.24, 0.62, -0.32);
    // Double pilastre bronze autour de la grande porte d'entrée gauche
    const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.036, roomH * 0.88, 0.14), MAT.brass());
    frameL.position.set(-hallW * 0.44, roomH * 0.44, -0.42);
    const frameR = new THREE.Mesh(new THREE.BoxGeometry(0.036, roomH * 0.88, 0.14), MAT.brass());
    frameR.position.set(0.0, roomH * 0.44, -0.42);
    g.add(booth, ledge, win, frameL, frameR);

    this.group.add(g);
  }

  /** Volée d'escalier 3D réelle sur chaque palier : marches en chêne, limon, rampe laiton & balustres. */
  private buildStairFlight3D(stairX: number, floorY: number, hallW: number, roomH: number): void {
    const g = new THREE.Group();
    g.position.set(stairX, floorY, 0);

    const steps = 6;
    const stepW = hallW * 0.80;
    const stepDx = stepW / steps;
    const stepDy = (roomH * 0.72) / steps;
    for (let i = 0; i < steps; i++) {
      const sx = -stepW * 0.5 + stepDx * (i + 0.5);
      const sy = 0.07 + i * stepDy;
      const tread = new THREE.Mesh(new THREE.BoxGeometry(stepDx + 0.02, 0.038, 0.44), MAT.oak());
      tread.position.set(sx, sy, -0.18);
      tread.castShadow = true;
      tread.receiveShadow = true;
      const riser = new THREE.Mesh(new THREE.BoxGeometry(0.024, stepDy, 0.42), MAT.walnut());
      riser.position.set(sx - stepDx * 0.45, sy - stepDy * 0.45, -0.18);
      g.add(tread, riser);

      // Balustre vertical fer forgé Art Déco
      if (i % 2 === 0 || i === steps - 1) {
        const bal = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.28, 6), MAT.iron());
        bal.position.set(sx, sy + 0.15, 0.02);
        g.add(bal);
      }
    }

    // Rampe inclinée en laiton poli
    const railLen = Math.hypot(stepW, roomH * 0.72);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(railLen, 0.026, 0.032), MAT.brassBright());
    rail.position.set(0, 0.22 + roomH * 0.34, 0.02);
    rail.rotation.z = Math.atan2(roomH * 0.72, stepW);
    g.add(rail);

    this.group.add(g);
  }

  applyWorks(levels: Record<WorkElement, number>): void {
    this.works.apply(levels);
  }

  private buildRooftop(totalW: number, topY: number, stairX: number): void {
    const roofGroup = new THREE.Group();
    const trimMat = pbrMat(0x3b504c, { roughness: 0.58, metalness: 0.14 });
    const darkRoofMat = pbrMat(0x162423, { roughness: 0.78, metalness: 0.12 });

    // Grande corniche débordante 3D avec liseré laiton
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(totalW + 0.34, 0.14, ROOM_D + 0.34), trimMat);
    cornice.position.set(0, topY + 0.07, 0.06);
    cornice.castShadow = true;
    cornice.receiveShadow = true;
    roofGroup.add(cornice);

    const corniceGold = new THREE.Mesh(new THREE.BoxGeometry(totalW + 0.36, 0.03, 0.04), MAT.brassBright());
    corniceGold.position.set(0, topY + 0.12, ROOM_D * 0.5 + 0.22);
    roofGroup.add(corniceGold);

    // Souche de cheminée sculptée & antenne TSF 1925
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.38), darkRoofMat);
    chimney.position.set(-totalW * 0.38, topY + 0.33, -0.18);
    chimney.castShadow = true;
    roofGroup.add(chimney);

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.78, 6), MAT.iron());
    mast.position.set(stairX - 0.16, topY + 0.54, -0.22);
    roofGroup.add(mast);
    for (const frac of [0.55, 0.80]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry((1.1 - frac) * 0.55, 0.02, 0.02), MAT.brass());
      bar.position.set(stairX - 0.16, topY + 0.16 + 0.78 * frac, -0.22);
      roofGroup.add(bar);
    }

    // Garde-corps terrasse en fer forgé & main courante laiton
    const railW = totalW * 0.36;
    const railX = totalW * 0.30;
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(railW, 0.026, 0.036), MAT.brass());
    topRail.position.set(railX, topY + 0.36, 0.42);
    roofGroup.add(topRail);
    for (let i = 0; i <= 5; i++) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.22, 0.026), MAT.iron());
      post.position.set(railX - railW / 2 + (railW / 5) * i, topY + 0.25, 0.42);
      roofGroup.add(post);
    }

    // Topiaires 3D sur la terrasse
    this.street.addTopiaryUrn3D(totalW * 0.21, topY + 0.14, 0.18, 0.88, roofGroup);
    this.street.addTopiaryUrn3D(totalW * 0.39, topY + 0.14, 0.18, 1.02, roofGroup);

    this.group.add(roofGroup);
  }

  private buildEvolutionLayers(totalW: number, topY: number, stairX: number, floors: number): void {
    // --- TIER 2 (Rénové) : bandeaux laiton brillant, marquise d'entrée Art Déco 3D, topiaires ---
    for (let f = 1; f <= floors; f++) {
      const sy = BASE_Y + SLAB_T + f * FLOOR_STEP - 0.02;
      const strip = new THREE.Mesh(new THREE.BoxGeometry(totalW + 0.10, 0.03, 0.04), MAT.brassBright());
      strip.position.set(0, sy, ROOM_D * 0.5 + 0.19);
      this.tier2Group.add(strip);
    }
    this.street.addTopiaryUrn3D(-totalW * 0.24, topY + 0.14, 0.22, 0.85, this.tier2Group);
    this.street.addTopiaryUrn3D(totalW * 0.30, topY + 0.14, -0.12, 0.95, this.tier2Group);

    // Marquise d'entrée Art Déco 3D émeraude & laiton en saillie
    const awning = new THREE.Mesh(new THREE.BoxGeometry(HALL_W + 0.20, 0.10, 0.42), MAT.emeraldLacquer());
    awning.position.set(stairX, BASE_Y + SLAB_T + ROOM_H - 0.04, ROOM_D * 0.5 + 0.22);
    awning.castShadow = true;
    const awningTrim = new THREE.Mesh(new THREE.BoxGeometry(HALL_W + 0.22, 0.028, 0.04), MAT.brassBright());
    awningTrim.position.set(stairX, BASE_Y + SLAB_T + ROOM_H - 0.08, ROOM_D * 0.5 + 0.43);
    this.tier2Group.add(awning, awningTrim);
    this.group.add(this.tier2Group);

    // --- TIER 3 (Prestige) : guirlande de globes dorés 3D scintillants en corniche ---
    const bulbCount = 9;
    for (let i = 0; i < bulbCount; i++) {
      const u = i / (bulbCount - 1);
      const bx = -totalW * 0.46 + u * totalW * 0.92;
      const sag = Math.sin(u * Math.PI) * 0.08;
      const by = topY + 0.03 - sag;

      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), MAT.warmGlass());
      bulb.position.set(bx, by, ROOM_D * 0.5 + 0.25);
      this.tier3Group.add(bulb);

      const halo = makeGlowSprite(245, 210, 110, 0.32, 0.62);
      halo.position.set(bx, by, ROOM_D * 0.5 + 0.28);
      this.fairyBulbs.push(halo);
      this.tier3Group.add(halo);
    }
    this.group.add(this.tier3Group);
  }

  /** Niveau de l'immeuble : verrouille visuellement les étages non débloqués ; adapte hall, fronton 3D et patine (niv. 1 à 5). */
  setLevel(level: number): void {
    this.currentLevel = GameRules.clampLevel(level);
    for (const apt of this.apartments) {
      apt.setLocked(!GameRules.isFloorUnlocked(this.currentLevel, apt.floor));
    }
    this.evolution.applyLevel(this.currentLevel);
    this.setTier(this.currentTier);
  }

  setTier(tier: BuildingTier): void {
    this.currentTier = tier;
    const pal = BuildingEvolution.paletteFor(this.currentLevel);
    this.frameMat.color.setHex(pal.frame);
    this.corniceMat.color.setHex(pal.cornice);
    this.brassTrimMat.color.setHex(pal.brass);
    this.brassDimMat.color.setHex(pal.brassDim);

    const tierMul = tier === 0 ? 0.84 : tier === 1 ? 1.0 : tier === 2 ? 1.09 : 1.18;
    this.frameMat.color.multiplyScalar(tierMul);
    this.corniceMat.color.multiplyScalar(tierMul);

    this.tier2Group.visible = tier >= 2 || this.currentLevel >= 4;
    this.tier3Group.visible = tier >= 3 || this.currentLevel >= 5;

    if (this.lobbyLanternGlow) {
      const m = this.lobbyLanternGlow.material as THREE.SpriteMaterial;
      const base = tier === 0 ? 0.2 : tier >= 3 || this.currentLevel >= 5 ? 0.8 : 0.55;
      m.opacity = base * (0.2 + this.nightIntensity * 0.8);
    }
  }

  applyEvolution(tier: BuildingTier, getTrust: (id: string) => number): void {
    this.setTier(tier);
    for (const apt of this.apartments) {
      const trust = apt.resident ? getTrust(apt.resident.id) : 0;
      apt.setEvolution(tier, trust);
    }
  }

  /** Chantier 06 — état visuel des parties communes : poussiéreux < 45, éclat doré >= 75 (hystérésis). */
  commonConditionState: 'pristine' | 'dirty' = 'pristine';

  /** Chantier 18 — patine/éclat de la façade + dressing de rue selon le standing (niveau + moyenne communes). */
  setCleanliness(avg: number): void {
    this.evolution.setCleanliness(avg);
    const tier = StandingRules.standingTier(StandingRules.standingScore(this.currentLevel, avg, 0));
    this.street.setStanding(tier);
  }

  cleanlinessState(): 'patina' | 'neutral' | 'shine' {
    return this.evolution.cleanlinessState();
  }

  setCommonCondition(avg: number): void {
    if (avg < 45) this.commonConditionState = 'dirty';
    else if (avg >= 75) this.commonConditionState = 'pristine';
    const dirty = this.commonConditionState === 'dirty';
    if (this.lobbyLanternGlow) {
      const m = this.lobbyLanternGlow.material as THREE.SpriteMaterial;
      m.color.setHex(dirty ? 0xb9a583 : 0xffd98a);
    }
  }

  /** Chantier 06 — camionnette du spécialiste garée devant la façade. */
  setSpecialistParked(kind: SpecialistKind | null): void {
    this.street.setSpecialistParked(kind);
  }

  setCycleLighting(day: number, dusk: number, night: number): void {
    const glowFactor = Math.min(1, night + dusk * 0.65);
    this.nightIntensity = glowFactor;

    const candidates = this.apartments
      .filter((a) => a.isShadowCandidate())
      .sort((a, b) => Number(!!b.activeQuest) - Number(!!a.activeQuest) || a.index - b.index);
    const shadowSet = new Set(candidates.slice(0, 4));

    for (const apt of this.apartments) {
      apt.setShadowCasting(shadowSet.has(apt));
      apt.setCycleLighting(glowFactor, day, dusk, night);
    }
    this.street.setCycleLighting(day, dusk, night);

    if (this.lobbyLanternGlow) {
      const m = this.lobbyLanternGlow.material as THREE.SpriteMaterial;
      const base = this.currentTier === 0 ? 0.2 : this.currentTier >= 3 || this.currentLevel >= 5 ? 0.8 : 0.55;
      m.opacity = base * (0.2 + glowFactor * 0.8);
    }

    this.works.setGlow(glowFactor);
    this.evolution.setGlow(glowFactor);
  }

  /** Chantier 16 — pion Art Déco du concierge : hall par défaut, appartement actif en intervention. */
  private conciergePawn!: THREE.Mesh;

  conciergePosition(): THREE.Vector3 {
    return this.conciergePawn.position;
  }

  placeConcierge(apt: Apartment | null): void {
    if (apt) {
      const p = apt.group.position;
      this.conciergePawn.position.set(p.x, p.y + ROOM_H * 0.45, p.z);
    } else {
      this.conciergePawn.position.set(this.stairX, BASE_Y + SLAB_T + ROOM_H * 0.45, ROOM_D * 0.52);
    }
  }

  apartmentOfResident(id: string): Apartment | null {
    return this.apartments.find((a) => a.resident?.id === id) ?? null;
  }

  labelOf(apt: Apartment): string {
    return GameRules.apartmentLabel(apt.floor, apt.column);
  }

  private conciergePawnInit(): void {
    const geo = new THREE.CylinderGeometry(0.05, 0.07, 0.3, 8);
    this.conciergePawn = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x1d4e46, roughness: 0.6, metalness: 0.3 }));
    this.group.add(this.conciergePawn);
    this.placeConcierge(null);
  }

  /** Chantier 12 — voisin occupé au-dessus / en dessous / même palier (délégué à neighbors.ts). */
  neighborOf(apt: Apartment, relation: 'above' | 'below' | 'sameFloor', unavailable: ReadonlySet<string> = new Set()): Apartment | null {
    return neighborOf(apt, this.apartments, relation, unavailable) as Apartment | null;
  }

  /** Chantier 12 — position d'étage relative aux étages débloqués. */
  floorPositionOf(apt: Apartment, unlockedFloors = 4): 'ground' | 'top' | 'middle' {
    return floorPosition(apt, unlockedFloors);
  }

  /** Point d'ancrage 3D dans les parties communes (hall, couloir/paliers, cave, toit) pour les tâches d'entretien indépendantes des locataires. */
  getCommonAreaAnchorWorld(areaId?: string): THREE.Vector3 {
    let y = BASE_Y + this.totalHeight * 0.5;
    if (areaId === 'hall') y = BASE_Y + SLAB_T + ROOM_H * 0.55;
    else if (areaId === 'paliers') y = BASE_Y + SLAB_T + Math.min(1, this.floorsCount - 1) * FLOOR_STEP + ROOM_H * 0.55;
    else if (areaId === 'cave') y = BASE_Y + 0.16;
    else if (areaId === 'toit') y = BASE_Y + this.totalHeight + 0.25;
    return this.group.localToWorld(new THREE.Vector3(this.stairX, y, ROOM_D * 0.52));
  }

  firstFree(): Apartment | null {
    return this.apartments.find((a) => !a.activeQuest) ?? null;
  }

  hitboxes(): THREE.Object3D[] {
    return this.apartments.map((a) => a.hitbox);
  }

  animate(t: number, dt = 0.016): void {
    for (const apt of this.apartments) apt.animate(t, dt);
    this.works.animate(t);
    this.street.animate(t);
    this.street.update(dt);
    if (this.tier3Group.visible) {
      this.fairyBulbs.forEach((b, i) => {
        const m = b.material as THREE.SpriteMaterial;
        m.opacity = 0.45 + (Math.sin(t * 3.5 + i * 0.9) * 0.5 + 0.5) * 0.45;
      });
    }
  }
}
