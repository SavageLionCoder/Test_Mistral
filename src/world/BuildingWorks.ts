import * as THREE from 'three';
import { ArtLoader } from '../utils/ArtLoader';
import type { CouncilProposalData, WorkElement } from '../core/types';

export type WorkLevelsMap = Record<WorkElement, number>;

export interface WorksBuildContext {
  /** Panneaux de la cage d'escalier : [0] = hall RDC, [1..] = paliers. */
  panels: THREE.Mesh[];
  stairX: number;
  totalW: number;
  topY: number;
  baseY: number;
  slabT: number;
  hallW: number;
  roomH: number;
  roomD: number;
  floors: number;
}

interface LightSpec {
  offX: number;
  offY: number;
  size: number;
  glow: number;
}

interface RoofSpec {
  x: number;
  w: number;
  h: number;
}

/** Appliques / plafonnier / lustre : position relative sur chaque panneau de la cage. */
const LIGHT_SPECS: LightSpec[] = [
  { offX: 0.3, offY: 0.18, size: 0.18, glow: 0.24 },
  { offX: 0, offY: 0.4, size: 0.25, glow: 0.30 },
  { offX: 0, offY: 0.04, size: 0.36, glow: 0.36 }
];

/** Bac / bac+banc / pergola : position et taille relatives strictement dans la largeur du toit. */
const ROOF_SPECS: RoofSpec[] = [
  { x: 0.30, w: 0.22, h: 0.28 },
  { x: 0.18, w: 0.28, h: 0.34 },
  { x: -0.25, w: 0.36, h: 0.42 }
];

export function makeGlowSprite(r: number, g: number, b: number, size: number, opacity = 0.75): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
  grad.addColorStop(0, `rgba(${r},${g},${b},0.95)`);
  grad.addColorStop(0.35, `rgba(${r},${g},${b},0.42)`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(size, size, 1);
  sp.renderOrder = 11;
  return sp;
}

/**
 * Impact visuel des travaux votés au conseil syndical : chaque élément (escalier, lumieres,
 * toit, isolation) a 3 niveaux ; le niveau n affiche les groupes des niveaux 1..n et, pour
 * l'escalier, remplace la texture des paliers par l'asset du niveau atteint.
 * L'isolation n'a pas d'impact visuel (pas d'asset dans le JSON).
 */
export class BuildingWorks {
  readonly group = new THREE.Group();
  private landingMats: THREE.MeshBasicMaterial[] = [];
  private baseStairTex: THREE.Texture | null = null;
  private stairTexByLevel: (THREE.Texture | null)[] = [null, null, null];
  private levelGroups: Record<WorkElement, THREE.Group[]> = {
    escalier: [],
    lumieres: [],
    toit: [],
    isolation: []
  };
  private glowMats: { mat: THREE.SpriteMaterial; base: number }[] = [];
  private twinkles: { mat: THREE.SpriteMaterial; phase: number; speed: number; base: number }[] = [];
  private nightFactor = 1;

  async build(ctx: WorksBuildContext, proposals: CouncilProposalData[]): Promise<void> {
    const landings = ctx.panels.slice(1);
    this.landingMats = landings.map((p) => p.material as THREE.MeshBasicMaterial);
    this.baseStairTex = this.landingMats[0]?.map ?? null;

    for (const p of proposals) {
      if (!p.work?.asset) continue;
      const { element, level, asset } = p.work;
      if (level < 1 || level > 3) continue;
      const tex = await ArtLoader.texture(asset);
      if (element === 'escalier') {
        this.stairTexByLevel[level - 1] = tex;
        continue;
      }
      const group = new THREE.Group();
      if (element === 'lumieres') this.buildLights(ctx, group, tex, level);
      else if (element === 'toit') this.buildRoof(ctx, group, tex, level);
      this.levelGroups[element][level - 1] = group;
      this.group.add(group);
    }
    this.apply({ escalier: 0, lumieres: 0, toit: 0, isolation: 0 });
  }

