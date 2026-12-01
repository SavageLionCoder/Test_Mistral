import * as THREE from 'three';
import { ArtLoader } from '../utils/ArtLoader';
import { buildCharacter3D } from './CharacterBuilder';
import type { CharacterRig } from './CharacterBuilder';
import type { ResidentData } from '../core/types';

export type Mood = 'neutral' | 'happy' | 'angry';
type EmblemKind = 'star' | 'heart' | 'bolt';

let cachedReducedMotion = false;
export function setWorldReducedMotion(v: boolean): void {
  cachedReducedMotion = v;
}

/** Crée un médaillon vectoriel Art Déco (sans emoji OS) : étoile 4 branches, cœur facetté ou éclair. */
function makeArtDecoEmblemSprite(kind: EmblemKind, bg: string): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const ctx = c.getContext('2d');
  if (ctx) {
    // Octogone Art Déco bordé laiton
    const pts = [
      [30, 8], [66, 8], [88, 30], [88, 66],
      [66, 88], [30, 88], [8, 66], [8, 30]
    ];
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#ebd083';
    ctx.stroke();

    ctx.fillStyle = '#fbf6e9';
    ctx.beginPath();
    if (kind === 'star') {
      // Étoile diamant Art Déco à 4 branches
      ctx.moveTo(48, 20);
      ctx.lineTo(56, 40);
      ctx.lineTo(76, 48);
      ctx.lineTo(56, 56);
      ctx.lineTo(48, 76);
      ctx.lineTo(40, 56);
      ctx.lineTo(20, 48);
      ctx.lineTo(40, 40);
      ctx.closePath();
      ctx.fill();
    } else if (kind === 'heart') {
      // Cœur géométrique Art Déco facetté
      ctx.moveTo(48, 72);
      ctx.lineTo(24, 46);
      ctx.lineTo(34, 28);
      ctx.lineTo(48, 38);
      ctx.lineTo(62, 28);
      ctx.lineTo(72, 46);
      ctx.closePath();
      ctx.fill();
    } else {
      // Éclair Art Déco net
      ctx.moveTo(54, 18);
      ctx.lineTo(30, 52);
      ctx.lineTo(46, 52);
      ctx.lineTo(40, 78);
      ctx.lineTo(66, 44);
      ctx.lineTo(50, 44);
      ctx.closePath();
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(0.28, 0.28, 1);
  sp.renderOrder = 14;
  return sp;
}

function makeGlowTexture(r: number, g: number, b: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, `rgba(${r},${g},${b},0.65)`);
  grad.addColorStop(0.55, `rgba(${r},${g},${b},0.22)`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class Resident {
  group = new THREE.Group();
  private bodyGroup = new THREE.Group();
  private rig: CharacterRig | null = null;
  private baseY = 0;
  private phase = Math.random() * Math.PI * 2;
  private auraMesh: THREE.Mesh | null = null;
  private trustStar: THREE.Sprite | null = null;
  private reactionSprite: THREE.Sprite | null = null;
  private reactionTimer = 0;
  private mood: Mood = 'neutral';
  private trust = 0;
  private bounceImpulse = 0;
  private shadowMesh: THREE.Mesh | null = null;

  constructor(public data: ResidentData) {}

  async init(): Promise<void> {
    // Précharge le sprite portrait/personnage pour compatibilité cache & contrats de données
    await ArtLoader.texture('resident_' + this.data.id);

    const isCouple = this.data.id === 'couple1a' || this.data.id === 'martin';
    const w = isCouple ? 0.72 : 0.46;
    const h = 0.84;

    // Ombre de contact douce au sol sous les pieds 3D (orientée dynamiquement par la source de lumière)
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(w * 0.48, 16),
      new THREE.MeshBasicMaterial({ color: 0x0e0906, transparent: true, opacity: 0.34, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(0, 0.008, 0);
    this.shadowMesh = shadow;
    this.group.add(shadow);

    // Aura dorée discrète pour confiance élevée (trust >= 2)
    this.auraMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 1.45, h * 1.15),
      new THREE.MeshBasicMaterial({
        map: makeGlowTexture(235, 200, 110),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    this.auraMesh.position.set(0, h * 0.48, -0.14);
    this.group.add(this.auraMesh);

    // Figurine 3D Art Déco sculptée (ancrée les pieds à y = 0)
    this.rig = buildCharacter3D(this.data.id);
    this.bodyGroup.add(this.rig.group);
    this.group.add(this.bodyGroup);

    // Médaillon étoile Art Déco (confiance >= 2)
    this.trustStar = makeArtDecoEmblemSprite('star', '#8f6920');
    this.trustStar.scale.set(0.20, 0.20, 1);
    this.trustStar.position.set(w * 0.56, h * 0.96, 0.10);
    this.trustStar.visible = false;
    this.group.add(this.trustStar);
  }

  setBaseY(y: number): void {
    this.baseY = y;
    this.group.position.y = y;
  }

  setMood(m: Mood): void {
    this.mood = m;
    if (m === 'happy') this.playReaction(true);
    else if (m === 'angry') this.playReaction(false);
  }

  setTrust(t: number): void {
    this.trust = t;
    if (this.trustStar) this.trustStar.visible = t >= 2;
    if (this.auraMesh) {
      const mat = this.auraMesh.material as THREE.MeshBasicMaterial;
      mat.opacity = t >= 3 ? 0.55 : t >= 2 ? 0.28 : 0;
    }
  }

  playReaction(positive: boolean): void {
    this.bounceImpulse = positive ? 1.0 : 0.65;
    if (this.reactionSprite) {
      this.group.remove(this.reactionSprite);
      this.reactionSprite = null;
    }
    this.reactionSprite = makeArtDecoEmblemSprite(
      positive ? 'heart' : 'bolt',
      positive ? '#156150' : '#9c222c'
    );
    this.reactionSprite.position.set(0, 0.96, 0.16);
    this.group.add(this.reactionSprite);
    this.reactionTimer = 1.6;
  }

  update(t: number, dt = 0.016): void {
    this.animate(t, dt);
  }

  animate(t: number, dt = 0.016): void {
    if (this.reactionSprite && this.reactionTimer > 0) {
      this.reactionTimer -= dt;
      this.reactionSprite.position.y += dt * 0.24;
      const mat = this.reactionSprite.material as THREE.SpriteMaterial;
      mat.opacity = Math.min(1, this.reactionTimer * 1.4);
      if (this.reactionTimer <= 0) {
        this.group.remove(this.reactionSprite);
        this.reactionSprite = null;
      }
    }

    if (cachedReducedMotion) {
      this.group.position.y = this.baseY;
      this.bodyGroup.position.set(0, 0, 0);
      this.bodyGroup.scale.set(1, 1, 1);
      this.bodyGroup.rotation.set(0, 0, 0);
      return;
    }

    const speed = this.mood === 'happy' ? 3.2 : this.mood === 'angry' ? 4.8 : 1.9;
    const breath = Math.sin(t * speed + this.phase);

    if (this.bounceImpulse > 0) {
      this.bounceImpulse = Math.max(0, this.bounceImpulse - dt * 2.4);
    }
    const hop = Math.sin(this.bounceImpulse * Math.PI) * 0.11;

    this.group.position.y = this.baseY + hop;
    const stretch = 1 + breath * 0.014 + hop * 0.35;
    const squash = 1 - breath * 0.008;
    this.bodyGroup.scale.set(squash, stretch, squash);
    this.bodyGroup.rotation.y = Math.sin(t * 0.9 + this.phase) * 0.09;

    // Animation subtile 3D des têtes et bras
    if (this.rig) {
      for (const head of this.rig.heads) {
        head.rotation.y = Math.sin(t * 1.2 + this.phase) * 0.14;
        head.rotation.z = this.mood === 'angry' ? Math.sin(t * 7) * 0.06 : Math.sin(t * 0.8 + this.phase) * 0.04;
      }
      this.rig.arms.forEach((arm, i) => {
        const dir = i % 2 === 0 ? -1 : 1;
        arm.rotation.x = Math.sin(t * speed + this.phase + i) * 0.08 * dir;
      });
    }

    if (this.trustStar?.visible) {
      this.trustStar.position.y = 0.82 + Math.sin(t * 2.5 + this.phase) * 0.028;
    }
  }

  /** Oriente et module l'ombre au sol du personnage à l'opposé de la lumière locale (fenêtre ou lampe). */
  setLightDirection(lightX: number, lightY: number, lightZ: number, strength: number): void {
    if (!this.shadowMesh) return;
    const dx = this.group.position.x - lightX;
    const dz = this.group.position.z - lightZ;
    const dy = Math.max(0.35, lightY - this.baseY);
    const len = Math.hypot(dx, dz) || 1;
    const reach = Math.min(0.22, (len / dy) * 0.14 * (0.4 + strength * 0.6));
    const ox = (dx / len) * reach;
    const oz = (dz / len) * reach;
    this.shadowMesh.position.set(ox, 0.008, oz);
    this.shadowMesh.scale.set(1 + Math.abs(ox) * 1.4, 1 + Math.abs(oz) * 1.4, 1);
    (this.shadowMesh.material as THREE.MeshBasicMaterial).opacity = 0.20 + Math.min(1, strength) * 0.24;
  }
}
