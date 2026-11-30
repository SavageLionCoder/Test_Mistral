import * as THREE from 'three';
import { ArtLoader } from '../utils/ArtLoader';
import type { ResidentData } from '../core/types';

export type Mood = 'neutral' | 'happy' | 'angry';

let cachedReducedMotion = false;
export function setWorldReducedMotion(v: boolean): void {
  cachedReducedMotion = v;
}

function makeEmojiSprite(emoji: string, bg: string): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.beginPath();
  ctx.arc(48, 48, 38, 0, Math.PI * 2);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#ebd083';
  ctx.stroke();
  ctx.font = 'bold 46px sans-serif';
  ctx.fillStyle = '#fbf6e9';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, 48, 52);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(0.32, 0.32, 1);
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
  private baseY = 0;
  private phase = Math.random() * Math.PI * 2;
  private mat: THREE.MeshBasicMaterial | null = null;
  private auraMesh: THREE.Mesh | null = null;
  private trustStar: THREE.Sprite | null = null;
  private reactionSprite: THREE.Sprite | null = null;
  private reactionTimer = 0;
  private mood: Mood = 'neutral';
  private trust = 0;
  private bounceImpulse = 0;

  constructor(public data: ResidentData) {}

  async init(): Promise<void> {
    const tex = await ArtLoader.texture('resident_' + this.data.id);
    this.mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      alphaTest: 0.04,
      depthWrite: false
    });

    const isCouple = this.data.id === 'couple1a' || this.data.id === 'martin';
    const w = isCouple ? 0.80 : 0.64;
    const h = isCouple ? 0.90 : 0.82;

    // Soft grounded shadow oval right under feet
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(w * 0.34, 18),
      new THREE.MeshBasicMaterial({ color: 0x120d08, transparent: true, opacity: 0.36, depthWrite: false })
    );
    shadow.scale.set(1.25, 0.36, 1);
    shadow.position.set(0, 0.03, -0.02);
    this.group.add(shadow);

    // Subtle warm golden aura for high-trust evolution (hidden until trust >= 2)
    this.auraMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 1.45, h * 1.25),
      new THREE.MeshBasicMaterial({
        map: makeGlowTexture(235, 200, 110),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    this.auraMesh.position.set(0, h * 0.5, -0.03);
    this.group.add(this.auraMesh);

    // Character sprite anchored at feet (y = 0 at bottom)
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.mat);
    mesh.position.set(0, h * 0.5, 0.01);
    mesh.renderOrder = 3;
    this.bodyGroup.add(mesh);
    this.group.add(this.bodyGroup);

    // Trust evolution Art Deco brass star badge (visible at trust >= 2)
    this.trustStar = makeEmojiSprite('★', '#9e7629');
    this.trustStar.scale.set(0.22, 0.22, 1);
    this.trustStar.position.set(w * 0.42, h * 0.92, 0.05);
    this.trustStar.visible = false;
    this.group.add(this.trustStar);
  }

  setBaseY(y: number): void {
    this.baseY = y;
    this.group.position.y = y;
  }

  setTrust(level: number): void {
    this.trust = level;
    if (this.auraMesh) {
      const m = this.auraMesh.material as THREE.MeshBasicMaterial;
      m.opacity = level >= 3 ? 0.55 : level >= 2 ? 0.32 : 0;
    }
    if (this.trustStar) {
      this.trustStar.visible = level >= 2;
      const s = level >= 3 ? 0.25 : 0.2;
      this.trustStar.scale.set(s, s, 1);
    }
    this.applyTint();
  }

  setMood(mood: Mood): void {
    this.mood = mood;
    this.applyTint();

    if (this.reactionSprite) {
      this.group.remove(this.reactionSprite);
      this.reactionSprite = null;
    }
    if (mood === 'happy') {
      this.bounceImpulse = 1;
      this.reactionSprite = makeEmojiSprite('😊', '#34d399');
      this.reactionSprite.position.set(0.26, 0.88, 0.08);
      this.group.add(this.reactionSprite);
      this.reactionTimer = 3.2;
    } else if (mood === 'angry') {
      this.bounceImpulse = -1;
      this.reactionSprite = makeEmojiSprite('😠', '#ef4444');
      this.reactionSprite.position.set(0.26, 0.88, 0.08);
      this.group.add(this.reactionSprite);
      this.reactionTimer = 3.6;
    }
  }

  private applyTint(): void {
    if (!this.mat) return;
    if (this.mood === 'angry' || this.trust <= -2) {
      this.mat.color.setHex(0xe8c4c4);
    } else if (this.mood === 'happy' || this.trust >= 2) {
      this.mat.color.setHex(0xfff7e6);
    } else {
      this.mat.color.setHex(0xffffff);
    }
  }

  update(t: number, dt = 0.016): void {
    if (this.reactionTimer > 0 && this.reactionSprite) {
      this.reactionTimer -= dt;
      this.reactionSprite.position.y = 0.86 + Math.sin(t * 5) * 0.03 + Math.max(0, (3.2 - this.reactionTimer) * 0.04);
      const mat = this.reactionSprite.material as THREE.SpriteMaterial;
      mat.opacity = Math.min(1, this.reactionTimer * 1.2);
      if (this.reactionTimer <= 0) {
        this.group.remove(this.reactionSprite);
        this.reactionSprite = null;
      }
    }

    if (cachedReducedMotion) {
      this.bodyGroup.position.set(0, 0, 0);
      this.bodyGroup.scale.set(1, 1, 1);
      this.bodyGroup.rotation.z = 0;
      return;
    }

    const speed = this.trust >= 2 ? 2.4 : 1.7;
    const breath = Math.sin(t * speed + this.phase);
    const sway = Math.sin(t * 1.05 + this.phase) * 0.025;

    let extraY = 0;
    let extraX = 0;
    if (Math.abs(this.bounceImpulse) > 0.01) {
      if (this.bounceImpulse > 0) {
        extraY = Math.abs(Math.sin(this.bounceImpulse * Math.PI * 2)) * 0.08;
      } else {
        extraX = Math.sin(this.bounceImpulse * Math.PI * 8) * 0.04;
      }
      this.bounceImpulse *= Math.exp(-3.5 * dt);
    }

    this.bodyGroup.scale.set(1 - breath * 0.014, 1 + breath * 0.022, 1);
    this.bodyGroup.position.set(extraX, extraY, 0);
    this.bodyGroup.rotation.z = sway;

    if (this.trustStar && this.trustStar.visible) {
      this.trustStar.position.y = 0.74 + Math.sin(t * 3 + this.phase) * 0.03;
    }
    this.group.position.y = this.baseY;
  }
}
