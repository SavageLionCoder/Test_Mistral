import * as THREE from 'three';
import { ArtLoader } from '../utils/ArtLoader';
import { GameRules } from '../core/GameRules';
import { makeGlowSprite } from './BuildingWorks';

export interface EvolutionBuildContext {
  /** Panneau du hall au rez-de-chaussée (panels[0]). */
  lobbyPanel: THREE.Mesh | null;
  totalW: number;
  topY: number;
  roomD: number;
}

const LEVELS = [1, 2, 3, 4, 5] as const;

const LEVEL_FRAME_COLORS: Record<number, { frame: number; cornice: number; brass: number; brassDim: number }> = {
  1: { frame: 0x1b2322, cornice: 0x2a3331, brass: 0x8a764d, brassDim: 0x6b5c3d },
  2: { frame: 0x203230, cornice: 0x344744, brass: 0xb5944a, brassDim: 0x8c7036 },
  3: { frame: 0x243635, cornice: 0x3b4f4c, brass: 0xcfa54a, brassDim: 0x9c7830 },
  4: { frame: 0x21403c, cornice: 0x435e58, brass: 0xe3bf68, brassDim: 0xb8933d },
  5: { frame: 0x1a3b37, cornice: 0x4c6e66, brass: 0xf4d884, brassDim: 0xd4ae50 }
};

/**
 * Gère les assets dédiés par niveau d'évolution de l'immeuble (1 à 5) :
 * - Hall d'entrée / loge (lobby_lvl1..5)
 * - Fronton / couronnement Art Déco en toiture (crown_lvl1..5)
 * - Patine des matériaux de façade et dorures (du niveau 1 Insalubre au niveau 5 Prestigieux).
 */
export class BuildingEvolution {
  readonly group = new THREE.Group();

  private lobbyMat: THREE.MeshBasicMaterial | null = null;
  private lobbyTexByLevel: (THREE.Texture | null)[] = [null, null, null, null, null];
  private crownTexByLevel: (THREE.Texture | null)[] = [null, null, null, null, null];
  private crownMat: THREE.MeshBasicMaterial | null = null;
  private crownMesh: THREE.Mesh | null = null;
  private crownGlow: THREE.Sprite | null = null;
  private currentLevel = 1;
  private nightFactor = 1;

  async build(ctx: EvolutionBuildContext): Promise<void> {
    this.lobbyMat = ctx.lobbyPanel ? (ctx.lobbyPanel.material as THREE.MeshBasicMaterial) : null;

    const [lobbies, crowns] = await Promise.all([
      Promise.all(LEVELS.map((l) => ArtLoader.texture(`lobby_lvl${l}`))),
      Promise.all(LEVELS.map((l) => ArtLoader.texture(`crown_lvl${l}`)))
    ]);
    this.lobbyTexByLevel = lobbies;
    this.crownTexByLevel = crowns;

    // Fronton architectural Art Déco posé sur la corniche haute (512x128 -> ratio 4:1)
    const crownW = ctx.totalW * 0.94;
    const crownH = crownW * 0.25;
    this.crownMat = new THREE.MeshBasicMaterial({
      map: this.crownTexByLevel[0],
      transparent: true,
      depthWrite: false
    });
    this.crownMesh = new THREE.Mesh(new THREE.PlaneGeometry(crownW, crownH), this.crownMat);
    this.crownMesh.position.set(0, ctx.topY + 0.12 + crownH / 2, ctx.roomD * 0.5 + 0.14);
    this.crownMesh.renderOrder = 7;
    this.group.add(this.crownMesh);

    // Halo doré discret derrière la flèche aux niveaux 4 et 5
    this.crownGlow = makeGlowSprite(245, 214, 128, 1.35, 0);
    this.crownGlow.position.set(0, ctx.topY + 0.18 + crownH * 0.55, ctx.roomD * 0.5 + 0.12);
    this.group.add(this.crownGlow);

    this.applyLevel(1);
  }

  /** Retourne la palette architecturale correspondant au niveau (1..5). */
  static paletteFor(level: number): { frame: number; cornice: number; brass: number; brassDim: number } {
    const clamped = GameRules.clampLevel(level);
    return LEVEL_FRAME_COLORS[clamped] ?? LEVEL_FRAME_COLORS[3];
  }

  /** Applique les textures et ornements propres au niveau d'évolution (1..5). */
  applyLevel(level: number): void {
    const clamped = GameRules.clampLevel(level);
    this.currentLevel = clamped;
    const idx = clamped - 1;

    const lobbyTex = this.lobbyTexByLevel[idx];
    if (this.lobbyMat && lobbyTex && this.lobbyMat.map !== lobbyTex) {
      this.lobbyMat.map = lobbyTex;
      this.lobbyMat.needsUpdate = true;
    }

    const crownTex = this.crownTexByLevel[idx];
    if (this.crownMat && crownTex && this.crownMat.map !== crownTex) {
      this.crownMat.map = crownTex;
      this.crownMat.needsUpdate = true;
    }

    this.refreshGlow();
  }

  setGlow(nightFactor: number): void {
    this.nightFactor = nightFactor;
    this.refreshGlow();
  }

  get level(): number {
    return this.currentLevel;
  }

  private refreshGlow(): void {
    if (!this.crownGlow) return;
    const base = this.currentLevel >= 5 ? 0.62 : this.currentLevel >= 4 ? 0.28 : 0;
    (this.crownGlow.material as THREE.SpriteMaterial).opacity = base * (0.25 + 0.75 * this.nightFactor);
  }
}
