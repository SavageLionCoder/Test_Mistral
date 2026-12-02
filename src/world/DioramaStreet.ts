import * as THREE from 'three';
import { makeGlowSprite } from './BuildingWorks';
import { MAT, pbrMat, travertineTexture } from './WorldMaterials';
import type { SpecialistKind } from '../core/types';

/**
 * Diorama 3D de la rue parisienne Art Déco (1925) :
 * - Trottoir en travertin 3D biseauté & bordure laiton
 * - Avenue pavée / asphalte sombre avec passage piéton en perspective
 * - Lampadaires cannelés en laiton 3D avec lanternes lotus émeraude lumineuses
 * - Immeubles voisins 3D en arrière-plan (silhouettes Art Déco à gradins & fenêtres allumées)
 * - Bacs à topiaires sculptées en 3D
 */
const VAN_COLORS: Record<string, number> = {
  plombier: 0x2b6bb0,
  electricien: 0xd8b431,
  serrurier: 0xb0703a,
  nettoyage: 0x2f8f5b
};

const PASSERBY_COLORS = [0x7b3f61, 0x274b45, 0x5b4a86, 0x8a6d2f];

export class DioramaStreet {
  readonly group = new THREE.Group();
  /** Chantier 06 — camionnette du spécialiste garée devant la façade (jour d'intervention). */
  private vanGroup: THREE.Group | null = null;
  /** Chantier 16 — passants préalloués (0 allocation dans update). */
  private passersBy: THREE.Mesh[] = [];
  private passerbySpeeds: number[] = [];

