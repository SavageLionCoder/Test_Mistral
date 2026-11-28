import * as THREE from 'three';

export class CameraController {
  camera: THREE.OrthographicCamera;
  private baseHalfH = 5.2;
  private home = new THREE.Vector3(0, 0.6, 12);
  private cur = { pos: new THREE.Vector3(0, 0.6, 12), zoom: 1 };
  private target = { pos: new THREE.Vector3(0, 0.6, 12), zoom: 1 };

  constructor(aspect: number) {
    const h = this.baseHalfH;
    const w = h * aspect;
    this.camera = new THREE.OrthographicCamera(-w, w, h, -h, 0.1, 100);
    this.camera.position.copy(this.cur.pos);
    this.camera.lookAt(0, 0.6, 0);
  }

  resize(aspect: number): void {
    const h = this.baseHalfH;
    const w = h * aspect;
    this.camera.left = -w;
    this.camera.right = w;
    this.camera.top = h;
    this.camera.bottom = -h;
    this.camera.updateProjectionMatrix();
  }

  zoomTo(pos: THREE.Vector3, zoom: number): void {
    this.target = { pos: new THREE.Vector3(pos.x, pos.y, 12), zoom };
  }

  resetZoom(): void {
    this.zoomTo(this.home, 1);
  }

  update(dt: number): void {
    const k = 1 - Math.exp(-5 * dt);
    this.cur.pos.lerp(this.target.pos, k);
    this.cur.zoom += (this.target.zoom - this.cur.zoom) * k;
    this.camera.position.copy(this.cur.pos);
    this.camera.zoom = this.cur.zoom;
    this.camera.updateProjectionMatrix();
  }
}
