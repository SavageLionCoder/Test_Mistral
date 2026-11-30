import * as THREE from 'three';
import { Apartment, ROOM_D, ROOM_H, ROOM_W } from './Apartment';
import { BuildingWorks, makeGlowSprite } from './BuildingWorks';
import { ArtLoader } from '../utils/ArtLoader';
import { GameRules } from '../core/GameRules';
import type { BuildingData, BuildingTier, CouncilProposalData, ResidentData, WorkElement } from '../core/types';

const HALL_W = 1.04;
const SLAB_T = 0.11;
const DIV_T = 0.09;
const WALL_T = 0.14;
const FLOOR_STEP = ROOM_H + SLAB_T;
const BASE_Y = -2.35;

export class Building {
  group = new THREE.Group();
  apartments: Apartment[] = [];
  totalWidth = 5.0;
  totalHeight = 5.5;

  private frameMat!: THREE.MeshLambertMaterial;
  private corniceMat!: THREE.MeshLambertMaterial;
  private sidewalkMat!: THREE.MeshBasicMaterial;
  private roadMat!: THREE.MeshBasicMaterial;
  private roadDeepMat!: THREE.MeshBasicMaterial;
  private lanternGlassMats: THREE.MeshBasicMaterial[] = [];
  private lampPools: THREE.Sprite[] = [];
  private tier2Group = new THREE.Group();
  private tier3Group = new THREE.Group();
  private lampHalos: THREE.Sprite[] = [];
  private fairyBulbs: THREE.Sprite[] = [];
  private lobbyLanternGlow: THREE.Sprite | null = null;
  private currentTier: BuildingTier = 1;
  private currentLevel = 1;
  private nightIntensity = 1;
  private works = new BuildingWorks();

  async build(data: BuildingData, residents: ResidentData[], councilProposals: CouncilProposalData[] = []): Promise<void> {
    const cols = Math.max(1, data.columns);
    const floors = Math.max(1, data.floors);
    const stairAfterCol = Math.max(0, Math.floor(cols / 2) - 1);

    // Compute exact horizontal x-positions for every column + central stairwell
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

    const totalW = innerW + WALL_T * 2;
    const totalH = floors * FLOOR_STEP + SLAB_T;
    this.totalWidth = totalW;
    this.totalHeight = totalH;

    const topY = BASE_Y + totalH;
    const midY = BASE_Y + totalH / 2;

    // 1. Slate-blue Parisian architectural structural shell (matches mockup!)
    this.frameMat = new THREE.MeshLambertMaterial({ color: 0x45608a });
    this.corniceMat = new THREE.MeshLambertMaterial({ color: 0x6281b0 });
    const shadowBackMat = new THREE.MeshBasicMaterial({ color: 0x1a2642 });

    // Solid dark architectural backing behind building so sky never leaks through seams
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(totalW - 0.04, totalH - 0.04), shadowBackMat);
    backWall.position.set(0, midY, -ROOM_D * 0.54);
    this.group.add(backWall);

    // Outer Left & Right structural walls
    const outerWallGeo = new THREE.BoxGeometry(WALL_T, totalH, ROOM_D + 0.16);
    const wallL = new THREE.Mesh(outerWallGeo, this.frameMat);
    wallL.position.set(-totalW / 2 + WALL_T / 2, midY, 0.04);
    this.group.add(wallL);

    const wallR = new THREE.Mesh(outerWallGeo, this.frameMat);
    wallR.position.set(totalW / 2 - WALL_T / 2, midY, 0.04);
    this.group.add(wallR);

    // Horizontal floor slabs (including ground plinth & roof slab)
    const slabGeo = new THREE.BoxGeometry(totalW, SLAB_T, ROOM_D + 0.18);
    for (let f = 0; f <= floors; f++) {
      const sy = BASE_Y + SLAB_T / 2 + f * FLOOR_STEP;
      const slab = new THREE.Mesh(slabGeo, f === floors ? this.corniceMat : this.frameMat);
      slab.position.set(0, sy, 0.05);
      this.group.add(slab);
    }

    // Vertical inner dividing pillars around stairwell and between rooms
    const pillarGeo = new THREE.BoxGeometry(DIV_T, totalH, ROOM_D + 0.14);
    const pillarPositions = [stairX - HALL_W / 2 - DIV_T / 2, stairX + HALL_W / 2 + DIV_T / 2];
    for (let c = 0; c < cols - 1; c++) {
      if (c !== stairAfterCol) {
        pillarPositions.push((colXs[c] + colXs[c + 1]) / 2);
      }
    }
    for (const px of pillarPositions) {
      const p = new THREE.Mesh(pillarGeo, this.frameMat);
      p.position.set(px, midY, 0.04);
      this.group.add(p);
    }

