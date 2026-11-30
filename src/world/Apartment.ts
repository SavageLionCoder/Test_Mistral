import * as THREE from 'three';
import { ArtLoader } from '../utils/ArtLoader';
import { Resident } from './Resident';
import type { BuildingTier, QuestData, ResidentData } from '../core/types';

export const ROOM_W = 1.78;
export const ROOM_H = 1.24;
export const ROOM_D = 0.56;

const ROOM_VARIANT_COUNT = 8;
/** Tous les 20 résidents (8 de base + 12 du pool) disposent d'un intérieur dédié room_<id>.png. */
export const RESIDENT_ROOM_IDS = new Set([
  'mme_dubois', 'lucas', 'martin', 'karim', 'mamie', 'couple1a', 'celeste', 'leon',
  'nina', 'roger', 'sarah_jeune', 'enzo', 'paul', 'ines',
  'leroy', 'hugo', 'sofia', 'amandine', 'bruno', 'vandenberg'
]);
// Slight horizontal offset per room so each character stands naturally in open floor space
const RESIDENT_X_OFFSETS = [0.08, -0.02, 0.0, 0.08, 0.02, 0.0, -0.06, 0.08];

export type LifeState = 'sleep' | 'tired' | 'infested' | 'shady';

const LIFE_STATE_EMOJI: Record<LifeState, string> = { sleep: '💤', tired: '😠', infested: '🐀', shady: '🕶️' };
const lifeStateTexCache = new Map<LifeState, THREE.CanvasTexture>();

