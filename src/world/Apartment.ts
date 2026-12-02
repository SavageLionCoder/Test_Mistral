import * as THREE from 'three';
import { ArtLoader } from '../utils/ArtLoader';
import { Resident } from './Resident';
import { buildRoomInterior3D, resolveRoomKey, roomPaletteFor } from './RoomPresets';
import { MAT, parquetTexture, wallpaperTexture } from './WorldMaterials';
import type { BuildingTier, QuestData, ResidentData } from '../core/types';

export const ROOM_W = 1.78;
export const ROOM_H = 1.24;
/** Profondeur architecturale réelle de chaque appartement en vue en tranche 3D. */
export const ROOM_D = 1.38;

const ROOM_VARIANT_COUNT = 8;
/** Tous les 20 résidents (8 de base + 12 du pool) disposent d'un intérieur dédié. */
export const RESIDENT_ROOM_IDS = new Set([
  'mme_dubois', 'lucas', 'martin', 'karim', 'mamie', 'couple1a', 'celeste', 'leon',
  'nina', 'roger', 'sarah_jeune', 'enzo', 'paul', 'ines',
  'leroy', 'hugo', 'sofia', 'amandine', 'bruno', 'vandenberg'
]);
const RESIDENT_X_OFFSETS = [0.16, 0.06, -0.02, 0.08, -0.04, -0.10, 0.04, 0.14];

export type LifeState = 'sleep' | 'tired' | 'infested' | 'shady';

const lifeStateTexCache = new Map<LifeState, THREE.CanvasTexture>();