  private buildLights(ctx: WorksBuildContext, group: THREE.Group, tex: THREE.Texture, level: number): void {
    const spec = LIGHT_SPECS[level - 1];
    for (const panel of ctx.panels) {
      const px = panel.position.x + spec.offX * ctx.hallW;
      const py = panel.position.y + spec.offY * ctx.roomH;
      const pz = 0.32;
      const fixture = new THREE.Mesh(
        new THREE.PlaneGeometry(spec.size, spec.size),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
      );
      fixture.position.set(px, py, pz);
      fixture.renderOrder = 4;
      group.add(fixture);

      const glow = makeGlowSprite(255, 205, 110, spec.size * 1.85, spec.glow);
      glow.position.set(px, py, pz + 0.02);
      this.glowMats.push({ mat: glow.material as THREE.SpriteMaterial, base: spec.glow });
      group.add(glow);

      if (level === 3) {
        for (let i = 0; i < 3; i++) {
          const dot = makeGlowSprite(255, 224, 120, 0.10, 0.52);
          dot.position.set(
            panel.position.x - ctx.hallW * 0.32,
            panel.position.y + ctx.roomH * (0.1 + i * 0.3),
            pz
          );
          this.twinkles.push({ mat: dot.material as THREE.SpriteMaterial, phase: i * 1.7 + level, speed: 2.5 + i, base: 0.52 });
          group.add(dot);
        }
      }
    }
  }

  private buildRoof(ctx: WorksBuildContext, group: THREE.Group, tex: THREE.Texture, level: number): void {
    const spec = ROOF_SPECS[level - 1];
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(spec.w * ctx.totalW, spec.h),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
    );
    plane.position.set(spec.x * ctx.totalW, ctx.topY + spec.h / 2 + 0.14, 0.24);
    plane.renderOrder = 5;
    group.add(plane);

    if (level === 3) {
      for (let i = 0; i < 5; i++) {
        const dot = makeGlowSprite(255, 215, 105, 0.13, 0.62);
        dot.position.set(
          (spec.x - spec.w * 0.42 + (i / 4) * spec.w * 0.84) * ctx.totalW,
          ctx.topY + spec.h + 0.12,
          0.26
        );
        this.twinkles.push({ mat: dot.material as THREE.SpriteMaterial, phase: i * 0.9, speed: 3 + i * 0.4, base: 0.62 });
        group.add(dot);
      }
    }
  }

  /** Applique les niveaux adoptés : visibilité cumulative des groupes + texture des paliers. */
  apply(levels: WorkLevelsMap): void {
    const stairLevel = Math.max(0, Math.min(3, levels.escalier | 0));
    const tex = stairLevel >= 1 ? this.stairTexByLevel[stairLevel - 1] ?? this.baseStairTex : this.baseStairTex;
    for (const mat of this.landingMats) {
      if (mat.map !== tex) {
        mat.map = tex;
        mat.needsUpdate = true;
      }
    }
    for (const element of Object.keys(this.levelGroups) as WorkElement[]) {
      const level = Math.max(0, Math.min(3, levels[element] | 0));
      this.levelGroups[element].forEach((g, i) => {
        g.visible = level >= i + 1;
      });
    }
  }

  /** Les luminaires brillent surtout la nuit / au crépuscule. */
  setGlow(nightFactor: number): void {
    this.nightFactor = nightFactor;
    for (const g of this.glowMats) {
      g.mat.opacity = g.base * (0.15 + 0.85 * nightFactor);
    }
  }

  animate(t: number): void {
    for (const tw of this.twinkles) {
      tw.mat.opacity = tw.base * (0.2 + 0.8 * this.nightFactor) * (0.6 + 0.4 * (Math.sin(t * tw.speed + tw.phase) * 0.5 + 0.5));
    }
  }
}
