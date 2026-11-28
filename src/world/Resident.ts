import * as THREE from 'three';
import { ArtLoader } from '../utils/ArtLoader';
import type { ResidentData } from '../core/types';

export class Resident {
  group = new THREE.Group();
  private baseY = 0;
  private phase = Math.random() * 10;

  constructor(public data: ResidentData) {}

  async init(): Promise<void> {
    const tex = await ArtLoader.texture('resident_' + this.data.id);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.55, 0.7),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true })
    );
    this.group.add(mesh);
  }

  setBaseY(y: number): void {
    this.baseY = y;
    this.group.position.y = y;
  }

  update(t: number): void {
    this.group.position.y = this.baseY + Math.sin(t * 2 + this.phase) * 0.04;
  }
}
