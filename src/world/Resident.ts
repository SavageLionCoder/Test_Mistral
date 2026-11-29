import * as THREE from 'three';
import { ArtLoader } from '../utils/ArtLoader';
import { loadSettings } from '../core/GameConfig';
import type { ResidentData } from '../core/types';

export type Mood = 'neutral' | 'happy' | 'angry';

export class Resident {
  group = new THREE.Group();
  private baseY = 0;
  private phase = Math.random() * 10;
  private mat: THREE.MeshBasicMaterial | null = null;

  constructor(public data: ResidentData) {}

  async init(): Promise<void> {
    const tex = await ArtLoader.texture('resident_' + this.data.id);
    this.mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.7), this.mat);
    this.group.add(mesh);
  }

  setBaseY(y: number): void {
    this.baseY = y;
    this.group.position.y = y;
  }

  setMood(mood: Mood): void {
    if (this.mat) {
      if (mood === 'angry') this.mat.color.set(0xff9090);
      else if (mood === 'happy') this.mat.color.set(0xb8ffb8);
      else this.mat.color.set(0xffffff);
    }
  }

  update(t: number): void {
    if (loadSettings().reducedMotion) return;
    this.group.position.y = this.baseY + Math.sin(t * 2 + this.phase) * 0.04;
  }
}
