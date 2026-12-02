import * as THREE from 'three';
import { ArtLoader } from '../utils/ArtLoader';
import { GameRules } from '../core/GameRules';
import { makeGlowSprite } from './BuildingWorks';
import { MAT, pbrMat } from './WorldMaterials';

export interface EvolutionBuildContext {
  lobbyPanel: THREE.Mesh | null;
  totalW: number;
  topY: number;
  baseY: number;
  slabT: number;
  stairX: number;
  hallW: number;
  roomD: number;
}

const LEVELS = [1, 2, 3, 4, 5] as const;

const LEVEL_FRAME_COLORS: Record<number, { frame: number; cornice: number; brass: number; brassDim: number }> = {
  1: { frame: 0x1b2423, cornice: 0x2b3533, brass: 0x8a764d, brassDim: 0x6b5c3d },
  2: { frame: 0x203230, cornice: 0x354946, brass: 0xb5944a, brassDim: 0x8c7036 },
  3: { frame: 0x223836, cornice: 0x3d524e, brass: 0xcfa54a, brassDim: 0x9c7830 },
  4: { frame: 0x1e403c, cornice: 0x45605a, brass: 0xe3bf68, brassDim: 0xb8933d },
  5: { frame: 0x173a36, cornice: 0x4f736a, brass: 0xf4d884, brassDim: 0xd4ae50 }
};

/**
 * Gère les évolutions 3D et textures dédiées par niveau de l'immeuble (1 à 5) :
 * - Hall d'entrée / loge (lobby_lvl1..5 + tapis rubis 3D aux niveaux 4–5)
 * - Couronnements Art Déco 3D en toiture par niveau (1..5) + crown_lvl1..5
 * - Patine des matériaux PBR de façade et dorures laiton.
 */
export class BuildingEvolution {
  readonly group = new THREE.Group();

  /** Chantier 18 — patine vs éclat de la façade (groupes préalloués, bascule sans allocation). */
  private patinaGroup = new THREE.Group();
  private shineGroup = new THREE.Group();
  private cleanlinessStateNow: 'patina' | 'neutral' | 'shine' = 'neutral';

  setCleanliness(avg: number): void {
    this.cleanlinessStateNow = avg < 50 ? 'patina' : avg >= 80 ? 'shine' : 'neutral';
    this.patinaGroup.visible = this.cleanlinessStateNow === 'patina';
    this.shineGroup.visible = this.cleanlinessStateNow === 'shine';
    if (this.crownGlow) (this.crownGlow.material as THREE.SpriteMaterial).opacity = this.shineGroup.visible ? 0.95 : 0.5;
  }

  cleanlinessState(): 'patina' | 'neutral' | 'shine' {
    return this.cleanlinessStateNow;
  }

  private lobbyMat: THREE.MeshBasicMaterial | null = null;
  private lobbyTexByLevel: (THREE.Texture | null)[] = [null, null, null, null, null];
  private crownTexByLevel: (THREE.Texture | null)[] = [null, null, null, null, null];
  private crown3DGroups: THREE.Group[] = [];
  private carpetRunner: THREE.Mesh | null = null;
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

    // 5 couronnements Art Déco sculptés en vraie 3D sur la corniche haute
    for (const lvl of LEVELS) {
      const g = this.buildCrown3D(lvl, ctx.totalW, ctx.topY, ctx.roomD);
      this.crown3DGroups.push(g);
      this.group.add(g);
    }

    // Tapis d'apparat rubis & galon or dans le hall 3D (niveaux 4 et 5)
    this.carpetRunner = new THREE.Mesh(
      new THREE.BoxGeometry(ctx.hallW * 0.48, 0.018, ctx.roomD * 0.92),
      MAT.crimson()
    );
    this.carpetRunner.position.set(ctx.stairX - ctx.hallW * 0.14, ctx.baseY + ctx.slabT + 0.014, 0.05);
    this.group.add(this.carpetRunner);

    // Halo doré discret derrière la flèche aux niveaux 4 et 5
    this.crownGlow = makeGlowSprite(245, 214, 128, 1.55, 0);
    this.crownGlow.position.set(0, ctx.topY + 0.62, 0.18);
    this.group.add(this.crownGlow);

