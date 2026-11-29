import * as THREE from 'three';
import { ArtLoader } from '../utils/ArtLoader';
import { Resident } from './Resident';
import type { QuestData, ResidentData } from '../core/types';

export class Apartment {
  group = new THREE.Group();
  hitbox!: THREE.Mesh;
  marker!: THREE.Sprite;
  residentObj: Resident | null = null;
  activeQuest: QuestData | null = null;
  criticality = 0;
  index: number;
  resident: ResidentData | null;
  private pop = 0;

  constructor(index: number, resident: ResidentData | null, pos: THREE.Vector3) {
    this.index = index;
    this.resident = resident;
    this.group.position.copy(pos);
  }

  async init(): Promise<void> {
    const g = this.group;
    const wall = new THREE.MeshLambertMaterial({ color: 0xd9c9a8 });
    const side = new THREE.MeshLambertMaterial({ color: 0xcfc0a0 });

    const floor = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 1.1), new THREE.MeshLambertMaterial({ color: 0xe8dcc0 }));
    floor.position.y = -0.55;
    g.add(floor);

    const back = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 0.08), wall);
    back.position.set(0, 0, -0.55);
    g.add(back);

    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.1, 1.1), side);
    sideL.position.set(-0.8, 0, 0);
    g.add(sideL);
    const sideR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.1, 1.1), side);
    sideR.position.set(0.8, 0, 0);
    g.add(sideR);

    const bed = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.25, 0.3), new THREE.MeshLambertMaterial({ color: 0x996633 }));
    bed.position.set(-0.45, -0.35, -0.3);
    g.add(bed);
    const table = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.22), new THREE.MeshLambertMaterial({ color: 0x735980 }));
    table.position.set(0.45, -0.4, -0.32);
    g.add(table);

    this.hitbox = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 1.2, 1.0),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    g.add(this.hitbox);

    if (this.resident) {
      this.residentObj = new Resident(this.resident);
      await this.residentObj.init();
      this.residentObj.setBaseY(-0.12);
      this.residentObj.group.position.set(0, 0, -0.1);
      g.add(this.residentObj.group);
    }

    this.marker = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false }));
    this.marker.scale.set(0.5, 0.5, 1);
    this.marker.position.set(0, 0.95, 0.2);
    this.marker.renderOrder = 10;
    this.marker.visible = false;
    g.add(this.marker);
  }

  async setQuest(q: QuestData | null): Promise<void> {
    this.activeQuest = q;
    this.criticality = 0;
    if (q) {
      const tex = await ArtLoader.texture('marker_' + q.id);
      const mat = this.marker.material as THREE.SpriteMaterial;
      mat.map = tex;
      mat.color.setRGB(1, 1, 1);
      mat.needsUpdate = true;
      this.marker.visible = true;
      this.marker.scale.set(0.5, 0.5, 1);
      this.pop = 1;
    } else {
      this.marker.visible = false;
    }
  }

  tickCriticality(dt: number): void {
    this.pop = Math.max(0, this.pop - dt * 2.5);
    if (!this.activeQuest) return;
    this.criticality = Math.min(1, this.criticality + dt / 25);
    const base = 0.5 + this.criticality * 0.3;
    const s = base * (1 + this.pop * 0.6);
    this.marker.scale.set(s, s, 1);
    const mat = this.marker.material as THREE.SpriteMaterial;
    if (this.criticality > 0.7) mat.color.setRGB(1, 0.25, 0.2);
    else mat.color.setRGB(1, 1, 1);
  }

  animate(t: number): void {
    this.residentObj?.update(t);
  }
}
