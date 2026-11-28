import * as THREE from 'three';
import { Apartment } from './Apartment';
import { ArtLoader } from '../utils/ArtLoader';
import type { BuildingData, ResidentData } from '../core/types';

export class Building {
  group = new THREE.Group();
  apartments: Apartment[] = [];

  async build(data: BuildingData, residents: ResidentData[]): Promise<void> {
    const tex = await ArtLoader.texture('facade');
    const facade = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 4.4),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.5, depthWrite: false })
    );
    facade.position.set(0, 0, 0.62);
    facade.renderOrder = 5;
    this.group.add(facade);

    const n = data.columns * data.floors;
    for (let i = 0; i < n; i++) {
      const col = i % data.columns;
      const floor = Math.floor(i / data.columns);
      const pos = new THREE.Vector3(
        (col - (data.columns - 1) / 2) * 1.9,
        (floor - (data.floors - 1) / 2) * 1.45,
        0
      );
      const res = residents.find((r) => r.apartment === i) ?? null;
      const apt = new Apartment(i, res, pos);
      await apt.init();
      this.group.add(apt.group);
      this.apartments.push(apt);
    }
  }

  apartmentOfResident(id: string): Apartment | null {
    return this.apartments.find((a) => a.resident?.id === id) ?? null;
  }

  firstFree(): Apartment | null {
    return this.apartments.find((a) => !a.activeQuest) ?? null;
  }

  hitboxes(): THREE.Object3D[] {
    return this.apartments.map((a) => a.hitbox);
  }

  animate(t: number): void {
    this.apartments.forEach((a) => a.animate(t));
  }
}