    // Chantier 18 — patine (décals d’humidité ternis) et éclat (filets dorés laiton).
    for (let i = 0; i < 3; i++) {
      const decal = new THREE.Mesh(
        new THREE.PlaneGeometry(0.5, 0.9),
        new THREE.MeshStandardMaterial({ color: 0x22291f, transparent: true, opacity: 0.35, roughness: 1 })
      );
      decal.position.set(-ctx.totalW / 2 + 0.6 + (i * (ctx.totalW - 1.2)) / 2, ctx.baseY + 1.3 + (i % 2) * 1.7, ctx.roomD / 2 + 0.015);
      this.patinaGroup.add(decal);
    }
    for (let i = 0; i < 2; i++) {
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(ctx.totalW * 0.88, 0.028, 0.028),
        new THREE.MeshStandardMaterial({ color: 0xf4d884, roughness: 0.2, metalness: 0.85 })
      );
      trim.position.set(0, ctx.topY - 0.4 - i * 1.7, ctx.roomD / 2 + 0.02);
      this.shineGroup.add(trim);
    }
    this.patinaGroup.visible = false;
    this.shineGroup.visible = false;
    this.group.add(this.patinaGroup, this.shineGroup);

    this.applyLevel(1);
  }

  private buildCrown3D(lvl: number, totalW: number, topY: number, roomD: number): THREE.Group {
    const g = new THREE.Group();
    const stone = pbrMat(LEVEL_FRAME_COLORS[lvl].frame, { roughness: 0.72, metalness: 0.1 });
    const brass = lvl >= 4 ? MAT.brassBright() : lvl >= 2 ? MAT.brass() : MAT.brassDim();
    const d = Math.min(0.42, roomD * 0.34);

    if (lvl === 1) {
      // Niveau 1 Insalubre : muret usé & souche de cheminée penchée
      const wall = new THREE.Mesh(new THREE.BoxGeometry(totalW * 0.44, 0.16, d), stone);
      wall.position.set(0, topY + 0.20, 0.12);
      const chim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.22), pbrMat(0x242a29, { roughness: 0.9 }));
      chim.position.set(-0.42, topY + 0.36, 0.12);
      chim.rotation.z = 0.06;
      g.add(wall, chim);
    } else if (lvl === 2) {
      // Niveau 2 En ordre : parapet nettoyé + corniche bronze
      const p1 = new THREE.Mesh(new THREE.BoxGeometry(totalW * 0.56, 0.20, d), stone);
      p1.position.set(0, topY + 0.22, 0.12);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(totalW * 0.58, 0.04, d + 0.04), brass);
      cap.position.set(0, topY + 0.33, 0.12);
      g.add(p1, cap);
    } else if (lvl === 3) {
      // Niveau 3 Confortable : ziggourat Art Déco à 3 gradins + losange laiton
      const tiers = [
        { w: totalW * 0.66, h: 0.18, y: 0.21 },
        { w: totalW * 0.40, h: 0.18, y: 0.39 },
        { w: totalW * 0.20, h: 0.15, y: 0.55 }
      ];
      for (const t of tiers) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, d), stone);
        m.position.set(0, topY + t.y, 0.12);
        m.castShadow = true;
        const trim = new THREE.Mesh(new THREE.BoxGeometry(t.w + 0.03, 0.025, d + 0.03), brass);
        trim.position.set(0, topY + t.y + t.h / 2, 0.12);
        g.add(m, trim);
      }
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), brass);
      gem.position.set(0, topY + 0.72, 0.14);
      g.add(gem);
    } else {
      // Niveaux 4 & 5 : grand fronton Art Déco sculpté avec pinacles obélisques & flèche dorée
      const tiers = lvl === 5
        ? [
            { w: totalW * 0.84, h: 0.20, y: 0.22 },
            { w: totalW * 0.58, h: 0.20, y: 0.42 },
            { w: totalW * 0.34, h: 0.18, y: 0.61 },
            { w: totalW * 0.16, h: 0.16, y: 0.78 }
          ]
        : [
            { w: totalW * 0.76, h: 0.20, y: 0.22 },
            { w: totalW * 0.48, h: 0.20, y: 0.42 },
            { w: totalW * 0.24, h: 0.18, y: 0.61 }
          ];
      for (const t of tiers) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, d), stone);
        m.position.set(0, topY + t.y, 0.12);
        m.castShadow = true;
        const trim = new THREE.Mesh(new THREE.BoxGeometry(t.w + 0.04, 0.03, d + 0.04), brass);
        trim.position.set(0, topY + t.y + t.h / 2, 0.12);
        g.add(m, trim);
      }
      // Flèche centrale pyramidale dorée
      const topH = lvl === 5 ? 0.86 : 0.70;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.11, lvl === 5 ? 0.28 : 0.20, 4), brass);
      spire.rotation.y = Math.PI / 4;
      spire.position.set(0, topY + topH + (lvl === 5 ? 0.14 : 0.10), 0.12);
      g.add(spire);

      // Pinacles obélisques latéraux
      const finXs = lvl === 5 ? [-totalW * 0.36, -totalW * 0.22, totalW * 0.22, totalW * 0.36] : [-totalW * 0.32, totalW * 0.32];
      for (const fx of finXs) {
        const ob = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.22, 4), brass);
        ob.rotation.y = Math.PI / 4;
        ob.position.set(fx, topY + (Math.abs(fx) < totalW * 0.28 ? 0.62 : 0.43), 0.12);
        g.add(ob);
      }
      if (lvl === 5) {
        // Étoile lumineuse centrale + rayons dorés
        const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), MAT.warmGlass());
        star.position.set(0, topY + 0.62, 0.12 + d / 2 + 0.03);
        g.add(star);
      }
    }
    return g;
  }

  static paletteFor(level: number): { frame: number; cornice: number; brass: number; brassDim: number } {
    const clamped = GameRules.clampLevel(level);
    return LEVEL_FRAME_COLORS[clamped] ?? LEVEL_FRAME_COLORS[3];
  }

  applyLevel(level: number): void {
    const clamped = GameRules.clampLevel(level);
    this.currentLevel = clamped;
    const idx = clamped - 1;

    const lobbyTex = this.lobbyTexByLevel[idx];
    if (this.lobbyMat && lobbyTex && this.lobbyMat.map !== lobbyTex) {
      this.lobbyMat.map = lobbyTex;
      this.lobbyMat.needsUpdate = true;
    }

    // Référence explicite au cache crown_lvl1..5 + affichage du couronnement 3D du niveau courant
    void this.crownTexByLevel[idx];
    this.crown3DGroups.forEach((g, i) => {
      g.visible = i === idx;
    });
    if (this.carpetRunner) {
      this.carpetRunner.visible = clamped >= 4;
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
    const base = this.currentLevel >= 5 ? 0.65 : this.currentLevel >= 4 ? 0.30 : 0;
    (this.crownGlow.material as THREE.SpriteMaterial).opacity = base * (0.25 + 0.75 * this.nightFactor);
  }
}