    // 2. Central Stairwell & Ground-Floor Lobby / Concierge Door (modular per floor!)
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
      panel.position.set(stairX, fy, -ROOM_D * 0.44);
      panel.renderOrder = 2;
      this.group.add(panel);
      panels.push(panel);
    }

    // Warm golden glow lantern over concierge entrance
    this.lobbyLanternGlow = makeGlowSprite(255, 195, 85, 0.85, 0.55);
    this.lobbyLanternGlow.position.set(stairX + 0.18, BASE_Y + SLAB_T + 0.65, 0.28);
    this.group.add(this.lobbyLanternGlow);

    // 3. Apartments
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

    // 4. Parisian Rooftop Architecture (parapet, penthouse attic cap, antennas, terrace plants)
    this.buildRooftop(totalW, topY, stairX);

    // 5. Evolution Tier 2 (Rénové) & Tier 3 (Prestige) visual upgrades
    this.buildEvolutionLayers(totalW, totalH, topY, stairX, floors);

    // 6. Sidewalk, Glowing Parisian Streetlamps, Bushes & Crosswalk Street
    this.buildStreetStage(totalW);

    // 7. Travaux du conseil syndical (impact visuel des niveaux adoptés)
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

    this.setTier(1);
  }

  /** Niveaux des travaux adoptés au conseil -> impact visuel (indépendant du palier d'évolution). */
  applyWorks(levels: Record<WorkElement, number>): void {
    this.works.apply(levels);
  }

  private buildRooftop(totalW: number, topY: number, stairX: number): void {
    const roofGroup = new THREE.Group();
    const trimMat = new THREE.MeshLambertMaterial({ color: 0x6c8cb8 });
    const darkRoofMat = new THREE.MeshLambertMaterial({ color: 0x2a3b5c });
    const metalMat = new THREE.MeshBasicMaterial({ color: 0x1c2842 });

    // Wide overhanging cornice lip
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(totalW + 0.24, 0.12, ROOM_D + 0.28), trimMat);
    cornice.position.set(0, topY + 0.06, 0.06);
    roofGroup.add(cornice);

    // Subtle stepped rooftop parapet (matching mockup silhouette!)
    const parapetL = new THREE.Mesh(new THREE.BoxGeometry(totalW * 0.58, 0.22, 0.35), this.frameMat);
    parapetL.position.set(-totalW * 0.2, topY + 0.22, -0.05);
    roofGroup.add(parapetL);

    const parapetCap = new THREE.Mesh(new THREE.BoxGeometry(totalW * 0.62, 0.07, 0.42), trimMat);
    parapetCap.position.set(-totalW * 0.2, topY + 0.35, -0.04);
    roofGroup.add(parapetCap);

    // Cozy rooftop chimney box
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.32), darkRoofMat);
    chimney.position.set(-totalW * 0.34, topY + 0.52, -0.06);
    roofGroup.add(chimney);

    // Parisian TV/Radio rooftop antenna mast (iconic silhouette from mockup!)
    const addAntenna = (ax: number, ay: number, h: number) => {
      const mast = new THREE.Mesh(new THREE.BoxGeometry(0.032, h, 0.032), metalMat);
      mast.position.set(ax, ay + h / 2, -0.04);
      roofGroup.add(mast);
      for (const frac of [0.42, 0.65, 0.86]) {
        const bw = (1.1 - frac) * 0.65;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.025, 0.025), metalMat);
        bar.position.set(ax, ay + h * frac, -0.04);
        roofGroup.add(bar);
      }
    };
    addAntenna(stairX - 0.15, topY + 0.36, 0.92);
    addAntenna(totalW * 0.26, topY + 0.12, 0.68);

    // Rooftop terrace railing on the right side
    const railW = totalW * 0.36;
    const railX = totalW * 0.29;
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(railW, 0.03, 0.04), metalMat);
    topRail.position.set(railX, topY + 0.36, 0.1);
    roofGroup.add(topRail);
    for (let i = 0; i <= 5; i++) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.26, 0.03), metalMat);
      post.position.set(railX - railW / 2 + (railW / 5) * i, topY + 0.23, 0.1);
      roofGroup.add(post);
    }

    // Standard potted rooftop plants (Tier 1+)
    this.addPottedPlant(roofGroup, totalW * 0.18, topY + 0.12, 0.95);
    this.addPottedPlant(roofGroup, totalW * 0.38, topY + 0.12, 1.12);

    this.group.add(roofGroup);
  }

  private addPottedPlant(parent: THREE.Group, x: number, y: number, scale = 1): void {
    const g = new THREE.Group();
    const pot = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.16, 0.18),
      new THREE.MeshLambertMaterial({ color: 0xb55d3c })
    );
    pot.position.y = 0.08;
    g.add(pot);

    const leafMat1 = new THREE.MeshLambertMaterial({ color: 0x2f7d4f });
    const leafMat2 = new THREE.MeshLambertMaterial({ color: 0x45a365 });
    const leaf1 = new THREE.Mesh(new THREE.CircleGeometry(0.14, 12), leafMat1);
    leaf1.position.set(-0.06, 0.26, 0.02);
    const leaf2 = new THREE.Mesh(new THREE.CircleGeometry(0.16, 12), leafMat2);
    leaf2.position.set(0.05, 0.30, 0.03);
    const leaf3 = new THREE.Mesh(new THREE.CircleGeometry(0.12, 12), leafMat1);
    leaf3.position.set(0, 0.38, 0.04);
    g.add(leaf1, leaf2, leaf3);

    g.scale.setScalar(scale);
    g.position.set(x, y, 0.04);
    parent.add(g);
  }

  private buildEvolutionLayers(
    totalW: number,
    _totalH: number,
    topY: number,
    stairX: number,
    floors: number
  ): void {
    // --- TIER 2 (Rénové): Warm brass trim moldings, extra rooftop greenery, entrance awning ---
    const brassMat = new THREE.MeshBasicMaterial({ color: 0xf4c563 });
    for (let f = 1; f <= floors; f++) {
      const sy = BASE_Y + SLAB_T + f * FLOOR_STEP - 0.02;
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(totalW + 0.08, 0.035), brassMat);
      strip.position.set(0, sy, 0.18);
      strip.renderOrder = 6;
      this.tier2Group.add(strip);
    }

    // Lush extra rooftop garden bushes
    this.addPottedPlant(this.tier2Group, -totalW * 0.04, topY + 0.38, 0.9);
    this.addPottedPlant(this.tier2Group, -totalW * 0.18, topY + 0.38, 0.8);
    this.addPottedPlant(this.tier2Group, totalW * 0.28, topY + 0.12, 1.05);

    // Cozy warm awning above main lobby doors
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(HALL_W + 0.14, 0.09, 0.24),
      new THREE.MeshLambertMaterial({ color: 0xc2493b })
    );
    awning.position.set(stairX, BASE_Y + SLAB_T + ROOM_H - 0.04, 0.18);
    this.tier2Group.add(awning);

    this.group.add(this.tier2Group);

    // --- TIER 3 (Prestige): Twinkling golden rooftop fairy/string lights + brass crown glow ---
    const bulbCount = 9;
    for (let i = 0; i < bulbCount; i++) {
      const u = i / (bulbCount - 1);
      const bx = -totalW * 0.46 + u * totalW * 0.92;
      const sag = Math.sin(u * Math.PI) * 0.08;
      const by = topY + 0.04 - sag;

      const dot = new THREE.Mesh(
        new THREE.CircleGeometry(0.038, 10),
        new THREE.MeshBasicMaterial({ color: 0xffe484 })
      );
      dot.position.set(bx, by, 0.24);
      dot.renderOrder = 10;
      this.tier3Group.add(dot);

      const halo = makeGlowSprite(255, 215, 105, 0.34, 0.65);
      halo.position.set(bx, by, 0.25);
      this.fairyBulbs.push(halo);
      this.tier3Group.add(halo);
    }

    // Prestige golden star crest at the center top of the roof
    const crestGlow = makeGlowSprite(255, 224, 120, 0.95, 0.5);
    crestGlow.position.set(0, topY + 0.22, 0.2);
    this.tier3Group.add(crestGlow);

    this.group.add(this.tier3Group);
  }

  private buildStreetStage(totalW: number): void {
    const street = new THREE.Group();

    // Warm sunlit-twilight stone sidewalk plinth right under the building
    this.sidewalkMat = new THREE.MeshBasicMaterial({ color: 0xc7a89e });
    const sidewalk = new THREE.Mesh(new THREE.PlaneGeometry(24, 0.34), this.sidewalkMat);
    sidewalk.position.set(0, BASE_Y - 0.17, -0.05);
    street.add(sidewalk);

    // Sidewalk curb shadow edge
    const curb = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 0.09),
      new THREE.MeshBasicMaterial({ color: 0x454e73 })
    );
    curb.position.set(0, BASE_Y - 0.36, -0.04);
    street.add(curb);

    // Dark blue-slate city road extending seamlessly past the bottom of tall mobile viewports
    this.roadMat = new THREE.MeshBasicMaterial({ color: 0x1d2645 });
    const road = new THREE.Mesh(new THREE.PlaneGeometry(26, 14), this.roadMat);
    road.position.set(0, BASE_Y - 7.38, -0.06);
    street.add(road);

    // Subtle darker foreground horizon band at bottom of road
    this.roadDeepMat = new THREE.MeshBasicMaterial({ color: 0x151d38 });
    const roadDeep = new THREE.Mesh(new THREE.PlaneGeometry(26, 10), this.roadDeepMat);
    roadDeep.position.set(0, BASE_Y - 6.8, -0.055);
    street.add(roadDeep);

    // White dashed lane lines
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xdbe4ff, transparent: true, opacity: 0.72 });
    for (let x = -7.2; x <= 7.2; x += 1.35) {
      if (Math.abs(x) < 1.45) continue;
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.05), lineMat);
      dash.position.set(x, BASE_Y - 0.85, -0.02);
      street.add(dash);
    }

    // Centered pedestrian crosswalk stripes right below the building entrance (perspective widening!)
    const zebraMat = new THREE.MeshBasicMaterial({ color: 0xe6eeff, transparent: true, opacity: 0.42 });
    for (let i = 0; i < 5; i++) {
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(1.38 + i * 0.18, 0.10), zebraMat);
      stripe.position.set(0, BASE_Y - 0.62 - i * 0.26, -0.02);
      street.add(stripe);
    }

    // Flanking vintage Parisian streetlamps with glowing warm amber lanterns
    const lampOffset = totalW / 2 + 0.56;
    for (const side of [-1, 1]) {
      const lx = side * lampOffset;
      const pole = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 1.35, 0.05),
        new THREE.MeshBasicMaterial({ color: 0x1e2238 })
      );
      pole.position.set(lx, BASE_Y + 0.52, 0.12);
      street.add(pole);

      const base = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.14, 0.08),
        new THREE.MeshBasicMaterial({ color: 0x1e2238 })
      );
      base.position.set(lx, BASE_Y - 0.08, 0.12);
      street.add(base);

      // Lantern head
      const lGlassMat = new THREE.MeshBasicMaterial({ color: 0xffc847 });
      this.lanternGlassMats.push(lGlassMat);
      const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.24, 0.12), lGlassMat);
      lantern.position.set(lx, BASE_Y + 1.24, 0.14);
      street.add(lantern);

      const cap = new THREE.Mesh(
        new THREE.ConeGeometry(0.18, 0.14, 4),
        new THREE.MeshBasicMaterial({ color: 0xba4826 })
      );
      cap.rotation.y = Math.PI / 4;
      cap.position.set(lx, BASE_Y + 1.42, 0.14);
      street.add(cap);

      // Warm radial streetlamp glow halo
      const halo = makeGlowSprite(255, 178, 56, 1.45, 0.72);
      halo.position.set(lx, BASE_Y + 1.22, 0.18);
      this.lampHalos.push(halo);
      street.add(halo);

      // Warm pool of light on sidewalk
      const pool = makeGlowSprite(255, 188, 80, 1.15, 0.35);
      pool.scale.set(1.2, 0.42, 1);
      pool.position.set(lx, BASE_Y - 0.12, 0.05);
      this.lampPools.push(pool);
      street.add(pool);

      // Cute sidewalk bush next to building corner
      const bush = new THREE.Mesh(
        new THREE.CircleGeometry(0.19, 12),
        new THREE.MeshLambertMaterial({ color: 0x2d6b47 })
      );
      bush.position.set(side * (totalW / 2 + 0.16), BASE_Y + 0.1, 0.14);
      street.add(bush);
    }

    this.group.add(street);
  }

  /** Niveau de l'immeuble : verrouille visuellement (noir) les étages non débloqués ; niveau 1 = façade assombrie (insalubre). */
  setLevel(level: number): void {
    this.currentLevel = GameRules.clampLevel(level);
    for (const apt of this.apartments) {
      apt.setLocked(!GameRules.isFloorUnlocked(this.currentLevel, apt.floor));
    }
    this.setTier(this.currentTier);
  }

  setTier(tier: BuildingTier): void {
    this.currentTier = tier;
    if (tier === 0) {
      this.frameMat.color.setHex(0x364661);
      this.corniceMat.color.setHex(0x4b5f80);
    } else if (tier === 1) {
      this.frameMat.color.setHex(0x45608a);
      this.corniceMat.color.setHex(0x6281b0);
    } else if (tier === 2) {
      this.frameMat.color.setHex(0x4b6896);
      this.corniceMat.color.setHex(0x7495c7);
    } else {
      this.frameMat.color.setHex(0x5272a6);
      this.corniceMat.color.setHex(0x88aae0);
    }

    if (this.currentLevel === 1) {
      // Niveau 1 insalubre : façade plus sombre et terne
      this.frameMat.color.multiplyScalar(0.74);
      this.corniceMat.color.multiplyScalar(0.74);
    }

    this.tier2Group.visible = tier >= 2;
    this.tier3Group.visible = tier >= 3;

    if (this.lobbyLanternGlow) {
      const m = this.lobbyLanternGlow.material as THREE.SpriteMaterial;
      const base = tier === 0 ? 0.2 : tier >= 3 ? 0.8 : 0.55;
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

  setCycleLighting(day: number, dusk: number, night: number): void {
    const glowFactor = Math.min(1, night + dusk * 0.65);
    this.nightIntensity = glowFactor;

    for (const apt of this.apartments) apt.setCycleLighting(glowFactor);

    // Street & sidewalk shift cleanly between sunny day, warm dusk, and starry night
    if (this.sidewalkMat) {
      this.sidewalkMat.color.setRGB(
        0.72 * night + 0.80 * dusk + 0.89 * day,
        0.61 * night + 0.62 * dusk + 0.83 * day,
        0.58 * night + 0.56 * dusk + 0.78 * day
      );
    }
    if (this.roadMat) {
      this.roadMat.color.setRGB(
        0.115 * night + 0.18 * dusk + 0.31 * day,
        0.15 * night + 0.19 * dusk + 0.36 * day,
        0.27 * night + 0.32 * dusk + 0.47 * day
      );
    }
    if (this.roadDeepMat) {
      this.roadDeepMat.color.setRGB(
        0.08 * night + 0.13 * dusk + 0.25 * day,
        0.11 * night + 0.14 * dusk + 0.30 * day,
        0.22 * night + 0.26 * dusk + 0.41 * day
      );
    }

    // Streetlamps turn OFF in bright daylight and glow warmly at dusk/night!
    for (const halo of this.lampHalos) {
      (halo.material as THREE.SpriteMaterial).opacity = glowFactor * 0.78;
    }
    for (const pool of this.lampPools) {
      (pool.material as THREE.SpriteMaterial).opacity = glowFactor * 0.38;
    }
    for (const gm of this.lanternGlassMats) {
      gm.color.setRGB(
        0.84 + glowFactor * 0.16,
        0.89 - glowFactor * 0.11,
        0.95 - glowFactor * 0.67
      );
    }
    if (this.lobbyLanternGlow) {
      const m = this.lobbyLanternGlow.material as THREE.SpriteMaterial;
      const base = this.currentTier === 0 ? 0.2 : this.currentTier >= 3 ? 0.8 : 0.55;
      m.opacity = base * (0.2 + glowFactor * 0.8);
    }

    this.works.setGlow(glowFactor);
  }

  apartmentOfResident(id: string): Apartment | null {
    return this.apartments.find((a) => a.resident?.id === id) ?? null;
  }

  labelOf(apt: Apartment): string {
    return GameRules.apartmentLabel(apt.floor, apt.column);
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
    // Gentle warm flicker on streetlamps
    this.lampHalos.forEach((h, i) => {
      const s = 1.42 + Math.sin(t * 2.1 + i * 2.3) * 0.07;
      h.scale.set(s, s, 1);
    });
    // Twinkling prestige string lights
    if (this.currentTier >= 3) {
      this.fairyBulbs.forEach((b, i) => {
        const m = b.material as THREE.SpriteMaterial;
        m.opacity = 0.45 + (Math.sin(t * 3.5 + i * 0.9) * 0.5 + 0.5) * 0.45;
      });
    }
  }
}