  constructor() {
    this.trashGroup = new THREE.Group();
    this.trashGroup.visible = false;
    this.group.add(this.trashGroup);
    this.binsGroup = new THREE.Group();
    this.binsGroup.visible = false;
    this.group.add(this.binsGroup);
    const geo = new THREE.CylinderGeometry(0.045, 0.06, 0.26, 6);
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: PASSERBY_COLORS[i], roughness: 0.8 }));
      m.position.set(-6 + i * 3.5, 0.14, 2.3);
      this.group.add(m);
      this.passersBy.push(m);
      this.passerbySpeeds.push(0.25 + i * 0.08);
    }
  }

  /** Chantier 16 — déplace les passants sur le trottoir (translation simple, bouclage). */
  update(dt: number): void {
    for (let i = 0; i < this.passersBy.length; i++) {
      const m = this.passersBy[i];
      m.position.x += this.passerbySpeeds[i] * dt;
      if (m.position.x > 9) m.position.x = -9;
    }
  }

  /** Chantier 16 — positions des passants (pour tests, sans allocation). */
  passersByPositions(): { x: number; y: number; z: number }[] {
    return this.passersBy.map((m) => m.position);
  }

  private sidewalkMat!: THREE.MeshStandardMaterial;
  private roadMat!: THREE.MeshStandardMaterial;
  private lanternGlassMats: THREE.MeshStandardMaterial[] = [];
  private neighborWinMats: THREE.MeshStandardMaterial[] = [];
  private lampHalos: THREE.Sprite[] = [];
  private lampPools: THREE.Sprite[] = [];

  /**
   * Chantier 06 — affiche/masque la camionnette Art Déco du spécialiste
   * (primitives légères, code couleur par métier) devant la façade.
   */
  setSpecialistParked(kind: SpecialistKind | null): void {
    if (this.vanGroup) {
      this.group.remove(this.vanGroup);
      this.vanGroup.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else if (mat) mat.dispose();
      });
      this.vanGroup = null;
    }
    if (!kind) return;
    const color = VAN_COLORS[kind] ?? 0x777777;
    const van = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.25 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1d2626, roughness: 0.7 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.5, 0.7), bodyMat);
    body.position.y = 0.42;
    van.add(body);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.66), bodyMat);
    cabin.position.set(-0.94, 0.36, 0);
    van.add(cabin);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.74), darkMat);
    roof.position.y = 0.72;
    van.add(roof);
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.3, 0.5),
      new THREE.MeshStandardMaterial({ color: 0xbfe3ea, roughness: 0.15, metalness: 0.1 })
    );
    glass.position.set(-0.6, 0.42, 0);
    van.add(glass);
    const wheelGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.1, 10);
    for (const [wx, wz] of [[-0.95, 0.36], [-0.95, -0.36], [0.45, 0.36], [0.45, -0.36]] as const) {
      const wheel = new THREE.Mesh(wheelGeo, darkMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, 0.16, wz);
      van.add(wheel);
    }
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xffe9a8, emissive: 0xffe9a8, emissiveIntensity: 0.9 })
    );
    lamp.position.set(-1.28, 0.44, 0);
    van.add(lamp);
    van.position.set(3.1, -3.4, 0.6);
    van.rotation.y = -0.08;
    this.group.add(van);
    this.vanGroup = van;
  }

  build(totalW: number, baseY: number): void {
    this.buildStandingDressing(totalW, baseY);
    const travTex = travertineTexture();
    travTex.repeat.set(14, 1);
    this.sidewalkMat = new THREE.MeshStandardMaterial({
      map: travTex,
      color: 0xd9cfb8,
      roughness: 0.72,
      metalness: 0.04
    });

    // 1. Trottoir 3D surélevé en travertin parisien avec bordure biseautée
    const sidewalk = new THREE.Mesh(new THREE.BoxGeometry(28, 0.24, 3.2), this.sidewalkMat);
    sidewalk.position.set(0, baseY - 0.12, 0.35);
    sidewalk.receiveShadow = true;
    this.group.add(sidewalk);

    const curb = new THREE.Mesh(new THREE.BoxGeometry(28, 0.08, 0.14), pbrMat(0x2c3636, { roughness: 0.6 }));
    curb.position.set(0, baseY - 0.22, 1.96);
    this.group.add(curb);

    const curbBrass = new THREE.Mesh(new THREE.BoxGeometry(28, 0.025, 0.04), MAT.brassDim());
    curbBrass.position.set(0, baseY - 0.17, 2.02);
    this.group.add(curbBrass);

    // 2. Chaussée parisienne 3D profonde (s'étend sous la barre basse sur mobile)
    this.roadMat = new THREE.MeshStandardMaterial({
      color: 0x161b1c,
      roughness: 0.42,
      metalness: 0.12
    });
    const road = new THREE.Mesh(new THREE.BoxGeometry(30, 0.16, 16), this.roadMat);
    road.position.set(0, baseY - 0.34, 6.2);
    road.receiveShadow = true;
    this.group.add(road);

    // Plan de profondeur avant pour lisibilité du bouton CONCIERGE sur grands écrans verticaux
    const deepBackdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 12),
      new THREE.MeshBasicMaterial({ color: 0x0b1011 })
    );
    deepBackdrop.position.set(0, baseY - 6.3, 0.6);
    this.group.add(deepBackdrop);

    // Bandes blanches ivoire et passage piéton centré sous l'entrée
    const stripeMat = pbrMat(0xded4bc, { roughness: 0.85, metalness: 0 });
    for (let i = 0; i < 5; i++) {
      const z = 2.4 + i * 0.48;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.42 + i * 0.1, 0.015, 0.18), stripeMat);
      stripe.position.set(0, baseY - 0.255, z);
      this.group.add(stripe);
    }
    for (let x = -7.6; x <= 7.6; x += 1.45) {
      if (Math.abs(x) < 1.6) continue;
      const dash = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.015, 0.08), stripeMat);
      dash.position.set(x, baseY - 0.255, 3.15);
      this.group.add(dash);
    }

    // 3. Lampadaires Art Déco 3D en laiton cannelé + lanternes lotus émeraude + topiaires
    const lampOffset = totalW / 2 + 0.56;
    for (const side of [-1, 1]) {
      this.addStreetLamp3D(side * lampOffset, baseY, 0.92);
      this.addTopiaryUrn3D(side * (totalW / 2 + 0.2), baseY, 0.72, 0.9);
    }

    // 4. Immeubles voisins parisiens 3D en arrière-plan (profondeur de rue Art Déco)
    this.addNeighborBuilding(-totalW / 2 - 2.15, baseY, -1.65, 3.2, 5.2, 0x162524);
    this.addNeighborBuilding(totalW / 2 + 2.15, baseY, -1.65, 3.2, 5.6, 0x182827);
    this.addNeighborBuilding(-totalW / 2 - 4.7, baseY, -3.4, 3.6, 4.4, 0x101c1c);
    this.addNeighborBuilding(totalW / 2 + 4.7, baseY, -3.4, 3.6, 4.8, 0x101c1c);
  }

  private addStreetLamp3D(x: number, baseY: number, z: number): void {
    const g = new THREE.Group();
    g.position.set(x, baseY, z);

    // Socle octogonal à gradins
    const base1 = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.12, 8), MAT.brassDim());
    base1.position.y = 0.06;
    base1.castShadow = true;
    const base2 = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.095, 0.14, 8), MAT.brass());
    base2.position.y = 0.19;
    // Fût cannelé
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.04, 1.18, 8), MAT.brass());
    pole.position.y = 0.84;
    pole.castShadow = true;
    // Collerette
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.06, 0.07, 8), MAT.brassBright());
    collar.position.y = 1.44;
    // Lanterne lotus émeraude facettée
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x62ebbd,
      emissive: new THREE.Color(0x3ce0a8),
      emissiveIntensity: 0.95,
      roughness: 0.18,
      metalness: 0.05
    });
    this.lanternGlassMats.push(glassMat);
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.095, 0.26, 6), glassMat);
    lantern.position.y = 1.60;
    // Couronne lotus & pinacle laiton
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.06, 6), MAT.brassBright());
    crown.position.y = 1.76;
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.14, 6), MAT.brass());
    finial.position.y = 1.86;

    g.add(base1, base2, pole, collar, lantern, crown, finial);

    const halo = makeGlowSprite(185, 248, 196, 1.35, 0.65);
    halo.position.set(0, 1.60, 0.14);
    this.lampHalos.push(halo);
    g.add(halo);

    const pool = makeGlowSprite(245, 224, 140, 1.25, 0.34);
    pool.scale.set(1.25, 0.42, 1);
    pool.position.set(0, 0.05, 0.08);
    this.lampPools.push(pool);
    g.add(pool);

    this.group.add(g);
  }

  addTopiaryUrn3D(x: number, y: number, z: number, scale = 1, parent: THREE.Group = this.group): void {
    const g = new THREE.Group();
    // Urne Art Déco émeraude & laiton
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.18, 6), MAT.emeraldLacquer());
    pot.position.y = 0.09;
    pot.castShadow = true;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.12, 0.035, 6), MAT.brassBright());
    rim.position.y = 0.185;
    // Topiaire basse-polygone sculptée (style Monument Valley)
    const bush1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.13, 0), MAT.foliageDark());
    bush1.position.set(0, 0.30, 0);
    bush1.castShadow = true;
    const bush2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.095, 0), MAT.foliageLight());
    bush2.position.set(0, 0.42, 0.01);
    bush2.castShadow = true;

    g.add(pot, rim, bush1, bush2);
    g.scale.setScalar(scale);
    g.position.set(x, y, z);
    parent.add(g);
  }

  private addNeighborBuilding(x: number, baseY: number, z: number, w: number, h: number, colHex: number): void {
    const g = new THREE.Group();
    const bodyMat = pbrMat(colHex, { roughness: 0.85, metalness: 0.06 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, 2.2), bodyMat);
    body.position.set(x, baseY + h / 2, z);
    body.receiveShadow = true;
    g.add(body);

    // Couronnement Art Déco à gradins
    const step1 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.35, 1.9), bodyMat);
    step1.position.set(x, baseY + h + 0.175, z);
    const step2 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.42, 0.28, 1.6), bodyMat);
    step2.position.set(x, baseY + h + 0.49, z);
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.05, 2.26), MAT.brassDim());
    cornice.position.set(x, baseY + h, z);
    g.add(step1, step2, cornice);

    // Fenêtres encastrées (certaines allumées chaudement la nuit)
    const rows = Math.floor(h / 1.15);
    for (let r = 0; r < rows; r++) {
      for (const colOff of [-0.72, 0, 0.72]) {
        const lit = ((r * 3 + Math.round(x + colOff * 10)) & 1) === 0;
        const winMat = new THREE.MeshStandardMaterial({
          color: lit ? 0xf5cf7a : 0x0b1617,
          emissive: new THREE.Color(lit ? 0xf0ba54 : 0x000000),
          emissiveIntensity: lit ? 0.55 : 0,
          roughness: 0.35
        });
        if (lit) this.neighborWinMats.push(winMat);
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.58, 0.06), winMat);
        win.position.set(x + colOff, baseY + 0.8 + r * 1.12, z + 1.11);
        g.add(win);
      }
    }
    this.group.add(g);
  }

  setCycleLighting(day: number, dusk: number, night: number): void {
    const glowFactor = Math.max(0, Math.min(1, night + Math.max(0, dusk - 0.25) * 0.75));

    this.sidewalkMat.color.setRGB(
      0.42 * night + 0.64 * dusk + 0.92 * day,
      0.40 * night + 0.56 * dusk + 0.88 * day,
      0.34 * night + 0.46 * dusk + 0.78 * day
    );
    this.roadMat.color.setRGB(
      0.04 * night + 0.08 * dusk + 0.16 * day,
      0.05 * night + 0.08 * dusk + 0.18 * day,
      0.055 * night + 0.095 * dusk + 0.20 * day
    );

    for (const gm of this.lanternGlassMats) {
      gm.emissiveIntensity = 0.18 + glowFactor * 1.05;
    }
    for (const wm of this.neighborWinMats) {
      wm.emissiveIntensity = glowFactor * 0.65;
    }
    for (const halo of this.lampHalos) {
      (halo.material as THREE.SpriteMaterial).opacity = glowFactor * 0.72;
    }
    for (const pool of this.lampPools) {
      (pool.material as THREE.SpriteMaterial).opacity = glowFactor * 0.36;
    }
  }

  /** Chantier 18 — standing visible au premier plan : sacs poubelles vs bacs topiaires + plaque évolutive. */
  private trashGroup: THREE.Group | null = null;
  private binsGroup: THREE.Group | null = null;
  private plaqueMat: THREE.MeshStandardMaterial | null = null;
  private standingTierNow = 3;

  setStanding(tier: number): void {
    this.standingTierNow = tier;
    if (this.trashGroup) this.trashGroup.visible = tier <= 2;
    if (this.binsGroup) this.binsGroup.visible = tier >= 4;
    if (this.plaqueMat) {
      const brass = [0x5c564d, 0x8a764d, 0xb5944a, 0xcfa54a, 0xf4d884][tier - 1] ?? 0xb5944a;
      this.plaqueMat.color.setHex(brass);
      this.plaqueMat.roughness = tier >= 5 ? 0.25 : 0.7;
    }
    // Vacillement des lanternes en bas standing (lanterne 1 teinte froide).
    if (this.lanternGlassMats[0]) this.lanternGlassMats[0].color.setHex(tier <= 2 ? 0x9fb9c8 : 0x63d6a8);
  }

  standingTier(): number {
    return this.standingTierNow;
  }

  trashVisible(): boolean {
    return !!this.trashGroup?.visible;
  }

  private buildStandingDressing(totalW: number, baseY: number): void {
    this.trashGroup!.clear();
    for (let i = 0; i < 3; i++) {
      const bag = new THREE.Mesh(new THREE.SphereGeometry(0.11, 7, 5), new THREE.MeshStandardMaterial({ color: 0x2a2724, roughness: 0.95 }));
      bag.position.set(-1.15 + i * 0.28, baseY + 0.11, 1.62);
      bag.scale.set(1, 0.82, 0.9);
      this.trashGroup!.add(bag);
    }
    this.binsGroup!.clear();
    const binMat = new THREE.MeshStandardMaterial({ color: 0x1d4e46, roughness: 0.5, metalness: 0.35 });
    for (let i = 0; i < 2; i++) {
      const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.26, 8), binMat);
      bin.position.set(-0.95 + i * 0.42, baseY + 0.13, 1.6);
      this.binsGroup!.add(bin);
    }
    // Plaque d'entrée évolutive au-dessus de la porte cochère.
    this.plaqueMat = new THREE.MeshStandardMaterial({ color: 0xb5944a, roughness: 0.7, metalness: 0.5 });
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.03), this.plaqueMat);
    plaque.position.set(0, baseY + 1.28, 1.35);
    this.group.add(plaque);
  }

  animate(t: number): void {
    this.lampHalos.forEach((h, i) => {
      const s = 1.32 + Math.sin(t * 2.1 + i * 2.3) * 0.06;
      h.scale.set(s, s, 1);
    });
  }
}