/** Badge d'état de vie vectoriel Art Déco (sans emoji OS) dessiné sur canvas. */
function makeLifeStateTex(state: LifeState): THREE.CanvasTexture {
  const cached = lifeStateTexCache.get(state);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    // Médaillon octogonal émaillé + bordure laiton
    const pts = [
      [38, 12], [90, 12], [116, 38], [116, 90],
      [90, 116], [38, 116], [12, 90], [12, 38]
    ];
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.fillStyle =
      state === 'sleep' ? '#162d47' : state === 'tired' ? '#7a222c' : state === 'infested' ? '#59421d' : '#1d2428';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#ebd083';
    ctx.stroke();

    ctx.strokeStyle = '#fbf6e9';
    ctx.fillStyle = '#fbf6e9';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (state === 'sleep') {
      // Croissant de lune Art Déco
      ctx.beginPath();
      ctx.arc(60, 64, 24, 0.35 * Math.PI, 1.65 * Math.PI);
      ctx.arc(74, 58, 20, 1.55 * Math.PI, 0.45 * Math.PI, true);
      ctx.closePath();
      ctx.fill();
    } else if (state === 'tired') {
      // Éclair de fatigue / tension
      ctx.beginPath();
      ctx.moveTo(72, 28);
      ctx.lineTo(44, 66);
      ctx.lineTo(64, 66);
      ctx.lineTo(56, 100);
      ctx.lineTo(86, 58);
      ctx.lineTo(66, 58);
      ctx.closePath();
      ctx.fill();
    } else if (state === 'infested') {
      // Triangle d'alerte sanitaire Art Déco avec point d'exclamation
      ctx.beginPath();
      ctx.moveTo(64, 28);
      ctx.lineTo(96, 92);
      ctx.lineTo(32, 92);
      ctx.closePath();
      ctx.stroke();
      ctx.fillRect(60, 50, 8, 22);
      ctx.fillRect(60, 78, 8, 8);
    } else {
      // Chapeau feutre & lunettes Art Déco (profil louche / shady)
      ctx.fillRect(32, 54, 64, 8);
      ctx.beginPath();
      ctx.moveTo(44, 54);
      ctx.lineTo(50, 34);
      ctx.lineTo(78, 34);
      ctx.lineTo(84, 54);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(48, 78, 11, 0, Math.PI * 2);
      ctx.arc(80, 78, 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(59, 78);
      ctx.lineTo(69, 78);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  lifeStateTexCache.set(state, tex);
  return tex;
}

function makeSoftGlowTex(r: number, g: number, b: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, `rgba(${r},${g},${b},0.55)`);
  grad.addColorStop(0.55, `rgba(${r},${g},${b},0.16)`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeMarkerFrameTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const r = 56;
  ctx.save();
  ctx.translate(64, 64);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#0c181d';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#f4c563';
  ctx.stroke();
  ctx.scale(0.84, 0.84);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#9d7122';
  ctx.stroke();
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class Apartment {
  group = new THREE.Group();
  hitbox!: THREE.Mesh;
  marker!: THREE.Sprite;
  private markerFrame!: THREE.Sprite;
  lifeSprite!: THREE.Sprite;
  residentObj: Resident | null = null;
  activeQuest: QuestData | null = null;
  criticality = 0;
  index: number;
  column: number;
  floor: number;
  resident: ResidentData | null;

  private pop = 0;
  private backMat!: THREE.MeshStandardMaterial;
  private sideMat!: THREE.MeshStandardMaterial;
  private floorMat!: THREE.MeshStandardMaterial;
  private darkCurtainMat!: THREE.MeshBasicMaterial;
  private warmOverlayMat!: THREE.MeshBasicMaterial;
  private questRimMat!: THREE.MeshBasicMaterial;
  private questRimGroup = new THREE.Group();
  private interiorGroup = new THREE.Group();
  private tier: BuildingTier = 1;
  private trust = 0;
  private dayTint = 1;
  private dayWeight = 1;
  private duskWeight = 0;
  private nightWeight = 0;
  private shadowAllowed = false;
  private locked = false;
  private vacantVisual = false;
  private windowPanes: THREE.MeshStandardMaterial[] = [];
  /** Chantier 06 — conflit non résolu (q.involves) : pouls doux de la fenêtre. */
  conflictActive = false;
  private paneBaseIntensity: number[] = [];
  private windowPos = new THREE.Vector3(0, 0.15, -ROOM_D * 0.5 + 0.14);
  private lampShades: THREE.MeshStandardMaterial[] = [];
  private lampPos: THREE.Vector3 | null = null;
  private roomLight!: THREE.SpotLight;
  private roomTarget = new THREE.Object3D();

  constructor(
    index: number,
    resident: ResidentData | null,
    pos: THREE.Vector3,
    column = 0,
    floor = 0
  ) {
    this.index = index;
    this.resident = resident;
    this.column = column;
    this.floor = floor;
    this.group.position.copy(pos);
  }

  private roomAssetName(res: ResidentData | null): string {
    if (res && RESIDENT_ROOM_IDS.has(res.id)) return 'room_' + res.id;
    return 'room_' + (this.index % ROOM_VARIANT_COUNT);
  }

  async init(): Promise<void> {
    const g = this.group;

    // Précharge l'asset référencé (maintient la compatibilité du cache & tests)
    await ArtLoader.texture(this.roomAssetName(this.resident));

    const key = resolveRoomKey(this.resident?.id ?? null, this.index);
    const pal = roomPaletteFor(key);

    // 1. Caisson architectural 3D profond (mur de fond tapissé, murs latéraux, parquet chevrons, plafond)
    this.backMat = new THREE.MeshStandardMaterial({
      map: wallpaperTexture(pal.wallTop, pal.wallBot, pal.motif, pal.motifHex),
      color: new THREE.Color(0xffffff),
      roughness: 0.78,
      metalness: 0.04
    });
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_H), this.backMat);
    backWall.position.set(0, 0, -ROOM_D * 0.5 + 0.01);
    backWall.receiveShadow = true;
    g.add(backWall);

    this.sideMat = new THREE.MeshStandardMaterial({ color: pal.sideHex, roughness: 0.82, metalness: 0.04 });
    const ceilMat = new THREE.MeshStandardMaterial({ color: 0x241a13, roughness: 0.88, metalness: 0.02 });
    const pTex = parquetTexture(pal.floorA, pal.floorB);
    pTex.repeat.set(3, 2);
    this.floorMat = new THREE.MeshStandardMaterial({ map: pTex, color: 0xffffff, roughness: 0.48, metalness: 0.05 });

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.05, ROOM_H, ROOM_D), this.sideMat);
    leftWall.position.set(-ROOM_W / 2 - 0.01, 0, 0);
    leftWall.receiveShadow = true;
    g.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.05, ROOM_H, ROOM_D), this.sideMat);
    rightWall.position.set(ROOM_W / 2 + 0.01, 0, 0);
    rightWall.receiveShadow = true;
    g.add(rightWall);

    const ceilPlane = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W + 0.04, 0.05, ROOM_D), ceilMat);
    ceilPlane.position.set(0, ROOM_H / 2 + 0.01, 0);
    g.add(ceilPlane);

    const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W + 0.04, 0.05, ROOM_D), this.floorMat);
    floorMesh.position.set(0, -ROOM_H / 2 - 0.01, 0);
    floorMesh.receiveShadow = true;
    g.add(floorMesh);

    // Plinthes et corniche laiton Art Déco en relief 3D
    const baseboard = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W - 0.02, 0.04, 0.03), MAT.brassDim());
    baseboard.position.set(0, -ROOM_H / 2 + 0.035, -ROOM_D * 0.5 + 0.025);
    g.add(baseboard);
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W - 0.02, 0.035, 0.035), MAT.brass());
    cornice.position.set(0, ROOM_H / 2 - 0.03, -ROOM_D * 0.5 + 0.025);
    g.add(cornice);

    // 2. Mobilier 3D sur mesure du résident
    this.rebuildInterior3D(key);
    g.add(this.interiorGroup);

    // 2b. Lumière locale (fenêtre le jour, lampe la nuit) avec ombres cohérentes
    this.roomLight = new THREE.SpotLight(0xffe0a8, 0, 4.2, Math.PI * 0.44, 0.68, 1.4);
    if (this.roomLight.shadow) {
      this.roomLight.shadow.mapSize.width = 256;
      this.roomLight.shadow.mapSize.height = 256;
      this.roomLight.shadow.camera.near = 0.12;
      this.roomLight.shadow.camera.far = 3.2;
      this.roomLight.shadow.bias = -0.002;
    }
    this.roomLight.target = this.roomTarget;
    g.add(this.roomLight, this.roomTarget);

    // 3. Halo chaud intérieur modulé par le cycle jour/nuit & la confiance
    this.warmOverlayMat = new THREE.MeshBasicMaterial({
      map: makeSoftGlowTex(255, 206, 112),
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const warmGlow = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W * 1.02, ROOM_H * 1.02), this.warmOverlayMat);
    warmGlow.position.set(0, 0.02, 0.42);
    warmGlow.renderOrder = 3;
    g.add(warmGlow);

    // Voile d'obscurcissement 3D pour appartement vacant / étage non débloqué
    this.darkCurtainMat = new THREE.MeshBasicMaterial({
      color: 0x05090a,
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    const darkPlane = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_H), this.darkCurtainMat);
    darkPlane.position.set(0, 0, ROOM_D * 0.5 - 0.02);
    darkPlane.renderOrder = 5;
    g.add(darkPlane);

    // 4. Bordure lumineuse de quête active
    this.questRimMat = new THREE.MeshBasicMaterial({
      color: 0xffc857,
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    const t = 0.045;
    const rimZ = ROOM_D * 0.5 + 0.03;
    const topBar = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, t), this.questRimMat);
    topBar.position.set(0, ROOM_H / 2 - t / 2, rimZ);
    const botBar = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, t), this.questRimMat);
    botBar.position.set(0, -ROOM_H / 2 + t / 2, rimZ);
    const leftBar = new THREE.Mesh(new THREE.PlaneGeometry(t, ROOM_H), this.questRimMat);
    leftBar.position.set(-ROOM_W / 2 + t / 2, 0, rimZ);
    const rightBar = new THREE.Mesh(new THREE.PlaneGeometry(t, ROOM_H), this.questRimMat);
    rightBar.position.set(ROOM_W / 2 - t / 2, 0, rimZ);
    this.questRimGroup.add(topBar, botBar, leftBar, rightBar);
    this.questRimGroup.renderOrder = 8;
    this.questRimGroup.visible = false;
    g.add(this.questRimGroup);

    // 5. Personnage 3D debout sur le parquet à l'avant-plan de la pièce
    if (this.resident) await this.mountResident(this.resident);

    // 6. Marqueur de quête (avec médaillon Art Déco contrasté derrière l'icône)
    const mx = this.column === 0 ? -0.42 : 0.42;
    this.markerFrame = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: makeMarkerFrameTex(), transparent: true, depthTest: false })
    );
    this.markerFrame.scale.set(0.62, 0.62, 1);
    this.markerFrame.position.set(mx, 0.36, ROOM_D * 0.5 + 0.07);
    this.markerFrame.renderOrder = 9;
    this.markerFrame.visible = false;
    g.add(this.markerFrame);

    this.marker = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false }));
    this.marker.scale.set(0.46, 0.46, 1);
    this.marker.position.set(mx, 0.36, ROOM_D * 0.5 + 0.08);
    this.marker.renderOrder = 10;
    this.marker.visible = false;
    g.add(this.marker);

    // 7. Badge d'état de vie vectoriel Art Déco
    this.lifeSprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false }));
    this.lifeSprite.scale.set(0.28, 0.28, 1);
    this.lifeSprite.position.set(this.column === 0 ? 0.62 : -0.62, 0.40, ROOM_D * 0.5 + 0.08);
    this.lifeSprite.renderOrder = 9;
    this.lifeSprite.visible = false;
    g.add(this.lifeSprite);

    // 8. Hitbox tactile / souris alignée sur la face avant de la tranche
    this.hitbox = new THREE.Mesh(
      new THREE.PlaneGeometry(ROOM_W, ROOM_H),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.hitbox.position.z = ROOM_D * 0.5 + 0.05;
    this.hitbox.userData = { apartment: this };
    g.add(this.hitbox);
  }

  private rebuildInterior3D(key: string): void {
    while (this.interiorGroup.children.length > 0) {
      this.interiorGroup.remove(this.interiorGroup.children[0]);
    }
    this.windowPanes = [];
    this.lampShades = [];
    this.lampPos = null;
    this.windowPos.set(0, 0.15, -ROOM_D * 0.5 + 0.14);
    const built = buildRoomInterior3D(key, ROOM_H, ROOM_D);
    built.traverse((obj) => {
      const ud = obj.userData as {
        windowPaneMat?: THREE.MeshStandardMaterial;
        windowPos?: THREE.Vector3;
        lampShadeMat?: THREE.MeshStandardMaterial;
        lampPos?: THREE.Vector3;
      };
      if (ud.windowPaneMat) this.windowPanes.push(ud.windowPaneMat);
      if (ud.windowPos) this.windowPos.copy(ud.windowPos);
      if (ud.lampShadeMat) this.lampShades.push(ud.lampShadeMat);
      if (ud.lampPos && !this.lampPos) this.lampPos = ud.lampPos.clone();
    });
    this.interiorGroup.add(built);
  }

  private async mountResident(res: ResidentData): Promise<void> {
    this.residentObj = new Resident(res);
    await this.residentObj.init();
    const xOff = RESIDENT_X_OFFSETS[this.index % RESIDENT_X_OFFSETS.length];
    this.residentObj.group.position.set(xOff, -ROOM_H / 2 + 0.02, 0.22);
    this.residentObj.setBaseY(-ROOM_H / 2 + 0.02);
    this.group.add(this.residentObj.group);
  }

  /** Remplace le résident, met à jour le mobilier 3D et le papier peint de l'appartement. */
  async setResident(res: ResidentData | null): Promise<void> {
    if (this.residentObj) {
      this.group.remove(this.residentObj.group);
      this.residentObj = null;
    }
    this.resident = res;
    await ArtLoader.texture(this.roomAssetName(res));
    if (this.backMat) {
      const key = res ? resolveRoomKey(res.id, this.index) : 'vacant';
      const pal = roomPaletteFor(key);
      this.backMat.map = wallpaperTexture(pal.wallTop, pal.wallBot, pal.motif, pal.motifHex);
      this.backMat.needsUpdate = true;
      this.sideMat.color.setHex(pal.sideHex);
      const pTex = parquetTexture(pal.floorA, pal.floorB);
      pTex.repeat.set(3, 2);
      this.floorMat.map = pTex;
      this.floorMat.needsUpdate = true;
      this.rebuildInterior3D(key);
    }
    if (res) await this.mountResident(res);
  }

  setResidentPresent(present: boolean): void {
    if (this.residentObj) this.residentObj.group.visible = present;
  }

  setLifeState(state: LifeState | null): void {
    if (!this.lifeSprite) return;
    if (!state) {
      this.lifeSprite.visible = false;
      return;
    }
    const mat = this.lifeSprite.material as THREE.SpriteMaterial;
    mat.map = makeLifeStateTex(state);
    mat.needsUpdate = true;
    this.lifeSprite.visible = true;
  }

  getBubbleAnchorWorld(): THREE.Vector3 {
    const outDir = this.column === 0 ? -1 : 1;
    return new THREE.Vector3(
      this.group.position.x + outDir * ROOM_W * 0.48,
      this.group.position.y + ROOM_H * 0.18,
      this.group.position.z + ROOM_D * 0.5 + 0.1
    );
  }

  async setQuest(q: QuestData | null): Promise<void> {
    this.activeQuest = q;
    this.criticality = 0;
    if (!q) {
      this.marker.visible = false;
      this.markerFrame.visible = false;
      this.questRimGroup.visible = false;
      this.residentObj?.setMood('neutral');
      return;
    }
    const tex = await ArtLoader.texture('marker_' + (q.marker ?? q.id));
    const mat = this.marker.material as THREE.SpriteMaterial;
    mat.map = tex;
    mat.needsUpdate = true;
    this.marker.visible = true;
    this.markerFrame.visible = true;
    this.questRimGroup.visible = true;
    this.questRimMat.color.setHex(q.mystery ? 0xff9f1c : 0xffc857);
    this.pop = 1;
    this.residentObj?.setMood('angry');
  }

  setEvolution(tier: BuildingTier, trust: number): void {
    this.tier = tier;
    this.trust = trust;
    this.residentObj?.setTrust(trust);
    this.refreshLighting();
  }

  setCycleLighting(
    glowFactor: number,
    day = Math.max(0, 1 - glowFactor),
    dusk = 0,
    night = glowFactor
  ): void {
    this.dayTint = 1 - glowFactor * 0.10;
    this.dayWeight = day;
    this.duskWeight = dusk;
    this.nightWeight = night;
    this.refreshLighting();
  }

  setShadowCasting(allowed: boolean): void {
    this.shadowAllowed = allowed;
    this.refreshLighting();
  }

  isShadowCandidate(): boolean {
    return !this.locked && !this.vacantVisual;
  }

  setLocked(v: boolean): void {
    this.locked = v;
    this.refreshLighting();
  }

  setVacantVisual(v: boolean): void {
    this.vacantVisual = v;
    this.refreshLighting();
  }

  private refreshLighting(): void {
    if (!this.backMat || !this.warmOverlayMat) return;
    this.paneBaseIntensity = this.windowPanes.map((pane) => pane.emissiveIntensity);
    const wDay = this.dayWeight;
    const wDusk = this.duskWeight;
    const wNight = this.nightWeight;

    if (this.locked || this.vacantVisual) {
      this.backMat.color.setRGB(0.05, 0.06, 0.06);
      this.warmOverlayMat.opacity = 0;
      if (this.darkCurtainMat) this.darkCurtainMat.opacity = 0.86;
      for (const pane of this.windowPanes) {
        pane.color.setRGB(0.03 + 0.24 * wDay + 0.18 * wDusk, 0.06 + 0.34 * wDay + 0.14 * wDusk, 0.10 + 0.44 * wDay + 0.12 * wDusk);
        pane.emissive.setRGB(0.02 + 0.14 * wDay, 0.04 + 0.22 * wDay, 0.07 + 0.30 * wDay);
        pane.emissiveIntensity = 0.15 + 0.22 * wDay;
      }
      for (const shade of this.lampShades) shade.emissiveIntensity = 0.04;
      if (this.roomLight) {
        this.roomLight.intensity = 0;
        this.roomLight.castShadow = false;
      }
      return;
    }

    if (this.darkCurtainMat) this.darkCurtainMat.opacity = 0;
    const base =
      this.tier === 0 ? 0.72 : this.tier === 1 ? 0.94 : this.tier === 2 ? 1.02 : 1.08;
    const trustBoost = Math.max(-0.12, Math.min(0.08, this.trust * 0.03));
    const bright = Math.min(1.12, (base + trustBoost) * this.dayTint);
    this.backMat.color.setRGB(bright, bright * 0.98, bright * 0.95);

    const warmBase = this.tier === 0 ? 0.05 : this.tier >= 3 ? 0.30 : 0.18;
    const nightBoost = (1 - this.dayTint) * 1.4;
    this.warmOverlayMat.opacity = Math.min(0.42, warmBase + Math.max(0, this.trust) * 0.035 + nightBoost);

    // Fenêtres : ciel lumineux le jour, doré-corail au crépuscule, bleu nuit profond la nuit
    for (const pane of this.windowPanes) {
      pane.color.setRGB(
        0.62 * wDay + 0.96 * wDusk + 0.06 * wNight,
        0.83 * wDay + 0.66 * wDusk + 0.13 * wNight,
        1.00 * wDay + 0.39 * wDusk + 0.22 * wNight
      );
      pane.emissive.setRGB(
        0.40 * wDay + 0.90 * wDusk + 0.04 * wNight,
        0.71 * wDay + 0.50 * wDusk + 0.09 * wNight,
        0.97 * wDay + 0.27 * wDusk + 0.16 * wNight
      );
      pane.emissiveIntensity = 0.72 * wDay + 0.58 * wDusk + 0.28 * wNight;
    }

    // Lampes : douces le jour, chaleureusement allumées au crépuscule et la nuit
    const lampStrength = Math.min(1, wNight + wDusk * 0.72);
    for (const shade of this.lampShades) {
      shade.emissiveIntensity = 0.12 + lampStrength * 0.78;
    }

    // Lumière locale & ombre cohérente : depuis la fenêtre le jour, depuis la lampe la nuit
    const useLamp = Boolean(this.lampPos) && (wNight + wDusk * 0.5 >= 0.45);
    const src = useLamp && this.lampPos ? this.lampPos : this.windowPos;
    const lightStrength = useLamp
      ? Math.min(1, wNight + wDusk * 0.75)
      : Math.min(1, wDay + wDusk * 0.65);

    if (this.roomLight) {
      this.roomLight.position.set(src.x, src.y, useLamp ? src.z : src.z + 0.04);
      this.roomTarget.position.set(
        useLamp ? src.x * 0.35 : 0,
        -ROOM_H / 2 + 0.04,
        useLamp ? 0.16 : 0.28
      );
      if (useLamp) {
        this.roomLight.color.setHex(0xffc16e);
        this.roomLight.intensity = 1.25 * lightStrength * (this.tier === 0 ? 0.75 : 1);
      } else {
        this.roomLight.color.setRGB(
          0.88 * wDay + 0.97 * wDusk + 0.45 * wNight,
          0.95 * wDay + 0.73 * wDusk + 0.58 * wNight,
          1.00 * wDay + 0.42 * wDusk + 0.78 * wNight
        );
        this.roomLight.intensity = 1.15 * lightStrength;
      }
      this.roomLight.castShadow = this.shadowAllowed && this.roomLight.intensity > 0.15;
    }

    this.residentObj?.setLightDirection(src.x, src.y, src.z, lightStrength);
  }

  /** Chantier 06 — active/désactive le pouls lumineux de la fenêtre pendant une dispute. */
  setConflictActive(v: boolean): void {
    this.conflictActive = v;
    if (!v) {
      this.windowPanes.forEach((pane, i) => {
        pane.emissiveIntensity = this.paneBaseIntensity[i] ?? pane.emissiveIntensity;
      });
    }
  }

  tickCriticality(dt: number): void {
    if (!this.activeQuest) return;
    this.criticality = Math.min(1, this.criticality + dt / 55);
    if (this.criticality > 0.7 && !this.activeQuest.mystery) {
      this.questRimMat.color.setHex(0xff5252);
    }
  }

  animate(t: number, dt = 0.016): void {
    if (this.marker.visible) {
      this.pop = Math.max(0, this.pop - 0.05);
      const pulse = 1 + Math.sin(t * (4 + this.criticality * 6)) * 0.09 + this.pop * 0.45;
      const s = 0.46 * pulse;
      const fs = 0.64 * pulse;
      const py = 0.36 + Math.sin(t * 3 + this.index) * 0.04;
      this.marker.scale.set(s, s, 1);
      this.marker.position.y = py;
      this.markerFrame.scale.set(fs, fs, 1);
      this.markerFrame.position.y = py;
      this.questRimMat.opacity = 0.35 + (Math.sin(t * (3.5 + this.criticality * 6)) * 0.5 + 0.5) * 0.45;
    }
    if (this.conflictActive) {
      const k = 1 + Math.sin(t * 2) * 0.18;
      this.windowPanes.forEach((pane, i) => {
        pane.emissiveIntensity = (this.paneBaseIntensity[i] ?? pane.emissiveIntensity) * k;
      });
    }
    this.residentObj?.animate(t, dt);
  }
}
