import * as THREE from 'three';
import { Apartment, ROOM_D, ROOM_H, ROOM_W } from './Apartment';
import { BuildingWorks, makeGlowSprite } from './BuildingWorks';
import { BuildingEvolution } from './BuildingEvolution';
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
  private brassTrimMat!: THREE.MeshBasicMaterial;
  private brassDimMat!: THREE.MeshBasicMaterial;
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
  private evolution = new BuildingEvolution();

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

    // 1. 1925 Parisian Art Deco architectural shell (deep obsidian-emerald stone & brushed brass trim)
    this.frameMat = new THREE.MeshLambertMaterial({ color: 0x243635 });
    this.corniceMat = new THREE.MeshLambertMaterial({ color: 0x3b4f4c });
    this.brassTrimMat = new THREE.MeshBasicMaterial({ color: 0xc9a24b });
    this.brassDimMat = new THREE.MeshBasicMaterial({ color: 0x9c7830 });
    const shadowBackMat = new THREE.MeshBasicMaterial({ color: 0x0b1616 });

    // Solid dark architectural backing behind building so sky never leaks through seams
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(totalW - 0.04, totalH - 0.04), shadowBackMat);
    backWall.position.set(0, midY, -ROOM_D * 0.54);
    this.group.add(backWall);

    // Outer Left & Right structural walls with vertical brass Art Deco fillets
    const outerWallGeo = new THREE.BoxGeometry(WALL_T, totalH, ROOM_D + 0.16);
    const wallL = new THREE.Mesh(outerWallGeo, this.frameMat);
    wallL.position.set(-totalW / 2 + WALL_T / 2, midY, 0.04);
    this.group.add(wallL);

    const wallR = new THREE.Mesh(outerWallGeo, this.frameMat);
    wallR.position.set(totalW / 2 - WALL_T / 2, midY, 0.04);
    this.group.add(wallR);

    const sideFilletGeo = new THREE.PlaneGeometry(0.022, totalH - 0.06);
    for (const fx of [-totalW / 2 + WALL_T - 0.01, totalW / 2 - WALL_T + 0.01]) {
      const fMesh = new THREE.Mesh(sideFilletGeo, this.brassDimMat);
      fMesh.position.set(fx, midY, ROOM_D * 0.5 + 0.125);
      fMesh.renderOrder = 5;
      this.group.add(fMesh);
    }

    // Horizontal floor slabs with hairline brushed-brass cornice edge
    const slabGeo = new THREE.BoxGeometry(totalW, SLAB_T, ROOM_D + 0.18);
    const slabTrimGeo = new THREE.PlaneGeometry(totalW - 0.06, 0.018);
    for (let f = 0; f <= floors; f++) {
      const sy = BASE_Y + SLAB_T / 2 + f * FLOOR_STEP;
      const slab = new THREE.Mesh(slabGeo, f === floors ? this.corniceMat : this.frameMat);
      slab.position.set(0, sy, 0.05);
      this.group.add(slab);

      const trim = new THREE.Mesh(slabTrimGeo, f === floors ? this.brassTrimMat : this.brassDimMat);
      trim.position.set(0, sy + (f === floors ? 0.02 : 0), ROOM_D * 0.5 + 0.145);
      trim.renderOrder = 5;
      this.group.add(trim);
    }

    // Vertical inner dividing pillars around stairwell and between rooms + brass flutes
    const pillarGeo = new THREE.BoxGeometry(DIV_T, totalH, ROOM_D + 0.14);
    const pillarPositions = [stairX - HALL_W / 2 - DIV_T / 2, stairX + HALL_W / 2 + DIV_T / 2];
    for (let c = 0; c < cols - 1; c++) {
      if (c !== stairAfterCol) {
        pillarPositions.push((colXs[c] + colXs[c + 1]) / 2);
      }
    }
    const pillarFilletGeo = new THREE.PlaneGeometry(0.018, totalH - 0.08);
    for (const px of pillarPositions) {
      const p = new THREE.Mesh(pillarGeo, this.frameMat);
      p.position.set(px, midY, 0.04);
      this.group.add(p);

      const pf = new THREE.Mesh(pillarFilletGeo, this.brassDimMat);
      pf.position.set(px, midY, ROOM_D * 0.5 + 0.115);
      pf.renderOrder = 5;
      this.group.add(pf);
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
    this.lobbyLanternGlow = makeGlowSprite(255, 206, 108, 0.88, 0.58);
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

    // 4. Stepped 1925 Art Deco Rooftop Crown (parapet, brass coping, finials, terrace urns)
    this.buildRooftop(totalW, topY, stairX);

    // 5. Evolution Tier 2 (Rénové) & Tier 3 (Prestige) visual upgrades
    this.buildEvolutionLayers(totalW, totalH, topY, stairX, floors);

    // 6. Travertine Sidewalk, Art Deco Brass-and-Emerald Streetlamps & Parisian Avenue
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

    // 8. Assets dédiés par niveau d'évolution (hall lobby_lvl1..5 + couronnement crown_lvl1..5)
    await this.evolution.build({
      lobbyPanel: panels[0] ?? null,
      totalW,
      topY,
      roomD: ROOM_D
    });
    this.group.add(this.evolution.group);

    this.setTier(1);
  }

  /** Niveaux des travaux adoptés au conseil -> impact visuel (indépendant du palier d'évolution). */
  applyWorks(levels: Record<WorkElement, number>): void {
    this.works.apply(levels);
  }

  private buildRooftop(totalW: number, topY: number, stairX: number): void {
    const roofGroup = new THREE.Group();
    const trimMat = new THREE.MeshLambertMaterial({ color: 0x3b4f4c });
    const darkRoofMat = new THREE.MeshLambertMaterial({ color: 0x182625 });
    const brassMat = new THREE.MeshBasicMaterial({ color: 0xd4ad52 });
    const metalMat = new THREE.MeshBasicMaterial({ color: 0x162423 });

    // Wide stepped overhanging Art Deco cornice with gilded trim line
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(totalW + 0.28, 0.13, ROOM_D + 0.30), trimMat);
    cornice.position.set(0, topY + 0.065, 0.06);
    roofGroup.add(cornice);

    const corniceGold = new THREE.Mesh(new THREE.PlaneGeometry(totalW + 0.24, 0.026), brassMat);
    corniceGold.position.set(0, topY + 0.11, ROOM_D * 0.5 + 0.22);
    corniceGold.renderOrder = 6;
    roofGroup.add(corniceGold);

    // Stepped Art Deco ziggurat parapet crown on left-center
    const parapetL = new THREE.Mesh(new THREE.BoxGeometry(totalW * 0.56, 0.22, 0.34), this.frameMat);
    parapetL.position.set(-totalW * 0.19, topY + 0.23, -0.05);
    roofGroup.add(parapetL);

    const parapetStep = new THREE.Mesh(new THREE.BoxGeometry(totalW * 0.30, 0.14, 0.30), darkRoofMat);
    parapetStep.position.set(-totalW * 0.19, topY + 0.40, -0.05);
    roofGroup.add(parapetStep);

    const parapetCap = new THREE.Mesh(new THREE.BoxGeometry(totalW * 0.59, 0.045, 0.38), brassMat);
    parapetCap.position.set(-totalW * 0.19, topY + 0.34, -0.04);
    roofGroup.add(parapetCap);

    // Sculpted Art Deco chimney stack
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.34, 0.30), darkRoofMat);
    chimney.position.set(-totalW * 0.35, topY + 0.52, -0.06);
    roofGroup.add(chimney);

    // Vintage 1920s Parisian wireless radio spire
    const addSpire = (ax: number, ay: number, h: number) => {
      const mast = new THREE.Mesh(new THREE.BoxGeometry(0.028, h, 0.028), metalMat);
      mast.position.set(ax, ay + h / 2, -0.04);
      roofGroup.add(mast);
      for (const frac of [0.45, 0.72]) {
        const bw = (1.05 - frac) * 0.55;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.022, 0.022), brassMat);
        bar.position.set(ax, ay + h * frac, -0.04);
        roofGroup.add(bar);
      }
    };
    addSpire(stairX - 0.16, topY + 0.45, 0.76);

    // Art Deco wrought-iron & brass terrace balustrade on the right side
    const railW = totalW * 0.38;
    const railX = totalW * 0.29;
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(railW, 0.028, 0.04), brassMat);
    topRail.position.set(railX, topY + 0.35, 0.1);
    roofGroup.add(topRail);
    for (let i = 0; i <= 5; i++) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.24, 0.03), metalMat);
      post.position.set(railX - railW / 2 + (railW / 5) * i, topY + 0.23, 0.1);
      roofGroup.add(post);
    }

    // Art Deco brass-rimmed potted rooftop greenery (Tier 1+)
    this.addPottedPlant(roofGroup, totalW * 0.19, topY + 0.13, 0.95);
    this.addPottedPlant(roofGroup, totalW * 0.38, topY + 0.13, 1.10);

    this.group.add(roofGroup);
  }

  private addPottedPlant(parent: THREE.Group, x: number, y: number, scale = 1): void {
    const g = new THREE.Group();
    const pot = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.16, 0.18),
      new THREE.MeshLambertMaterial({ color: 0x163833 })
    );
    pot.position.y = 0.08;
    g.add(pot);

    const rim = new THREE.Mesh(
      new THREE.BoxGeometry(0.25, 0.032, 0.20),
      new THREE.MeshBasicMaterial({ color: 0xd4ad52 })
    );
    rim.position.y = 0.16;
    g.add(rim);

    const leafMat1 = new THREE.MeshLambertMaterial({ color: 0x1e5c48 });
    const leafMat2 = new THREE.MeshLambertMaterial({ color: 0x308265 });
    const leaf1 = new THREE.Mesh(new THREE.CircleGeometry(0.14, 12), leafMat1);
    leaf1.position.set(-0.06, 0.27, 0.02);
    const leaf2 = new THREE.Mesh(new THREE.CircleGeometry(0.16, 12), leafMat2);
    leaf2.position.set(0.05, 0.31, 0.03);
    const leaf3 = new THREE.Mesh(new THREE.CircleGeometry(0.12, 12), leafMat1);
    leaf3.position.set(0, 0.39, 0.04);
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
    // --- TIER 2 (Rénové): Bright brushed-brass moldings, rooftop urns, emerald-gold entrance canopy ---
    const brassMat = new THREE.MeshBasicMaterial({ color: 0xebd083 });
    for (let f = 1; f <= floors; f++) {
      const sy = BASE_Y + SLAB_T + f * FLOOR_STEP - 0.02;
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(totalW + 0.08, 0.032), brassMat);
      strip.position.set(0, sy, 0.18);
      strip.renderOrder = 6;
      this.tier2Group.add(strip);
    }

    this.addPottedPlant(this.tier2Group, -totalW * 0.04, topY + 0.38, 0.9);
    this.addPottedPlant(this.tier2Group, -totalW * 0.18, topY + 0.47, 0.8);
    this.addPottedPlant(this.tier2Group, totalW * 0.28, topY + 0.13, 1.05);

    // Emerald & brass 1925 Art Deco hotel marquee canopy over main lobby doors
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(HALL_W + 0.16, 0.09, 0.24),
      new THREE.MeshLambertMaterial({ color: 0x12473e })
    );
    awning.position.set(stairX, BASE_Y + SLAB_T + ROOM_H - 0.04, 0.18);
    this.tier2Group.add(awning);

    const awningTrim = new THREE.Mesh(new THREE.PlaneGeometry(HALL_W + 0.18, 0.022), brassMat);
    awningTrim.position.set(stairX, BASE_Y + SLAB_T + ROOM_H - 0.08, 0.31);
    awningTrim.renderOrder = 7;
    this.tier2Group.add(awningTrim);

    this.group.add(this.tier2Group);

    // --- TIER 3 (Prestige): Twinkling golden Art Deco festoon globes + gilded crown crest ---
    const bulbCount = 9;
    for (let i = 0; i < bulbCount; i++) {
      const u = i / (bulbCount - 1);
      const bx = -totalW * 0.46 + u * totalW * 0.92;
      const sag = Math.sin(u * Math.PI) * 0.08;
      const by = topY + 0.04 - sag;

      const dot = new THREE.Mesh(
        new THREE.CircleGeometry(0.036, 10),
        new THREE.MeshBasicMaterial({ color: 0xf7e39c })
      );
      dot.position.set(bx, by, 0.24);
      dot.renderOrder = 10;
      this.tier3Group.add(dot);

      const halo = makeGlowSprite(245, 210, 110, 0.34, 0.65);
      halo.position.set(bx, by, 0.25);
      this.fairyBulbs.push(halo);
      this.tier3Group.add(halo);
    }

    // Prestige golden diamond finial crest at roof center
    const crestGlow = makeGlowSprite(245, 215, 120, 0.95, 0.52);
    crestGlow.position.set(0, topY + 0.26, 0.2);
    this.tier3Group.add(crestGlow);

    this.group.add(this.tier3Group);
  }

  private buildStreetStage(totalW: number): void {
    const street = new THREE.Group();

    // Honed Parisian limestone / travertine Art Deco sidewalk under the building
    this.sidewalkMat = new THREE.MeshBasicMaterial({ color: 0xbab4a4 });
    const sidewalk = new THREE.Mesh(new THREE.PlaneGeometry(24, 0.34), this.sidewalkMat);
    sidewalk.position.set(0, BASE_Y - 0.17, -0.05);
    street.add(sidewalk);

    // Subtle brushed-brass architectural curb trim + stone edge
    const curb = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 0.08),
      new THREE.MeshBasicMaterial({ color: 0x303838 })
    );
    curb.position.set(0, BASE_Y - 0.36, -0.04);
    street.add(curb);

    const curbLine = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 0.018),
      new THREE.MeshBasicMaterial({ color: 0x9e7d36, transparent: true, opacity: 0.6 })
    );
    curbLine.position.set(0, BASE_Y - 0.32, -0.03);
    street.add(curbLine);

    // Sleek dark obsidian-asphalt Parisian avenue extending past bottom of tall mobile viewports
    this.roadMat = new THREE.MeshBasicMaterial({ color: 0x191d1e });
    const road = new THREE.Mesh(new THREE.PlaneGeometry(26, 14), this.roadMat);
    road.position.set(0, BASE_Y - 7.38, -0.06);
    street.add(road);

    // Deeper foreground shadow band for clean bottom CTA legibility
    this.roadDeepMat = new THREE.MeshBasicMaterial({ color: 0x101415 });
    const roadDeep = new THREE.Mesh(new THREE.PlaneGeometry(26, 10), this.roadDeepMat);
    roadDeep.position.set(0, BASE_Y - 6.8, -0.055);
    street.add(roadDeep);

    // Warm ivory dashed avenue lane lines
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xe6dcc4, transparent: true, opacity: 0.48 });
    for (let x = -7.2; x <= 7.2; x += 1.35) {
      if (Math.abs(x) < 1.45) continue;
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.045), lineMat);
      dash.position.set(x, BASE_Y - 0.85, -0.02);
      street.add(dash);
    }

    // Centered perspective pedestrian crosswalk right below the entrance
    const zebraMat = new THREE.MeshBasicMaterial({ color: 0xebe2cc, transparent: true, opacity: 0.34 });
    for (let i = 0; i < 5; i++) {
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(1.38 + i * 0.18, 0.10), zebraMat);
      stripe.position.set(0, BASE_Y - 0.62 - i * 0.26, -0.02);
      street.add(stripe);
    }

    // Flanking 1925 Art Deco fluted brass streetlamps with glowing emerald-jade lotus lanterns (Ref Image 1!)
    const lampOffset = totalW / 2 + 0.54;
    const brassPoleMat = new THREE.MeshBasicMaterial({ color: 0xc49c46 });
    const brassDarkMat = new THREE.MeshBasicMaterial({ color: 0x7c5c1f });
    const brassBrightMat = new THREE.MeshBasicMaterial({ color: 0xebd083 });
    for (const side of [-1, 1]) {
      const lx = side * lampOffset;

      // Stepped brass pedestal base
      const baseLow = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 0.10), brassDarkMat);
      baseLow.position.set(lx, BASE_Y - 0.12, 0.12);
      street.add(baseLow);
      const baseMid = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.10, 0.08), brassPoleMat);
      baseMid.position.set(lx, BASE_Y - 0.04, 0.12);
      street.add(baseMid);

      // Tapered fluted brass shaft
      const pole = new THREE.Mesh(new THREE.BoxGeometry(0.052, 1.30, 0.05), brassPoleMat);
      pole.position.set(lx, BASE_Y + 0.56, 0.12);
      street.add(pole);

      // Decorative brass collar under lantern
      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.09), brassBrightMat);
      collar.position.set(lx, BASE_Y + 1.18, 0.14);
      street.add(collar);

      // Faceted glowing emerald-amber Art Deco glass lantern
      const lGlassMat = new THREE.MeshBasicMaterial({ color: 0x5be3b2 });
      this.lanternGlassMats.push(lGlassMat);
      const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 0.12), lGlassMat);
      lantern.position.set(lx, BASE_Y + 1.33, 0.14);
      street.add(lantern);

      // Flared brass Art Deco lotus crown atop lantern
      const crown = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.07, 0.14), brassBrightMat);
      crown.position.set(lx, BASE_Y + 1.48, 0.14);
      street.add(crown);
      const finial = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.10, 4), brassPoleMat);
      finial.rotation.y = Math.PI / 4;
      finial.position.set(lx, BASE_Y + 1.56, 0.14);
      street.add(finial);

      // Warm golden-emerald radial streetlamp halo
      const halo = makeGlowSprite(195, 245, 175, 1.48, 0.72);
      halo.position.set(lx, BASE_Y + 1.34, 0.18);
      this.lampHalos.push(halo);
      street.add(halo);

      // Warm pool of light on travertine sidewalk
      const pool = makeGlowSprite(245, 220, 130, 1.18, 0.36);
      pool.scale.set(1.2, 0.42, 1);
      pool.position.set(lx, BASE_Y - 0.12, 0.05);
      this.lampPools.push(pool);
      street.add(pool);

      // Sculpted Art Deco topiary urn next to building corner
      this.addPottedPlant(street, side * (totalW / 2 + 0.19), BASE_Y - 0.05, 0.86);
    }

    this.group.add(street);
  }

  /** Niveau de l'immeuble : verrouille visuellement (noir) les étages non débloqués ; adapte hall, fronton et patine (niv. 1 à 5). */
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

    // Modulation selon le palier de réputation (tier 0..3)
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

  setCycleLighting(day: number, dusk: number, night: number): void {
    const glowFactor = Math.min(1, night + dusk * 0.65);
    this.nightIntensity = glowFactor;

    for (const apt of this.apartments) apt.setCycleLighting(glowFactor);

    // Sidewalk & Parisian avenue shift cleanly between day, warm dusk, and Art Deco night (linear RGB -> sRGB)
    if (this.sidewalkMat) {
      this.sidewalkMat.color.setRGB(
        0.24 * night + 0.42 * dusk + 0.68 * day,
        0.22 * night + 0.34 * dusk + 0.63 * day,
        0.18 * night + 0.26 * dusk + 0.52 * day
      );
    }
    if (this.roadMat) {
      this.roadMat.color.setRGB(
        0.022 * night + 0.055 * dusk + 0.13 * day,
        0.028 * night + 0.055 * dusk + 0.15 * day,
        0.030 * night + 0.065 * dusk + 0.16 * day
      );
    }
    if (this.roadDeepMat) {
      this.roadDeepMat.color.setRGB(
        0.010 * night + 0.030 * dusk + 0.08 * day,
        0.014 * night + 0.030 * dusk + 0.10 * day,
        0.015 * night + 0.038 * dusk + 0.11 * day
      );
    }

    // Art Deco emerald-gold streetlamps dim in daylight and glow richly at dusk/night!
    for (const halo of this.lampHalos) {
      (halo.material as THREE.SpriteMaterial).opacity = glowFactor * 0.78;
    }
    for (const pool of this.lampPools) {
      (pool.material as THREE.SpriteMaterial).opacity = glowFactor * 0.38;
    }
    for (const gm of this.lanternGlassMats) {
      gm.color.setRGB(
        0.72 - glowFactor * 0.32,
        0.84 + glowFactor * 0.08,
        0.78 - glowFactor * 0.08
      );
    }
    if (this.lobbyLanternGlow) {
      const m = this.lobbyLanternGlow.material as THREE.SpriteMaterial;
      const base = this.currentTier === 0 ? 0.2 : this.currentTier >= 3 || this.currentLevel >= 5 ? 0.8 : 0.55;
      m.opacity = base * (0.2 + glowFactor * 0.8);
    }

    this.works.setGlow(glowFactor);
    this.evolution.setGlow(glowFactor);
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