/** Icône d'état de vie (simulateur) dessinée en emoji sur canvas, mise en cache par état. */
function makeLifeStateTex(state: LifeState): THREE.CanvasTexture {
  const cached = lifeStateTexCache.get(state);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.font = '84px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(LIFE_STATE_EMOJI[state], 64, 70);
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
  grad.addColorStop(0, `rgba(${r},${g},${b},0.65)`);
  grad.addColorStop(0.55, `rgba(${r},${g},${b},0.20)`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class Apartment {
  group = new THREE.Group();
  hitbox!: THREE.Mesh;
  marker!: THREE.Sprite;
  lifeSprite!: THREE.Sprite;
  residentObj: Resident | null = null;
  activeQuest: QuestData | null = null;
  criticality = 0;
  index: number;
  column: number;
  floor: number;
  resident: ResidentData | null;

  private pop = 0;
  private backMat!: THREE.MeshBasicMaterial;
  private warmOverlayMat!: THREE.MeshBasicMaterial;
  private questRimMat!: THREE.MeshBasicMaterial;
  private questRimGroup = new THREE.Group();
  private tier: BuildingTier = 1;
  private trust = 0;
  private dayTint = 1;
  /** étage verrouillé (niveau de l'immeuble insuffisant) -> rendu noir */
  private locked = false;
  /** appartement inoccupé (vacant) -> rendu noir */
  private vacantVisual = false;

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

    // 1. Art Deco illustrated room interior backdrop (bespoke per resident when available)
    const roomIdx = this.index % ROOM_VARIANT_COUNT;
    const roomTex = await ArtLoader.texture(this.roomAssetName(this.resident));
    this.backMat = new THREE.MeshBasicMaterial({ map: roomTex, color: new THREE.Color(0xffffff) });
    const backPlane = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_H), this.backMat);
    backPlane.position.set(0, 0, -ROOM_D * 0.5);
    backPlane.renderOrder = 1;
    g.add(backPlane);

    // 2. Subtle warm brass-lamp glow overlay inside room (modulated by evolution & trust)
    this.warmOverlayMat = new THREE.MeshBasicMaterial({
      map: makeSoftGlowTex(255, 206, 110),
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const warmGlow = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W * 1.05, ROOM_H * 1.05), this.warmOverlayMat);
    warmGlow.position.set(0, 0.04, -ROOM_D * 0.45);
    warmGlow.renderOrder = 2;
    g.add(warmGlow);

    // 3. Recessed Art Deco interior cutaway walls (dark emerald-bronze & warm walnut)
    const sideMat = new THREE.MeshLambertMaterial({ color: 0x22302d });
    const ceilMat = new THREE.MeshLambertMaterial({ color: 0x192321 });
    const floorMat = new THREE.MeshLambertMaterial({ color: 0x4d311c });

    const leftInner = new THREE.Mesh(new THREE.BoxGeometry(0.06, ROOM_H, ROOM_D), sideMat);
    leftInner.position.set(-ROOM_W / 2 - 0.02, 0, 0);
    g.add(leftInner);

    const rightInner = new THREE.Mesh(new THREE.BoxGeometry(0.06, ROOM_H, ROOM_D), sideMat);
    rightInner.position.set(ROOM_W / 2 + 0.02, 0, 0);
    g.add(rightInner);

    const ceilInner = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W + 0.08, 0.06, ROOM_D), ceilMat);
    ceilInner.position.set(0, ROOM_H / 2 + 0.02, 0);
    g.add(ceilInner);

    const floorInner = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W + 0.08, 0.06, ROOM_D), floorMat);
    floorInner.position.set(0, -ROOM_H / 2 - 0.02, 0);
    g.add(floorInner);

    // 4. Active quest subtle glowing inner border (invisible until quest active)
    this.questRimMat = new THREE.MeshBasicMaterial({
      color: 0xffc857,
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    const t = 0.045;
    const topBar = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, t), this.questRimMat);
    topBar.position.set(0, ROOM_H / 2 - t / 2, 0.14);
    const botBar = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, t), this.questRimMat);
    botBar.position.set(0, -ROOM_H / 2 + t / 2, 0.14);
    const lBar = new THREE.Mesh(new THREE.PlaneGeometry(t, ROOM_H), this.questRimMat);
    lBar.position.set(-ROOM_W / 2 + t / 2, 0, 0.14);
    const rBar = new THREE.Mesh(new THREE.PlaneGeometry(t, ROOM_H), this.questRimMat);
    rBar.position.set(ROOM_W / 2 - t / 2, 0, 0.14);
    for (const b of [topBar, botBar, lBar, rBar]) {
      b.renderOrder = 6;
      this.questRimGroup.add(b);
    }
    this.questRimGroup.visible = false;
    g.add(this.questRimGroup);

    // 5. Transparent clickable hitbox
    this.hitbox = new THREE.Mesh(
      new THREE.BoxGeometry(ROOM_W + 0.08, ROOM_H + 0.08, 0.8),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    this.hitbox.position.z = 0.15;
    g.add(this.hitbox);

    // 6. Resident standing inside the room on the floor
    if (this.resident) {
      this.residentObj = new Resident(this.resident);
      await this.residentObj.init();
      const xOff = RESIDENT_X_OFFSETS[roomIdx] ?? 0;
      this.residentObj.group.position.set(xOff, 0, 0.02);
      this.residentObj.setBaseY(-ROOM_H / 2 + 0.05);
      g.add(this.residentObj.group);
    }

    // 7. Glossy 3D Quest Marker Sprite (pinned cleanly at outer upper corner)
    this.marker = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false }));
    this.marker.scale.set(0.46, 0.46, 1);
    const cornerX = this.column === 0 ? -ROOM_W * 0.36 : ROOM_W * 0.36;
    this.marker.position.set(cornerX, ROOM_H * 0.34, 0.38);
    this.marker.renderOrder = 12;
    this.marker.visible = false;
    g.add(this.marker);

    // 8. Life-state icon (LifeSimSystem) : coin opposé au marqueur de quête
    this.lifeSprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false }));
    this.lifeSprite.scale.set(0.3, 0.3, 1);
    const lifeCornerX = this.column === 0 ? ROOM_W * 0.36 : -ROOM_W * 0.36;
    this.lifeSprite.position.set(lifeCornerX, ROOM_H * 0.34, 0.38);
    this.lifeSprite.renderOrder = 12;
    this.lifeSprite.visible = false;
    g.add(this.lifeSprite);

    this.applyLighting();
  }

  /** Icône 3D d'état de vie au-dessus de l'appartement (null = aucune). */
  setLifeState(state: LifeState | null): void {
    if (!this.lifeSprite) return;
    if (!state) {
      this.lifeSprite.visible = false;
      return;
    }
    const mat = this.lifeSprite.material as THREE.SpriteMaterial;
    mat.map = makeLifeStateTex(state);
    mat.color.setRGB(1, 1, 1);
    mat.needsUpdate = true;
    this.lifeSprite.visible = true;
  }

  getBubbleAnchorWorld(): THREE.Vector3 {
    const outDir = this.column === 0 ? -1 : 1;
    const world = new THREE.Vector3(outDir * (ROOM_W * 0.56), ROOM_H * 0.18, 0.4);
    this.group.localToWorld(world);
    return world;
  }

  setEvolution(tier: BuildingTier, trust: number): void {
    this.tier = tier;
    this.trust = trust;
    this.residentObj?.setTrust(trust);
    this.applyLighting();
  }

  setResidentPresent(present: boolean): void {
    if (this.residentObj) this.residentObj.group.visible = present;
  }

  /** Étage verrouillé : l'appartement est rendu noir (non débloqué par le niveau de l'immeuble). */
  setLocked(locked: boolean): void {
    this.locked = locked;
    this.applyLighting();
  }

  /** Appartement inoccupé (vacant) : rendu noir. */
  setVacantVisual(vacant: boolean): void {
    this.vacantVisual = vacant;
    this.applyLighting();
  }

  /** Installe/retire le résident 3D (emménagement d'un nouvel étage débloqué ou arrivée du pool). */
  async setResident(resident: ResidentData | null): Promise<void> {
    this.resident = resident;
    if (this.backMat) {
      try {
        this.backMat.map = await ArtLoader.texture(this.roomAssetName(resident));
        this.backMat.needsUpdate = true;
      } catch {
        // Fallback silencieux si texture indisponible
      }
    }
    if (this.residentObj && (!resident || this.residentObj.data.id !== resident.id)) {
      this.group.remove(this.residentObj.group);
      this.residentObj = null;
    }
    if (resident && !this.residentObj) {
      this.residentObj = new Resident(resident);
      await this.residentObj.init();
      const roomIdx = this.index % ROOM_VARIANT_COUNT;
      const xOff = RESIDENT_X_OFFSETS[roomIdx] ?? 0;
      this.residentObj.group.position.set(xOff, 0, 0.02);
      this.residentObj.setBaseY(-ROOM_H / 2 + 0.05);
      this.group.add(this.residentObj.group);
    }
    this.applyLighting();
  }

  setCycleLighting(nightFactor: number): void {
    this.dayTint = 1.06 - nightFactor * 0.06;
    this.applyLighting(nightFactor);
  }

  private applyLighting(nightFactor = 1): void {
    if (!this.backMat) return;
    // Appartement inoccupé ou étage verrouillé : rendu noir
    if (this.locked || this.vacantVisual) {
      this.backMat.color.setRGB(0.03, 0.035, 0.055);
      this.warmOverlayMat.opacity = 0;
      return;
    }
    // Tier 0 dims rooms slightly; Tier 2-3 & high trust warm and brighten rooms!
    const tierMul = this.tier === 0 ? 0.8 : this.tier === 1 ? 0.98 : this.tier === 2 ? 1.03 : 1.08;
    const trustMul = 1 + this.trust * 0.03;
    const v = Math.min(1.14, Math.max(0.72, tierMul * trustMul * this.dayTint));
    // Cooler/brighter crisp light by day, richer golden amber glow at night
    const blueTint = this.tier === 0 ? 1.02 : 0.93 + (1 - nightFactor) * 0.08;
    this.backMat.color.setRGB(v, v * 0.99, v * blueTint);
    const baseWarm = this.tier === 0 ? 0.06 : Math.min(0.44, 0.18 + this.tier * 0.05 + Math.max(0, this.trust) * 0.035);
    this.warmOverlayMat.opacity = baseWarm * (0.35 + nightFactor * 0.65);
  }

  async setQuest(q: QuestData | null): Promise<void> {
    this.activeQuest = q;
    this.criticality = 0;
    if (q) {
      let tex: THREE.Texture;
      try {
        tex = await ArtLoader.texture('marker_' + (q.marker ?? q.id));
      } catch {
        tex = await ArtLoader.texture('marker_dispute');
      }
      const mat = this.marker.material as THREE.SpriteMaterial;
      mat.map = tex;
      mat.color.setRGB(1, 1, 1);
      mat.needsUpdate = true;
      this.marker.visible = true;
      this.marker.scale.set(0.46, 0.46, 1);
      this.questRimGroup.visible = true;
      this.questRimMat.color.setHex(q.mystery ? 0xff9f1c : 0xffd166);
      this.pop = 1;
    } else {
      this.marker.visible = false;
      this.questRimGroup.visible = false;
    }
  }

  tickCriticality(dt: number): void {
    this.pop = Math.max(0, this.pop - dt * 2.5);
    if (!this.activeQuest) return;
    this.criticality = Math.min(1, this.criticality + dt / 25);
    const base = 0.44 + this.criticality * 0.16;
    const s = base * (1 + this.pop * 0.45);
    this.marker.scale.set(s, s, 1);
    const mat = this.marker.material as THREE.SpriteMaterial;
    if (this.criticality > 0.7) {
      mat.color.setRGB(1, 0.45, 0.4);
      this.questRimMat.color.setHex(0xff5252);
    } else {
      mat.color.setRGB(1, 1, 1);
      this.questRimMat.color.setHex(this.activeQuest.mystery ? 0xff9f1c : 0xffd166);
    }
  }

  animate(t: number, dt = 0.016): void {
    this.residentObj?.update(t, dt);
    if (this.activeQuest && this.questRimGroup.visible) {
      const speed = this.criticality > 0.7 ? 7 : 3.2;
      this.questRimMat.opacity = 0.35 + (Math.sin(t * speed) * 0.5 + 0.5) * 0.45;
      const cornerX = this.column === 0 ? -ROOM_W * 0.36 : ROOM_W * 0.36;
      this.marker.position.set(cornerX, ROOM_H * 0.34 + Math.sin(t * 3 + this.index) * 0.04, 0.38);
    }
  }
}
